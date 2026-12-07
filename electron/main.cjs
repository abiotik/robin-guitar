const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');

// One window, local files only. Links to the web open in the default browser.
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 860,
    minWidth: 360,
    minHeight: 500,
    title: 'Robin Guitar',
    backgroundColor: '#f1f2f4',
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); if (/^https?:\/\//.test(url)) shell.openExternal(url); }
  });
  // Only the microphone (tuner and note checks) and keeping the screen on
  // during practice (src/keepAwake.js) may be requested.
  win.webContents.session.setPermissionRequestHandler((_wc, permission, cb, details) => {
    if (permission === 'screen-wake-lock') { cb(true); return; }
    cb(permission === 'media' && (details.mediaTypes || []).every((t) => t === 'audio'));
  });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
  ]));
  createWindow();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
