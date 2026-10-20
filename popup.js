/**
 * NED University Portal Attendance & Bunk Predictor
 * Popup Script:
 * - Reads attendance synced from portal or uploaded PDF
 * - Allows manual PDF upload right in the popup
 * - Computes safe bunk count & interactive what-if calculator
 */

document.addEventListener('DOMContentLoaded', () => {
  const TARGET_PCT = 75.0;

  if (typeof pdfjsLib !== 'undefined') {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('pdf.worker.min.js');
    } catch (e) {
      console.warn('Worker error', e);
    }
  }

  const overallPctEl = document.getElementById('overall-pct');
  const overallFractionEl = document.getElementById('overall-fraction');
  const overallSkipsEl = document.getElementById('overall-skips');
  const skipsLabelEl = document.getElementById('skips-label');
  const tbody = document.getElementById('courses-tbody');
  const syncText = document.getElementById('sync-text');

  const simHeld = document.getElementById('sim-held');
  const simAttended = document.getElementById('sim-attended');
  const simTarget = document.getElementById('sim-target');
  const simOutput = document.getElementById('sim-output');

  function calculateBunkStats(held, attended, target = TARGET_PCT) {
    if (held <= 0) {
      return { pct: 0, status: 'safe', canSkip: 0, needAttend: 0, text: 'No classes held' };
    }
    const pct = (attended / held) * 100;
    const ratio = target / 100;

    if (pct >= target) {
      const canSkip = Math.floor((attended - ratio * held) / ratio);
      return {
        pct,
        status: canSkip > 0 ? 'safe' : 'edge',
        canSkip: Math.max(0, canSkip),
        needAttend: 0,
        text: canSkip > 0 ? `Can skip ${canSkip}` : 'At 75% limit (0)'
      };
    } else {
      const needAttend = Math.ceil((ratio * held - attended) / (1 - ratio));
      return {
        pct,
        status: 'danger',
        canSkip: 0,
        needAttend: Math.max(1, needAttend),
        text: `Must attend ${needAttend}`
      };
    }
  }

  function renderCourses(courses, avgAggregate = null, source = 'Synced from NED Portal') {
    if (!courses || courses.length === 0) return;

    if (syncText) syncText.textContent = source;

    let totalHeld = 0;
    let totalAttended = 0;

    tbody.innerHTML = '';

    courses.forEach(c => {
      totalHeld += c.held;
      totalAttended += c.attended;

      const stat = calculateBunkStats(c.held, c.attended);
      const isZeroHeld = c.held === 0;
      const displayPct = isZeroHeld ? '0.0%' : (c.officialPct !== undefined ? Number(c.officialPct).toFixed(1) + '%' : stat.pct.toFixed(1) + '%');
      const pillClass = isZeroHeld 
        ? 'pill-edge' 
        : (stat.status === 'safe' ? 'pill-safe' : (stat.status === 'edge' ? 'pill-edge' : 'pill-danger'));
      const barColor = isZeroHeld ? '#64748b' : (stat.status === 'safe' ? '#15803d' : (stat.status === 'edge' ? '#b45309' : '#b91c1c'));
      const pillText = isZeroHeld ? 'No classes' : stat.text;

      const thStr = c.thHeld > 0 ? `${c.thPres}/${c.thHeld}` : '-';
      const prStr = c.prHeld > 0 ? `${c.prPres}/${c.prHeld}` : '-';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <span class="c-code">${c.code}</span>
          ${c.creditHrs ? `<span class="c-cred">${c.creditHrs}</span>` : ''}
          <div class="mini-progress">
            <div class="mini-bar" style="width: ${Math.min(100, isZeroHeld ? 0 : stat.pct)}%; background: ${barColor}"></div>
          </div>
        </td>
        <td style="text-align: center; color: #334155; font-size: 11.5px;">${thStr}</td>
        <td style="text-align: center; color: #334155; font-size: 11.5px;">${prStr}</td>
        <td style="text-align: right;">
          <span class="pct-cell" style="color: ${barColor}">
            ${displayPct}
          </span>
        </td>
        <td style="text-align: right;">
          <span class="pill ${pillClass}">
            ${pillText}
          </span>
        </td>
      `;
      tbody.appendChild(tr);
    });

    const overall = calculateBunkStats(totalHeld, totalAttended);
    const displayAvg = avgAggregate !== null ? Number(avgAggregate).toFixed(1) : overall.pct.toFixed(1);

    overallPctEl.textContent = `${displayAvg}%`;
    overallPctEl.style.color = parseFloat(displayAvg) >= 75 ? '#15803d' : '#b91c1c';

    overallFractionEl.textContent = `${totalAttended} / ${totalHeld}`;

    if (overall.canSkip > 0) {
      skipsLabelEl.textContent = 'Safe Bunks Remaining';
      overallSkipsEl.textContent = overall.canSkip;
      overallSkipsEl.style.color = '#15803d';
    } else {
      skipsLabelEl.textContent = 'Classes Needed';
      overallSkipsEl.textContent = overall.needAttend;
      overallSkipsEl.style.color = '#b91c1c';
    }

    // Default simulator inputs
    simHeld.value = totalHeld;
    simAttended.value = totalAttended;
    updateSimulator();
  }

  function updateSimulator() {
    const h = parseInt(simHeld.value, 10) || 0;
    const a = parseInt(simAttended.value, 10) || 0;
    const t = parseFloat(simTarget.value) || 75;

    if (h <= 0 || a > h) {
      simOutput.innerHTML = '<span style="color:#b91c1c;">Please enter valid held and attended counts.</span>';
      return;
    }
    const res = calculateBunkStats(h, a, t);
    if (res.pct >= t) {
      simOutput.innerHTML = `Current: <strong>${res.pct.toFixed(1)}%</strong> — You can skip <strong>${res.canSkip}</strong> more lecture${res.canSkip === 1 ? '' : 's'} safely.`;
      simOutput.style.color = '#15803d';
    } else {
      simOutput.innerHTML = `Current: <strong>${res.pct.toFixed(1)}%</strong> — Must attend <strong>${res.needAttend}</strong> more lecture${res.needAttend === 1 ? '' : 's'} to recover to ${t}%.`;
      simOutput.style.color = '#b91c1c';
    }
  }

  [simHeld, simAttended, simTarget].forEach(i => i.addEventListener('input', updateSimulator));

  // Load from local storage
  chrome.storage.local.get(['ned_cached_courses', 'ned_avg', 'ned_source'], (data) => {
    if (data.ned_cached_courses && data.ned_cached_courses.length > 0) {
      renderCourses(data.ned_cached_courses, data.ned_avg, data.ned_source || 'Synced from NED Portal');
    }
  });

  // Manual PDF upload listener right inside popup
  const fileInput = document.getElementById('pdf-upload-input');
  if (fileInput) {
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      try {
        const buf = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        const courses = [];
        let avgAggregate = null;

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
              if (numMatch) avgAggregate = parseFloat(numMatch[1]);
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

        if (courses.length > 0) {
          chrome.storage.local.set({ ned_cached_courses: courses, ned_avg: avgAggregate, ned_source: 'Uploaded PDF' });
          renderCourses(courses, avgAggregate, 'Uploaded PDF Synced');
        } else {
          alert('Could not find course attendance rows in this PDF.');
        }
      } catch (err) {
        alert('Error parsing PDF: ' + err.message);
      }
    });
  }
});
