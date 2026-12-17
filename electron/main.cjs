/**
 * ==========================================================================
 * KARAJGIKAR JEWELLERS CRM - ELECTRON MAIN PROCESS (main.cjs)
 * 
 * Production Desktop Executable Engine
 * - Single-Instance Enforcement: Re-launching brings background app to front
 * - Auto-spawns / connects to internal Tally sync server on port 5173 / 54321
 * - Minimizes to system tray with live Tally status
 * - 100% Offline operation, zero cloud dependencies
 * ==========================================================================
 */

const electron = require('electron');
const app = electron.app || electron.default?.app;
const BrowserWindow = electron.BrowserWindow || electron.default?.BrowserWindow;
const Tray = electron.Tray || electron.default?.Tray;
const Menu = electron.Menu || electron.default?.Menu;
const ipcMain = electron.ipcMain || electron.default?.ipcMain;
const shell = electron.shell || electron.default?.shell;
const Notification = electron.Notification || electron.default?.Notification;

const path = require('path');
const fs = require('fs');
const http = require('http');
const { pathToFileURL } = require('url');

let mainWindow = null;
let tray = null;
let isQuitting = false;

// Setup persistent logging
const logDir = process.env.APPDATA
  ? path.join(process.env.APPDATA, 'karajgikar-jewellers-crm')
  : __dirname;
try { if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true }); } catch (e) { }
const logFile = path.join(logDir, 'electron_debug.log');

function log(...args) {
  const msg = `[${new Date().toISOString()}] ${args.join(' ')}\n`;
  console.log(...args);
  try { fs.appendFileSync(logFile, msg, 'utf8'); } catch (e) { }
}

log('[ELECTRON] App initializing...');

// 1. ENFORCE SINGLE INSTANCE LOCK
// If another instance of the CRM is already running in the background,
// restore it, bring to front, and refresh data instead of launching a duplicate.
const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  log('[ELECTRON] Another instance is already running. Quitting duplicate...');
  app.quit();
  process.exit(0);
}

app.on('second-instance', (event, commandLine, workingDirectory) => {
  log('[ELECTRON] Second instance detected. Restoring background window & refreshing data...');
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (!mainWindow.isVisible()) mainWindow.show();
    mainWindow.focus();

    // Temporarily bring to front
    mainWindow.setAlwaysOnTop(true);
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setAlwaysOnTop(false);
      }
    }, 200);

    // Tell renderer process to immediately refresh all customer and purchase data
    mainWindow.webContents.send('app:refresh-data');
  }
});

// Helper to check if internal server on port 5173 is already running (and matches current version)
function checkServerHealth(port = 5173) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/status`, { timeout: 1200 }, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) return resolve({ alive: false });
        try {
          const data = JSON.parse(body || '{}');
          return resolve({ alive: true, serverVersion: data.serverVersion || '' });
        } catch (e) {
          return resolve({ alive: true, serverVersion: '' });
        }
      });
    });
    req.on('error', () => resolve({ alive: false }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ alive: false });
    });
  });
}

function shutdownLegacyServer(port = 5173) {
  return new Promise((resolve) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: '/api/shutdown',
      method: 'POST',
      timeout: 1000
    }, () => resolve(true));
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.end();
  });
}

// Start embedded server if not already running (or upgrade legacy server lacking current version)
async function ensureServerRunning() {
  const EXPECTED_SERVER_VERSION = '2.7.0';
  const health = await checkServerHealth(5173);
  if (health.alive && health.serverVersion === EXPECTED_SERVER_VERSION) {
    log(`[ELECTRON] Local CRM server v${health.serverVersion} is already active on port 5173.`);
    return;
  }

  if (health.alive && health.serverVersion !== EXPECTED_SERVER_VERSION) {
    log(`[ELECTRON] Detected older CRM server (v${health.serverVersion || 'legacy'}) on port 5173. Stopping it for upgrade...`);
    await shutdownLegacyServer(5173);
    await new Promise((r) => setTimeout(r, 400));
  }

  log('[ELECTRON] Starting embedded standalone CRM server...');
  try {
    const serverPath = path.join(__dirname, '../server.js');
    process.env.PORT = '5173';
    // Dynamically import ES Module server inside CommonJS Electron process
    await import(pathToFileURL(serverPath).href);
    log('[ELECTRON] Standalone server started successfully.');
  } catch (err) {
    log('[ELECTRON] Failed to start server in-process:', err.stack || err.message);
  }

  // Poll until ready (max 10 seconds)
  for (let i = 0; i < 20; i++) {
    const check = await checkServerHealth(5173);
    if (check.alive) {
      log(`[ELECTRON] Verified server alive on port 5173 after ${i * 500}ms.`);
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  log('[ELECTRON] Warning: Server health check timed out.');
}

function createMainWindow() {
  const iconPath = path.join(__dirname, '../build/icon.ico');
  const pngIconPath = path.join(__dirname, '../build/icon.png');
  const appIcon = process.platform === 'win32' ? iconPath : pngIconPath;

  mainWindow = new BrowserWindow({
    title: 'Karajgikar Jewellers CRM - Solapur (ESTD. 1958)',
    width: 1400,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#121212',
    icon: appIcon,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false // allow local connections to Tally on port 9000
    }
  });

  // Remove standard default browser menu for clean native look
  Menu.setApplicationMenu(null);

  // Dual Loading Mechanism: Try local server first, fallback to local dist/index.html
  const localDistIndex = path.join(__dirname, '../dist/index.html');
  const serverUrl = 'http://localhost:5173';

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    log(`[ELECTRON] Page failed to load ${validatedURL}: ${errorDescription} (${errorCode}). Falling back to local bundle...`);
    if (fs.existsSync(localDistIndex) && !String(validatedURL).startsWith('file:')) {
      mainWindow.loadFile(localDistIndex);
    }
  });

  mainWindow.webContents.on('did-finish-load', () => {
    log('[ELECTRON] Page loaded successfully. Displaying showroom window...');
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.loadURL(serverUrl).catch((err) => {
    log('[ELECTRON] loadURL error, falling back to local file:', err.message);
    if (fs.existsSync(localDistIndex)) {
      mainWindow.loadFile(localDistIndex);
    }
  });

  // Intercept close button: Minimize to system tray so background Tally sync is never interrupted
  mainWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      mainWindow.hide();
      if (tray && process.platform === 'win32') {
        tray.displayBalloon?.({
          title: 'Karajgikar Jewellers CRM',
          content: 'App is running in the background and syncing live with Tally Prime.',
          iconType: 'info'
        });
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Open external links (like WhatsApp Web) in default system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://wa.me') || url.startsWith('http://wa.me') || url.startsWith('https://api.whatsapp.com')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });
}

function createSystemTray() {
  const iconPath = path.join(__dirname, '../build/icon.ico');
  const pngIconPath = path.join(__dirname, '../build/icon.png');
  const trayIcon = process.platform === 'win32' ? iconPath : pngIconPath;

  try {
    tray = new Tray(trayIcon);
  } catch (e) {
    console.warn('[ELECTRON] Tray icon error, fallbacking to png:', e.message);
    try {
      tray = new Tray(pngIconPath);
    } catch (e2) {
      console.warn('[ELECTRON] Tray initialization skipped.');
      return;
    }
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '💎 Karajgikar Jewellers CRM',
      enabled: false
    },
    { type: 'separator' },
    {
      label: '✨ Open CRM Console',
      click: () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.show();
          mainWindow.focus();
          mainWindow.webContents.send('app:refresh-data');
        }
      }
    },
    {
      label: '⚡ Sync Tally Prime Now',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('app:refresh-data');
        }
        const req = http.request({ hostname: '127.0.0.1', port: 5173, path: '/sync-now', method: 'POST', headers: { 'Content-Type': 'application/json' } }, () => { });
        req.on('error', () => { });
        req.end(JSON.stringify({ incremental: true }));
      }
    },
    { type: 'separator' },
    {
      label: '🚪 Exit Application',
      click: () => {
        app.isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setToolTip('Karajgikar Jewellers CRM - Tally Live (ESTD. 1958)');
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.send('app:refresh-data');
      }
    }
  });

  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send('app:refresh-data');
    }
  });
}

// IPC Handlers
ipcMain.on('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window:maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
});

ipcMain.on('window:close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('app:version', () => app.getVersion());

// APP LIFECYCLE
app.whenReady().then(async () => {
  // Ensure background sync starts automatically with Windows on boot
  try {
    app.setLoginItemSettings({
      openAtLogin: true,
      openAsHidden: true
    });
  } catch (e) {
    log('[ELECTRON] Auto-start configuration skipped:', e.message);
  }

  await ensureServerRunning();
  createMainWindow();
  createSystemTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    } else if (mainWindow) {
      mainWindow.show();
    }
  });
});

app.on('before-quit', () => {
  app.isQuitting = true;
});

app.on('window-all-closed', () => {
  // On Windows, keep app running in tray so Tally syncing continues unless user explicitly quits
  if (app.isQuitting) {
    app.quit();
  }
});

