/**
 * NED University Portal Attendance & Bunk Predictor
 * Background Content Script:
 * - Silently detects the official Attendance PDF on pl.neduet.edu.pk in the background.
 * - Extracts and saves your attendance records to chrome.storage.
 * - DOES NOT inject any floating widgets onto your page.
 * - All display happens cleanly when clicking the extension icon in Chrome's toolbar.
 */

(function () {
  'use strict';

  console.log('[NED Attendance Tracker] Background sync script active.');

  if (typeof pdfjsLib !== 'undefined') {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('pdf.worker.min.js');
    } catch (e) {
      console.warn('[NED Attendance Tracker] Worker error:', e);
    }
  }

  function parsePdfWithPositions(pdf) {
    return new Promise(async (resolve) => {
      const courses = [];
      let avgAggregateAttendance = null;

      try {
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const tc = await page.getTextContent();
          const items = tc.items;

          const rowsByY = [];
          items.forEach(item => {
            const text = item.str.trim();
            if (!text) return;
            const y = Math.round(item.transform[5]);
            const x = item.transform[4];
            let row = rowsByY.find(r => Math.abs(r.y - y) <= 4);
            if (!row) {
              row = { y, items: [] };
              rowsByY.push(row);
            }
            row.items.push({ text, x });
          });

          rowsByY.sort((a, b) => b.y - a.y);

          rowsByY.forEach(row => {
            row.items.sort((a, b) => a.x - b.x);
            const line = row.items.map(it => it.text).join(' ');

            if (line.toLowerCase().includes('average aggregate attendance')) {
              const numMatch = line.match(/(\d+(?:\.\d+)?)\s*$/);
              if (numMatch) avgAggregateAttendance = parseFloat(numMatch[1]);
            }

            const codeMatch = line.match(/\b([A-Z]{2,3}-\d{3})\b/);
            if (codeMatch) {
              const courseCode = codeMatch[1].toUpperCase();
              const tokens = row.items.map(it => it.text);
              const idx = tokens.findIndex(t => t.includes(courseCode));
              const rest = tokens.slice(idx + 1);

              const dataValues = [];
              rest.forEach(tok => {
                const t = tok.trim();
                if (t === '-' || t === '—' || /^\d+(\.\d+)?$/.test(t)) dataValues.push(t);
              });

              let thPres = 0, thHeld = 0, prPres = 0, prHeld = 0, pct = null;
              if (dataValues.length >= 5) {
                thPres = dataValues[dataValues.length - 5] === '-' ? 0 : parseInt(dataValues[dataValues.length - 5], 10) || 0;
                thHeld = dataValues[dataValues.length - 4] === '-' ? 0 : parseInt(dataValues[dataValues.length - 4], 10) || 0;
                prPres = dataValues[dataValues.length - 3] === '-' ? 0 : parseInt(dataValues[dataValues.length - 3], 10) || 0;
                prHeld = dataValues[dataValues.length - 2] === '-' ? 0 : parseInt(dataValues[dataValues.length - 2], 10) || 0;
                pct = dataValues[dataValues.length - 1] === '-' ? 0 : parseFloat(dataValues[dataValues.length - 1]);
              } else if (dataValues.length >= 3) {
                thPres = parseInt(dataValues[dataValues.length - 3], 10) || 0;
                thHeld = parseInt(dataValues[dataValues.length - 2], 10) || 0;
                pct = parseFloat(dataValues[dataValues.length - 1]);
              }

              const attended = thPres + prPres;
              const held = thHeld + prHeld;
              if (pct === null || isNaN(pct)) pct = held > 0 ? (attended / held) * 100 : 0;

              const credMatch = line.match(/\d+\s*Th\s*\+\s*\d+\s*Pr/i);
              const creditHrs = credMatch ? credMatch[0] : '';

              if (!courses.some(c => c.code === courseCode)) {
                courses.push({
                  code: courseCode,
                  name: courseCode,
                  creditHrs,
                  thPres,
                  thHeld,
                  prPres,
                  prHeld,
                  attended,
                  held,
                  officialPct: pct
                });
              }
            }
          });
        }
      } catch (e) {
        console.warn('PDF parse error:', e);
      }
      resolve({ courses, avgAggregateAttendance });
    });
  }

  async function syncPdfBuffer(buf, source) {
    try {
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      const res = await parsePdfWithPositions(pdf);
      if (res.courses && res.courses.length > 0) {
        chrome.storage.local.set({
          ned_cached_courses: res.courses,
          ned_avg: res.avgAggregateAttendance,
          ned_source: source,
          ned_timestamp: Date.now()
        });
        console.log('[NED Attendance Tracker] Successfully synced courses:', res.courses.length);
      }
    } catch (err) {
      console.warn('[NED Attendance Tracker] Error parsing buffer:', err);
    }
  }

  function findAttendancePdfLink() {
    const anchors = Array.from(document.querySelectorAll('a'));
    for (const a of anchors) {
      const text = a.textContent.toLowerCase();
      const parent = a.parentElement ? a.parentElement.textContent.toLowerCase() : '';
      const href = (a.getAttribute('href') || '').toLowerCase();

      if (
        (text.includes('download') && parent.includes('attendance')) ||
        text.includes('courses\' attendance') ||
        href.includes('attendance') ||
        (text.includes('download') && href.endsWith('.pdf'))
      ) {
        return a.href;
      }
    }
    return null;
  }

  // Auto-detect and fetch in the background on portal visit
  async function checkAndSync() {
    const pdfUrl = findAttendancePdfLink();
    if (pdfUrl) {
      try {
        const response = await fetch(pdfUrl, { credentials: 'include' });
        if (response.ok) {
          const buf = await response.arrayBuffer();
          await syncPdfBuffer(buf, 'Live Portal PDF Synced');
        }
      } catch (err) {
        console.log('[NED Attendance Tracker] Silent fetch error:', err);
      }
    }
  }

  // Intercept when student clicks "[Download]"
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    const text = a.textContent.toLowerCase();
    const parentText = a.parentElement ? a.parentElement.textContent.toLowerCase() : '';

    if (text.includes('download') && (parentText.includes('attendance') || a.href.toLowerCase().includes('attendance'))) {
      try {
        const res = await fetch(a.href, { credentials: 'include' });
        if (res.ok) {
          const buf = await res.arrayBuffer();
          await syncPdfBuffer(buf, 'Downloaded PDF Synced');
        }
      } catch (err) {
        console.log('PDF fetch on click error:', err);
      }
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkAndSync);
  } else {
    checkAndSync();
  }
})();
