
import { VNProject } from '../types/project';
import { BuildProgress } from './gameBundler';
import { prepareAppIcon } from './appIcon';
import { shrinkOptionsFor } from './buildShrink';
import { electronLanguagesFor } from './chromiumLanguages';

const isElectron = typeof window !== 'undefined' && 
                   typeof (window as any).electronAPI !== 'undefined';

export type DesktopFormat = 'standalone' | 'installer' | 'folder';

export function steamAppIdOf(project: VNProject): number {
  const steam = project.buildOptions?.steam;
  const id = Number(String(steam?.appId ?? '').trim());
  return steam?.enabled && Number.isInteger(id) && id > 0 ? id : 0;
}

export async function buildDesktopGame(
  project: VNProject,
  onProgress: (progress: BuildProgress) => void,
  iconDataUrl?: string,
  desktopFormat: DesktopFormat = 'standalone',
  signal?: AbortSignal,
  steamGuide?: string
): Promise<Blob> {
  
  const report = onProgress;
  onProgress = progress => { signal?.throwIfAborted(); report(progress); };
  signal?.throwIfAborted();
  if (!isElectron) {
    throw new Error('Desktop builds are only available in the Electron version of Flourish Visual Novel Engine. Please use the desktop app to create a desktop build.');
  }
  
  onProgress({ step: 'prepare', progress: 10, message: 'Preparing desktop build...' });
  const customIcon = iconDataUrl ? await prepareAppIcon(iconDataUrl, signal) : null;
  signal?.throwIfAborted();

  const { generateStandaloneHTML, collectAllAssets, buildLeanProject, dataURLToBlob } = await import('./gameBundler');

  onProgress({ step: 'generate', progress: 20, message: 'Generating game files...' });

  const { prepareGameAssets, pruneUnusedAssets } = await import('./gameBundler');
  const prunedResult = pruneUnusedAssets(project);
  if (prunedResult.pruned > 0) console.log(`[Desktop Build] Skipped ${prunedResult.pruned} unused asset(s)`);
  project = prunedResult.project;
  const gameFiles: Record<string, string | ArrayBuffer> = {};
  const storedFiles: { name: string; store: string; rel: string; label: string }[] = [];
  const copiesStored = (window as any).electronAPI?.buildCopiesStoredMedia === true;
  const resolvedProject = await prepareGameAssets(project, (rel, bytes) => {
    gameFiles[rel] = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  }, onProgress, copiesStored ? (name, store, rel, label) => { storedFiles.push({ name, store, rel, label }); } : undefined,
    shrinkOptionsFor(project, 'desktop'));

  const assetUrls = collectAllAssets(resolvedProject);
  const leanProject = buildLeanProject(resolvedProject, assetUrls);

  const htmlContent = await generateStandaloneHTML(leanProject);

  onProgress({ step: 'assets', progress: 25, message: 'Collecting assets...' });
  gameFiles['index.html'] = htmlContent;
  
  let assetCount = 0;
  for (const [name, dataUrl] of Object.entries(assetUrls)) {
    assetCount++;
    const progressPercent = 25 + (assetCount / Object.keys(assetUrls).length) * 15;
    
    onProgress({
      step: 'assets',
      progress: progressPercent,
      message: `Processing asset ${assetCount}/${Object.keys(assetUrls).length}...`
    });

    if (dataUrl.startsWith('data:')) {
      try {
        const blob = dataURLToBlob(dataUrl);
        const arrayBuffer = await blob.arrayBuffer();
        gameFiles[`assets/${name}`] = arrayBuffer;
      } catch {
        throw new Error(`Couldn't package the asset "${name}" — its stored data appears damaged. Try re-importing that file in the editor, then build again.`);
      }
    }
  }
  
  onProgress({ step: 'generate', progress: 40, message: 'Creating Electron configuration...' });

  const hasCustomIcon = !!customIcon;
  if (customIcon) gameFiles['icon.png'] = customIcon.bytes;

  const { getOfflineRuntime } = await import('./offlineRuntime');
  gameFiles['THIRD_PARTY_NOTICES.txt'] = getOfflineRuntime().notices;
  
  const appName = project.title || 'Visual Novel Game';
  const packageName = appName.toLowerCase().replace(/[^a-z0-9]/g, '-');

  const buildFiles = [
    'main.js',
    'preload.js',
    'index.html',
    'assets/**/*'
  ];
  if (hasCustomIcon) buildFiles.push('icon.png');
  const steamAppId = steamAppIdOf(project);
  if (steamAppId) buildFiles.push('steam/**/*');

  const isInstaller = desktopFormat === 'installer';

  const winConfig: Record<string, unknown> = {
    target: isInstaller ? 'nsis' : desktopFormat === 'folder' ? 'dir' : 'portable',
    icon: hasCustomIcon ? 'icon.png' : undefined,
  };

  const nsisConfig: Record<string, unknown> | undefined = isInstaller
    ? {
        oneClick: false,
        allowToChangeInstallationDirectory: true,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: appName,
      }
    : undefined;

  const macConfig: Record<string, unknown> = { target: 'dir' };
  const linuxConfig: Record<string, unknown> = { target: 'dir' };
  if (hasCustomIcon) {
    macConfig.icon = 'icon.png';
    linuxConfig.icon = 'icon.png';
  }
  
  gameFiles['package.json'] = JSON.stringify({
    name: packageName,
    productName: appName,
    version: '1.0.0',
    description: appName,
    main: 'main.js',
    scripts: {
      start: 'electron .',
      build: 'electron-builder',
      'build:win': 'electron-builder --win',
      'build:mac': 'electron-builder --mac',
      'build:linux': 'electron-builder --linux'
    },
    author: project.author || 'Unknown',
    license: 'MIT',
    devDependencies: {
      'electron': '28.3.3',
      'electron-builder': '^24.13.3'
    },
    build: {
      appId: `com.${packageName}.app`,
      productName: appName,
      electronVersion: '28.3.3',
      npmRebuild: false,
      directories: {
        output: 'dist'
      },
      files: buildFiles,
      extraFiles: [{ from: 'THIRD_PARTY_NOTICES.txt', to: 'THIRD_PARTY_NOTICES.txt' }],
      ...(steamAppId ? { asarUnpack: ['steam/**'] } : {}),
      electronLanguages: electronLanguagesFor(project),
      win: winConfig,
      mac: macConfig,
      linux: linuxConfig,
      ...(nsisConfig ? { nsis: nsisConfig } : {})
    }
  }, null, 2);
  
  const safeTitle = (project.title || 'Visual Novel')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/`/g, '\\`')
    .replace(/\$/g, '\\$');

  gameFiles['main.js'] = `const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');
const fs = require('fs');

// GPU stability on Windows + prevent renderer from being suspended when
// the window loses focus (avoids black screen on alt-tab while maximised).
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('use-angle', 'd3d11');
}
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

// Single-instance lock prevents duplicate background processes
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) { app.quit(); }

let mainWindow;
let splashWindow;
const saveDir = path.join(app.getPath('userData'), 'saves');

if (!fs.existsSync(saveDir)) {
  fs.mkdirSync(saveDir, { recursive: true });
}

const GAME_TITLE = '${safeTitle}';
// Steam (Build Game → Desktop → Add Steam features). 0 = not a Steam build. If Steam isn't running, or the player
// doesn't own the game on Steam, the game still plays; it just can't unlock achievements on Steam.
const STEAM_APP_ID = ${steamAppId};
let steam = null;
if (STEAM_APP_ID) {
  try {
    const steamworks = require(path.join(__dirname, 'steam', 'index.js'));
    steam = steamworks.init(STEAM_APP_ID);
    steamworks.electronEnableSteamOverlay();
  } catch (e) { steam = null; console.warn('Steam is not available:', e && e.message); }
}
ipcMain.handle('steam-achievement', (_event, name) => {
  try { return !!steam && steam.achievement.activate(String(name)); } catch { return false; }
});
ipcMain.handle('steam-status', () => {
  try { return { running: !!steam, steamDeck: !!steam && steam.utils.isSteamRunningOnSteamDeck() }; } catch { return { running: false, steamDeck: false }; }
});
// Exit Game: the game has saved into its autosave slot and asks to close. What the page stored is written to disk first.
ipcMain.on('app-quit', () => {
  try { session.defaultSession.flushStorageData(); } catch (e) { /* the game closes anyway */ }
  app.quit();
});
// Start in full screen (Build Game → Desktop): the game's own full screen, so its Settings toggle still works.
const START_FULLSCREEN = ${project.buildOptions?.desktopFullscreen ? 'true' : 'false'};
const ICON_PATH = path.join(__dirname, 'icon.png');
const HAS_ICON = fs.existsSync(ICON_PATH);

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 480,
    height: 320,
    frame: false,
    transparent: false,
    backgroundColor: '#000000',
    resizable: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    show: true,
    icon: HAS_ICON ? ICON_PATH : undefined,
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });
  // Tiny inline HTML splash – renders in <50ms
  var splashHtml = '<!DOCTYPE html>'
    + '<html><head><style>'
    + 'body{margin:0;display:flex;flex-direction:column;align-items:center;'
    + 'justify-content:center;height:100vh;background:#000;'
    + 'font-family:Segoe UI,sans-serif;color:#fff;overflow:hidden}'
    + 'h1{font-size:1.8rem;margin:0 0 1.2rem;opacity:.95}'
    + '.bw{width:200px;height:4px;border-radius:4px;'
    + 'background:rgba(255,255,255,.15);overflow:hidden}'
    + '.b{height:100%;width:30%;border-radius:4px;'
    + 'background:linear-gradient(90deg,#ff00a5,#8a2be2);'
    + 'animation:l 1.2s ease-in-out infinite alternate}'
    + '@keyframes l{from{width:20%;margin-left:0}to{width:50%;margin-left:50%}}'
    + 'p{margin:.8rem 0 0;font-size:.8rem;opacity:.6}'
    + '</style></head><body>'
    + '<h1>' + GAME_TITLE + '</h1>'
    + '<div class="bw"><div class="b"></div></div>'
    + '<p>Loading...</p>'
    + '</body></html>';
  splashWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(splashHtml));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    backgroundColor: '#000000',
    show: false,
    icon: HAS_ICON ? ICON_PATH : undefined,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
      preload: path.join(__dirname, 'preload.js')
    },
    title: GAME_TITLE
  });

  // Remove the default menu bar for a clean game experience
  mainWindow.setMenuBarVisibility(false);

  mainWindow.loadFile('index.html');
  mainWindow.webContents.once('did-finish-load', () => {
    // In full screen, Escape belongs to the game (its pause menu). Holding it down still leaves full screen.
    mainWindow.webContents.executeJavaScript('navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(["Escape"]).catch(function(){})', true).catch(() => {});
    if (START_FULLSCREEN) mainWindow.webContents.executeJavaScript('document.documentElement.requestFullscreen().catch(function(){})', true).catch(() => {});
  });

  // Force repaint on focus to prevent stale black frames
  mainWindow.on('focus', () => {
    try { mainWindow.webContents.invalidate(); } catch {}
  });
  mainWindow.on('restore', () => {
    try { mainWindow.webContents.invalidate(); } catch {}
  });
  
  // Once the game HTML is painted, swap from splash to main window
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    // Hard fallback: if app.quit() or will-quit don't terminate us, force exit
    setTimeout(() => { process.exit(0); }, 2000);
  });
}

app.whenReady().then(() => {
  createSplashWindow();
  // Defer main window creation until splash is painted
  if (splashWindow) {
    splashWindow.webContents.once('did-finish-load', () => { createWindow(); });
    setTimeout(() => { if (!mainWindow) createWindow(); }, 3000);
  } else {
    createWindow();
  }
});

app.on('window-all-closed', () => {
  app.quit();
});

// Ensure the process actually terminates
app.on('will-quit', () => {
  setTimeout(() => { process.exit(0); }, 1500);
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createSplashWindow();
    createWindow();
  }
});

// Save names come from the game page. Only plain names are allowed (letters, numbers, spaces, dots,
// dashes and underscores; no folders, no "..") so a save can never reach outside the saves folder.
function savePath(key) {
  const name = String(key == null ? '' : key);
  if (!/^[\\p{L}\\p{N} _.\\-]{1,120}$/u.test(name) || name.startsWith('.') || name.includes('..')) {
    throw new Error('Invalid save name');
  }
  const file = path.resolve(saveDir, name + '.json');
  if (path.dirname(file) !== path.resolve(saveDir)) throw new Error('Invalid save name');
  return file;
}

// Simple save system - replaces localStorage with file system
ipcMain.handle('electron-save', async (event, key, value) => {
  try {
    const filePath = savePath(key);
    // Atomic: these are the PLAYER'S save games. A power cut mid-write must not corrupt the slot
    // file — write a sidecar, then rename it into place.
    const tmpPath = filePath + '.part';
    fs.writeFileSync(tmpPath, JSON.stringify(value));
    try { fs.renameSync(tmpPath, filePath); }
    catch (e) { try { fs.rmSync(tmpPath, { force: true }); } catch {} throw e; }
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('electron-load', async (event, key) => {
  try {
    const filePath = savePath(key);
    if (!fs.existsSync(filePath)) return { success: false, data: null };
    const data = fs.readFileSync(filePath, 'utf8');
    return { success: true, data: JSON.parse(data) };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('electron-delete', async (event, key) => {
  try {
    const filePath = savePath(key);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('electron-list-keys', async () => {
  try {
    const files = fs.readdirSync(saveDir);
    const keys = files.filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));
    return { success: true, keys };
  } catch (error) {
    return { success: false, error: error.message };
  }
});
`;
  
  onProgress({ step: 'generate', progress: 42, message: 'Creating preload script...' });
  
  const preloadJs = `const { contextBridge, ipcRenderer } = require('electron');

// Expose Electron storage API to replace localStorage
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  save: (key, value) => ipcRenderer.invoke('electron-save', key, value),
  load: (key) => ipcRenderer.invoke('electron-load', key),
  delete: (key) => ipcRenderer.invoke('electron-delete', key),
  listKeys: () => ipcRenderer.invoke('electron-list-keys'),
  // Exit Game: the game saves into its autosave slot first, then closes through this (2026-12-27).
  quitApp: () => ipcRenderer.send('app-quit'),
  // Steam (achievements); answers false when the game isn't running through Steam.
  steam: {
    unlock: (name) => ipcRenderer.invoke('steam-achievement', name),
    status: () => ipcRenderer.invoke('steam-status')
  }
});

// Override localStorage methods to use Electron file system
window.addEventListener('DOMContentLoaded', () => {
  const electronStorage = {
    getItem: async (key) => {
      const result = await window.electronAPI.load(key);
      return result.success ? result.data : null;
    },
    setItem: async (key, value) => {
      await window.electronAPI.save(key, value);
    },
    removeItem: async (key) => {
      await window.electronAPI.delete(key);
    },
    clear: async () => {
      const result = await window.electronAPI.listKeys();
      if (result.success) {
        for (const key of result.keys) {
          await window.electronAPI.delete(key);
        }
      }
    }
  };
  
  window.__electronStorage = electronStorage;
});
`;
  
  gameFiles['preload.js'] = preloadJs;
  
  onProgress({ step: 'finalize', progress: 45, message: 'Calling electron-builder...' });
  
  const electronAPI = (window as any).electronAPI;
  
  signal?.throwIfAborted();
  const unsubscribe = electronAPI.onBuildProgress?.((data: BuildProgress) => { if (!signal?.aborted) report(data); });
  let result;
  const desktopSide = { title: project.title, ...(steamAppId ? { steam: true, steamGuide } : {}) };
  try { result = copiesStored ? await electronAPI.buildDesktopGame(desktopSide, gameFiles, storedFiles) : await electronAPI.buildDesktopGame({ ...project, ...desktopSide }, gameFiles); }
  finally { if (typeof unsubscribe === 'function') unsubscribe(); }

  if (!result.success) {
    throw new Error(result.error || 'Failed to build desktop game');
  }
  
  onProgress({ step: 'complete', progress: 100, message: `Executable saved to: ${result.path}` });
  
  return new Blob([''], { type: 'text/plain' });
}
