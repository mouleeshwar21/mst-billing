import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import net from 'net';
import http from 'http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow = null;
let serverProcess = null;

function findAvailablePort(startPort = 3000) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        resolve(findAvailablePort(startPort + 1));
      } else {
        reject(err);
      }
    });
    server.listen(startPort, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : startPort;
      server.close(() => resolve(port));
    });
  });
}

function waitForServerReady(url, timeoutMs = 30000) {
  const startTime = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http
        .get(url, (res) => {
          if (res.statusCode === 200) {
            resolve(true);
          } else {
            retry();
          }
        })
        .on('error', () => retry());
    };

    const retry = () => {
      if (Date.now() - startTime >= timeoutMs) {
        reject(new Error('Timed out waiting for Express server /api/health'));
      } else {
        setTimeout(check, 250);
      }
    };

    check();
  });
}

async function startBackendServer(port) {
  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
  const env = {
    ...process.env,
    PORT: String(port),
    NODE_ENV: isDev ? 'development' : 'production',
  };

  if (isDev) {
    const tsxBin = path.join(__dirname, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');
    serverProcess = spawn(tsxBin, [path.join(__dirname, 'server.ts')], {
      cwd: __dirname,
      env,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
  } else {
    const serverBundle = path.join(__dirname, 'dist', 'server.cjs');
    serverProcess = spawn(process.execPath, [serverBundle], {
      cwd: __dirname,
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
      stdio: 'inherit',
    });
  }

  await waitForServerReady(`http://127.0.0.1:${port}/api/health`);
}

async function createMainWindow() {
  const port = await findAvailablePort(3000);
  await startBackendServer(port);

  const iconPath = app.isPackaged
    ? path.join(__dirname, 'dist', 'pwa-512x512.png')
    : path.join(__dirname, 'public', 'pwa-512x512.png');

  mainWindow = new BrowserWindow({
    title: 'MST Billing',
    icon: iconPath,
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'electron-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.maximize();
  mainWindow.show();
  await mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers for Silent Hardware Printing (80mm Thermal POS & Dot-Matrix)
ipcMain.handle('get-printers', async () => {
  if (!mainWindow) return [];
  try {
    return await mainWindow.webContents.getPrintersAsync();
  } catch (err) {
    console.error('Failed to list printers:', err);
    return [];
  }
});

ipcMain.handle('print-receipt-silent', async (_event, options = {}) => {
  if (!mainWindow) return { success: false, error: 'No active window' };
  const { deviceName = '', pageSize = '80mm', copies = 1 } = options;

  return new Promise((resolve) => {
    const printConfig = {
      silent: true,
      printBackground: true,
      deviceName: deviceName || undefined,
      copies: Number(copies) || 1,
      margins: {
        marginType: 'none',
      },
      pageSize:
        pageSize === '80mm'
          ? { width: 80000, height: 297000 } // microns for 80mm thermal roll
          : pageSize === 'dot-matrix'
          ? { width: 215900, height: 139700 } // half-sheet tractor-feed continuous
          : 'A4',
    };

    mainWindow.webContents.print(printConfig, (success, failureReason) => {
      resolve({ success, error: failureReason || null });
    });
  });
});

app.whenReady().then(createMainWindow);

app.on('window-all-closed', () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
});
