
export type ManagerWindowType =
  | 'scenes'
  | 'characters'
  | 'ui'
  | 'assets'
  | 'variables'
  | 'commonEvents'
  | 'settings'
  | 'templates'
  | 'inspector'
  | 'canvas'
  | 'ingame-canvas'
  | 'ingame-properties'
  | 'testplay';

export interface PanelWindowState {
  inspector: boolean;
  canvas: boolean;
  ingameCanvas: boolean;
  ingameProperties: boolean;
}

export interface InGameUIState {
  selectedElement: string | null;
  selectedThemeId: string | null;
  confirmPreviewVariant: string;
  phonePreviewView: string;
}

export interface EditorContext {
  activeTab: string;
  uiEditorMode: 'screens' | 'ingame';
  activeSceneId: string;
  selectedCommandIndex: number | null;
  activeMenuScreenId: string | null;
  selectedUIElementIds: string[];
  activeCharacterId: string | null;
  selectedVariableId: string | null;
}

interface WindowConfig {
  type: ManagerWindowType;
  width: number;
  height: number;
  title: string;
  minWidth?: number;
  minHeight?: number;
}

const WINDOW_CONFIGS: Record<ManagerWindowType, WindowConfig> = {
  scenes: {
    type: 'scenes',
    width: 1200,
    height: 800,
    title: 'Scenes Manager'
  },
  characters: {
    type: 'characters',
    width: 1000,
    height: 700,
    title: 'Characters Manager'
  },
  ui: {
    type: 'ui',
    width: 1200,
    height: 800,
    title: 'UI Screens Manager'
  },
  assets: {
    type: 'assets',
    width: 900,
    height: 700,
    title: 'Asset Manager'
  },
  variables: {
    type: 'variables',
    width: 800,
    height: 600,
    title: 'Variables Manager'
  },
  commonEvents: {
    type: 'commonEvents',
    width: 1000,
    height: 700,
    title: 'Common Events Manager'
  },
  settings: {
    type: 'settings',
    width: 700,
    height: 600,
    title: 'Settings Manager'
  },
  templates: {
    type: 'templates',
    width: 1000,
    height: 700,
    title: 'Template Gallery'
  },
  inspector: {
    type: 'inspector',
    width: 420,
    height: 820,
    title: 'Properties',
    minWidth: 260,
    minHeight: 320
  },
  canvas: {
    type: 'canvas',
    width: 760,
    height: 560,
    title: 'Scene Canvas',
    minWidth: 320,
    minHeight: 240
  },
  'ingame-canvas': {
    type: 'ingame-canvas',
    width: 760,
    height: 560,
    title: 'In-Game UI Canvas',
    minWidth: 320,
    minHeight: 240
  },
  'ingame-properties': {
    type: 'ingame-properties',
    width: 360,
    height: 820,
    title: 'In-Game UI Properties',
    minWidth: 280,
    minHeight: 320
  },
  testplay: {
    type: 'testplay',
    width: 1280,
    height: 760,
    title: 'Test Play',
    minWidth: 480,
    minHeight: 360
  }
};

export const isElectron = (): boolean => {
  return navigator.userAgent.toLowerCase().includes('electron');
};

export const openManagerWindow = (type: ManagerWindowType): void => {
  if (!isElectron()) {
    console.warn('Multi-window support only available in Electron');
    return;
  }

  const config = WINDOW_CONFIGS[type];
  
  if ((window as any).electronAPI?.openManagerWindow) {
    (window as any).electronAPI.openManagerWindow({
      type: config.type,
      width: config.width,
      height: config.height,
      title: config.title,
      minWidth: config.minWidth,
      minHeight: config.minHeight
    });
  } else {
    console.error('Electron API not available for window management');
  }
};

export const isMultiWindowSupported = (): boolean => {
  return isElectron() && !!(window as any).electronAPI?.openManagerWindow;
};

export const isManagerWindow = (): boolean => {
  return !!(window as any).__IS_MANAGER_WINDOW__;
};

export const getManagerWindowType = (): ManagerWindowType | null => {
  try {
    const fromSearch = new URLSearchParams(window.location.search).get('manager');
    if (fromSearch) return fromSearch as ManagerWindowType;
    const m = /[?&#]manager=([^&#]+)/.exec(window.location.href);
    return m ? (decodeURIComponent(m[1]) as ManagerWindowType) : null;
  } catch {
    return null;
  }
};

export const syncEditorContext = (context: EditorContext): void => {
  (window as any).electronAPI?.syncEditorContext?.(context);
};

export const onEditorContextUpdate = (callback: (context: EditorContext) => void): boolean => {
  if ((window as any).electronAPI?.onEditorContextUpdate) {
    (window as any).electronAPI.onEditorContextUpdate(callback);
    return true;
  }
  return false;
};

export const onPanelWindowState = (callback: (panels: PanelWindowState) => void): void => {
  (window as any).electronAPI?.onPanelWindowState?.(callback);
};

export const syncInGameState = (state: InGameUIState): void => {
  (window as any).electronAPI?.syncInGameState?.(state);
};

export const onInGameStateUpdate = (callback: (state: InGameUIState) => void): void => {
  (window as any).electronAPI?.onInGameStateUpdate?.(callback);
};

export const focusMainWindow = (): void => {
  if (!isElectron()) return;
  
  if ((window as any).electronAPI?.focusMainWindow) {
    (window as any).electronAPI.focusMainWindow();
  }
};

export const focusManagerWindow = (type: ManagerWindowType): void => {
  if (!isElectron()) return;
  
  if ((window as any).electronAPI?.focusManagerWindow) {
    (window as any).electronAPI.focusManagerWindow(type);
  }
};

export const closeAllManagerWindows = (): void => {
  if (!isElectron()) return;
  
  if ((window as any).electronAPI?.closeAllManagerWindows) {
    (window as any).electronAPI.closeAllManagerWindows();
  }
};
