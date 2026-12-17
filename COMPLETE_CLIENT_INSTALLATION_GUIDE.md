   # 🏆 Karajgikar Jewellers CRM - Complete 100% Offline Client PC Installation Guide

   This document is the **Standard Operating Procedure (SOP)** for deploying the standalone offline **Karajgikar Jewellers CRM + Tally Prime Automated Sync** on the showroom billing computer.

   > **Zero Internet Required:** This software runs 100% locally on the showroom PC. No internet connection, cloud login, or external dependencies are required.

   ---

   ## 📋 Pre-Installation Checklist (Carry on USB Drive)

   Carry a USB Pen Drive containing:
   - [x] The complete project folder (with pre-built `dist/` folder).
   - [x] **Node.js LTS Offline Installer** (`node-v20.x-x64.msi` from [nodejs.org](https://nodejs.org/)).
   - [x] Google Chrome or Microsoft Edge (already on most Windows 10/11 PCs).

   > 💡 **Tip:** Before copying to the USB drive on your development laptop, run `npm run build` once so `dist/` is pre-compiled. Then on the client PC, it launches instantly with zero compilation!

   ---

   ## ⚡ Super-Quick 3-Minute Installation Workflow

   ```
   ┌────────────────────────┐     ┌────────────────────────┐     ┌────────────────────────┐     ┌────────────────────────┐
   │  STEP 1: COPY FOLDER   │ ──> │   STEP 2: TALLY PORT   │ ──> │   STEP 3: 1-CLICK BTNS │ ──> │  STEP 4: TEST BILL     │
   │  (Node.js + USB Copy)  │     │   (Port 9000 in Tally) │     │ (Desktop + Auto-start) │     │ (Ctrl+A in Tally Prime)│
   └────────────────────────┘     └────────────────────────┘     └────────────────────────┘     └────────────────────────┘
   ```

   ---

   ### 🔹 STEP 1: Copy Software & Install Node.js (1 Minute)

   1. **Install Node.js (if not already installed):**
      - Double-click `node-v20.x-x64.msi` from your USB drive.
      - Click *Next &rarr; Next &rarr; Install* (standard default installation).
   2. **Copy Software Folder:**
      - Copy the folder from your USB drive to `C:\KarajgikarJewellersCRM` (or `D:\KarajgikarJewellersCRM`).

   ---

   ### 🔹 STEP 2: Configure Tally Prime Port (1 Minute)

   Enable Tally Prime built-in HTTP server:

   1. Open **Tally Prime** on the billing PC.
   2. Select your showroom company (*Karajgikar Jewellers*).
   3. On the top menu bar, click **F1: Help** (or press `F1`) &rarr; select **Settings** &rarr; select **Connectivity**.  
      *(Or press `F12` &rarr; `Advanced Configuration`)*.
   4. Set the following 3 fields:
      - **TallyPrime acts as**: `Both` (or `Server`)
      - **Enable ODBC**: `Yes`
      - **Port**: `9000`
   5. Press **`Ctrl + A`** to save.
   6. **Important:** Close Tally Prime and reopen it once to activate port `9000`.

   ---

   ### 🔹 STEP 3: 1-Click Automated Setup (30 Seconds)

   Inside the `C:\KarajgikarJewellersCRM` folder:

   1. **Create Desktop App Icon:**
      - Double-click **`Setup_Desktop_Shortcut.bat`**.
      - ✨ A luxury shortcut named **`Karajgikar Jewellers CRM`** is automatically created on the Windows Desktop.
   2. **Enable Invisible Auto-Start on PC Boot (Recommended):**
      - Double-click **`Setup_AutoStart_On_Boot.bat`**.
      - ✨ The CRM and Tally Sync will now start silently in the background every morning when staff turn on the computer.

   ---

   ### 🔹 STEP 4: Live Verification & Testing (1 Minute)

   1. Double-click the **`Karajgikar Jewellers CRM`** icon on the Windows Desktop.
   2. The CRM opens instantly in dedicated **Native Desktop App Window Mode** (no browser address bar, distraction-free).
   3. **Verify Header Status:**
      - Look at the top right header &rarr; verify it shows **`Tally Live 🟢`**.
   4. **Create a Test Bill in Tally Prime:**
      - In Tally Prime: Press `V` (Vouchers) &rarr; Press `F8` (Sales).
      - Party: `Ramesh Kulkarni` (Mobile: `9822012345`, City: `Solapur`).
      - Item: `22K Gold Bangle` (Weight: `12.500 g`, Rate: `6850`).
      - Press **`Ctrl + A`** to save.
   5. **Instant Sync Result:**
      - A golden toast appears in the CRM window immediately!
      - Customer profile is created under **Customer Directory**.
      - Bill is itemized with GST under **Purchases List**.
      - Click **"Bill"** &rarr; Ready to print luxury GST tax invoice.

   ---

   ## 🛠️ Offline Architecture Details

   | Component | How it Works Offline |
   | :--- | :--- |
   | **Unified Local Server (`server.js`)** | Standalone Node.js native server. Serves production build on `http://localhost:5173` and bridges Tally on `http://localhost:54321`. Zero internet needed. |
   | **Local Database** | High-speed IndexedDB with automatic LocalStorage dual-mirroring. All data resides safely inside the local browser storage on this PC. |
   | **Tally Prime Sync** | Polling & Webhook bridge running directly on `127.0.0.1:9000`. No external network calls. |
   | **Native App Window Mode** | Uses Edge/Chrome `--app` mode for a distraction-free native desktop app window feel. |
   | **Data Backup** | Go to **Settings &rarr; Data Backup** and click **Export Complete CRM Backup (.json)** to save database snapshots directly to USB / local disk. |

   ---

   ## 🔧 Quick Troubleshooting

   | Issue | Cause | 1-Click Fix |
   | :--- | :--- | :--- |
   | **Header shows `Tally Sync ⚪` (Offline)** | Server process not running | Double-click `Karajgikar Jewellers CRM` on the Desktop. |
   | **Sync Agent ON, but Tally Standby** | Port 9000 not activated in Tally | Check Tally `F1 > Settings > Connectivity` &rarr; Port `9000` & restart Tally Prime. |
   | **Windows Firewall prompt appears** | Windows asks permission for Node.js | Check **"Private networks"** and click **"Allow access"**. |a