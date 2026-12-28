
import { VNID } from './index';

export interface PluginManifest {
    id: string;
    name: string;
    version: string;
    description: string;
    author: string;
    url?: string;
    engineVersion?: string;
    category: PluginCategory;
    target?: 'runtime' | 'editor' | 'both';
    capabilities: PluginCapability[];
    dependencies?: string[];
    icon?: string;
    license?: string;
    tags?: string[];
    settings?: PluginSettingField[];
}

export interface PluginSettingField {
    name: string;
    label?: string;
    type: 'string' | 'number' | 'boolean' | 'select';
    defaultValue?: string | number | boolean;
    options?: Array<{ label: string; value: string }>;
}

export type PluginCategory =
    | 'commands'
    | 'effects'
    | 'ui'
    | 'assets'
    | 'gameplay'
    | 'integration'
    | 'utility';

export type PluginCapability =
    | 'custom-commands'
    | 'custom-effects'
    | 'ui-panels'
    | 'asset-processing'
    | 'runtime-hooks'
    | 'variable-types'
    | 'export-targets';

export interface VNPlugin {
    manifest: PluginManifest;
    state: PluginState;
    installedAt: string;
    lastToggled?: string;
    config: Record<string, any>;
    source: string;
    includeInBuild?: boolean;
    resources?: Record<string, string>;
    hideInTestPlay?: boolean;
}

export type PluginState = 'installed' | 'enabled' | 'disabled' | 'error';

export interface PluginHooks {
    onLoad?: (api: PluginAPI) => void | Promise<void>;
    onEnable?: (api: PluginAPI) => void | Promise<void>;
    onDisable?: (api: PluginAPI) => void | Promise<void>;
    onUninstall?: (api: PluginAPI) => void | Promise<void>;
    onRuntimeInit?: (api: PluginAPI) => void | Promise<void>;
    onNewGame?: (api: PluginAPI) => void | Promise<void>;
    onRuntimeTick?: (api: PluginAPI, deltaMs: number) => void;
    onBeforeCommand?: (api: PluginAPI, command: any) => any | null;
    onAfterCommand?: (api: PluginAPI, command: any, result: any) => void;
    onSceneChange?: (api: PluginAPI, fromSceneId: string, toSceneId: string) => void;
    onVariableChange?: (api: PluginAPI, variableId: string, oldValue: any, newValue: any) => void;
    onSave?: (api: PluginAPI, saveData: any) => void;
    onLoadAfterSave?: (api: PluginAPI, saveData: any) => void;
}

export interface PluginAPI {
    manifest: PluginManifest;

    getVariable: (nameOrId: string) => string | number | boolean | undefined;
    setVariable: (nameOrId: string, value: string | number | boolean) => void;

    getProjectInfo: () => { title: string; version?: string; sceneCount: number; characterCount: number };
    getScenes: () => Array<{ id: string; name: string }>;
    getCharacters: () => Array<{ id: string; name: string }>;

    notify: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
    log: (...args: any[]) => void;

    getConfig: () => Record<string, any>;

    getResource?: (name: string) => string | undefined;

    getStorage: (key: string) => any;
    setStorage: (key: string, value: any) => void;

    registerCommand: (commandDef: CustomCommandDefinition) => void;
    registerEffect: (effectDef: CustomEffectDefinition) => void;
    registerPanel?: (panel: EditorPanelContribution) => void;
    registerMenuItem?: (item: EditorMenuItemContribution) => void;
    registerDatabaseCategory?: (category: EditorDatabaseCategory) => void;
    getRecords?: (categoryId: string) => ExtensionRecord[];
    registerUIElementType?: (def: EditorUIElementType) => void;
}

export interface UIElementRenderContext {
    getVariable: (nameOrId: string) => string | number | boolean | undefined;
    isEditor: boolean;
}

export interface EditorUIElementType {
    type: string;
    displayName: string;
    icon?: string;
    defaultProps?: Record<string, any>;
    defaultSize?: { width: number; height: number };
    inspector?: ExtensionFieldSpec[];
    render: (props: Record<string, any>, ctx: UIElementRenderContext) => string;
}

export interface EditorPanelContext {
    getProject: () => any;
    dispatch: (action: any) => void;
    notify: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
    getStorage: (key: string) => any;
    setStorage: (key: string, value: any) => void;
}

export interface EditorPanelContribution {
    id: string;
    title: string;
    icon?: string;
    render: (container: HTMLElement, ctx: EditorPanelContext) => void | (() => void);
}

export interface EditorMenuItemContribution {
    id: string;
    label: string;
    icon?: string;
    run: (ctx: EditorPanelContext) => void;
}

export type ExtensionFieldType = 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'color' | 'asset';

export interface ExtensionFieldSpec {
    key: string;
    label: string;
    type: ExtensionFieldType;
    options?: Array<{ label: string; value: string }>;
    default?: string | number | boolean;
    placeholder?: string;
}

export interface EditorDatabaseCategory {
    id: string;
    name: string;
    icon?: string;
    recordLabel?: string;
    titleField?: string;
    fields: ExtensionFieldSpec[];
}

export type ExtensionRecord = { id: string; [key: string]: any };

export interface CustomCommandDefinition {
    type: string;
    displayName: string;
    category: string;
    description: string;
    icon?: string;
    parameters: CustomCommandParameter[];
    handler: (params: Record<string, any>, api: PluginAPI) => void | { advance?: boolean } | Promise<void | { advance?: boolean }>;
}

export interface CustomCommandParameter {
    name: string;
    label: string;
    type: 'string' | 'number' | 'boolean' | 'select' | 'color' | 'variable' | 'asset';
    defaultValue?: any;
    required?: boolean;
    options?: Array<{ label: string; value: string }>;
    description?: string;
}

export interface CustomEffectRenderInfo {
    width: number;
    height: number;
    intensity: number;
    color?: string;
    params?: Record<string, any>;
    timeMs: number;
}

export interface CustomEffectDefinition {
    type: string;
    displayName: string;
    description: string;
    parameters: CustomCommandParameter[];
    render?: (ctx: CanvasRenderingContext2D, info: CustomEffectRenderInfo) => void;
    apply?: (params: Record<string, any>, api: PluginAPI) => void | Promise<void>;
    remove?: (api: PluginAPI) => void | Promise<void>;
}

export interface PluginRegistryEntry {
    pluginId: string;
    enabled: boolean;
    config: Record<string, any>;
    registeredCommands: string[];
    registeredEffects: string[];
}
