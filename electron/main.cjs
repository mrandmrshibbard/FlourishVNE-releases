const { app, BrowserWindow, Menu, ipcMain, dialog, shell, protocol, net, session } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');

protocol.registerSchemesAsPrivileged([
  { scheme: 'flourish-asset', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);
const os = require('os');
const { spawn, spawnSync } = require('child_process');
const crypto = require('crypto');
const androidToolchain = require('./androidToolchain.cjs');
const assetRange = require('./assetRange.cjs');
const contextMenu = require('./contextMenu.cjs');
const toolPacks = require('./toolchainPacks.cjs');
const toolDownloads = require('./toolchainDownload.cjs');
const steamSupport = require('./steamSupport.cjs');
const { BuildJobs, publishBuild, safeTitle, existingSigningKey, ensureSigningKey } = require('./buildSafety.cjs');
const { androidFolders, isPlainFolder, bringAndroidTools } = require('./plainFolders.cjs');
const signingKey = require('./signingKey.cjs');
const { copyTree, removeTree } = require('./physicalFiles.cjs');
const buildInputs = require('./buildInputs.cjs');
const navigation = require('./navigationPolicy.cjs');
const { isProjectFilePath } = require('./projectFiles.cjs');
const { createCloseWatch, createUpdateInstall } = require('./closing.cjs');
const { createMenuCommands } = require('./menuCommands.cjs');
let currentProjectFile = null;
const sameFile = (a, b) => process.platform === 'win32' ? path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase() : path.resolve(a) === path.resolve(b);
const isCurrentProjectFile = filePath => !!currentProjectFile && typeof filePath === 'string' && sameFile(filePath, currentProjectFile);
const setCurrentProjectFile = filePath => { currentProjectFile = isProjectFilePath(filePath) ? filePath : null; };
const buildJobs = new BuildJobs();
const packStore = () => path.join(app.getPath('userData'), 'native-tool-packs');
const suppliedPackRoots = () => [path.join(process.resourcesPath || __dirname, 'offline-toolchains'), path.join(__dirname, '..', 'offline-toolchains')];
const androidPlaces = () => androidFolders({ store: packStore(), temp: os.tmpdir(), owner: app.getPath('userData') });
const storeOf = kind => kind === 'android' ? androidPlaces().store : packStore();
const findLocalTools = async (kind, signal) => {
  const store = storeOf(kind);
  if (kind === 'android') await bringAndroidTools(packStore(), store);
  return toolPacks.locatePack(store, suppliedPackRoots(), kind, { signal });
};

const isRunningUnderSteam = !!(process.env.SteamAppId || process.env.SteamGameId);
if (isRunningUnderSteam) {
  console.log('[startup] Detected Steam environment — GitHub auto-updater disabled. Updates will be handled by Steam.');
}

function writeGameFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  if (content instanceof Buffer) {
    fs.writeFileSync(filePath, content);
  } else if (content instanceof ArrayBuffer) {
    fs.writeFileSync(filePath, Buffer.from(content));
  } else if (ArrayBuffer.isView(content)) {
    fs.writeFileSync(filePath, Buffer.from(content.buffer, content.byteOffset, content.byteLength));
  } else if (content && typeof content === 'object' && content.type === 'Buffer' && Array.isArray(content.data)) {
    fs.writeFileSync(filePath, Buffer.from(content.data));
  } else {
    fs.writeFileSync(filePath, content, 'utf8');
  }
}

async function copyStoredBuildFiles(root, stored, signal) {
  for (const { name, source } of stored) {
    toolPacks.checkCancelled(signal);
    const dest = toolPacks.safePath(root, name);
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    await fs.promises.copyFile(source, dest);
  }
}

function pickBuiltArtifact(files, platform) {
  if (platform === 'win') {
    const setup = files.find((f) => /setup/i.test(f) && f.toLowerCase().endsWith('.exe'));
    if (setup) return { name: setup, isDir: false };
    const exe = files.find((f) => f.toLowerCase().endsWith('.exe'));
    if (exe) return { name: exe, isDir: false };
    const unpacked = files.find((f) => f.includes('win-unpacked'));
    if (unpacked) return { name: unpacked, isDir: true };
  } else if (platform === 'mac') {
    const dmg = files.find((f) => f.toLowerCase().endsWith('.dmg'));
    if (dmg) return { name: dmg, isDir: false };
    const appBundle = files.find((f) => f.endsWith('.app'));
    if (appBundle) return { name: appBundle, isDir: true };
  } else {
    const appImage = files.find((f) => f.endsWith('.AppImage'));
    if (appImage) return { name: appImage, isDir: false };
    const deb = files.find((f) => f.endsWith('.deb'));
    if (deb) return { name: deb, isDir: false };
    const unpacked = files.find((f) => f.includes('linux-unpacked'));
    if (unpacked) return { name: unpacked, isDir: true };
  }
  return { name: null, isDir: false };
}

const activeBuildProcs = new Set();

function killProcessTree(proc, sync) {
  if (!proc || proc.killed || proc.exitCode !== null) return;
  try {
    if (process.platform === 'win32' && proc.pid) {
      const args = ['/pid', String(proc.pid), '/T', '/F'];
      if (sync) spawnSync('taskkill', args, { windowsHide: true });
      else spawn('taskkill', args, { windowsHide: true });
    } else {
      proc.kill('SIGKILL');
    }
  } catch {  }
}

function killAllBuilds(sync) {
  for (const proc of activeBuildProcs) killProcessTree(proc, sync);
  activeBuildProcs.clear();
}

function spawnWithProgress(command, args, options, onLine, input) {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, { ...options, windowsHide: true });
    activeBuildProcs.add(proc);
    if (input != null && proc.stdin) { proc.stdin.on('error', () => {}); proc.stdin.end(input); }
    const done = () => activeBuildProcs.delete(proc);
    let tail = '';
    const handle = (buf) => {
      const text = buf.toString();
      tail = (tail + text).slice(-4000);
      text.split(/\r?\n/).forEach((line) => { if (line.trim()) onLine(line.trim()); });
    };
    if (proc.stdout) proc.stdout.on('data', handle);
    if (proc.stderr) proc.stderr.on('data', handle);
    proc.on('error', (err) => { done(); reject(err); });
    proc.on('close', (code) => {
      done();
      if (code === 0) resolve();
      else reject(new Error(path.basename(command) + ' exited with code ' + code + (tail ? '\n' + tail : '')));
    });
  });
}


if (process.platform === 'win32') {
  app.commandLine.appendSwitch('use-angle', 'd3d11');
}
app.commandLine.appendSwitch('enable-features', 'WinDelaySpellcheckServiceInit');
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow;
let splashWindow;
let isHubActive = false;
let isQuitting = false;
let updateDownloaded = false;

function forceCloseMainWindow(why) {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.forceClose) return;
  console.warn(`${why} – force-closing window.`);
  mainWindow.forceClose = true;
  mainWindow.destroy();
}
const closeWatch = createCloseWatch({
  alive: () => mainWindow.webContents.executeJavaScript('1', true),
  saving: () => (isExportInProgress() ? Date.now() - exportLastActivity : null),
  close: forceCloseMainWindow,
});
const menuCommands = createMenuCommands({
  main: () => mainWindow,
  saving: () => (isExportInProgress() ? Date.now() - exportLastActivity : null),
});
function otherWindowWork() {
  return isHubActive && !!projectSessions.frame()?.isDirty && [...managerWindows.values()].some(win => !win.isDestroyed());
}
function askBeforeClosing() {
  try {
    mainWindow.webContents.send('request-save-before-quit');
  } catch {
    forceCloseMainWindow('The editor could not be asked');
    return;
  }
  closeWatch.start();
}
const updateInstall = createUpdateInstall({
  projectOpen: () => (!isHubActive || otherWindowWork()) && !!mainWindow && !mainWindow.isDestroyed(),
  askToLeave: askBeforeClosing,
  install: () => performQuitAndInstall(),
});
let updateCheckRequestedByUser = false;
let pendingOpenFilePath = null;

let autoUpdaterLogFile = null;
let autoUpdaterLogFileError = null;
function getAutoUpdaterLogFile() {
  if (autoUpdaterLogFile) return autoUpdaterLogFile;
  const candidates = [];
  try { candidates.push(path.join(app.getPath('documents'), 'Flourish Visual Novel Engine', 'Logs')); } catch {}
  try { candidates.push(path.join(app.getPath('userData'), 'logs')); } catch {}
  try { candidates.push(path.join(os.tmpdir(), 'flourish-vne-logs')); } catch {}

  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, 'auto-updater.log');
      fs.appendFileSync(file, '');
      autoUpdaterLogFile = file;
      return autoUpdaterLogFile;
    } catch (err) {
      autoUpdaterLogFileError = `${dir}: ${err?.message}`;
    }
  }
  console.error('[auto-updater] Could not create log file in any candidate location. Last error:', autoUpdaterLogFileError);
  return null;
}

function logUpdate(level, message, meta) {
  const ts = new Date().toISOString();
  const prefix = `[auto-updater] [${level.toUpperCase()}]`;
  let metaStr = '';
  if (meta !== undefined) {
    try {
      metaStr = ' ' + (typeof meta === 'string' ? meta : JSON.stringify(meta));
    } catch {
      metaStr = ' [meta unserializable]';
    }
  }
  const line = `${ts} ${prefix} ${message}${metaStr}`;

  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);

  try {
    const file = getAutoUpdaterLogFile();
    if (file) {
      fs.appendFileSync(file, line + '\n');
    }
  } catch (err) {
    console.error('[auto-updater] Logger threw while writing to file:', err?.message);
  }
}

(() => {
  const file = getAutoUpdaterLogFile();
  try {
    if (file) {
      const banner =
        '\n' +
        '════════════════════════════════════════════════════════════════════\n' +
        ` Flourish Visual Novel Engine auto-updater log — process started ${new Date().toISOString()}\n` +
        ` PID: ${process.pid}   Platform: ${process.platform}   Electron: ${process.versions.electron}\n` +
        ` Log file: ${file}\n` +
        '════════════════════════════════════════════════════════════════════\n';
      fs.appendFileSync(file, banner);
      console.log(banner.trim());
    } else {
      console.error('[auto-updater] WARNING: log file could not be created. Last error:', autoUpdaterLogFileError);
    }
  } catch (err) {
    console.error('[auto-updater] Failed to write startup banner:', err?.message);
  }
})();

const userFolders = require('./userFolders.cjs').userFolders(name => app.getPath(name));
const flourishDocsRoot = userFolders.root;
const defaultProjectsDir = userFolders.projects;
const defaultBuildsWebDir = userFolders.buildsWeb;
const defaultBuildsDesktopDir = userFolders.buildsDesktop;
const defaultBuildsAndroidDir = userFolders.buildsAndroid;

const androidToolchainRoot = path.join(app.getPath('userData'), 'android-toolchain');

const projectAssetsRoot = path.join(app.getPath('userData'), 'projectAssets');
const { storeSegment } = require('./storeIds.cjs');
function projectAssetDir(projectId) { return path.join(projectAssetsRoot, storeSegment(projectId)); }

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 300,
    frame: false,
    transparent: false,
    backgroundColor: '#1a102c',
    resizable: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    show: true,
    center: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });

  splashWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<!DOCTYPE html>
<html><head><style>
  body { margin:0; display:flex; flex-direction:column; align-items:center;
         justify-content:center; height:100vh; background:#1a102c;
         font-family:'Segoe UI',sans-serif; color:#fff; overflow:hidden; }
  .brand { font-size:2.2rem; font-weight:700; margin-bottom:1.4rem; text-align:center;
           padding:0 1rem;
           background:linear-gradient(135deg,#ff00a5,#8a2be2,#00f2ea);
           -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
  .bar-wrap { width:200px; height:4px; border-radius:4px;
              background:rgba(255,255,255,0.1); overflow:hidden; margin-bottom:0.8rem; }
  .bar { height:100%; width:30%; border-radius:4px;
         background:linear-gradient(90deg,#ff00a5,#8a2be2);
         animation:loading 1.2s ease-in-out infinite alternate; }
  @keyframes loading { from{width:20%;margin-left:0} to{width:50%;margin-left:50%} }
  p { margin:0; font-size:0.8rem; opacity:0.5; }
</style></head><body>
  <div class="brand">Flourish Visual Novel Engine</div>
  <div class="bar-wrap"><div class="bar"></div></div>
  <p>Loading editor...</p>
</body></html>`));
}

const APP_INDEX = path.join(__dirname, '../dist/index.html');

function hardenWebContents(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    if (navigation.isExternalLink(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  contents.on('will-navigate', (event, url) => {
    if (navigation.isAppPage(url, APP_INDEX)) return;
    event.preventDefault();
    if (navigation.isExternalLink(url)) shell.openExternal(url).catch(() => {});
  });
}

async function openDocsPage(file, title) {
  const docsDir = app.isPackaged
    ? path.join(process.resourcesPath, 'docs')
    : path.join(__dirname, '../docs');
  const pagePath = path.join(docsDir, file);
  try {
    if (!fs.existsSync(pagePath)) {
      throw new Error(`Documentation file not found at:\n${pagePath}`);
    }
    const err = await shell.openPath(pagePath);
    if (err) throw new Error(err);
  } catch (e) {
    dialog.showMessageBox(mainWindow, {
      type: 'error',
      title,
      message: 'Could not open the documentation.',
      detail: (e && e.message) ? e.message : String(e),
      buttons: ['OK']
    });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 460,
    minHeight: 380,
    icon: path.join(__dirname, '../public/Flourish.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      backgroundThrottling: false,
      preload: path.join(__dirname, 'preload.cjs')
    },
    backgroundColor: '#1a102c',
    title: 'Flourish Visual Novel Engine',
    show: false,
  });

  mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
  });

  mainWindow.webContents.once('did-finish-load', () => {
    if (pendingOpenFilePath) {
      mainWindow.webContents.send('open-file', pendingOpenFilePath);
      pendingOpenFilePath = null;
    }
  });

  mainWindow.on('focus', () => {
    try { mainWindow.webContents.invalidate(); } catch {}
  });
  mainWindow.on('restore', () => {
    try { mainWindow.webContents.invalidate(); } catch {}
  });

  mainWindow.on('unresponsive', async () => {
    try {
      const result = await dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'Flourish is not responding',
        message: 'The editor has become unresponsive. Reload the window?',
        buttons: ['Reload', 'Quit'],
        defaultId: 0,
        cancelId: 1,
      });
      if (result.response === 0) mainWindow.reload();
      else app.quit();
    } catch {
      app.quit();
    }
  });

  const releaseAbandonedExport = (why) => {
    if (!isExportInProgress()) return;
    console.warn(`Renderer went away mid-save (${why}) — releasing the abandoned export stream.`);
    const temp = exportTempPath;
    try { exportStream.destroy(); } catch {}
    clearExportState();
    try { if (temp) fs.rmSync(temp, { force: true }); } catch {}
  };
  mainWindow.webContents.on('did-start-navigation', (_e, _url, _isInPlace, isMainFrame) => {
    if (isMainFrame) releaseAbandonedExport('reload/navigation');
  });
  mainWindow.webContents.on('destroyed', () => releaseAbandonedExport('webContents destroyed'));

  mainWindow.webContents.on('render-process-gone', async (_event, details) => {
    releaseAbandonedExport(`render process gone: ${details?.reason || 'unknown'}`);
    try {
      const result = await dialog.showMessageBox(mainWindow, {
        type: 'error',
        title: 'Renderer crashed',
        message: `The editor window crashed (${details?.reason || 'unknown reason'}).`,
        detail: 'You can reload the window, or quit the app.',
        buttons: ['Reload', 'Quit'],
        defaultId: 0,
        cancelId: 1,
      });
      if (result.response === 0) mainWindow.reload();
      else app.quit();
    } catch {
      app.quit();
    }
  });

  hardenWebContents(mainWindow.webContents);

  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Project',
          accelerator: 'CmdOrCtrl+N',
          click: () => menuCommands.newProject()
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
        { label: 'Redo', accelerator: 'Shift+CmdOrCtrl+Z', role: 'redo' },
        { type: 'separator' },
        { label: 'Cut', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: 'Copy', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: 'Paste', accelerator: 'CmdOrCtrl+V', role: 'paste' },
        { label: 'Select All', accelerator: 'CmdOrCtrl+A', role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: (_item, win) => menuCommands.reload(win) },
        { label: 'Force Reload', accelerator: 'CmdOrCtrl+Shift+R', click: (_item, win) => menuCommands.reload(win, true) },
        { label: 'Toggle Developer Tools', accelerator: 'F12', role: 'toggleDevTools' },
        { type: 'separator' },
        { label: 'Actual Size', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' },
        { label: 'Zoom In', accelerator: 'CmdOrCtrl+Plus', role: 'zoomIn' },
        { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
        { type: 'separator' },
        { label: 'Toggle Full Screen', accelerator: 'F11', role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Documentation',
          click: () => openDocsPage('index.html', 'Documentation')
        },
        {
          label: 'License && Selling Your Game',
          click: () => openDocsPage('license.html', 'License')
        },
        { type: 'separator' },
        {
          label: 'Open Auto-Updater Log',
          click: async () => {
            const file = getAutoUpdaterLogFile();
            if (file) {
              shell.showItemInFolder(file);
            } else {
              dialog.showMessageBox(mainWindow, {
                type: 'error',
                title: 'Auto-Updater Log',
                message: 'Log file is not available.',
                detail: autoUpdaterLogFileError || 'Could not create a log file in any candidate location.',
                buttons: ['OK']
              });
            }
          }
        },
        {
          label: 'Open Logs Folder',
          click: async () => {
            const file = getAutoUpdaterLogFile();
            const dir = file ? path.dirname(file) : null;
            if (dir) {
              await shell.openPath(dir);
            } else {
              dialog.showMessageBox(mainWindow, {
                type: 'error',
                title: 'Logs Folder',
                message: 'Logs folder is not available.',
                detail: autoUpdaterLogFileError || 'Could not create a logs folder in any candidate location.',
                buttons: ['OK']
              });
            }
          }
        },
        { type: 'separator' },
        {
          label: 'About Flourish',
          click: () => {
            const { dialog } = require('electron');
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About Flourish Visual Novel Engine',
              message: 'Flourish Visual Novel Engine',
              detail: `Version ${app.getVersion()}\n\nCreate beautiful interactive stories without coding.\n\n© 2025 - Made with ❤️ for storytellers everywhere`,
              buttons: ['OK']
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  mainWindow.on('close', (e) => {
    if (mainWindow.forceClose || isQuitting) {
      return;
    }

    if (isHubActive && !otherWindowWork()) {
      return;
    }

    try {
      if (!mainWindow.webContents || mainWindow.webContents.isDestroyed()) {
        return;
      }
      if (typeof mainWindow.webContents.isCrashed === 'function' && mainWindow.webContents.isCrashed()) {
        return;
      }
    } catch {
      return;
    }

    e.preventDefault();
    updateInstall.stay();
    askBeforeClosing();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  let spellingError;
  if (process.platform !== 'darwin') {
    session.defaultSession.setSpellCheckerDictionaryDownloadURL('http://127.0.0.1:9/');
    try { require('./offlineDictionaries.cjs').prepareDictionaries(path.join(__dirname, 'resources', 'dictionaries'), app.getPath('sessionData')); }
    catch (error) { spellingError = error; console.error('[spelling] Restore spelling resources from the Flourish installer:', error.message); }
  }

  userFolders.create(error => console.error('[folders] Could not create a folder:', error.message));
  try { fs.mkdirSync(projectAssetsRoot, { recursive: true }); } catch {}

  protocol.handle('flourish-asset', async (request) => {
    try {
      const u = new URL(request.url);
      let baseDir;
      try { baseDir = projectAssetDir(u.hostname); } catch { return new Response('Forbidden', { status: 403 }); }
      const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
      const filePath = path.normalize(path.join(baseDir, rel));
      if (filePath !== baseDir && !filePath.startsWith(baseDir + path.sep)) {
        return new Response('Forbidden', { status: 403 });
      }
      if (!fs.existsSync(filePath)) return new Response('Not found', { status: 404 });
      const partial = assetRange.rangeResponse(filePath, request.headers.get('range'));
      if (partial) return partial;
      return net.fetch(pathToFileURL(filePath).toString(), { headers: request.headers });
    } catch (err) {
      console.error('flourish-asset serve failed:', err);
      return new Response('Error', { status: 500 });
    }
  });

  const cliFile = process.argv.find(
    (a) => a.endsWith('.flourish') && fs.existsSync(a)
  );
  if (cliFile) pendingOpenFilePath = path.resolve(cliFile);

  createSplashWindow();
  createWindow();

  if (spellingError) mainWindow.once('ready-to-show', () => {
    dialog.showMessageBox(mainWindow, {
      type: 'warning', title: 'Spelling resources need repair',
      message: 'Some spelling dictionaries could not be prepared.',
      detail: 'Check free storage and restart Flourish. If the problem continues, repair or reinstall Flourish from your local installer. You can continue editing and building. Your projects and custom spelling words have been kept.\n\n' + spellingError.message,
      buttons: ['Continue'],
    }).catch(error => console.error('[spelling]', error.message));
  });

  logUpdate('info', '=== Auto-updater bootstrap starting ===', {
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron,
    platform: process.platform,
    arch: process.arch,
    isPackaged: app.isPackaged,
    isRunningUnderSteam,
    logFile: getAutoUpdaterLogFile(),
  });

  if (isRunningUnderSteam) {
    logUpdate('info', 'Skipping electron-updater initialization — running under Steam.');
  } else if (!app.isPackaged) {
    logUpdate('warn', 'App is not packaged (dev mode). electron-updater normally requires a packaged build; check will likely fail with "dev-app-update.yml" errors.');
  }

  if (!isRunningUnderSteam) {
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.autoRunAppAfterInstall = true;
    logUpdate('info', 'electron-updater configured', {
      autoDownload: autoUpdater.autoDownload,
      autoInstallOnAppQuit: autoUpdater.autoInstallOnAppQuit,
      autoRunAppAfterInstall: autoUpdater.autoRunAppAfterInstall,
    });

    autoUpdater.logger = {
      info: (msg) => logUpdate('info', `[lib] ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`),
      warn: (msg) => logUpdate('warn', `[lib] ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`),
      error: (msg) => logUpdate('error', `[lib] ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`),
      debug: (msg) => logUpdate('debug', `[lib] ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`),
    };

    try {
      const feedUrl = autoUpdater.getFeedURL?.();
      logUpdate('info', 'Feed URL', { feedUrl: feedUrl || '(none / using publish config)' });
    } catch (err) {
      logUpdate('warn', 'Could not read feed URL', { error: err?.message });
    }

    autoUpdater.on('checking-for-update', () => {
      logUpdate('info', 'Event: checking-for-update');
      sendUpdateStatus('checking');
    });

    autoUpdater.on('update-available', (info) => {
      logUpdate('info', 'Event: update-available', {
        version: info?.version,
        releaseDate: info?.releaseDate,
        files: Array.isArray(info?.files) ? info.files.map(f => ({ url: f.url, size: f.size })) : undefined,
      });
      sendUpdateStatus('available', {
        version: info.version,
        releaseDate: info.releaseDate,
      });
    });

    autoUpdater.on('update-not-available', (info) => {
      logUpdate('info', 'Event: update-not-available', {
        currentVersion: app.getVersion(),
        latestVersion: info?.version,
      });
      sendUpdateStatus('not-available');
      updateCheckRequestedByUser = false;
    });

    autoUpdater.on('download-progress', (progress) => {
      logUpdate('info', 'Event: download-progress', {
        percent: Math.round(progress?.percent ?? 0),
        bytesPerSecond: progress?.bytesPerSecond,
        transferred: progress?.transferred,
        total: progress?.total,
      });
      sendUpdateStatus('downloading', {
        percent: Math.round(progress.percent),
        transferred: progress.transferred,
        total: progress.total,
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      updateDownloaded = true;
      logUpdate('info', 'Event: update-downloaded', {
        version: info?.version,
        releaseDate: info?.releaseDate,
        downloadedFile: info?.downloadedFile,
      });
      sendUpdateStatus('downloaded', {
        version: info.version,
        releaseDate: info.releaseDate,
      });
      updateCheckRequestedByUser = false;
    });

    autoUpdater.on('error', (err) => {
      logUpdate('error', 'Event: error', {
        message: err?.message,
        code: err?.code,
        stack: err?.stack,
      });
      sendUpdateStatus('error', { message: err?.message || 'Unknown error', background: !updateCheckRequestedByUser });
      updateCheckRequestedByUser = false;
    });

    setTimeout(() => {
      logUpdate('info', 'Initial auto-check: calling autoUpdater.checkForUpdates()');
      autoUpdater.checkForUpdates()
        .then((result) => {
          logUpdate('info', 'Initial auto-check: checkForUpdates() resolved', {
            updateInfoVersion: result?.updateInfo?.version,
            cancellationToken: !!result?.cancellationToken,
          });
        })
        .catch((err) => {
          logUpdate('error', 'Initial auto-check: checkForUpdates() rejected', {
            message: err?.message,
            code: err?.code,
            stack: err?.stack,
          });
        });
    }, 3000);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

function sendUpdateStatus(status, data = {}) {
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-status', { status, ...data });
      logUpdate('debug', `IPC → renderer 'update-status'`, { status, ...data });
    } else {
      logUpdate('warn', `IPC → renderer 'update-status' dropped (no main window)`, { status, ...data });
    }
  } catch (err) {
    logUpdate('warn', `sendUpdateStatus threw`, { error: err?.message, status });
  }
}

function performQuitAndInstall() {
  logUpdate('info', 'performQuitAndInstall() invoked — preparing graceful shutdown');

  isQuitting = true;

  app.removeAllListeners('window-all-closed');
  logUpdate('debug', 'Removed window-all-closed listeners; calling autoUpdater.quitAndInstall(true, true)');

  try {
    autoUpdater.quitAndInstall(true, true);
    logUpdate('info', 'autoUpdater.quitAndInstall returned (app should be exiting now)');
  } catch (err) {
    logUpdate('error', 'autoUpdater.quitAndInstall threw', {
      message: err?.message,
      stack: err?.stack,
    });
  }

  setTimeout(() => {
    logUpdate('warn', 'Still running after quitAndInstall: the installer did not start');
    isQuitting = false;
    if (!app.listenerCount('window-all-closed')) app.on('window-all-closed', () => app.quit());
    sendUpdateStatus('downloaded', {});
  }, 15_000);
}

ipcMain.handle('install-update', async () => {
  logUpdate('info', "IPC ← renderer 'install-update' received", { updateDownloaded, isRunningUnderSteam });

  if (isRunningUnderSteam) {
    logUpdate('info', "'install-update' ignored — running under Steam");
    return { status: 'managed-externally', message: 'Updates are managed automatically by Steam.' };
  }

  updateCheckRequestedByUser = true;
  if (updateDownloaded) {
    logUpdate('info', "'install-update': update already downloaded", { projectOpen: !isHubActive });
    return updateInstall.request();
  }

  logUpdate('info', "'install-update': update not yet downloaded — triggering check + download");
  sendUpdateStatus('downloading', { percent: 0 });

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      cleanup();
      const msg = 'Update timed out. Please try downloading manually from GitHub.';
      logUpdate('error', "'install-update': timed out after 120s", { msg });
      sendUpdateStatus('error', { message: msg });
      resolve({ status: 'error', message: msg });
    }, 120000);

    function cleanup() {
      clearTimeout(timeout);
      updateCheckRequestedByUser = false;
      autoUpdater.removeListener('update-downloaded', onDownloaded);
      autoUpdater.removeListener('error', onError);
      autoUpdater.removeListener('update-not-available', onNotAvailable);
      logUpdate('debug', "'install-update': cleanup() — listeners removed");
    }

    const onDownloaded = (info) => {
      cleanup();
      logUpdate('info', "'install-update': onDownloaded", {
        projectOpen: !isHubActive,
        version: info?.version,
        downloadedFile: info?.downloadedFile,
      });
      resolve(updateInstall.downloaded());
    };

    const onError = (err) => {
      cleanup();
      const msg = err?.message || 'Download failed';
      logUpdate('error', "'install-update': onError", {
        message: msg,
        code: err?.code,
        stack: err?.stack,
      });
      sendUpdateStatus('error', { message: msg });
      resolve({ status: 'error', message: msg });
    };

    const onNotAvailable = (info) => {
      cleanup();
      const msg = 'No update available to download. You may already be on the latest version.';
      logUpdate('warn', "'install-update': onNotAvailable", {
        currentVersion: app.getVersion(),
        latestVersion: info?.version,
      });
      sendUpdateStatus('error', { message: msg });
      resolve({ status: 'error', message: msg });
    };

    autoUpdater.once('update-downloaded', onDownloaded);
    autoUpdater.once('error', onError);
    autoUpdater.once('update-not-available', onNotAvailable);

    logUpdate('info', "'install-update': calling autoUpdater.checkForUpdates()");
    autoUpdater.checkForUpdates()
      .then((result) => {
        logUpdate('info', "'install-update': checkForUpdates() resolved", {
          updateInfoVersion: result?.updateInfo?.version,
          cancellationToken: !!result?.cancellationToken,
        });
      })
      .catch((err) => {
        cleanup();
        const msg = err?.message || 'Failed to check for updates';
        logUpdate('error', "'install-update': checkForUpdates() rejected", {
          message: msg,
          code: err?.code,
          stack: err?.stack,
        });
        sendUpdateStatus('error', { message: msg });
        resolve({ status: 'error', message: msg });
      });
  });
});

ipcMain.handle('check-for-updates', async () => {
  logUpdate('info', "IPC ← renderer 'check-for-updates' received", { isRunningUnderSteam });

  if (isRunningUnderSteam) {
    logUpdate('info', "'check-for-updates' short-circuited under Steam");
    return { success: true, managedExternally: true, message: 'Updates are managed automatically by Steam.' };
  }

  updateCheckRequestedByUser = true;
  try {
    const result = await autoUpdater.checkForUpdates();
    logUpdate('info', "'check-for-updates' resolved", {
      updateInfoVersion: result?.updateInfo?.version,
      currentVersion: app.getVersion(),
    });
    return { success: true, version: result?.updateInfo?.version };
  } catch (err) {
    logUpdate('error', "'check-for-updates' threw", {
      message: err?.message,
      code: err?.code,
      stack: err?.stack,
    });
    updateCheckRequestedByUser = false;
    return { success: false, message: err?.message || 'Check failed' };
  }
});

ipcMain.handle('get-update-log-path', async () => {
  const file = getAutoUpdaterLogFile();
  return {
    path: file,
    folder: file ? path.dirname(file) : null,
    error: file ? null : autoUpdaterLogFileError,
  };
});

const isOpenableDoc = (page) => typeof page === 'string' && /^[a-z0-9-]+\.html$/.test(page);
app.on('web-contents-created', (_event, contents) => contextMenu.attachContextMenu(contents));
ipcMain.on('set-context-menu-labels', (_event, labels) => contextMenu.setContextMenuLabels(labels));

ipcMain.handle('open-docs', async (_event, page) => {
  await openDocsPage(isOpenableDoc(page) ? page : 'index.html', 'Documentation');
  return true;
});

ipcMain.handle('open-update-log', async () => {
  const file = getAutoUpdaterLogFile();
  if (!file) {
    return { success: false, message: autoUpdaterLogFileError || 'Log file not available' };
  }
  try {
    shell.showItemInFolder(file);
    return { success: true, path: file };
  } catch (err) {
    return { success: false, message: err?.message || 'Failed to open log file' };
  }
});

app.on('second-instance', (_event, argv) => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();

    const filePath = argv.find(
      (a) => a.endsWith('.flourish') && fs.existsSync(a)
    );
    if (filePath) {
      mainWindow.webContents.send('open-file', path.resolve(filePath));
    }
  }
});

app.on('before-quit', (event) => {
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.forceClose && (!isHubActive || otherWindowWork()) && !isQuitting) {
    event.preventDefault();mainWindow.close();return;
  }
  isQuitting = true;
  buildJobs.current?.controller.abort();
  killAllBuilds(false);
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('will-quit', () => {
  editorSpeech.dispose();
  managerWindows.forEach(win => {
    if (!win.isDestroyed()) win.destroy();
  });
  managerWindows.clear();

  killAllBuilds(true);

  if (updateDownloaded) return;

  setTimeout(() => {
    console.warn('App did not exit cleanly – forcing process.exit()');
    process.exit(0);
  }, 3000);
});

ipcMain.on('cancel-build', (event) => {
  if (buildJobs.cancel(event.sender.id)) killAllBuilds(false);
});

function runTool(command, args, options, onLine = () => {}, input) {
  if (process.platform === 'win32' && /\.(bat|cmd)$/i.test(command)) {
    const line = [command, ...args].map(arg => `"${String(arg).replace(/"/g, '""')}"`).join(' ');
    return spawnWithProgress(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], { ...options, windowsVerbatimArguments: true }, onLine, input);
  }
  return spawnWithProgress(command, args, options, onLine, input);
}

ipcMain.handle('build-tools-status', async (_event, kind) => {
  if (!['desktop', 'android'].includes(kind)) return { ready: false, issues: ['Unknown build target.'] };
  const result = await findLocalTools(kind);
  const offer = !result.ready && kind === 'android' && androidToolchain.setupSupported();
  return { ready: result.ready, issues: result.issues.slice(0, 8), kind, packId: result.manifest?.id, download: offer ? toolDownloads.androidDownloadPlan(storeOf(kind), suppliedPackRoots()) : null,
    ...(kind === 'android' ? { android: { target: androidToolchain.API_LEVEL, min: androidToolchain.MIN_API_LEVEL } } : {}) };
});
ipcMain.handle('download-build-tools', async (event, kind) => {
  let job, lastSent = 0, lastPhase = '';
  const send = progress => {
    const now = Date.now();
    if (progress.phase === lastPhase && now - lastSent < 250 && progress.done !== progress.total) return;
    lastSent = now; lastPhase = progress.phase;
    try { event.sender.send('build-tools-download-progress', progress); } catch {}
  };
  try {
    if (kind !== 'android' || !androidToolchain.setupSupported()) throw new Error('Flourish can’t download build tools for this computer. Use Import / repair build tools instead.');
    job = buildJobs.begin(event.sender.id);
    await bringAndroidTools(packStore(), storeOf(kind));
    await toolDownloads.installAndroidTools(storeOf(kind), { signal: job.signal, onProgress: send, run: runTool, suppliedRoots: suppliedPackRoots(), fetchImpl: (url, init) => net.fetch(url, { ...init, cache: 'no-store' }) });
    return { success: true };
  } catch (error) { return { success: false, canceled: !!job?.signal.aborted, error: error.message }; }
  finally { if (job) buildJobs.end(job); }
});
ipcMain.handle('steam-support-status', async () => steamSupport.steamSupportStatus(packStore()));
ipcMain.handle('download-steam-support', async (event) => {
  let job;
  try {
    job = buildJobs.begin(event.sender.id);
    await steamSupport.installSteamSupport(packStore(), { signal: job.signal, fetchImpl: (url, init) => net.fetch(url, { ...init, cache: 'no-store' }),
      onProgress: p => { try { event.sender.send('steam-support-progress', p); } catch {} } });
    return { success: true };
  } catch (error) { return { success: false, canceled: !!job?.signal.aborted, error: error.message }; }
  finally { if (job) buildJobs.end(job); }
});
ipcMain.handle('import-build-tools', async (event, kind) => {
  let job;
  try {
    if (!['desktop', 'android'].includes(kind)) throw new Error('Unknown build target.');
    job = buildJobs.begin(event.sender.id);
    const selected = await dialog.showOpenDialog({ title: 'Select the local ' + kind + ' build-tools folder from your Flourish installation media', properties: ['openDirectory'] });
    if (selected.canceled || !selected.filePaths[0]) return { success: false, canceled: true };
    let source = selected.filePaths[0];
    if (!fs.existsSync(path.join(source, 'toolchain-manifest.json')) && fs.existsSync(path.join(source, kind))) source = path.join(source, kind);
    await toolPacks.importPack(source, storeOf(kind), kind, { signal: job.signal });
    await toolDownloads.pruneInactivePacks(storeOf(kind), kind);
    return { success: true };
  } catch (error) { return { success: false, canceled: !!job?.signal.aborted, error: error.message }; }
  finally { if (job) buildJobs.end(job); }
});

ipcMain.handle('build-desktop-game', async (event, { project, gameFiles, storedFiles }) => {
  const send = (step, progress, message) => {
    try { event.sender.send('build-progress', { step, progress, message }); } catch {}
  };

  let tempDir, job;
  try {
    job = buildJobs.begin(event.sender.id);
    send('prepare', 5, 'Checking local desktop build tools...');
    const checked = await findLocalTools('desktop', job.signal);
    if (!checked.ready) throw new Error(checked.issues.slice(0, 5).join('\n') + '\nUse Import / repair build tools to restore the local pack.');
    const nodeExe = path.join(checked.root, process.platform === 'win32' ? 'node.exe' : 'node');
    const nodeModules = path.join(checked.root, 'node_modules');
    buildInputs.checkDesktopGameFiles(gameFiles);
    const stored = buildInputs.resolveStoredFiles(storedFiles, { allowedName: name => name.startsWith('assets/'), storeDir: storedBuildSource, sentNames: Object.keys(gameFiles) });
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flourish-game-build-'));
    fs.mkdirSync(tempDir, { recursive: true });
    send('generate', 28, 'Preparing build files...');
    for (const [filename, content] of Object.entries(gameFiles)) {
      writeGameFile(toolPacks.safePath(tempDir, filename), content);
    }
    await copyStoredBuildFiles(tempDir, stored, job.signal);
    if (project && project.steam) {
      const status = await steamSupport.steamSupportStatus(packStore());
      if (!status.ready) throw new Error('Steam support isn’t on this computer yet. In Build Game, click Download Steam support, then build again.');
      for (const file of await steamSupport.steamGameFiles(status.dir, process.platform)) {
        const dest = toolPacks.safePath(tempDir, 'steam/' + file.rel);
        await fs.promises.mkdir(path.dirname(dest), { recursive: true });
        await fs.promises.copyFile(file.source, dest);
      }
    }

    const cacheDir = path.join(tempDir, '.tool-cache');
    await fs.promises.cp(path.join(checked.root, 'cache'), cacheDir, { recursive: true });
    const pkgPath = path.join(tempDir, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    pkg.build.electronDist = path.join(nodeModules, 'electron', 'dist');
    if (process.platform === 'win32') buildInputs.windowsInstallerNames(pkg);
    fs.writeFileSync(pkgPath, JSON.stringify(pkg));
    toolPacks.checkCancelled(job.signal);
    send('install', 38, 'Linking bundled dependencies...');
    const nmLink = path.join(tempDir, 'node_modules');
    try {
      fs.symlinkSync(nodeModules, nmLink, 'junction');
    } catch {
      await copyTree(nodeModules, nmLink, job.signal);
    }
    const ebCli = path.join(nmLink, 'electron-builder', 'out', 'cli', 'cli.js');
    if (!fs.existsSync(ebCli)) {
      throw new Error('Bundled electron-builder not found. Try reinstalling Flourish Visual Novel Engine.');
    }

    const platform = process.platform === 'win32' ? 'win' : process.platform === 'darwin' ? 'mac' : 'linux';
    send('build', 50, 'Starting executable build...');
    let pct = 50;
    const phases = {
      'loaded configuration': 54,
      'packaging': 62,
      'building': 70,
      'building embedded': 74,
      'signing': 78,
      'building block map': 82,
    };
    const env = {
      ...process.env,
      ELECTRON_CACHE: path.join(cacheDir, 'electron'),
      electron_config_cache: path.join(cacheDir, 'electron'),
      ELECTRON_BUILDER_CACHE: path.join(cacheDir, 'electron-builder'),
      CI: 'true',
      CSC_IDENTITY_AUTO_DISCOVERY: 'false',
      HTTP_PROXY: 'http://127.0.0.1:9',
      HTTPS_PROXY: 'http://127.0.0.1:9',
    };

    try {
      const offlineGuard = app.isPackaged ? path.join(process.resourcesPath, 'offlineProcess.cjs') : path.join(__dirname, 'offlineProcess.cjs');
      if (!fs.existsSync(offlineGuard)) throw new Error('The local build safety resource is missing. Reinstall Flourish from your offline installation media, then retry.');
      await spawnWithProgress(nodeExe, ['--require', offlineGuard, ebCli, '--publish', 'never', '--' + platform], { cwd: tempDir, env }, (line) => {
        console.log('[electron-builder]', line);
        const lower = line.toLowerCase();
        for (const [keyword, target] of Object.entries(phases)) {
          if (lower.includes(keyword) && target > pct) {
            pct = target;
            send('build', pct, 'Building executable...');
          }
        }
        if (pct < 84) {
          pct = Math.min(pct + 0.4, 84);
          send('build', Math.round(pct), 'Building executable... please wait');
        }
      });
    } catch (err) {
      const msg = (err && err.message) || String(err);
      throw new Error('The game build failed.\n' + msg.slice(0, 600));
    }

    send('save', 86, 'Locating built game...');
    const distDir = path.join(tempDir, 'dist');
    if (!fs.existsSync(distDir)) {
      throw new Error('The build finished but produced no output folder.');
    }
    const files = fs.readdirSync(distDir);
    const { name: artifactName, isDir } = pickBuiltArtifact(files, platform);
    if (!artifactName) {
      throw new Error('Could not find the built game. Output contained: ' + files.join(', '));
    }
    const artifactPath = path.join(distDir, artifactName);

    send('save', 92, 'Saving a new build folder...');
    const entryName = isDir ? safeTitle(project.title, 'Game') : artifactName;
    const entries = [{ name: entryName, source: artifactPath }];
    if (project && typeof project.steamGuide === 'string' && project.steamGuide) {
      const guide = typeof project.title === 'string' && project.title && pkg.productName && pkg.productName !== project.title
        ? project.steamGuide.split(`${project.title}/saves`).join(`${pkg.productName}/saves`) : project.steamGuide;
      entries.push({ name: 'HOW TO PUT YOUR GAME ON STEAM.txt', content: guide });
    }
    const folder = await publishBuild(defaultBuildsDesktopDir, project.title || 'Game', entries, job.signal);
    const destPath = path.join(folder, entryName);
    send('complete', 100, 'Build complete!');
    try { shell.showItemInFolder(destPath); } catch {}

    return { success: true, path: destPath, folder };
  } catch (error) {
    console.error('[build] Desktop build failed:', error);
    return {
      success: false,
      error: error && error.message ? error.message : String(error),
      details: error && error.stack,
    };
  } finally {
    if (tempDir) {
      try {
        const nm = path.join(tempDir, 'node_modules');
        try { const s = fs.lstatSync(nm); if (s.isSymbolicLink()) fs.unlinkSync(nm); } catch {}
        if (path.dirname(tempDir) !== path.resolve(os.tmpdir()) || !path.basename(tempDir).startsWith('flourish-')) throw new Error('Invalid build cleanup path');
        await removeTree(tempDir, { maxRetries: 8, retryDelay: 500 });
      } catch (e) {
        console.warn('[build] temp cleanup failed:', e && e.message);
      }
    }
    if (job) buildJobs.end(job);
  }
});

ipcMain.handle('android-toolchain-status', async () => {
  const result = await findLocalTools('android');
  return { ready: result.ready, issues: result.issues.slice(0, 8) };
});
ipcMain.handle('android-toolchain-install', async () => ({ success: false, error: 'Open Build Game, choose Android and click Download Android tools.' }));

async function ensureAndroidKeystore(p, javaHome, work, signal) {
  return ensureSigningKey(p, async stagedKey => {
    const keytool = androidToolchain.binIn(javaHome, 'keytool');
    if (!keytool || !fs.existsSync(keytool)) throw new Error('The local JDK is missing keytool. Import / repair Android build tools.');
    const password = crypto.randomBytes(24).toString('hex'), alias = 'flourish';
    const made = path.join(work, 'new-key.keystore');
    await spawnWithProgress(keytool, ['-genkeypair', '-keystore', made, '-storetype', 'PKCS12', '-storepass', password, '-keypass', password, '-alias', alias, '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=Flourish VNE, OU=Games, O=Flourish, L=, ST=, C=US'], { env: { ...process.env, JAVA_HOME: javaHome } }, () => {}).catch(error => { throw new Error(signingKey.withoutKey(error.message, { storeFile: made, storePassword: password })); });
    await fs.promises.copyFile(made, stagedKey);
    await fs.promises.rm(made, { force: true });
    return { storePassword: password, keyAlias: alias, keyPassword: password };
  }, signal);
}

const signingPaths = () => androidToolchain.getAndroidPaths(androidToolchainRoot);
let chosenKeyFile = null;
const keyWindow = (event, options) => { const win = BrowserWindow.fromWebContents(event.sender); return win ? dialog.showOpenDialog(win, options) : dialog.showOpenDialog(options); };
ipcMain.handle('android-key-status', async () => signingKey.keyStatus(signingPaths()));
ipcMain.handle('android-key-choose', async (event, { earlier, title, keyFiles, allFiles } = {}) => {
  let file;
  if (earlier) file = signingKey.earlierKeyFile(signingPaths(), earlier);
  else {
    const picked = await keyWindow(event, { title: String(title || 'Choose your signing key'), properties: ['openFile'],
      filters: [{ name: String(keyFiles || 'Signing keys'), extensions: ['keystore', 'jks', 'p12', 'pfx'] }, { name: String(allFiles || 'All files'), extensions: ['*'] }] });
    if (picked.canceled) return { canceled: true };
    file = picked.filePaths[0];
  }
  if (!file) return { canceled: true };
  chosenKeyFile = file;
  const note = signingKey.noteBeside(file);
  return { name: path.basename(file), filled: !!note, storePassword: note?.storePassword || '', keyAlias: note?.keyAlias || '', keyPassword: note && note.keyPassword !== note.storePassword ? note.keyPassword || '' : '' };
});
ipcMain.handle('android-key-use', async (event, { storePassword, keyAlias, keyPassword, replace } = {}) => {
  let job;
  try {
    if (!chosenKeyFile) return { success: false, problem: 'failed' };
    job = buildJobs.begin(event.sender.id);
    const tools = await findLocalTools('android', job.signal);
    const keytool = tools.ready && androidToolchain.binIn(androidToolchain.resolveJavaHome(androidToolchain.getAndroidPaths(tools.root).jdkDir), 'keytool');
    if (!keytool || !fs.existsSync(keytool)) return { success: false, problem: 'tools' };
    const checked = await signingKey.checkKey({ file: chosenKeyFile, storePassword, keyAlias, keyPassword }, { keytool, work: androidPlaces().temp, signal: job.signal });
    if (checked.problem) return { success: false, ...checked };
    if (!replace && signingKey.keyStatus(signingPaths()).state !== 'none' && !signingKey.isCurrentKey(signingPaths(), chosenKeyFile, checked)) return { success: false, problem: 'replace' };
    const used = await signingKey.useKey(signingPaths(), chosenKeyFile, checked);
    chosenKeyFile = null;
    return { success: true, ...used };
  } catch { return { success: false, problem: 'failed' }; }
  finally { if (job) buildJobs.end(job); }
});
ipcMain.handle('android-key-save-copy', async (event, { title, readme, ownPassword } = {}) => {
  try {
    const picked = await keyWindow(event, { title: String(title || 'Choose a folder'), properties: ['openDirectory', 'createDirectory'] });
    if (picked.canceled || !picked.filePaths[0]) return { success: false, canceled: true };
    const copy = await signingKey.saveKeyCopy(signingPaths(), picked.filePaths[0], String(readme || ''), ownPassword);
    try { shell.showItemInFolder(copy); } catch {}
    return { success: true };
  } catch { return { success: false }; }
});

ipcMain.handle('build-android-game', async (event, { androidFiles, options, storedFiles }) => {
  const send = (step, progress, message) => {
    try { event.sender.send('android-build-progress', { step, progress, message }); } catch {}
  };
  let tempDir, job, buildRoot;
  try {
    job = buildJobs.begin(event.sender.id);
    send('prepare', 5, 'Checking local Android build tools...');
    const checked = await findLocalTools('android', job.signal);
    if (!checked.ready) throw new Error(checked.issues.slice(0, 5).join('\n') + '\nIn Build Game, download the Android tools again or use Import / repair build tools.');
    const local = androidToolchain.getAndroidPaths(checked.root);
    const signing = signingPaths();
    const javaHome = androidToolchain.resolveJavaHome(local.jdkDir);
    if (!javaHome) throw new Error('The local Java runtime is missing.');
    buildInputs.checkAndroidGameFiles(androidFiles);
    const gradleFiles = buildInputs.androidGradleFiles(options);
    const stored = buildInputs.resolveStoredFiles(storedFiles, { allowedName: name => name.startsWith(buildInputs.WWW + 'assets/'), storeDir: storedBuildSource, sentNames: Object.keys(androidFiles || {}) });
    buildRoot = path.resolve(androidPlaces().temp);
    tempDir = fs.mkdtempSync(path.join(buildRoot, 'flourish-android-build-'));
    fs.mkdirSync(tempDir, { recursive: true });
    send('generate', 50, 'Writing project files...');
    for (const [filename, content] of Object.entries({ ...androidFiles, ...gradleFiles })) {
      writeGameFile(toolPacks.safePath(tempDir, filename), content);
    }
    await copyStoredBuildFiles(tempDir, stored, job.signal);

    const p = { ...local, gradleHome: path.join(tempDir, '.gradle-home'), keystoreDir: signing.keystoreDir, keystorePath: signing.keystorePath };
    await fs.promises.cp(local.gradleHome, p.gradleHome, { recursive: true });
    toolPacks.checkCancelled(job.signal);
    send('generate', 55, 'Preparing signing key...');
    const news = signingKey.keyNews(signing), hadKey = !!existingSigningKey(signing);
    const ks = await ensureAndroidKeystore(p, javaHome, tempDir, job.signal);
    if (!hadKey) await news.made();
    const newKey = !hadKey || news.due();
    toolPacks.checkCancelled(job.signal);
    const buildKey = { ...ks };
    if (!isPlainFolder(path.dirname(ks.storeFile))) await fs.promises.copyFile(ks.storeFile, buildKey.storeFile = path.join(tempDir, 'signing.keystore'));

    send('build', 60, 'Compiling APK (this can take a few minutes)...');
    const isAab = options && options.format === 'aab';
    const artifactLabel = isAab ? 'AAB' : 'APK';
    let pct = 60;
    const gradle = androidToolchain.gameBuildCommand(p, javaHome, tempDir, { isAab, key: buildKey });
    await spawnWithProgress(
      gradle.command,
      gradle.args,
      gradle.options,
      (line) => {
        console.log('[gradle]', signingKey.withoutKey(line, buildKey));
        const lower = line.toLowerCase();
        if (lower.includes('> task')) {
          pct = Math.min(pct + 0.4, 90);
          send('build', Math.round(pct), `Compiling ${artifactLabel}...`);
        } else if (lower.includes('build successful')) {
          send('build', 92, 'Finalizing...');
        }
      }
    ).catch(error => { throw new Error(signingKey.withoutKey(error.message, buildKey)); });

    send('save', 94, `Locating ${artifactLabel}...`);
    const outExt = isAab ? '.aab' : '.apk';
    const outDir = isAab
      ? path.join(tempDir, 'app', 'build', 'outputs', 'bundle', 'release')
      : path.join(tempDir, 'app', 'build', 'outputs', 'apk', 'release');
    const outName = fs.existsSync(outDir) ? fs.readdirSync(outDir).find((f) => f.toLowerCase().endsWith(outExt)) : null;
    if (!outName) {
      throw new Error(`The build finished but produced no ${artifactLabel}.`);
    }

    send('save', 97, 'Saving a new build folder...');
    const safeName = safeTitle(options && options.appName, 'game');
    const entries = [{ name: safeName + outExt, source: path.join(outDir, outName) }];
    if (isAab && options.playStoreGuideText) entries.push({ name: safeName + '_PLAY_STORE_GUIDE.txt', content: String(options.playStoreGuideText) });
    const keyCopyName = safeName + '_upload-key.keystore';
    entries.push({ name: keyCopyName, source: ks.storeFile });
    if (options.signingReadmeTemplate) entries.push({ name: safeName + '_SIGNING_KEY_BACKUP.txt', content: signingKey.signingNote(options.signingReadmeTemplate, { ...ks, keyFile: keyCopyName }, options.signingOwnPasswordLabel) });
    const folder = await publishBuild(defaultBuildsAndroidDir, safeName, entries, job.signal);
    await news.told();
    const destPath = path.join(folder, safeName + outExt);
    send('complete', 100, 'Build complete!');
    try { shell.showItemInFolder(destPath); } catch {}
    return { success: true, path: destPath, folder, format: isAab ? 'aab' : 'apk', newKey };
  } catch (error) {
    console.error('[android] build failed:', error);
    return { success: false, error: error && error.message ? error.message : String(error), details: error && error.stack };
  } finally {
    if (tempDir) {
      try { if (path.dirname(tempDir) !== buildRoot || !path.basename(tempDir).startsWith('flourish-')) throw new Error('Invalid build cleanup path');
        await fs.promises.rm(path.join(tempDir, 'signing.keystore'), { force: true, maxRetries: 8, retryDelay: 500 }).catch(() => {});
        await removeTree(tempDir, { maxRetries: 8, retryDelay: 500 }); } catch (e) {
        console.warn('[android] temp cleanup failed:', e && e.message);
      }
    }
    if (job) buildJobs.end(job);
  }
});

const managerWindows = new Map();
const editorSpeech = require('./editorSpeech.cjs').createEditorSpeech();
function speechWindow(event) {
  const win = BrowserWindow.fromWebContents(event.sender);
  return event.senderFrame === event.sender.mainFrame && win &&
    (win === mainWindow || [...managerWindows.values()].includes(win)) ? win : null;
}
require('./editorSpeech.cjs').registerEditorSpeech(ipcMain, editorSpeech, speechWindow);
let lastEditorContext = null;

function isManagerOpen(type) {
  return managerWindows.has(type) && !managerWindows.get(type).isDestroyed();
}
function panelWindowState() {
  return {
    inspector: isManagerOpen('inspector'),
    canvas: isManagerOpen('canvas'),
    ingameCanvas: isManagerOpen('ingame-canvas'),
    ingameProperties: isManagerOpen('ingame-properties'),
  };
}
function broadcastPanelState() {
  const panels = panelWindowState();
  if (mainWindow && !mainWindow.isDestroyed()) { try { mainWindow.webContents.send('panel-window-state', panels); } catch {} }
  managerWindows.forEach(win => { if (!win.isDestroyed()) { try { win.webContents.send('panel-window-state', panels); } catch {} } });
}
const PANEL_WINDOW_TYPES = new Set(['inspector', 'canvas', 'ingame-canvas', 'ingame-properties']);
let lastInGameState = null;

ipcMain.on('open-manager-window', (event, config) => {
  const { type, width, height, title, minWidth, minHeight } = config;
  
  if (managerWindows.has(type) && !managerWindows.get(type).isDestroyed()) {
    managerWindows.get(type).focus();
    return;
  }
  
  const managerWindow = new BrowserWindow({
    width,
    height,
    minWidth: minWidth || 800,
    minHeight: minHeight || 600,
    icon: path.join(__dirname, '../public/Flourish.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      preload: path.join(__dirname, 'preload.cjs')
    },
    backgroundColor: '#1a102c',
    title,
    show: false,
    skipTaskbar: false
  });
  
  managerWindow.projectEditorLabel = title;
  managerWindow.loadFile(path.join(__dirname, '../dist/index.html'), { query: { manager: type } });

  hardenWebContents(managerWindow.webContents);
  
  managerWindow.webContents.on('did-finish-load', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.executeJavaScript('({ project: window.__FLOURISH_PROJECT__, context: window.__FLOURISH_EDITOR_CONTEXT__ })')
        .then(data => {
          const projectData = data && data.project;
          const contextData = lastEditorContext || (data && data.context);
          managerWindow.webContents.send('window-type', { type, project: projectData, context: contextData, panelsOpen: panelWindowState(), inGameState: lastInGameState });
          managerWindow.show();
        })
        .catch(() => {
          managerWindow.webContents.send('window-type', { type });
          managerWindow.show();
        });
    } else {
      managerWindow.webContents.send('window-type', { type });
      managerWindow.show();
    }
  });
  
  managerWindow.on('close', event => {
    if (!studioDrafts.canClose([managerWindow])) event.preventDefault();
  });
  managerWindow.on('closed', () => {
    managerWindows.delete(type);
    if (PANEL_WINDOW_TYPES.has(type)) broadcastPanelState();
  });

  managerWindows.set(type, managerWindow);
  if (PANEL_WINDOW_TYPES.has(type)) broadcastPanelState();
});

ipcMain.on('focus-main-window', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

let savesAskedFor = [];
ipcMain.handle('save-from-window', event => {
  if (isHubActive || !mainWindow || mainWindow.isDestroyed() || event.sender === mainWindow.webContents) return false;
  return new Promise(resolve => { savesAskedFor.push(resolve); mainWindow.webContents.send('save-from-window'); });
});
ipcMain.on('save-from-window-done', (_event, saved) => { for (const answer of savesAskedFor.splice(0)) answer(saved === true); });

ipcMain.on('focus-manager-window', (event, type) => {
  if (managerWindows.has(type) && !managerWindows.get(type).isDestroyed()) {
    const win = managerWindows.get(type);
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }
});

ipcMain.on('close-all-manager-windows', () => {
  managerWindows.forEach(win => {
    if (!win.isDestroyed()) {
      win.close();
    }
  });
});

const studioDrafts = require('./studioDraftIPC.cjs').installStudioDrafts(ipcMain,
  () => [mainWindow, ...managerWindows.values()].filter(Boolean),
  path.join(app.getPath('userData'), 'studio-recovery'));
const projectSessions = require('./projectSessionIPC.cjs').installProjectSessions(ipcMain, () => ({
  main: mainWindow, children: [...managerWindows.values()],
}), {drafts:studioDrafts,canClose: () => studioDrafts.canClose()});

ipcMain.on('sync-project-state', (event, projectData) => {
  if (projectSessions.hasMember(event.sender.id)) return;
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents !== event.sender && !projectSessions.hasMember(mainWindow.webContents.id)) {
    mainWindow.webContents.send('project-state-update', projectData);
  }

  managerWindows.forEach(win => {
    if (!win.isDestroyed() && win.webContents !== event.sender && !projectSessions.hasMember(win.webContents.id)) {
      win.webContents.send('project-state-update', projectData);
    }
  });
});

ipcMain.on('sync-ingame-state', (event, state) => {
  lastInGameState = state;
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents !== event.sender) {
    mainWindow.webContents.send('ingame-state-update', state);
  }
  managerWindows.forEach(win => {
    if (!win.isDestroyed() && win.webContents !== event.sender) {
      win.webContents.send('ingame-state-update', state);
    }
  });
});

ipcMain.on('sync-editor-context', (event, context) => {
  lastEditorContext = context;
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents !== event.sender) {
    mainWindow.webContents.send('editor-context-update', context);
  }
  managerWindows.forEach(win => {
    if (!win.isDestroyed() && win.webContents !== event.sender) {
      win.webContents.send('editor-context-update', context);
    }
  });
});

function writeFileAtomicSync(target, buffer) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = `${target}.saving-${process.pid}-${Date.now()}.part`;
  try {
    const fd = fs.openSync(temp, 'w');
    try {
      fs.writeSync(fd, buffer);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }

    const backup = `${target}.bak`;
    let backedUp = false;
    if (fs.existsSync(target)) {
      try { fs.rmSync(backup, { force: true }); } catch {}
      fs.renameSync(target, backup);
      backedUp = true;
    }
    try {
      fs.renameSync(temp, target);
    } catch (swapError) {
      if (backedUp) { try { fs.renameSync(backup, target); } catch {} }
      throw swapError;
    }
    if (backedUp) { try { fs.rmSync(backup, { force: true }); } catch {} }
  } catch (error) {
    try { fs.rmSync(temp, { force: true }); } catch {}
    throw error;
  }
}

ipcMain.handle('save-project-export', async (event, { data, filename, filePath }) => {
  try {
    const existingProject = isProjectFilePath(filePath) && fs.existsSync(filePath);
    if (existingProject && isCurrentProjectFile(filePath)) {
      try {
        writeFileAtomicSync(filePath, Buffer.from(data));
        return { success: true, filePath };
      } catch (silentErr) {
        console.warn('Silent project save failed, falling back to dialog:', silentErr);
      }
    }
    const targetWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const defaultName = filename.replace(/\.zip$/i, '').replace(/\.flourish$/i, '') + '.flourish';
    const result = await dialog.showSaveDialog(targetWindow, {
      title: 'Save Project',
      defaultPath: existingProject ? filePath : path.join(defaultProjectsDir, defaultName),
      filters: [
        { name: 'Flourish Project', extensions: ['flourish'] },
        { name: 'Zip Archive (legacy)', extensions: ['zip'] },
      ],
      properties: ['createDirectory', 'showOverwriteConfirmation']
    });

    if (result.canceled || !result.filePath) {
      return { success: false, canceled: true };
    }

    writeFileAtomicSync(result.filePath, Buffer.from(data));
    setCurrentProjectFile(result.filePath);

    return { success: true, filePath: result.filePath };
  } catch (error) {
    console.error('Failed to save project export:', error);
    return { success: false, error: error.message };
  }
});

let exportStream = null;
let exportStreamPath = null;
let exportTempPath = null;
let exportLastActivity = 0;
let exportBytes = 0;
const ZIP_LIMIT = 0xffffffff;
let exportZip64 = false;
let lastExportTarget = null;

function isExportInProgress() {
  return !!exportStream;
}

function clearExportState() {
  exportStream = null;
  exportStreamPath = null;
  exportTempPath = null;
  exportLastActivity = 0;
  exportBytes = 0;
  exportZip64 = false;
}

ipcMain.handle('export-stream-start', async (event, { filename, filePath, zip64 }) => {
  try {
    if (isExportInProgress()) {
      return { success: false, error: 'A save is already in progress. Please wait for it to finish.' };
    }

    const projectPath = isProjectFilePath(filePath) ? filePath : null;
    let target = projectPath && isCurrentProjectFile(projectPath) ? projectPath : null;
    const retryingLarge = zip64 === true && !!projectPath && projectPath === lastExportTarget;
    if (retryingLarge) target = projectPath;
    else if (target && !fs.existsSync(target)) {
      const bak = `${target}.bak`;
      if (fs.existsSync(bak)) {
        console.warn(`Save target missing but backup found — restoring ${bak}`);
        try { fs.renameSync(bak, target); } catch { target = null; }
      } else {
        target = null;
      }
    }
    if (target) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
    } else {
      const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
      const defaultName = String(filename || 'project').replace(/\.(zip|flourish)$/i, '') + '.flourish';
      const result = await dialog.showSaveDialog(win, {
        title: 'Save Project',
        defaultPath: projectPath || path.join(defaultProjectsDir, defaultName),
        filters: [
          { name: 'Flourish Project', extensions: ['flourish'] },
          { name: 'Zip Archive (legacy)', extensions: ['zip'] },
        ],
        properties: ['createDirectory', 'showOverwriteConfirmation'],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      target = result.filePath;
    }

    const temp = `${target}.saving-${process.pid}-${Date.now()}.part`;
    exportStream = fs.createWriteStream(temp);
    exportStreamPath = target;
    exportTempPath = temp;
    exportLastActivity = Date.now();
    exportBytes = 0;
    exportZip64 = retryingLarge;
    lastExportTarget = target;
    return { success: true, filePath: target };
  } catch (error) {
    console.error('export-stream-start failed:', error);
    clearExportState();
    return { success: false, error: error.message };
  }
});

ipcMain.handle('export-stream-chunk', async (_event, chunk) => {
  try {
    if (!exportStream) return { success: false, error: 'No export in progress.' };
    const buf = Buffer.from(chunk);
    exportBytes += buf.length;
    if (!exportZip64 && exportBytes > ZIP_LIMIT) return { success: false, tooLarge: true, error: 'This project is over 4 GB. Saving it again in the large-file format…' };
    await new Promise((resolve, reject) => {
      exportStream.write(buf, (err) => (err ? reject(err) : resolve()));
    });
    exportLastActivity = Date.now();
    return { success: true };
  } catch (error) {
    console.error('export-stream-chunk failed:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('export-stream-end', async () => {
  const target = exportStreamPath;
  const temp = exportTempPath;
  const stream = exportStream;
  try {
    if (!stream || !temp || !target) return { success: false, error: 'No export in progress.' };

    await new Promise((resolve, reject) => {
      stream.end((err) => (err ? reject(err) : resolve()));
    });
    try {
      const fd = fs.openSync(temp, 'r+');
      try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    } catch {  }

    const backup = `${target}.bak`;
    let backedUp = false;
    if (fs.existsSync(target)) {
      try { fs.rmSync(backup, { force: true }); } catch {}
      fs.renameSync(target, backup);
      backedUp = true;
    }
    try {
      fs.renameSync(temp, target);
    } catch (swapError) {
      if (backedUp) { try { fs.renameSync(backup, target); } catch {} }
      throw swapError;
    }
    if (backedUp) { try { fs.rmSync(backup, { force: true }); } catch {} }

    clearExportState();
    setCurrentProjectFile(target);
    return { success: true, filePath: target };
  } catch (error) {
    console.error('export-stream-end failed:', error);
    try { if (temp) fs.rmSync(temp, { force: true }); } catch {}
    clearExportState();
    return { success: false, error: error.message };
  }
});

ipcMain.handle('export-stream-abort', async () => {
  try {
    if (exportStream) {
      const temp = exportTempPath;
      try { exportStream.destroy(); } catch {}
      clearExportState();
      try { if (temp) fs.rmSync(temp, { force: true }); } catch {}
    }
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('write-project-asset', async (_event, { projectId, type, id, ext, data }) => {
  try {
    const rel = require('./immutableAsset.cjs').writeImmutableAsset(projectAssetDir(projectId),{type,ext:ext||'bin',data},writeFileAtomicSync);
    return { success: true, relPath: rel };
  } catch (error) {
    console.error('write-project-asset failed:', error);
    return { success: false, error: error.message };
  }
});

const buildCache = require('./buildCache.cjs');
const buildCacheRoot = path.join(app.getPath('userData'), 'buildCache');
const storedBuildSource = store => buildCache.storedSourceDir(buildCacheRoot, store, projectAssetDir);
ipcMain.handle('build-cache-lookup', async (_event, { store, rel, variant } = {}) => {
  try { return { success: true, ...buildCache.lookup(buildCacheRoot, projectAssetDir(store), { store, rel, variant }) }; }
  catch (error) { return { success: false, error: error.message }; }
});
ipcMain.handle('build-cache-put', async (_event, { store, rel, variant, ext, data, kept } = {}) => {
  try { return { success: true, ...buildCache.put(buildCacheRoot, projectAssetDir(store), { store, rel, variant, ext, data, kept }, writeFileAtomicSync) }; }
  catch (error) { return { success: false, error: error.message }; }
});
ipcMain.handle('build-cache-read', async (_event, { store, cacheRel } = {}) => {
  try { return { success: true, data: buildCache.read(buildCacheRoot, { store, cacheRel }) }; }
  catch (error) { return { success: false, error: error.message }; }
});
ipcMain.handle('build-cache-prune', async (_event, { store } = {}) => {
  try { return { success: true, removed: buildCache.prune(buildCacheRoot, store) }; }
  catch (error) { return { success: false, error: error.message }; }
});

const projectVersions = require('./projectVersions.cjs');
const projectVersionsRoot = path.join(app.getPath('userData'), 'projectVersions');
ipcMain.handle('project-versions-record', async (_event, { projectId, json, title, summary } = {}) => {
  try { return { success: true, ...projectVersions.record(projectVersionsRoot, projectId, { json, title, summary }, writeFileAtomicSync) }; }
  catch (error) { return { success: false, error: error.message }; }
});
ipcMain.handle('project-versions-list', async (_event, { projectId } = {}) => {
  try { return { success: true, versions: projectVersions.list(projectVersionsRoot, projectId) }; }
  catch (error) { return { success: false, error: error.message, versions: [] }; }
});
ipcMain.handle('project-versions-read', async (_event, { projectId, id } = {}) => {
  try { return { success: true, json: projectVersions.read(projectVersionsRoot, projectId, id) }; }
  catch (error) { return { success: false, error: error.message }; }
});

ipcMain.handle('read-project-asset', async (_event, { projectId, relPath }) => {
  try {
    const baseDir = projectAssetDir(projectId);
    const filePath = path.normalize(path.join(baseDir, relPath));
    if (filePath !== baseDir && !filePath.startsWith(baseDir + path.sep)) return { success: false, error: 'Forbidden' };
    if (!fs.existsSync(filePath)) return { success: false, error: 'Not found' };
    return { success: true, data: fs.readFileSync(filePath) };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('delete-project-asset', async (_event, { projectId, relPath }) => {
  try {
    if(require('./immutableAsset.cjs').isImmutableAsset(relPath))return {success:true,retained:true};
    const baseDir = projectAssetDir(projectId);
    const filePath = path.normalize(path.join(baseDir, relPath));
    if (filePath !== baseDir && !filePath.startsWith(baseDir + path.sep)) return { success: false, error: 'Forbidden' };
    try { fs.unlinkSync(filePath); } catch {}
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});


const projectStores = require('./projectStores.cjs');
const openProjectId = () => (isHubActive ? null : projectSessions.frame()?.project?.id ?? null);
ipcMain.handle('list-project-stores', async () => {
  try {
    const stores = await projectStores.listProjectStores(projectAssetsRoot);
    return { success: true, openProjectId: openProjectId(), stores: stores.map(store => ({ ...store, versions: projectVersions.list(projectVersionsRoot, store.id).length })) };
  }
  catch (error) { return { success: false, error: error.message }; }
});
ipcMain.handle('remove-project-store', async (_event, { id } = {}) => {
  try {
    if (id && id === openProjectId()) throw new Error('This project is open. Close it before removing its media.');
    const removed = await projectStores.removeProjectStore(projectAssetsRoot, id);
    buildCache.removeStore(buildCacheRoot, id);
    try { fs.rmSync(path.join(projectVersionsRoot, require('./storeIds.cjs').storeSegment(id)), { recursive: true, force: true }); } catch {  }
    return { success: true, ...removed };
  } catch (error) { return { success: false, error: error.message }; }
});

ipcMain.handle('get-project-asset-sizes', async (_event, { projectId }) => {
  try {
    const baseDir = projectAssetDir(projectId);
    const sizes = {};
    let total = 0;
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else {
          try { const sz = fs.statSync(full).size; total += sz; sizes[path.relative(baseDir, full).split(path.sep).join('/')] = sz; } catch {}
        }
      }
    };
    walk(baseDir);
    return { success: true, total, sizes };
  } catch (error) {
    return { success: false, error: error.message, total: 0, sizes: {} };
  }
});

ipcMain.handle('list-project-assets', async (_event, { projectId }) => {
  try {
    const baseDir = projectAssetDir(projectId);
    const out = [];
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else out.push(path.relative(baseDir, full).split(path.sep).join('/'));
      }
    };
    walk(baseDir);
    return { success: true, files: out };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.on('set-hub-active', (event, isActive) => {
  if (event.sender !== mainWindow?.webContents) return;
  isHubActive = isActive;
  if (isActive) currentProjectFile = null;
});

ipcMain.on('confirm-quit', (event, options = {}) => {
  if (mainWindow?.webContents !== event.sender) return;
  if (!studioDrafts.canClose()) return;
  if(projectSessions.frame()?.conflicts.length){mainWindow.webContents.send('request-save-before-quit');return;}
  if (projectSessions.frame()?.isDirty && options.discard !== true) {
    mainWindow.webContents.send('request-save-before-quit');
    return;
  }
  managerWindows.forEach(win => {
    if (!win.isDestroyed()) win.destroy();
  });
  managerWindows.clear();
  closeWatch.stop();

  if (mainWindow && !mainWindow.isDestroyed()) {
    if (updateInstall.leave()) return;
    mainWindow.forceClose = true;
    mainWindow.close();
  }
});

ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});



ipcMain.on('cancel-quit', () => {
  closeWatch.stop();
  updateInstall.stay();
  console.log('Quit cancelled by user');
});


ipcMain.handle('get-user-data-paths', () => {
  return {
    projects: defaultProjectsDir,
    buildsWeb: defaultBuildsWebDir,
    buildsDesktop: defaultBuildsDesktopDir,
    buildsAndroid: defaultBuildsAndroidDir,
    documents: flourishDocsRoot,
  };
});

ipcMain.handle('save-project-to-path', async (event, { data, filename, ext, defaultDir }) => {
  try {
    const extension = ext || 'flourish';
    const targetWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const DOCUMENT_TYPES = { csv: 'CSV spreadsheet', xlsx: 'Excel workbook', md: 'Markdown document', docx: 'Word document', txt: 'Text file' };
    const documentType = Object.prototype.hasOwnProperty.call(DOCUMENT_TYPES, extension) ? DOCUMENT_TYPES[extension] : null;
    const defaultName = filename.replace(/\.zip$/i, '').replace(/\.flourishchar$/i, '').replace(/\.flourish$/i, '')
      .replace(documentType ? new RegExp('[.]' + extension + '$', 'i') : /$^/, '') + '.' + extension;
    const saveDir = defaultDir || defaultProjectsDir;

    const filters = extension === 'zip'
      ? [{ name: 'Zip Archive', extensions: ['zip'] }]
      : extension === 'flourishchar'
      ? [{ name: 'Flourish Character', extensions: ['flourishchar'] }]
      : documentType
      ? [{ name: documentType, extensions: [extension] }]
      : [
          { name: 'Flourish Project', extensions: ['flourish'] },
          { name: 'Zip Archive', extensions: ['zip'] },
        ];

    const result = await dialog.showSaveDialog(targetWindow, {
      title: extension === 'zip' ? 'Save Build' : extension === 'flourishchar' ? 'Save Character' : documentType ? 'Save File' : 'Save Project',
      defaultPath: path.join(saveDir, defaultName),
      filters,
      properties: ['createDirectory', 'showOverwriteConfirmation'],
    });

    if (result.canceled || !result.filePath) {
      return { success: false, canceled: true };
    }
    const targetPath = result.filePath;

    writeFileAtomicSync(targetPath, Buffer.from(data));

    return { success: true, filePath: targetPath };
  } catch (error) {
    console.error('Failed to save project:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('open-project-dialog', async (event) => {
  try {
    const targetWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const result = await dialog.showOpenDialog(targetWindow, {
      title: 'Open Project',
      defaultPath: defaultProjectsDir,
      filters: [
        { name: 'Flourish Projects', extensions: ['flourish', 'zip'] },
        { name: 'All Files', extensions: ['*'] },
      ],
      properties: ['openFile'],
    });

    if (result.canceled || !result.filePaths.length) {
      return { success: false, canceled: true };
    }

    const filePath = result.filePaths[0];
    const fileBuffer = readWholeProjectFile(filePath);
    setCurrentProjectFile(filePath);

    return {
      success: true,
      filePath,
      fileName: path.basename(filePath),
      data: fileBuffer,
    };
  } catch (error) {
    console.error('Failed to open project:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('open-file-dialog', async (event, opts = {}) => {
  try {
    const targetWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const result = await dialog.showOpenDialog(targetWindow, {
      title: opts.title || 'Open File',
      defaultPath: opts.defaultDir || defaultProjectsDir,
      filters: Array.isArray(opts.filters) && opts.filters.length
        ? opts.filters
        : [{ name: 'All Files', extensions: ['*'] }],
      properties: ['openFile'],
    });

    if (result.canceled || !result.filePaths.length) {
      return { success: false, canceled: true };
    }

    const filePath = result.filePaths[0];
    const fileBuffer = fs.readFileSync(filePath);

    return {
      success: true,
      filePath,
      fileName: path.basename(filePath),
      data: fileBuffer,
    };
  } catch (error) {
    console.error('Failed to open file:', error);
    return { success: false, error: error.message };
  }
});

function prepareProjectFile(filePath) {
    if (!isProjectFilePath(filePath)) return 'Only .flourish and .zip project files can be opened from here. Use Open Project to choose this file.';
    if (!fs.existsSync(filePath)) {
      const bak = `${filePath}.bak`;
      if (fs.existsSync(bak)) {
        console.warn(`Project file missing but backup found — restoring ${bak}`);
        fs.renameSync(bak, filePath);
      } else {
        return 'File not found: ' + filePath;
      }
    }
    try {
      const dir = path.dirname(filePath);
      const base = path.basename(filePath);
      for (const f of fs.readdirSync(dir)) {
        if (!f.startsWith(`${base}.saving-`) || !f.endsWith('.part')) continue;
        const full = path.join(dir, f);
        try {
          if (Date.now() - fs.statSync(full).mtimeMs > 3600_000) fs.rmSync(full, { force: true });
        } catch {}
      }
    } catch {}
    return null;
}

function readWholeProjectFile(filePath) {
  if (fs.statSync(filePath).size > WHOLE_READ_LIMIT) throw new Error('This project file is over 2 GB, too large to read in one piece. Open it from Recent Projects or Open Project instead. The file hasn’t been changed.');
  return fs.readFileSync(filePath);
}
const WHOLE_READ_LIMIT = 2 ** 31 - 1;

ipcMain.handle('read-project-file', async (_event, filePath) => {
  try {
    const problem = prepareProjectFile(filePath);
    if (problem) return { success: false, error: problem };
    const fileBuffer = readWholeProjectFile(filePath);
    setCurrentProjectFile(filePath);
    return {
      success: true,
      filePath,
      fileName: path.basename(filePath),
      data: fileBuffer,
    };
  } catch (error) {
    console.error('Failed to read project file:', error);
    return { success: false, error: error.message };
  }
});

const projectArchive = require('./projectArchive.cjs');
const openArchives = new Map();
const watchedArchiveOwners = new WeakSet();
function closeProjectArchive(handle) {
  const entry = openArchives.get(handle);
  if (!entry) return;
  openArchives.delete(handle);
  entry.archive.handle.close().catch(() => {});
}
function archiveFor(event, handle) {
  const entry = openArchives.get(handle);
  if (!entry || entry.owner !== event.sender.id) throw new Error('This project file is no longer open. Open it again.');
  return entry.archive;
}
async function openArchiveFor(event, filePath) {
  try {
    const archive = await projectArchive.openArchive(filePath);
    const handle = crypto.randomUUID(), sender = event.sender;
    openArchives.set(handle, { archive, owner: sender.id });
    if (!watchedArchiveOwners.has(sender)) {
      watchedArchiveOwners.add(sender);
      const owner = sender.id;
      sender.once('destroyed', () => { for (const [h, e] of openArchives) if (e.owner === owner) closeProjectArchive(h); });
    }
    setCurrentProjectFile(filePath);
    return { success: true, handle, filePath, fileName: path.basename(filePath), names: [...archive.entries.keys()] };
  } catch (error) {
    if (!(error instanceof projectArchive.ArchiveDamaged)) throw error;
    if (fs.statSync(filePath).size <= WHOLE_READ_LIMIT) return { success: false, damaged: true, filePath };
    return { success: false, error: 'This project file is damaged and over 2 GB, so it can’t be repaired here. The file hasn’t been changed.' };
  }
}

ipcMain.handle('open-project-archive', async (event, filePath) => {
  try {
    const problem = prepareProjectFile(filePath);
    if (problem) return { success: false, error: problem };
    return await openArchiveFor(event, filePath);
  } catch (error) {
    console.error('Failed to open project file:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('open-project-archive-dialog', async (event) => {
  try {
    const targetWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const result = await dialog.showOpenDialog(targetWindow, {
      title: 'Open Project',
      defaultPath: defaultProjectsDir,
      filters: [
        { name: 'Flourish Projects', extensions: ['flourish', 'zip'] },
        { name: 'All Files', extensions: ['*'] },
      ],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths.length) return { success: false, canceled: true };
    return await openArchiveFor(event, result.filePaths[0]);
  } catch (error) {
    console.error('Failed to open project:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('read-project-archive-entry', async (event, { handle, name } = {}) => {
  try { return { success: true, data: await projectArchive.readEntry(archiveFor(event, handle), name) }; }
  catch (error) { return { success: false, error: error.message }; }
});

ipcMain.handle('store-project-archive-entry', async (event, { handle, name, projectId, type, ext } = {}) => {
  try {
    if (typeof name !== 'string' || !name.startsWith('assets/')) throw new Error('Only media files are copied into the media store.');
    const data = await projectArchive.readEntry(archiveFor(event, handle), name);
    const relPath = require('./immutableAsset.cjs').writeImmutableAsset(projectAssetDir(projectId), { type, ext: ext || 'bin', data }, writeFileAtomicSync);
    return { success: true, relPath };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('close-project-archive', (event, handle) => {
  if (openArchives.get(handle)?.owner === event.sender.id) closeProjectArchive(handle);
  return { success: true };
});

ipcMain.handle('project-file-exists', (_event, filePath) => isProjectFilePath(filePath) && fs.existsSync(filePath));

ipcMain.handle('list-project-files', async () => {
  try {
    if (!fs.existsSync(defaultProjectsDir)) {
      return { success: true, files: [] };
    }

    const entries = fs.readdirSync(defaultProjectsDir, { withFileTypes: true });
    const files = entries
      .filter((e) => e.isFile() && /\.(flourish|zip)$/i.test(e.name))
      .map((e) => {
        const fullPath = path.join(defaultProjectsDir, e.name);
        const stat = fs.statSync(fullPath);
        return {
          name: e.name,
          path: fullPath,
          size: stat.size,
          modified: stat.mtimeMs,
        };
      })
      .sort((a, b) => b.modified - a.modified);

    return { success: true, files };
  } catch (error) {
    console.error('Failed to list project files:', error);
    return { success: false, error: error.message, files: [] };
  }
});

ipcMain.handle('reveal-in-explorer', async (_event, dirPath) => {
  try {
    if (typeof dirPath === 'string' && fs.statSync(dirPath, { throwIfNoEntry: false })?.isDirectory()) {
      shell.openPath(dirPath);
      return { success: true };
    }
    return { success: false, error: 'Directory not found' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});
