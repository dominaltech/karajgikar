# Karajgikar Jewellers CRM - Tally Prime Automated Sync Guide

This guide explains how to test the automated Tally Prime sync right now on your machine, as well as how to configure actual Tally Prime in the showroom.

---

## ⚡ Part 1: How to Test the Sync Right Now (Simulator Method)

You can test the entire real-time billing flow without needing Tally Prime installed:

### Step 1: Start the Local Tally Sync Agent
Open a terminal in the project folder and run:
```bash
npm run tally:agent
```
*(Or `node tally-bridge/tally_sync_agent.js`)*

You will see:
```text
✨ KARAJGIKAR JEWELLERS CRM - TALLY PRIME BACKGROUND SYNC AGENT
🚀 Sync Agent Listening on: http://localhost:54321
🔗 Monitoring Tally Prime at: http://127.0.0.1:9000
📡 Waiting for Tally Sales Invoices (Ctrl+A / Ctrl+P)...
```

---

### Step 2: Open the CRM in your Web Browser
In a second terminal, start the web CRM (if not already running):
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.
- Look at the top header: you will see a live badge **`Tally Sync: Live 🟢`**.
- Keep this browser tab open and visible on your screen.

---

### Step 3: Simulate a Staff Member Printing a Bill in Tally
In a new terminal window, run the simulator script:
```bash
npm run tally:simulate
```
*(Or `node tally-bridge/tally_test_simulator.js`)*

### What Happens Instantly:
1. The simulator generates a realistic jewellery bill (e.g. *22K Saaj Necklace, 24.5g @ ₹6,850/g + making charge + GST = ₹1,77,479* for a customer like *Mahesh Patil*).
2. The Sync Agent detects the invoice and broadcasts it to your browser CRM.
3. **In your browser CRM tab**:
   - A golden toast notification appears immediately:
     `✨ New Tally Prime Bill Synced: ₹1,77,479 for Mahesh Patil (INV-264821)!`
   - Go to **Customer Directory** &rarr; *Mahesh Patil* is automatically registered with phone number, city, and Gold/Diamond VIP status.
   - Go to **Purchases List** &rarr; The invoice is recorded with full breakdown, product details, and GST.
   - Click **"Bill"** on the invoice &rarr; Preview and print the official Karajgikar Jewellers Tax Invoice!

---

## 🏢 Part 2: Connecting with Actual Tally Prime in the Showroom

Follow these 2 simple steps to enable Tally Prime to communicate with our CRM:

### Step 1: Enable Tally Prime's Built-in HTTP / ODBC Server (1-time setup in Tally)
1. Open **Tally Prime** on the billing computer.
2. Press **F1 (Help)** &rarr; **Settings** &rarr; **Connectivity** (or press **F12: Configure** &rarr; **Advanced Configuration**).
3. Set the following options:
   - **TallyPrime acts as**: `Both` (or `Server`)
   - **Enable ODBC**: `Yes`
   - **Port**: `9000`
4. Press **Ctrl+A** to save.
5. Restart Tally Prime once.

---

### Step 2: Run the Sync Agent on the Billing PC
1. Keep `node tally-bridge/tally_sync_agent.js` running in the background (or configure it to run on Windows startup).
2. Whenever staff saves a Sales Voucher (**Ctrl+A**) or prints an invoice (**Ctrl+P**) in Tally Prime, the sync agent automatically extracts the bill and updates the CRM in real-time.

---

## 🛠️ Summary of Available npm Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the CRM web application on `http://localhost:5173` |
| `npm run tally:agent` | Starts the local Tally Prime background sync daemon on port `54321` |
| `npm run tally:simulate` | Simulates a live Tally jewellery bill to test the automated sync flow |
| `npm run build` | Builds the production bundle |
