const { contextBridge, ipcRenderer } = require('electron');

let __bufferedWindowType = null;
let __windowTypeCb = null;
ipcRenderer.on('window-type', (event, data) => {
  __bufferedWindowType = data;
  if (__windowTypeCb) { try { __windowTypeCb(data); } catch {} }
});

function subscribe(channel, callback) {
  const listener = (_event, data) => callback(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('electronAPI', {
  editorSpeech: {
    voices: () => ipcRenderer.invoke('editor-speech-voices'),
    speak: request => ipcRenderer.invoke('editor-speech-speak', request),
    stop: () => ipcRenderer.invoke('editor-speech-stop'),
  },
  buildDesktopGame: (project, gameFiles, storedFiles) =>
    ipcRenderer.invoke('build-desktop-game', { project, gameFiles, storedFiles }),
  buildCopiesStoredMedia: true,

  cancelBuild: () => ipcRenderer.send('cancel-build'),
  buildToolsStatus: (kind) => ipcRenderer.invoke('build-tools-status', kind),
  importBuildTools: (kind) => ipcRenderer.invoke('import-build-tools', kind),
  downloadBuildTools: (kind) => ipcRenderer.invoke('download-build-tools', kind),
  onBuildToolsDownloadProgress: (callback) =>
    subscribe('build-tools-download-progress', callback),
  steamSupportStatus: () => ipcRenderer.invoke('steam-support-status'),
  downloadSteamSupport: () => ipcRenderer.invoke('download-steam-support'),
  onSteamSupportProgress: (callback) => subscribe('steam-support-progress', callback),

  onBuildProgress: (callback) =>
    subscribe('build-progress', callback),
  
  openManagerWindow: (config) => 
    ipcRenderer.send('open-manager-window', config),
  
  focusMainWindow: () => 
    ipcRenderer.send('focus-main-window'),
  
  focusManagerWindow: (type) =>
    ipcRenderer.send('focus-manager-window', type),
  
  closeAllManagerWindows: () => 
    ipcRenderer.send('close-all-manager-windows'),

  saveFromWindow: () => ipcRenderer.invoke('save-from-window'),
  onSaveFromWindow: (callback) => subscribe('save-from-window', callback),
  saveFromWindowDone: (saved) => ipcRenderer.send('save-from-window-done', saved),
  
  onWindowType: (callback) => {
    __windowTypeCb = callback;
    if (__bufferedWindowType) { try { callback(__bufferedWindowType); } catch {} }
  },
  
  projectSession: (message) => ipcRenderer.sendSync('project-session', message),
  onProjectSessionUpdate: (callback) => subscribe('project-session-update', callback),
  syncProjectState: (projectData) =>
    ipcRenderer.send('sync-project-state', projectData),

  onProjectStateUpdate: (callback) =>
    subscribe('project-state-update', callback),

  syncEditorContext: (context) =>
    ipcRenderer.send('sync-editor-context', context),

  onEditorContextUpdate: (callback) =>
    ipcRenderer.on('editor-context-update', (event, context) => callback(context)),

  onPanelWindowState: (callback) =>
    ipcRenderer.on('panel-window-state', (event, panels) => callback(panels)),

  syncInGameState: (state) =>
    ipcRenderer.send('sync-ingame-state', state),

  onInGameStateUpdate: (callback) =>
    ipcRenderer.on('ingame-state-update', (event, state) => callback(state)),
  
  onRequestSaveBeforeQuit: (callback) =>
    subscribe('request-save-before-quit', callback),
  onMenuCommand: (callback) => subscribe('menu-command', callback),

  prepareProjectClose: (discard = false) => ipcRenderer.sendSync('prepare-project-close', { discard }),
  setStudioDraftState: (state) => ipcRenderer.sendSync('studio-draft-state', state),
  writeDraftRecovery: (record) => ipcRenderer.invoke('write-draft-recovery', record),
  readDraftRecovery: () => ipcRenderer.invoke('read-draft-recovery'),
  onStudioDraftsChanged: (callback) => subscribe('studio-drafts-changed', callback),
  onReviewStudioDrafts: (callback) => subscribe('review-studio-drafts', callback),
  reviewStudioDraft: (id) => ipcRenderer.send('review-studio-drafts', id),
  confirmQuit: (discard = false) =>
    ipcRenderer.send('confirm-quit', { discard }),
  
  cancelQuit: () =>
    ipcRenderer.send('cancel-quit'),

  saveProjectExport: (data, filename, filePath) =>
    ipcRenderer.invoke('save-project-export', { data, filename, filePath }),

  exportStreamStart: (filename, filePath, options = {}) =>
    ipcRenderer.invoke('export-stream-start', { filename, filePath, zip64: options.zip64 === true }),
  exportStreamChunk: (chunk) =>
    ipcRenderer.invoke('export-stream-chunk', chunk),
  exportStreamEnd: () =>
    ipcRenderer.invoke('export-stream-end'),
  exportStreamAbort: () =>
    ipcRenderer.invoke('export-stream-abort'),

  writeProjectAsset: (projectId, type, id, ext, data) =>
    ipcRenderer.invoke('write-project-asset', { projectId, type, id, ext, data }),
  readProjectAsset: (projectId, relPath) =>
    ipcRenderer.invoke('read-project-asset', { projectId, relPath }),
  deleteProjectAsset: (projectId, relPath) =>
    ipcRenderer.invoke('delete-project-asset', { projectId, relPath }),
  listProjectStores: () => ipcRenderer.invoke('list-project-stores'),
  removeProjectStore: (id) => ipcRenderer.invoke('remove-project-store', { id }),
  listProjectAssets: (projectId) =>
    ipcRenderer.invoke('list-project-assets', { projectId }),
  getProjectAssetSizes: (projectId) =>
    ipcRenderer.invoke('get-project-asset-sizes', { projectId }),
  buildCacheLookup: (store, rel, variant) => ipcRenderer.invoke('build-cache-lookup', { store, rel, variant }),
  buildCachePut: (store, rel, variant, ext, data, kept) => ipcRenderer.invoke('build-cache-put', { store, rel, variant, ext, data, kept }),
  buildCacheRead: (store, cacheRel) => ipcRenderer.invoke('build-cache-read', { store, cacheRel }),
  buildCachePrune: (store) => ipcRenderer.invoke('build-cache-prune', { store }),
  projectVersionsRecord: (projectId, json, title, summary) => ipcRenderer.invoke('project-versions-record', { projectId, json, title, summary }),
  projectVersionsList: (projectId) => ipcRenderer.invoke('project-versions-list', { projectId }),
  projectVersionsRead: (projectId, id) => ipcRenderer.invoke('project-versions-read', { projectId, id }),

  setHubActive: (isActive) =>
    ipcRenderer.send('set-hub-active', isActive),

  getAppVersion: () =>
    ipcRenderer.invoke('get-app-version'),

  onUpdateStatus: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('update-status', handler);
    return () => ipcRenderer.removeListener('update-status', handler);
  },

  installUpdate: () =>
    ipcRenderer.invoke('install-update'),

  checkForUpdates: () =>
    ipcRenderer.invoke('check-for-updates'),

  getUpdateLogPath: () =>
    ipcRenderer.invoke('get-update-log-path'),

  openUpdateLog: () =>
    ipcRenderer.invoke('open-update-log'),
  openDocs: (page) =>
    ipcRenderer.invoke('open-docs', page),
  setContextMenuLabels: (labels) =>
    ipcRenderer.send('set-context-menu-labels', labels),

  getUserDataPaths: () =>
    ipcRenderer.invoke('get-user-data-paths'),

  saveProjectToPath: (data, filename, filePath, ext, defaultDir) =>
    ipcRenderer.invoke('save-project-to-path', { data, filename, filePath, ext, defaultDir }),

  openProjectDialog: () =>
    ipcRenderer.invoke('open-project-dialog'),

  openFileDialog: (opts) =>
    ipcRenderer.invoke('open-file-dialog', opts),

  readProjectFile: (filePath) =>
    ipcRenderer.invoke('read-project-file', filePath),

  openProjectArchive: (filePath) => ipcRenderer.invoke('open-project-archive', filePath),
  openProjectArchiveDialog: () => ipcRenderer.invoke('open-project-archive-dialog'),
  readProjectArchiveEntry: (handle, name) => ipcRenderer.invoke('read-project-archive-entry', { handle, name }),
  storeProjectArchiveEntry: (handle, name, projectId, type, ext) => ipcRenderer.invoke('store-project-archive-entry', { handle, name, projectId, type, ext }),
  closeProjectArchive: (handle) => ipcRenderer.invoke('close-project-archive', handle),
  projectFileExists: (filePath) => ipcRenderer.invoke('project-file-exists', filePath),

  listProjectFiles: () =>
    ipcRenderer.invoke('list-project-files'),

  revealInExplorer: (dirPath) =>
    ipcRenderer.invoke('reveal-in-explorer', dirPath),

  onOpenFile: (callback) =>
    ipcRenderer.on('open-file', (_event, filePath) => callback(filePath)),

  androidToolchainStatus: () =>
    ipcRenderer.invoke('android-toolchain-status'),

  installAndroidToolchain: () =>
    ipcRenderer.invoke('android-toolchain-install'),

  onAndroidToolchainProgress: (callback) =>
    ipcRenderer.on('android-toolchain-progress', (_event, data) => callback(data)),

  buildAndroidGame: (project, androidFiles, options, storedFiles) =>
    ipcRenderer.invoke('build-android-game', { project, androidFiles, options, storedFiles }),

  onAndroidBuildProgress: (callback) =>
    subscribe('android-build-progress', callback),

  androidKeyStatus: () => ipcRenderer.invoke('android-key-status'),
  chooseAndroidKey: (options) => ipcRenderer.invoke('android-key-choose', options),
  useAndroidKey: (values) => ipcRenderer.invoke('android-key-use', values),
  saveAndroidKeyCopy: (options) => ipcRenderer.invoke('android-key-save-copy', options),
});
