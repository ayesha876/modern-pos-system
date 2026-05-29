'use strict';

const { app, BrowserWindow, dialog, Menu, shell, ipcMain } = require('electron');
const path = require('path');
const os = require('os');
const { spawn, execFileSync } = require('child_process');
const http = require('http');
const fs = require('fs');

let mainWindow = null;
let serverProcess = null;
const PORT = 5000;
const isDev = !app.isPackaged;

// Find node.exe to run the backend.
// In production the installer bundles node.exe into resources/.
// In development (or as a fallback) we locate the system node via PATH.
function getNodeExecutable() {
  const IS_WIN = process.platform === 'win32';

  if (!isDev) {
    const bundled = path.join(process.resourcesPath, 'node.exe');
    if (fs.existsSync(bundled)) {
      console.log('[main] Using bundled node:', bundled);
      return bundled;
    }
  }

  try {
    const result = execFileSync(
      IS_WIN ? 'where' : 'which',
      ['node'],
      { encoding: 'utf8', timeout: 3000 }
    ).trim().split(/\r?\n/)[0].trim();
    if (result) {
      console.log('[main] Using system node:', result);
      return result;
    }
  } catch (e) {
    console.warn('[main] Could not locate node via where/which:', e.message);
  }

  // Hard fallbacks for Windows
  for (const f of [
    'C:\\Program Files\\nodejs\\node.exe',
    'C:\\Program Files (x86)\\nodejs\\node.exe',
  ]) {
    if (fs.existsSync(f)) {
      console.log('[main] Using fallback node:', f);
      return f;
    }
  }

  return IS_WIN ? 'node.exe' : 'node';
}

// ─── Path helpers ─────────────────────────────────────────────────────────────

function appRoot() {
  // dev: …/pos-system/   |   packaged: …/resources/app/
  return isDev
    ? path.join(__dirname, '..')
    : path.join(process.resourcesPath, 'app');
}

function dbPath() {
  return path.join(app.getPath('userData'), 'pos.db');
}

// ─── First-run: copy seed database ────────────────────────────────────────────

function initDatabase() {
  const db = dbPath();
  if (fs.existsSync(db)) return;

  const templatePath = isDev
    ? path.join(__dirname, 'seed.db')
    : path.join(process.resourcesPath, 'seed.db');

  if (fs.existsSync(templatePath)) {
    fs.mkdirSync(path.dirname(db), { recursive: true });
    fs.copyFileSync(templatePath, db);
    console.log('[main] Database initialised →', db);
  } else {
    console.warn('[main] seed.db not found — server will create a fresh database');
  }
}

// ─── Start Express backend ────────────────────────────────────────────────────

function startBackend() {
  const root = appRoot();
  const serverJs = path.join(root, 'backend', 'dist', 'server.js');
  const backendDir = path.join(root, 'backend');
  const frontendDist = path.join(root, 'frontend', 'dist');
  const userData = app.getPath('userData');

  if (!fs.existsSync(serverJs)) {
    throw new Error(
      `Backend not compiled.\n\nRun:  cd backend && npm run build\n\nExpected: ${serverJs}`
    );
  }

  const env = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(PORT),
    DATABASE_URL: `file:${dbPath()}`,
    FRONTEND_URL: `http://localhost:${PORT}`,
    FRONTEND_DIST: frontendDist,
    LOG_DIR: path.join(userData, 'logs'),
    JWT_ACCESS_SECRET: 'K7mPxQzR3nVwYsUhJdFgCbEiAlTkNoMqWeLrHvBuDpXjZ2cS5t8G4f1y9O6aI0w',
    JWT_REFRESH_SECRET: 'p2LwRdMxKnHjZbVqFsYiUoNtEcPrAgWmByXlOeGkDhJz3S7C4T8v5I0Q6u1f9aR',
    BCRYPT_ROUNDS: '12',
    RATE_LIMIT_WINDOW: '15',
    RATE_LIMIT_MAX: '500',
    AUTH_RATE_LIMIT_MAX: '50',
  };

  const nodeExe = getNodeExecutable();
  console.log('[main] Launching backend with node:', nodeExe);
  serverProcess = spawn(nodeExe, [serverJs], {
    env,
    cwd: backendDir,
    stdio: 'inherit',
    windowsHide: true,
  });

  serverProcess.on('error', (err) => console.error('[server] spawn error:', err));
  serverProcess.on('exit', (code, signal) => {
    console.log(`[server] exited — code=${code} signal=${signal}`);
    if (code !== 0 && mainWindow) {
      dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'Server Stopped',
        message: 'The POS server stopped unexpectedly. Please restart the application.',
      });
    }
  });
}

// ─── Wait for Express to accept connections ────────────────────────────────────

function waitForServer(timeoutMs = 60000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      const req = http.get(`http://localhost:${PORT}/health`, (res) => {
        if (res.statusCode === 200) return resolve();
        setTimeout(probe, 500);
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          return reject(new Error('POS server did not start within 60 seconds.'));
        }
        setTimeout(probe, 500);
      });
      req.setTimeout(1000, () => { req.destroy(); setTimeout(probe, 500); });
    };
    probe();
  });
}

// ─── Browser window ───────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Al-Barkat POS',
    autoHideMenuBar: true,
    backgroundColor: '#1e293b',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
    },
    show: false,
  });

  // Show loading screen immediately — client sees something right away
  mainWindow.loadFile(path.join(__dirname, 'loading.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://localhost')) return { action: 'allow' };
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Intercept Ctrl+P on the main window so it routes through our custom
  // receipt preview instead of Electron's blank print-preview dialog.
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if ((input.control || input.meta) && input.key.toLowerCase() === 'p') {
      event.preventDefault();
      mainWindow.webContents.executeJavaScript(
        `window.dispatchEvent(new CustomEvent('pos:print-request'))`
      ).catch(() => {});
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

// ─── App lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  try {
    // Minimal app menu: hidden via autoHideMenuBar but keyboard shortcuts
    // (Ctrl+C/V/X/A/Z) still work because the Edit submenu is registered.
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      {
        label: 'Edit',
        submenu: [
          { role: 'undo' },
          { role: 'redo' },
          { type: 'separator' },
          { role: 'cut' },
          { role: 'copy' },
          { role: 'paste' },
          { role: 'selectAll' },
        ],
      },
    ]));

    // Right-click context menu with Cut/Copy/Paste for every web content
    app.on('web-contents-created', (_, wc) => {
      wc.on('context-menu', (__, params) => {
        const menu = Menu.buildFromTemplate([
          { role: 'cut',       enabled: params.editFlags.canCut },
          { role: 'copy',      enabled: params.editFlags.canCopy },
          { role: 'paste',     enabled: params.editFlags.canPaste },
          { type: 'separator' },
          { role: 'selectAll' },
        ]);
        menu.popup();
      });
    });

    // Print receipt: open a visible preview window. The Print button sets
    // document.title = '__PRINT__' as an IPC signal; main process intercepts
    // it and calls webContents.print({ silent: true }) directly — this bypasses
    // Electron's broken print-preview dialog entirely.
    ipcMain.handle('print-receipt', (event, receiptHtml) => new Promise((resolve) => {
      const tempPath = path.join(os.tmpdir(), `pos-receipt-${Date.now()}.html`);

      const previewPage = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Receipt Preview</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{background:#374151;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;min-height:100vh;display:flex;flex-direction:column;align-items:center}
    .toolbar{width:100%;background:#1f2937;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:100;box-shadow:0 2px 8px rgba(0,0,0,.3)}
    .toolbar-title{color:#f9fafb;font-size:15px;font-weight:600}
    .btn-print{background:#2563eb;color:#fff;border:none;padding:9px 24px;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer}
    .btn-print:hover:not(:disabled){background:#1d4ed8}
    .btn-print:disabled{background:#6b7280;cursor:not-allowed}
    .btn-close{background:transparent;color:#9ca3af;border:1px solid #4b5563;padding:8px 18px;border-radius:6px;font-size:14px;cursor:pointer;margin-left:10px}
    .btn-close:hover{background:#374151;color:#f9fafb}
    .paper-wrap{padding:24px 20px 60px;display:flex;justify-content:center;width:100%}
    .paper{background:#fff;width:80mm;padding:4mm 3mm 8mm;box-shadow:0 4px 24px rgba(0,0,0,.4);border-radius:2px}
  </style>
</head>
<body>
  <div class="toolbar">
    <span class="toolbar-title">Receipt Preview</span>
    <div>
      <button class="btn-print" id="pBtn" onclick="doPrint()">Print</button>
      <button class="btn-close" onclick="window.close()">Close</button>
    </div>
  </div>
  <div class="paper-wrap">
    <div class="paper">${receiptHtml}</div>
  </div>
  <script>
    function doPrint(){
      var b=document.getElementById('pBtn');
      b.disabled=true; b.textContent='Printing…';
      // Signal main process via title change — avoids window.print()
      // which triggers Electron's broken print dialog
      document.title='__PRINT__';
    }
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'){window.close();}
      // Ctrl+P is intercepted by before-input-event in main process
    });
  </script>
</body>
</html>`;

      try {
        fs.writeFileSync(tempPath, previewPage, 'utf8');
      } catch (err) {
        resolve({ success: false, reason: err.message });
        return;
      }

      const previewWin = new BrowserWindow({
        width: 520,
        height: 750,
        title: 'Receipt Preview',
        parent: mainWindow,
        modal: false,
        show: false,
        center: true,
        resizable: true,
        minimizable: false,
        autoHideMenuBar: true,
        backgroundColor: '#374151',
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          webSecurity: false,
        },
      });

      const silentPrint = () => {
        previewWin.webContents.print(
          { silent: true, printBackground: true, color: false },
          (success) => {
            if (!previewWin.isDestroyed()) {
              previewWin.webContents.executeJavaScript(
                `document.getElementById('pBtn').disabled=false;` +
                `document.getElementById('pBtn').textContent='${success ? 'Print' : 'Retry'}';` +
                `document.title='Receipt Preview';`
              ).catch(() => {});
            }
          }
        );
      };

      // Intercept Ctrl+P so it silently prints instead of opening Electron dialog
      previewWin.webContents.on('before-input-event', (evt, input) => {
        if ((input.control || input.meta) && input.key.toLowerCase() === 'p') {
          evt.preventDefault();
          silentPrint();
        }
      });

      // Intercept the __PRINT__ title-change signal from the Print button
      previewWin.webContents.on('page-title-updated', (evt, title) => {
        if (title === '__PRINT__') {
          evt.preventDefault(); // keep window title bar as "Receipt Preview"
          silentPrint();
        }
      });

      previewWin.loadFile(tempPath);
      previewWin.once('ready-to-show', () => { previewWin.show(); previewWin.focus(); });
      previewWin.on('closed', () => {
        try { fs.unlinkSync(tempPath); } catch (_) {}
        resolve({ success: true });
      });

      // Auto-close after 10 minutes
      setTimeout(() => {
        if (!previewWin.isDestroyed()) previewWin.close();
      }, 600000);
    }));

    // Show window with loading screen immediately — no blank wait
    createWindow();

    initDatabase();
    startBackend();
    await waitForServer();

    // Backend is ready — swap loading screen for the actual app
    mainWindow.loadURL(`http://localhost:${PORT}`);
  } catch (err) {
    dialog.showErrorBox('Al-Barkat POS — Startup Error', String(err));
    app.quit();
  }
});

app.on('window-all-closed', () => {
  killServer();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', killServer);

function killServer() {
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    serverProcess = null;
  }
}
