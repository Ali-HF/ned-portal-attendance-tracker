# NED Portal Attendance & Bunk Tracker 🎓

A modern Chrome Extension (Manifest V3) for NED University undergraduate students (`pl.neduet.edu.pk`). It automatically parses and monitors your portal attendance records, renders a draggable and collapsible widget matching NED's portal aesthetics, and calculates exactly how many classes you can comfortably skip (or need to attend) to stay safely at or above the **75% requirement**.

---

## 🌟 Key Features

1. **Automatic Detection & Integrated Portal Widget**:
   - Injects a draggable, resizable, and collapsible floating widget directly onto NED University portal pages.
   - Automatically synchronizes attendance data from portal tables or downloaded attendance PDFs.

2. **Accurate Bunk & Safe-Skip Calculations**:
   - **When Attendance $\ge 75\%$**: Calculates how many upcoming lectures you can safely bunk without dropping below the threshold:
     $$\text{Safe Skips} = \left\lfloor \frac{\text{Attended} - 0.75 \times \text{Held}}{0.75} \right\rfloor$$
   - **When Attendance $< 75\%$**: Alerts you in red and calculates how many consecutive classes you must attend to restore eligibility:
     $$\text{Classes Needed} = \left\lceil \frac{0.75 \times \text{Held} - \text{Attended}}{1 - 0.75} \right\rceil$$

3. **Interactive "What-If" Predictor**:
   - Simulate future attendance scenarios by testing custom attend/skip numbers or setting personal target thresholds (e.g., 80% or 85%).

4. **Dedicated Chrome Toolbar Popup**:
   - Check your subject-wise attendance, overall percentage, and safe skippable limits at any time directly from Chrome's toolbar without navigating to the portal.

---

## 📥 Installation Guide (How to Install)

Follow these simple steps to install the extension as an unpacked developer package in Google Chrome, Brave, Edge, or any Chromium-based browser:

### Step 1: Clone or Download the Repository
Clone this repository to your local computer:
```bash
git clone https://github.com/Ali-HF/ned-portal-attendance-tracker.git
```
*Alternatively, click **Code > Download ZIP** on GitHub and extract the archive to a folder.*

### Step 2: Open Extensions in Chrome
1. In Google Chrome, open a new tab and navigate to:
   ```text
   chrome://extensions/
   ```
   *(For Microsoft Edge, go to `edge://extensions/`; for Brave, go to `brave://extensions/`).*

### Step 3: Enable Developer Mode
- Turn **ON** the **Developer mode** toggle switch located in the upper right corner of the Extensions page.

### Step 4: Load Unpacked Extension
1. Click the **Load unpacked** button in the top-left toolbar.
2. In the file picker dialog, select the repository folder containing `manifest.json`.
3. The **NED Portal Attendance & Bunk Tracker** icon will now appear in your list of extensions!

### Step 5: Pin the Extension (Recommended)
- Click the puzzle icon (Extensions) in the top-right toolbar of Chrome and click the pin icon next to **NED Portal Attendance & Bunk Tracker** for quick access.

---

## 🔄 How to Update or Reload Changes

If you make modifications or pull the latest updates from git:
1. Open `chrome://extensions/`.
2. Locate **NED Portal Attendance & Bunk Tracker**.
3. Click the circular **Reload** icon ($\mathbf{\circlearrowleft}$) on the extension card.

---

## 🗑️ How to Unload / Uninstall the Extension

If you ever wish to remove or temporarily disable the extension:

### Temporarily Disable:
1. Go to `chrome://extensions/`.
2. Toggle the switch on the **NED Portal Attendance & Bunk Tracker** card to **OFF**.

### Completely Unload / Remove:
1. **Method 1 (Toolbar):** Right-click the extension icon in your Chrome toolbar and select **"Remove from Chrome..."**.
2. **Method 2 (Extensions Page):**
   - Go to `chrome://extensions/`.
   - Find **NED Portal Attendance & Bunk Tracker** and click the **Remove** button.
   - Confirm by clicking **Remove** in the popup prompt.
3. You can now safely delete the local folder from your computer if desired.

---

## 🧪 Testing Locally

To preview how the widget functions without logging into the live portal:
1. Open `test_portal.html` directly in Chrome (`file:///.../test_portal.html`).
2. Test dragging the widget header, toggling subject cards, and running What-If calculations.

---

## 🛡️ Privacy & Permissions

- **Local Execution**: All calculations and parsing run entirely client-side inside your browser.
- **No Third-Party Analytics**: No credentials, student IDs, or attendance figures are ever transmitted to external servers. Data stored in `chrome.storage.local` stays strictly on your machine.

---

## Project Structure

```text
├── manifest.json        # Chrome Extension Manifest V3 config
├── content.js           # Portal DOM parser & floating widget injector
├── widget.css           # Injected widget styles
├── popup.html / .js / .css  # Extension toolbar popup
├── pdf.min.js / pdf.worker.min.js  # Client-side attendance PDF parsing
├── test_portal.html     # Local portal HTML fixture for testing
└── icons/               # Extension icons (16, 48, 128 px)
```

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
