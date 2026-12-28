
import { VNProject } from '../../types/project';
import {
    VNPlugin,
    PluginManifest,
    PluginHooks,
    PluginAPI,
    CustomCommandDefinition,
    CustomEffectDefinition,
    EditorPanelContribution,
    EditorPanelContext,
    EditorMenuItemContribution,
    EditorDatabaseCategory,
    ExtensionRecord,
    EditorUIElementType,
} from '../../types/plugins';
import { sameProjectValue } from '../../utils/projectHistory';
import type { PluginApprovalGate } from './pluginApproval';

export const ENGINE_VERSION = '2.0.0';

export const EXT_DB_STORAGE_PREFIX = '__extdb__';

type VarValue = string | number | boolean;
type NotifyType = 'info' | 'success' | 'warning' | 'error';

export interface PluginHostBridge {
    getProject: () => VNProject | null;
    dispatch: (action: any, history?: { group: string; withinMs?: number }) => unknown;
    notify: (message: string, type?: NotifyType) => void;
    failed?: (pluginName: string, error: string) => void;
    waiting?: (pluginIds: string[]) => void;
}

export interface PluginRuntimeBridge {
    getVariable: (nameOrId: string) => VarValue | undefined;
    setVariable: (nameOrId: string, value: VarValue) => void;
    notify?: (message: string, type?: NotifyType) => void;
}

interface KeptValue { seen: unknown; copy: any }

interface RunningPlugin {
    manifest: PluginManifest;
    source: string;
    hooks: PluginHooks;
    api: PluginAPI;
    gameApi: PluginAPI;
    kept: Map<string, KeptValue>;
    panels: Set<() => void>;
    nodes: Element[];
    hidden?: boolean;
    outdated?: boolean;
    stopped?: boolean;
    starting?: boolean;
    startValues?: Map<string, VarValue>;
}

const isGamePlugin = (manifest: PluginManifest) => manifest.target !== 'editor';
const hasFullTrust = (target?: PluginManifest['target']) => target === 'editor' || target === 'both';

const copyOf = (value: any): any => {
    if (value === null || typeof value !== 'object') return typeof value === 'function' ? undefined : value;
    try { return structuredClone(value); } catch { return JSON.parse(JSON.stringify(value)); }
};

const onPage = (): Element[] => typeof document === 'undefined' ? [] : [...Array.from(document.head.children), ...Array.from(document.body.children)];

const compareVersions = (a: string, b: string): number => {
    const pa = a.split('.').map(Number);
    const pb = b.split('.').map(Number);
    for (let i = 0; i < 3; i++) {
        const d = (pa[i] || 0) - (pb[i] || 0);
        if (d !== 0) return d;
    }
    return 0;
};

export class PluginManagerService {
    private static instance: PluginManagerService;
    private running = new Map<string, RunningPlugin>();
    private registeredCommands = new Map<string, { def: CustomCommandDefinition; pluginId: string }>();
    private registeredEffects = new Map<string, { def: CustomEffectDefinition; pluginId: string }>();
    private registeredPanels = new Map<string, { def: EditorPanelContribution; pluginId: string }>();
    private registeredMenuItems = new Map<string, { def: EditorMenuItemContribution; pluginId: string }>();
    private registeredDbCategories = new Map<string, { def: EditorDatabaseCategory; pluginId: string }>();
    private registeredUIElementTypes = new Map<string, { def: EditorUIElementType; pluginId: string }>();
    private listeners = new Set<() => void>();

    private host: PluginHostBridge | null = null;
    private samples: Array<{ bridge: PluginHostBridge; kept: Map<RunningPlugin, Map<string, KeptValue>> }> = [];
    private runtime: PluginRuntimeBridge | null = null;
    private approvalGate: PluginApprovalGate | null = null;
    private changed = false;
    private waitingForFocus = false;

    private constructor() {}

    setApprovalGate(gate: PluginApprovalGate | null): void {
        this.approvalGate = gate;
    }

    needsApproval(source: string): boolean {
        return !!this.approvalGate && !this.approvalGate.isApproved(source);
    }

    approvePlugin(source: string): void {
        this.approvalGate?.approve(source);
    }

    static getInstance(): PluginManagerService {
        if (!PluginManagerService.instance) {
            PluginManagerService.instance = new PluginManagerService();
        }
        return PluginManagerService.instance;
    }

    setHost(bridge: PluginHostBridge, sample = false): () => void {
        if (sample) {
            const entry = { bridge, kept: new Map<RunningPlugin, Map<string, KeptValue>>() };
            this.samples.push(entry);
            return () => { this.samples = this.samples.filter(each => each !== entry); this.followSoon(); };
        }
        if (this.host !== bridge) this.stopAll();
        this.host = bridge;
        return () => {
            if (this.host !== bridge) return;
            this.stopAll();
            this.host = null;
        };
    }

    setRuntime(bridge: PluginRuntimeBridge | null): void {
        this.runtime = bridge;
        if (!bridge) this.followSoon();
    }


    loadPlugin(source: string, project: VNProject, dispatch: (action: any) => void, resources?: Record<string, string>, shown?: PluginManifest): VNPlugin {
        const manifest = this.extractManifest(source);
        if (!manifest) throw new Error('Plugin must define a `manifest` object.');
        if (shown && (manifest.id !== shown.id || (manifest.target || 'runtime') !== (shown.target || 'runtime'))) {
            throw new Error('This plugin described itself differently from what the install prompt showed, so it wasn’t installed.');
        }

        const { valid, errors } = validatePluginManifest(manifest);
        if (!valid) throw new Error(errors.join(' '));

        if ((project.plugins || {})[manifest.id]) {
            throw new Error(`A plugin with id "${manifest.id}" is already installed.`);
        }

        if (manifest.engineVersion && compareVersions(manifest.engineVersion, ENGINE_VERSION) > 0) {
            throw new Error(`Requires engine ${manifest.engineVersion}+ (current: ${ENGINE_VERSION}).`);
        }
        for (const dep of manifest.dependencies || []) {
            if (!(project.plugins || {})[dep]) {
                throw new Error(`Missing dependency: "${dep}". Install it first.`);
            }
        }

        const plugin = createPlugin(manifest, source, {}, resources);
        this.approvePlugin(source);
        dispatch({ type: 'INSTALL_PLUGIN', payload: { plugin } });
        this.start(plugin);
        this.notifyListeners();
        return plugin;
    }

    enablePlugin(pluginId: string, project: VNProject, dispatch: (action: any) => void): void {
        const plugin = (project.plugins || {})[pluginId];
        if (plugin && this.needsApproval(plugin.source)) throw new Error('Allow this plugin to run first.');
        dispatch({ type: 'ENABLE_PLUGIN', payload: { pluginId } });
        if (!plugin) return;
        this.start(plugin);
        this.notifyListeners();
    }

    disablePlugin(pluginId: string, _project: VNProject, dispatch: (action: any) => void): void {
        this.stop(pluginId);
        dispatch({ type: 'DISABLE_PLUGIN', payload: { pluginId } });
        this.notifyListeners();
    }

    updatePlugin(pluginId: string, source: string, project: VNProject, dispatch: (action: any) => void, resources?: Record<string, string>): PluginManifest {
        const existing = (project.plugins || {})[pluginId];
        if (!existing) throw new Error('That plugin is not installed.');

        const manifest = this.extractManifest(source);
        if (!manifest) throw new Error('Plugin must define a `manifest` object.');
        const { valid, errors } = validatePluginManifest(manifest);
        if (!valid) throw new Error(errors.join(' '));
        if (manifest.id !== pluginId) {
            throw new Error(`This file is a different plugin ("${manifest.id}"), not an update for "${existing.manifest.name}" ("${pluginId}").`);
        }
        if (manifest.engineVersion && compareVersions(manifest.engineVersion, ENGINE_VERSION) > 0) {
            throw new Error(`Requires engine ${manifest.engineVersion}+ (current: ${ENGINE_VERSION}).`);
        }

        this.approvePlugin(source);
        this.stop(pluginId);
        dispatch({ type: 'UPDATE_PLUGIN', payload: { pluginId, manifest, source, ...(resources !== undefined ? { resources } : {}) } });
        if (existing.state === 'enabled') this.start({ manifest, source });
        this.notifyListeners();
        return manifest;
    }

    uninstallPlugin(pluginId: string, dispatch: (action: any) => void): void {
        this.stop(pluginId, true);
        dispatch({ type: 'UNINSTALL_PLUGIN', payload: { pluginId } });
        this.notifyListeners();
    }

    ensureLoaded(project: VNProject): string[] {
        const open = this.host?.getProject() ?? project;
        const enabled = new Map(Object.values(open.plugins || {}).filter(p => p.state === 'enabled').map(p => [p.manifest.id, p]));
        const held: string[] = [];
        for (const [id, run] of Array.from(this.running)) if (enabled.get(id)?.source !== run.source) this.stop(id);
        for (const [id, plugin] of enabled) {
            if (this.running.has(id)) continue;
            if (this.approvalGate && !this.approvalGate.mayRun(open, plugin)) held.push(id);
            else this.start(plugin);
        }
        this.follow();
        if (this.changed) this.notifyListeners();
        this.host?.waiting?.(held);
        return held;
    }


    private start({ manifest, source }: Pick<VNPlugin, 'manifest' | 'source'>): void {
        this.stop(manifest.id);
        const run = { manifest, source, hooks: {}, kept: new Map(), panels: new Set(), nodes: [] } as unknown as RunningPlugin;
        run.api = this.createPluginAPI(run, manifest.target !== 'both' && isGamePlugin(manifest));
        run.gameApi = manifest.target === 'both' ? this.createPluginAPI(run, true) : run.api;
        this.running.set(manifest.id, run);
        this.changed = true;
        this.noteAdditions(run, () => {
            run.hooks = this.parsePluginSource(run);
            run.starting = true;
            this.call(run, 'onLoad');
            this.call(run, 'onEnable');
            run.starting = false;
        });
        if (this.testPlayActive && this.hidesInTestPlay(run)) this.setHidden(run, true);
    }

    private stop(pluginId: string, uninstalling = false): void {
        const run = this.running.get(pluginId);
        if (!run) return;
        for (const close of Array.from(run.panels)) close();
        if (!run.hidden) this.call(run, 'onDisable');
        if (uninstalling) this.call(run, 'onUninstall');
        run.stopped = true;
        run.nodes.forEach(node => node.remove());
        this.running.delete(pluginId);
        this.unregisterFor(pluginId);
        this.changed = true;
    }

    private stopAll(): void {
        for (const id of Array.from(this.running.keys())) this.stop(id);
    }

    private call(run: RunningPlugin, hook: 'onLoad' | 'onEnable' | 'onDisable' | 'onUninstall'): void {
        try { run.hooks[hook]?.(run.api); }
        catch (e) {
            console.error(`[Plugin ${run.manifest.id}] ${hook} failed:`, e);
            if (hook === 'onLoad' || hook === 'onEnable') this.host?.failed?.(run.manifest.name, (e as Error)?.message ?? String(e));
        }
    }

    private noteAdditions(run: RunningPlugin, starting: () => void): void {
        const before = hasFullTrust(run.manifest.target) ? new Set(onPage()) : null;
        starting();
        if (before) run.nodes.push(...onPage().filter(node => !before.has(node)));
    }


    private place(run: RunningPlugin, inGame: boolean): PluginHostBridge | null {
        if (run.stopped) return null;
        return (inGame && this.samples[this.samples.length - 1]?.bridge) || this.host;
    }

    private keptFor(run: RunningPlugin, inGame: boolean): Map<string, KeptValue> {
        const sample = inGame && run.gameApi !== run.api ? this.samples[this.samples.length - 1] : undefined;
        if (!sample) return run.kept;
        if (!sample.kept.has(run)) sample.kept.set(run, new Map());
        return sample.kept.get(run)!;
    }

    private read(run: RunningPlugin, inGame: boolean, key: string): any {
        const now = this.place(run, inGame)?.getProject()?.pluginStorage?.[run.manifest.id]?.[key];
        const all = this.keptFor(run, inGame);
        let kept = all.get(key);
        if (kept && sameProjectValue(kept.seen, now)) kept.seen = now;
        else all.set(key, kept = { seen: now, copy: copyOf(now) });
        return kept.copy;
    }

    private store(run: RunningPlugin, inGame: boolean, key: string, value: any): unknown {
        const place = this.place(run, inGame), pluginId = run.manifest.id, all = this.keptFor(run, inGame);
        if (!place || run.outdated) return undefined;
        let own: any;
        try { own = copyOf(value); JSON.stringify(own); }
        catch (e) {
            console.error(`[Plugin ${pluginId}] setStorage("${key}") can't keep this value in a project:`, e);
            all.set(key, { seen: place.getProject()?.pluginStorage?.[pluginId]?.[key], copy: value });
            return undefined;
        }
        all.set(key, { seen: own, copy: value });
        return place.dispatch({ type: 'SET_PLUGIN_STORAGE', payload: { pluginId, key, value: own } }, { group: `plugin:${pluginId}:${key}`, withinMs: 2000 });
    }

    private follow(gameStarts = false): void {
        const project = this.host?.getProject();
        if (!project) return;
        for (const [id, run] of Array.from(this.running)) {
            if (isGamePlugin(run.manifest) ? !gameStarts && (this.runtime || this.samples.length) : gameStarts) continue;
            if (!run.outdated && !this.changedElsewhere(run, project)) continue;
            run.outdated = true;
            if (!gameStarts && !document.hasFocus()) {
                if (!this.waitingForFocus) window.addEventListener('focus', () => { this.waitingForFocus = false; this.follow(); if (this.changed) this.notifyListeners(); }, { once: true });
                this.waitingForFocus = true;
            } else this.start(run);
        }
    }

    private followSoon(): void {
        void Promise.resolve().then(() => {
            if (this.runtime || this.samples.length) return;
            this.follow();
            if (this.changed) this.notifyListeners();
        });
    }

    private changedElsewhere(run: RunningPlugin, project: VNProject): boolean {
        const stored = project.pluginStorage?.[run.manifest.id];
        return Array.from(run.kept).some(([key, kept]) => {
            if (key.startsWith(EXT_DB_STORAGE_PREFIX)) return false;
            if (!sameProjectValue(kept.seen, stored?.[key])) return true;
            kept.seen = stored?.[key];
            return false;
        });
    }

    private unregisterFor(pluginId: string): void {
        for (const [key, v] of Array.from(this.registeredCommands.entries())) {
            if (v.pluginId === pluginId) this.registeredCommands.delete(key);
        }
        for (const [key, v] of Array.from(this.registeredEffects.entries())) {
            if (v.pluginId === pluginId) this.registeredEffects.delete(key);
        }
        for (const [key, v] of Array.from(this.registeredPanels.entries())) {
            if (v.pluginId === pluginId) this.registeredPanels.delete(key);
        }
        for (const [key, v] of Array.from(this.registeredMenuItems.entries())) {
            if (v.pluginId === pluginId) this.registeredMenuItems.delete(key);
        }
        for (const [key, v] of Array.from(this.registeredDbCategories.entries())) {
            if (v.pluginId === pluginId) this.registeredDbCategories.delete(key);
        }
        for (const [key, v] of Array.from(this.registeredUIElementTypes.entries())) {
            if (v.pluginId === pluginId) this.registeredUIElementTypes.delete(key);
        }
    }


    getRegisteredCommands(): CustomCommandDefinition[] {
        return Array.from(this.registeredCommands.values()).map(v => v.def);
    }

    getCommand(type: string): CustomCommandDefinition | undefined {
        return this.registeredCommands.get(type)?.def;
    }

    getRegisteredEffects(): CustomEffectDefinition[] {
        return Array.from(this.registeredEffects.values()).map(v => v.def);
    }

    getEffect(type: string): CustomEffectDefinition | undefined {
        return this.registeredEffects.get(type)?.def;
    }

    getRegisteredPanels(): Array<{ panel: EditorPanelContribution; pluginId: string; hidden: boolean }> {
        return Array.from(this.registeredPanels.values()).map(v => ({ panel: v.def, pluginId: v.pluginId, hidden: !!this.running.get(v.pluginId)?.hidden }));
    }

    getRegisteredMenuItems(): Array<{ item: EditorMenuItemContribution; pluginId: string }> {
        return Array.from(this.registeredMenuItems.values()).map(v => ({ item: v.def, pluginId: v.pluginId }));
    }

    getRegisteredDbCategories(): Array<{ category: EditorDatabaseCategory; pluginId: string }> {
        return Array.from(this.registeredDbCategories.values()).map(v => ({ category: v.def, pluginId: v.pluginId }));
    }

    getRegisteredUIElementTypes(): Array<{ def: EditorUIElementType; pluginId: string }> {
        return Array.from(this.registeredUIElementTypes.values()).map(v => ({ def: v.def, pluginId: v.pluginId }));
    }

    getUIElementType(type: string): EditorUIElementType | undefined {
        return this.registeredUIElementTypes.get(type)?.def;
    }

    buildPanelContext(pluginId: string): EditorPanelContext {
        const run = this.running.get(pluginId);
        const place = () => (run ? this.place(run, false) : null);
        return {
            getProject: () => place()?.getProject() || null,
            dispatch: (action: any) => run && action?.type === 'SET_PLUGIN_STORAGE' && action.payload?.pluginId === pluginId
                ? this.store(run, false, action.payload.key, action.payload.value)
                : place()?.dispatch(action),
            notify: (message: string, type?: NotifyType) => place()?.notify(message, type),
            getStorage: (key: string) => run && this.read(run, false, key),
            setStorage: (key: string, value: any) => { if (run) this.store(run, false, key, value); },
        };
    }

    openPanel(panel: EditorPanelContribution, pluginId: string, container: HTMLElement, failed: () => void): () => void {
        const panels = this.running.get(pluginId)?.panels;
        let cleanup: void | (() => void);
        const close = () => {
            const last = cleanup;
            cleanup = undefined;
            panels?.delete(close);
            try { if (typeof last === 'function') last(); } catch (e) { console.error('[Extension panel] cleanup failed:', e); }
            container.innerHTML = '';
        };
        container.innerHTML = '';
        panels?.add(close);
        try { cleanup = panel.render(container, this.buildPanelContext(pluginId)); }
        catch (e) { console.error('[Extension panel] render failed:', e); failed(); }
        return close;
    }

    getApi(pluginId: string): PluginAPI | undefined {
        return this.running.get(pluginId)?.gameApi;
    }

    getCommandOwner(type: string): string | undefined {
        return this.registeredCommands.get(type)?.pluginId;
    }

    private testPlayActive = false;
    setTestPlayActive(active: boolean): void {
        if (this.testPlayActive === active) return;
        this.testPlayActive = active;
        for (const run of this.running.values()) if (active ? this.hidesInTestPlay(run) : run.hidden) this.setHidden(run, active);
        if (this.changed) this.notifyListeners();
    }

    private hidesInTestPlay(run: RunningPlugin): boolean {
        return !!this.host?.getProject()?.plugins?.[run.manifest.id]?.hideInTestPlay;
    }

    private setHidden(run: RunningPlugin, hidden: boolean): void {
        run.hidden = hidden;
        this.changed = true;
        if (!run.hooks.onDisable) return;
        if (hidden) this.call(run, 'onDisable');
        else this.noteAdditions(run, () => this.call(run, 'onEnable'));
    }


    invokeHook(hookName: keyof PluginHooks, ...args: any[]): void {
        if (hookName === 'onRuntimeInit') this.gameStarts();
        for (const [pluginId, run] of Array.from(this.running)) {
            const fn = run.hooks[hookName];
            if (typeof fn === 'function') {
                try { (fn as Function)(run.gameApi, ...args); }
                catch (err) { console.error(`[PluginManager] Hook ${hookName} failed for ${pluginId}:`, err); }
            }
        }
    }

    private gameStarts(): void {
        if (!this.samples.length) this.follow(true);
        this.samples.forEach(sample => sample.kept.clear());
        for (const run of this.running.values()) {
            if (isGamePlugin(run.manifest)) run.kept.forEach(kept => { kept.copy = copyOf(kept.seen); });
            run.startValues?.forEach((value, name) => this.runtime?.setVariable(name, value));
        }
        if (this.changed) this.notifyListeners();
    }


    addListener(cb: () => void): void { this.listeners.add(cb); }
    removeListener(cb: () => void): void { this.listeners.delete(cb); }
    private notifyListeners(): void { this.changed = false; this.listeners.forEach(cb => { try { cb(); } catch {} }); }


    private extractManifest(source: string): PluginManifest | null {
        try {
            const fn = new Function(`
                "use strict";
                ${this.sandboxPreamble()}
                return (() => {
${source}
                return typeof manifest !== 'undefined' ? manifest : (typeof plugin !== 'undefined' && plugin ? plugin.manifest : undefined);
                })();
            `);
            return fn() || null;
        } catch (err) {
            console.error('[PluginManager] Failed to read manifest:', err);
            return null;
        }
    }

    private sandboxPreamble(target?: PluginManifest['target']): string {
        if (hasFullTrust(target)) return '';
        const blocked = [
            'document', 'window', 'globalThis', 'self',
            'top', 'parent', 'frames', 'opener', 'frameElement', 'electronAPI',
            'fetch', 'XMLHttpRequest', 'WebSocket',
            'localStorage', 'sessionStorage', 'indexedDB',
            'Function',
            'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval',
            'requestAnimationFrame', 'queueMicrotask', 'importScripts', 'require',
        ];
        return blocked.map(g => `var ${g} = undefined;`).join('\n');
    }

    private parsePluginSource({ source, api, manifest }: RunningPlugin): PluginHooks {
        const target = manifest.target, fullTrust = hasFullTrust(target);
        try {
            if (!fullTrust && /\.\s*constructor\b/.test(source)) {
                throw new Error('Access to ".constructor" is blocked in the plugin sandbox.');
            }
            if (!fullTrust && /\beval\s*\(/.test(source)) {
                throw new Error('eval() is blocked in the plugin sandbox.');
            }
            const hooksFn = new Function('api', `
                "use strict";
                ${this.sandboxPreamble(target)}
                return (() => {
${source}
                return typeof plugin !== 'undefined' ? plugin : {};
                })();
            `);
            return (hooksFn(api) || {}) as PluginHooks;
        } catch (err) {
            console.error('[PluginManager] Failed to parse plugin source:', err);
            this.host?.failed?.(manifest.name, (err as Error).message);
            return {};
        }
    }


    private createPluginAPI(run: RunningPlugin, inGame: boolean): PluginAPI {
        const manifest = run.manifest, pluginId = manifest.id;
        const self = this;
        const project = () => self.place(run, inGame)?.getProject() || null;
        const playing = () => (run.stopped ? null : self.runtime);

        return {
            manifest,

            getVariable: (nameOrId: string) => {
                const game = playing();
                if (game) return game.getVariable(nameOrId);
                const p = project();
                if (!p) return undefined;
                const v = p.variables[nameOrId] || Object.values(p.variables).find(x => x.name.toLowerCase() === nameOrId.toLowerCase());
                return v ? v.defaultValue : undefined;
            },

            setVariable: (nameOrId: string, value: VarValue) => {
                const game = playing();
                if (game) { game.setVariable(nameOrId, value); return; }
                if (run.starting && isGamePlugin(manifest)) { (run.startValues ??= new Map()).set(nameOrId, value); return; }
                console.warn(`[Plugin ${pluginId}] setVariable("${nameOrId}") ignored — only writable during gameplay.`);
            },

            getProjectInfo: () => {
                const p = project();
                return {
                    title: p?.title || '',
                    version: p?.version,
                    sceneCount: p ? Object.keys(p.scenes).length : 0,
                    characterCount: p ? Object.keys(p.characters).length : 0,
                };
            },

            getScenes: () => {
                const p = project();
                return p ? Object.entries(p.scenes).map(([id, scene]) => ({ id, name: scene.name })) : [];
            },

            getCharacters: () => {
                const p = project();
                return p ? Object.entries(p.characters).map(([id, char]) => ({ id, name: char.name })) : [];
            },

            notify: (message: string, type?: NotifyType) => {
                (playing()?.notify || self.place(run, inGame)?.notify)?.(message, type);
            },

            log: (...args: any[]) => console.log(`[Plugin ${pluginId}]`, ...args),

            getConfig: () => {
                const defaults: Record<string, any> = {};
                for (const f of manifest.settings || []) if (f.defaultValue !== undefined) defaults[f.name] = f.defaultValue;
                const saved = project()?.plugins?.[pluginId]?.config || {};
                return { ...defaults, ...saved };
            },

            getResource: (name: string) => {
                return project()?.plugins?.[pluginId]?.resources?.[name];
            },

            getStorage: (key: string) => self.read(run, inGame, key),

            setStorage: (key: string, value: any) => { self.store(run, inGame, key, value); },

            registerCommand: (commandDef: CustomCommandDefinition) => {
                if (run.stopped) return;
                const fullType = commandDef.type.startsWith(pluginId + '.') ? commandDef.type : `${pluginId}.${commandDef.type}`;
                self.registeredCommands.set(fullType, { def: { ...commandDef, type: fullType }, pluginId });
                self.notifyListeners();
            },

            registerEffect: (effectDef: CustomEffectDefinition) => {
                if (run.stopped) return;
                const fullType = effectDef.type.startsWith(pluginId + '.') ? effectDef.type : `${pluginId}.${effectDef.type}`;
                self.registeredEffects.set(fullType, { def: { ...effectDef, type: fullType }, pluginId });
                self.notifyListeners();
            },

            registerPanel: (panel: EditorPanelContribution) => {
                if (run.stopped) return;
                const fullId = panel.id.startsWith(pluginId + '.') ? panel.id : `${pluginId}.${panel.id}`;
                self.registeredPanels.set(fullId, { def: { ...panel, id: fullId }, pluginId });
                self.notifyListeners();
            },

            registerMenuItem: (item: EditorMenuItemContribution) => {
                if (run.stopped) return;
                const fullId = item.id.startsWith(pluginId + '.') ? item.id : `${pluginId}.${item.id}`;
                self.registeredMenuItems.set(fullId, { def: { ...item, id: fullId }, pluginId });
                self.notifyListeners();
            },

            registerDatabaseCategory: (category: EditorDatabaseCategory) => {
                if (run.stopped) return;
                const fullId = category.id.startsWith(pluginId + '.') ? category.id : `${pluginId}.${category.id}`;
                self.registeredDbCategories.set(fullId, { def: { ...category, id: fullId }, pluginId });
                self.notifyListeners();
            },

            getRecords: (categoryId: string): ExtensionRecord[] => {
                const fullId = categoryId.startsWith(pluginId + '.') ? categoryId : `${pluginId}.${categoryId}`;
                const recs = self.read(run, inGame, `${EXT_DB_STORAGE_PREFIX}${fullId}`);
                return Array.isArray(recs) ? recs : [];
            },

            registerUIElementType: (def: EditorUIElementType) => {
                if (run.stopped) return;
                const fullType = def.type.startsWith(pluginId + '.') ? def.type : `${pluginId}.${def.type}`;
                self.registeredUIElementTypes.set(fullType, { def: { ...def, type: fullType }, pluginId });
                self.notifyListeners();
            },
        };
    }
}

export function createPlugin(
    manifest: PluginManifest,
    source: string,
    config: Record<string, any> = {},
    resources?: Record<string, string>
): VNPlugin {
    return {
        manifest,
        state: 'enabled',
        installedAt: new Date().toISOString(),
        config,
        source,
        ...(resources && Object.keys(resources).length > 0 ? { resources } : {}),
    };
}

export function validatePluginManifest(manifest: Partial<PluginManifest>): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    if (!manifest.id || !/^[a-z0-9.-]+$/i.test(manifest.id)) {
        errors.push('Plugin ID must contain only alphanumeric characters, dots, and hyphens.');
    }
    if (!manifest.name || manifest.name.trim().length === 0) errors.push('Plugin name is required.');
    if (!manifest.version || !/^\d+\.\d+\.\d+/.test(manifest.version)) {
        errors.push('Plugin version must follow semantic versioning (e.g. 1.0.0).');
    }
    if (!manifest.description) errors.push('Plugin description is required.');
    if (!manifest.author) errors.push('Plugin author is required.');
    if (!manifest.category) errors.push('Plugin category is required.');
    return { valid: errors.length === 0, errors };
}

export const pluginManager = PluginManagerService.getInstance();
