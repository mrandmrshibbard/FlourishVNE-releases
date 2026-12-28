
import React, { useState, useMemo, useCallback, useEffect, useReducer, useRef } from 'react';
import JSZip from 'jszip';
import { useTranslation } from 'react-i18next';
import { useProject } from '../contexts/ProjectContext';
import { VNPlugin, PluginManifest } from '../types/plugins';
import { PlusIcon, TrashIcon } from './icons';
import ConfirmationModal from './ui/ConfirmationModal';
import { readManifestInSandbox } from '../features/plugins/pluginManifestPeek';

const mimeFromName = (name: string): string => {
    const ext = name.split('.').pop()?.toLowerCase() || '';
    const map: Record<string, string> = {
        png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
        svg: 'image/svg+xml', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4',
        json: 'application/json', txt: 'text/plain', css: 'text/css', js: 'text/javascript',
    };
    return map[ext] || 'application/octet-stream';
};
import {
    createPlugin,
    validatePluginManifest,
    PluginManagerService
} from '../features/plugins/PluginManagerService';

interface PluginManagerUIProps {
    onClose: () => void;
    initialFile?: File | null;
    onInitialFileConsumed?: () => void;
}

type TabView = 'installed' | 'install' | 'details';

const SAMPLE_PLUGIN_SOURCE = `// Sample plugin — a custom command + a custom screen effect.
const manifest = {
  id: 'sample-plugin',
  name: 'Sample Plugin',
  version: '1.0.0',
  description: 'Example: a custom command, a custom screen effect, and a hook.',
  author: 'You',
  category: 'utility',
};

const plugin = {
  manifest,
  onEnable(api) {
    // Custom command → appears in the Command Palette under "Plugins".
    api.registerCommand({
      type: 'addPoints', displayName: 'Add Points', category: 'Sample Plugin',
      description: 'Adds an amount to a number variable.', icon: '+',
      parameters: [
        { name: 'variable', label: 'Variable', type: 'variable', required: true },
        { name: 'amount', label: 'Amount', type: 'number', defaultValue: 1 },
      ],
      handler: (params, api) => {
        const cur = Number(api.getVariable(params.variable)) || 0;
        api.setVariable(params.variable, cur + (Number(params.amount) || 0));
        api.notify('Added ' + params.amount, 'success');
      },
    });
    // Custom screen effect → appears in "Set Screen Effect".
    api.registerEffect({
      type: 'pulseVignette', displayName: 'Pulse Vignette',
      description: 'A soft pulsing vignette.', parameters: [],
      render: (ctx, info) => {
        const { width, height, intensity, timeMs } = info;
        const pulse = 0.5 + 0.5 * Math.sin(timeMs / 600);
        const r = Math.max(width, height) * 0.75;
        const g = ctx.createRadialGradient(width/2, height/2, r*0.4, width/2, height/2, r);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,' + (0.6 * intensity * pulse) + ')');
        ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);
      },
    });
  },
  onRuntimeInit(api) { api.notify('Sample plugin ready', 'info'); },
};`;

const SAMPLE_EXTENSION_SOURCE = `// Sample extension — adds a "Notepad" panel to the editor.
const manifest = {
  id: 'sample-extension',
  name: 'Notepad Panel',
  version: '1.0.0',
  description: 'Adds a floating notepad panel to the editor. Notes are saved with the project.',
  author: 'You',
  category: 'utility',
  // 'both' = editor add-ons (panel/tool/database, editor-only) PLUS a custom UI element that ships in games.
  target: 'both',
  capabilities: ['ui-panels'],
};

// Escapes text for HTML: & < > " ' become entities.
const escapeHtml = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const plugin = {
  manifest,
  onEnable(api) {
    api.registerPanel({
      id: 'notepad',
      title: 'Notepad',
      icon: '📝',
      // Free-form render: you get a real container + an editor context. Do anything here.
      render: (container, ctx) => {
        const ta = document.createElement('textarea');
        ta.value = ctx.getStorage('notes') || '';
        ta.placeholder = 'Project notes…';
        ta.style.cssText = 'width:100%;height:100%;box-sizing:border-box;border:none;outline:none;resize:none;padding:10px;font:13px sans-serif;background:#0d1117;color:#c9d1d9;';
        ta.addEventListener('input', () => ctx.setStorage('notes', ta.value));
        container.appendChild(ta);
      },
    });
    // A menu/tool action → appears under Tools ▸ Extension Tools.
    if (api.registerMenuItem) {
      api.registerMenuItem({
        id: 'notes-wordcount', label: 'Notepad: word count', icon: '🔢',
        run: (ctx) => {
          const notes = ctx.getStorage('notes') || '';
          const words = notes.trim() ? notes.trim().split(/\\s+/).length : 0;
          ctx.notify('Notepad has ' + words + ' words.', 'info');
        },
      });
    }
    // A custom database category → appears under Tools ▸ Extension Data.
    if (api.registerDatabaseCategory) {
      api.registerDatabaseCategory({
        id: 'cards', name: 'Cards', icon: '🃏', recordLabel: 'Card', titleField: 'name',
        fields: [
          { key: 'name', label: 'Name', type: 'text', placeholder: 'Card name' },
          { key: 'cost', label: 'Cost', type: 'number', default: 1 },
          { key: 'rarity', label: 'Rarity', type: 'select', default: 'common', options: [
            { label: 'Common', value: 'common' }, { label: 'Rare', value: 'rare' }, { label: 'Legendary', value: 'legendary' },
          ] },
          { key: 'art', label: 'Art', type: 'asset' },
          { key: 'description', label: 'Description', type: 'textarea' },
        ],
      });
    }
    // A custom SCREEN element → appears in the menu/UI editor element palette AND ships in games.
    if (api.registerUIElementType) {
      api.registerUIElementType({
        type: 'badge', displayName: 'Badge', icon: '🏷️',
        defaultProps: { label: 'NEW', color: '#e11d48', textColor: '#ffffff' },
        defaultSize: { width: 14, height: 8 },
        inspector: [
          { key: 'label', label: 'Label', type: 'text' },
          { key: 'color', label: 'Background', type: 'color', default: '#e11d48' },
          { key: 'textColor', label: 'Text color', type: 'color', default: '#ffffff' },
        ],
        // Returns an HTML string (sandbox-safe — no DOM). Fills the element box. Always escape what
        // authors type before putting it in HTML, so a label can't add tags of its own.
        render: (props) => '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;border-radius:8px;font:bold 14px sans-serif;background:' + escapeHtml(props.color || '#e11d48') + ';color:' + escapeHtml(props.textColor || '#fff') + ';">' + escapeHtml(props.label) + '</div>',
      });
    }
  },
};`;

const CATEGORY_LABELS: Record<string, string> = {
    commands: '⚡ Commands',
    effects: '✨ Effects',
    ui: '🎨 UI',
    assets: '📁 Assets',
    gameplay: '🎮 Gameplay',
    integration: '🔗 Integration',
    utility: '🔧 Utility',
};
const categoryIcon = (category?: string) => (category && CATEGORY_LABELS[category]?.split(' ')[0]) || '🧩';

const PluginManagerUI: React.FC<PluginManagerUIProps> = ({ onClose, initialFile, onInitialFileConsumed }) => {
    const { t } = useTranslation('editorTools');
    const { project, dispatch } = useProject();
    const plugins = useMemo(() => Object.values(project.plugins || {}) as VNPlugin[], [project.plugins]);
    const [activeTab, setActiveTab] = useState<TabView>('installed');
    const [selectedPluginId, setSelectedPluginId] = useState<string | null>(null);
    const [installSource, setInstallSource] = useState('');
    const [installError, setInstallError] = useState('');
    const [consoleLog, setConsoleLog] = useState<string[]>([]);
    const [pendingInstall, setPendingInstall] = useState<PluginManifest | null>(null);
    const [pendingInstallResources, setPendingInstallResources] = useState<Record<string, string>>({});
    const [pendingAllow, setPendingAllow] = useState<VNPlugin | null>(null);
    const updateFileRef = useRef<HTMLInputElement>(null);
    const dataFileRef = useRef<HTMLInputElement>(null);
    const [otherData, setOtherData] = useState<{ pid: string; from: string; data: Record<string, unknown> } | null>(null);

    const selectedPlugin = selectedPluginId ? (project.plugins || {})[selectedPluginId] : null;

    const pluginManager = useMemo(() => PluginManagerService.getInstance(), []);
    const [, rerender] = useReducer((n: number) => n + 1, 0);
    useEffect(() => { pluginManager.addListener(rerender); return () => pluginManager.removeListener(rerender); }, [pluginManager]);
    const waiting = (plugin: VNPlugin) => pluginManager.needsApproval(plugin.source);

    const enabledCount = plugins.filter(p => p.state === 'enabled' && !waiting(p)).length;
    const disabledCount = plugins.length - enabledCount;

    const handleInstallPlugin = useCallback(async () => {
        setInstallError('');
        const source = installSource.trim();
        if (!source) {
            setInstallError(t('pluginManager.installErrorEmpty'));
            return;
        }
        const manifest = await readManifestInSandbox(source);
        if (!manifest) {
            setInstallError(t('pluginManager.installErrorFormat'));
            return;
        }
        setPendingInstall(manifest);
    }, [installSource, t]);

    const confirmInstall = useCallback(() => {
        const source = installSource.trim();
        const resources = pendingInstallResources;
        const shown = pendingInstall;
        setPendingInstall(null);
        try {
            const result = pluginManager.loadPlugin(source, project, dispatch, resources, shown || undefined);
            if (result) {
                setPendingInstallResources({});
                setConsoleLog(prev => [...prev, `✓ Installed "${result.manifest.name}" v${result.manifest.version}`]);
                setInstallSource('');
                setActiveTab('installed');
            } else {
                setInstallError(t('pluginManager.installErrorFormat'));
            }
        } catch (err: any) {
            setInstallError(err.message || 'Installation failed.');
            setConsoleLog(prev => [...prev, `✖ Install failed: ${err.message}`]);
        }
    }, [installSource, pendingInstallResources, pendingInstall, pluginManager, project, dispatch, t]);

    const confirmAllow = useCallback(() => {
        const plugin = pendingAllow;
        setPendingAllow(null);
        if (!plugin) return;
        try {
            pluginManager.approvePlugin(plugin.source);
            if (plugin.state === 'enabled') pluginManager.ensureLoaded(project);
            else pluginManager.enablePlugin(plugin.manifest.id, project, dispatch);
            setConsoleLog(prev => [...prev, `✓ Allowed "${plugin.manifest.name}"`]);
        } catch (err: any) {
            setConsoleLog(prev => [...prev, `✖ Allow failed: ${err.message}`]);
        }
    }, [pendingAllow, pluginManager, project, dispatch]);

    const handleEnablePlugin = useCallback((pluginId: string) => {
        const plugin = (project.plugins || {})[pluginId];
        if (plugin && pluginManager.needsApproval(plugin.source)) { setPendingAllow(plugin); return; }
        try {
            pluginManager.enablePlugin(pluginId, project, dispatch);
            setConsoleLog(prev => [...prev, `✓ Enabled plugin "${pluginId}"`]);
        } catch (err: any) {
            setConsoleLog(prev => [...prev, `✖ Enable failed: ${err.message}`]);
        }
    }, [pluginManager, project, dispatch]);

    const handleDisablePlugin = useCallback((pluginId: string) => {
        try {
            pluginManager.disablePlugin(pluginId, project, dispatch);
            setConsoleLog(prev => [...prev, `✓ Disabled plugin "${pluginId}"`]);
        } catch (err: any) {
            setConsoleLog(prev => [...prev, `✖ Disable failed: ${err.message}`]);
        }
    }, [pluginManager, project, dispatch]);

    const handleUninstallPlugin = useCallback((pluginId: string) => {
        try {
            pluginManager.uninstallPlugin(pluginId, dispatch);
            setConsoleLog(prev => [...prev, `✓ Uninstalled plugin "${pluginId}"`]);
            if (selectedPluginId === pluginId) {
                setSelectedPluginId(null);
                setActiveTab('installed');
            }
        } catch (err: any) {
            setConsoleLog(prev => [...prev, `✖ Uninstall failed: ${err.message}`]);
        }
    }, [pluginManager, selectedPluginId, dispatch]);

    const viewDetails = useCallback((pluginId: string) => {
        setSelectedPluginId(pluginId);
        setActiveTab('details');
    }, []);

    const handleExportPlugin = useCallback((pluginId: string) => {
        const plugin = (project.plugins || {})[pluginId];
        if (!plugin) return;
        try {
            const blob = new Blob([plugin.source], { type: 'text/javascript' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${pluginId}.plugin.js`;
            a.click();
            URL.revokeObjectURL(url);
            setConsoleLog(prev => [...prev, `✓ Exported "${pluginId}"`]);
        } catch (err: any) {
            setConsoleLog(prev => [...prev, `✖ Export failed: ${err.message}`]);
        }
    }, [project.plugins]);

    const processPluginFile = useCallback(async (file: File) => {
        try {
            let source: string;
            let resources: Record<string, string> = {};
            if (/\.(flourishext|zip)$/i.test(file.name)) {
                const zip = await JSZip.loadAsync(file);
                const entry = zip.file('entry.js') || zip.file(/\.js$/i)[0];
                if (!entry) throw new Error('Bundle has no entry.js');
                source = await entry.async('string');
                const tasks: Promise<void>[] = [];
                zip.forEach((path, zf) => {
                    if (zf.dir || !path.startsWith('resources/')) return;
                    const name = path.slice('resources/'.length);
                    if (!name) return;
                    tasks.push(zf.async('base64').then(b64 => { resources[name] = `data:${mimeFromName(name)};base64,${b64}`; }));
                });
                await Promise.all(tasks);
            } else {
                source = await file.text();
            }
            setInstallSource(source);
            setPendingInstallResources(resources);
            setInstallError('');
            setActiveTab('install');
            const manifest = await readManifestInSandbox(source);
            if (manifest) setPendingInstall(manifest);
            else setInstallError(t('pluginManager.installErrorFormat'));
        } catch (err: any) {
            setActiveTab('install');
            setInstallError(`Couldn't read "${file.name}": ${err.message}`);
        }
    }, [t]);

    const handleImportFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) processPluginFile(file);
    }, [processPluginFile]);

    useEffect(() => {
        if (initialFile) {
            processPluginFile(initialFile);
            onInitialFileConsumed?.();
        }
    }, [initialFile]);

    const handleExportBundle = useCallback(async (pluginId: string) => {
        const plugin = (project.plugins || {})[pluginId];
        if (!plugin) return;
        try {
            const zip = new JSZip();
            zip.file('manifest.json', JSON.stringify(plugin.manifest, null, 2));
            zip.file('entry.js', plugin.source);
            const res = plugin.resources || {};
            for (const [name, dataUrl] of Object.entries(res) as [string, string][]) {
                const comma = dataUrl.indexOf(',');
                const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
                zip.file(`resources/${name}`, b64, { base64: true });
            }
            const blob = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${pluginId}.flourishext`;
            a.click();
            URL.revokeObjectURL(url);
            setConsoleLog(prev => [...prev, `✓ Exported bundle "${pluginId}.flourishext"`]);
        } catch (err: any) {
            setConsoleLog(prev => [...prev, `✖ Bundle export failed: ${err.message}`]);
        }
    }, [project.plugins]);

    const handleUpdateFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        const pid = selectedPluginId;
        if (!file || !pid) return;
        const prevVersion = (project.plugins || {})[pid]?.manifest.version;
        try {
            let source: string;
            let resources: Record<string, string> = {};
            if (/\.(flourishext|zip)$/i.test(file.name)) {
                const zip = await JSZip.loadAsync(file);
                const entry = zip.file('entry.js') || zip.file(/\.js$/i)[0];
                if (!entry) throw new Error('Bundle has no entry.js');
                source = await entry.async('string');
                const tasks: Promise<void>[] = [];
                zip.forEach((path, zf) => {
                    if (zf.dir || !path.startsWith('resources/')) return;
                    const name = path.slice('resources/'.length);
                    if (!name) return;
                    tasks.push(zf.async('base64').then(b64 => { resources[name] = `data:${mimeFromName(name)};base64,${b64}`; }));
                });
                await Promise.all(tasks);
            } else {
                source = await file.text();
            }
            const newManifest = pluginManager.updatePlugin(pid, source, project, dispatch, Object.keys(resources).length ? resources : undefined);
            setConsoleLog(prev => [...prev, `✓ Updated "${newManifest.name}" ${prevVersion ? `v${prevVersion} → ` : ''}v${newManifest.version} (settings & data kept)`]);
        } catch (err: any) {
            setConsoleLog(prev => [...prev, `✖ Update failed: ${err.message}`]);
        }
    }, [selectedPluginId, project, dispatch, pluginManager]);

    const handleExportData = useCallback((pluginId: string) => {
        const bucket = (project.pluginStorage || {})[pluginId] || {};
        try {
            const payload = { flourishPluginData: true, pluginId, data: bucket };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${pluginId}.data.json`;
            a.click();
            URL.revokeObjectURL(url);
            setConsoleLog(prev => [...prev, `✓ Exported data for "${pluginId}" (${Object.keys(bucket).length} keys)`]);
        } catch (err: any) {
            setConsoleLog(prev => [...prev, `✖ Export data failed: ${err.message}`]);
        }
    }, [project.pluginStorage]);

    const handleImportData = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        const pid = selectedPluginId;
        if (!file || !pid) return;
        try {
            const parsed = JSON.parse(await file.text());
            const data = (parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object') ? parsed.data : parsed;
            if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Not a plugin-data file');
            const from = parsed?.flourishPluginData && typeof parsed.pluginId === 'string' ? parsed.pluginId : '';
            if (from && from !== pid) { setOtherData({ pid, from, data }); return; }
            importData(pid, data);
        } catch (err: any) {
            setConsoleLog(prev => [...prev, `✖ Import data failed: ${err.message}`]);
        }
    }, [selectedPluginId, project, dispatch]);
    const importData = (pid: string, data: Record<string, unknown>) => {
        const keys = Object.keys(data);
        keys.forEach(key => dispatch({ type: 'SET_PLUGIN_STORAGE', payload: { pluginId: pid, key, value: (data as any)[key] } }, { group: `plugin-data:${pid}`, withinMs: 2000 }));
        setConsoleLog(prev => [...prev, `✓ Imported data into "${pid}" (${keys.length} keys merged)`]);
    };
    const pluginName = (id: string) => (project.plugins || {})[id]?.manifest?.name || id;

    const handleAddResources = useCallback(async (pluginId: string, files: FileList | null) => {
        const plugin = (project.plugins || {})[pluginId];
        if (!plugin || !files || files.length === 0) return;
        const next: Record<string, string> = { ...(plugin.resources || {}) };
        const readOne = (f: File) => new Promise<void>(resolve => {
            const r = new FileReader();
            r.onload = () => { next[f.name] = String(r.result || ''); resolve(); };
            r.onerror = () => resolve();
            r.readAsDataURL(f);
        });
        await Promise.all(Array.from(files).map(readOne));
        dispatch({ type: 'SET_PLUGIN_RESOURCES', payload: { pluginId, resources: next } });
        setConsoleLog(prev => [...prev, `✓ Added ${files.length} resource(s) to "${pluginId}"`]);
    }, [project.plugins, dispatch]);

    const handleRemoveResource = useCallback((pluginId: string, name: string) => {
        const plugin = (project.plugins || {})[pluginId];
        if (!plugin) return;
        const next = { ...(plugin.resources || {}) };
        delete next[name];
        dispatch({ type: 'SET_PLUGIN_RESOURCES', payload: { pluginId, resources: next } });
    }, [project.plugins, dispatch]);

    const renderInstalled = () => (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {plugins.length === 0 ? (
                <div className="text-center py-12">
                    <div className="text-4xl mb-3">🧩</div>
                    <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{t('pluginManager.noPluginsYet')}</p>
                    <button
                        onClick={() => setActiveTab('install')}
                        className="mt-3 bg-violet-600 hover:bg-violet-500 text-white px-4 py-1.5 rounded text-xs font-bold transition-colors"
                    >
                        {t('pluginManager.installPluginCta')}
                    </button>
                </div>
            ) : (
                plugins.map(plugin => (
                    <div
                        key={plugin.manifest.id}
                        className="rounded-lg p-3 border transition-colors hover:border-violet-500/30"
                        style={{ background: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}
                    >
                        <div className="flex items-start gap-3">
                            <div className="text-2xl">
                                {categoryIcon(plugin.manifest.category)}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                                        {plugin.manifest.name}
                                    </span>
                                    <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                                        v{plugin.manifest.version}
                                    </span>
                                    {waiting(plugin) ? (
                                        <span className="text-xs px-1.5 py-0.5 rounded font-semibold bg-amber-500/20 text-amber-300">
                                            {t('pluginManager.stateWaiting', 'not allowed yet')}
                                        </span>
                                    ) : (
                                        <span className={`text-xs px-1.5 py-0.5 rounded font-semibold ${
                                            plugin.state === 'enabled' ? 'bg-emerald-500/20 text-emerald-300' :
                                            plugin.state === 'disabled' ? 'bg-slate-500/20 text-slate-300' :
                                            'bg-red-500/20 text-red-300'
                                        }`}>
                                            {plugin.state}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                                    {plugin.manifest.description}
                                </p>
                                {plugin.manifest.author && (
                                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                        by {plugin.manifest.author}
                                    </p>
                                )}
                                {(plugin.manifest.target === 'editor' || plugin.manifest.target === 'both') && (
                                    <label className="flex items-center gap-1.5 text-[11px] mt-1.5 cursor-pointer w-fit" style={{ color: 'var(--text-secondary)' }}>
                                        <input
                                            type="checkbox"
                                            checked={plugin.hideInTestPlay === true}
                                            onChange={e => dispatch({ type: 'SET_PLUGIN_HIDE_IN_TESTPLAY', payload: { pluginId: plugin.manifest.id, hidden: e.target.checked } })}
                                        />
                                        {t('pluginManager.hideInTestPlay', 'Hide during test play')}
                                    </label>
                                )}
                            </div>
                            <div className="flex items-center gap-1 flex-shrink-0">
                                {waiting(plugin) && plugin.state === 'enabled' && (
                                    <button
                                        onClick={() => setPendingAllow(plugin)}
                                        className="text-xs px-2 py-1 rounded bg-amber-500/25 hover:bg-amber-500/35 text-amber-200 transition-colors"
                                    >
                                        {t('pluginManager.allowButton', 'Allow…')}
                                    </button>
                                )}
                                {plugin.state === 'enabled' ? (
                                    <button
                                        onClick={() => handleDisablePlugin(plugin.manifest.id)}
                                        className="text-xs px-2 py-1 rounded bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 transition-colors"
                                    >
                                        {t('pluginManager.disable')}
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => handleEnablePlugin(plugin.manifest.id)}
                                        className="text-xs px-2 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 transition-colors"
                                    >
                                        {t('pluginManager.enable')}
                                    </button>
                                )}
                                <button
                                    onClick={() => viewDetails(plugin.manifest.id)}
                                    className="text-xs px-2 py-1 rounded bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 transition-colors"
                                >
                                    {t('pluginManager.details')}
                                </button>
                                <button
                                    onClick={() => handleUninstallPlugin(plugin.manifest.id)}
                                    title={t('pluginManager.detailsUninstall')}
                                    aria-label={`${t('pluginManager.detailsUninstall')} ${plugin.manifest.name}`}
                                    className="text-xs px-2 py-1 rounded bg-red-600/20 hover:bg-red-600/30 text-red-300 transition-colors"
                                >
                                    <TrashIcon className="w-3 h-3" />
                                </button>
                            </div>
                        </div>
                    </div>
                ))
            )}
        </div>
    );

    const renderInstallTab = () => (
        <div className="flex-1 overflow-y-auto p-4">
            <div className="max-w-2xl mx-auto">
                <h3 className="text-sm font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
                    {t('pluginManager.installTitle')}
                </h3>
                <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
                    {t('pluginManager.installDescription')} <code className="bg-slate-800 px-1 rounded">manifest</code> {t('pluginManager.installDescriptionMid')} <strong>{t('pluginManager.installDescriptionLoadExample')}</strong> {t('pluginManager.installDescriptionEnd')} <code className="bg-slate-800 px-1 rounded">{t('pluginManager.installDescriptionDocs')}</code> {t('pluginManager.installDescriptionDocsEnd')}
                </p>

                <textarea
                    value={installSource}
                    onChange={e => { setInstallSource(e.target.value); setInstallError(''); }}
                    placeholder={`// Example Plugin Template
const manifest = {
  id: 'my-plugin',
  name: 'My Plugin',
  version: '1.0.0',
  description: 'A custom plugin',
  author: 'Your Name',
  category: 'utility',
  capabilities: [],
};

function onLoad(api) {
  console.log('Plugin loaded!');
}

function onEnable(api) {
  console.log('Plugin enabled!');
}

function onDisable(api) {
  console.log('Plugin disabled!');
}

// Export plugin interface
const plugin = { manifest, onLoad, onEnable, onDisable };`}
                    className="w-full h-80 resize-none p-3 rounded-lg text-xs font-mono leading-5 outline-none"
                    style={{
                        background: '#0d1117',
                        color: '#c9d1d9',
                        border: installError ? '1px solid #f85149' : '1px solid var(--border-subtle)',
                    }}
                />

                {installError && (
                    <div className="mt-2 p-2 rounded text-xs text-red-400 bg-red-500/10 border border-red-500/20">
                        ✖ {installError}
                    </div>
                )}

                <div className="flex justify-end gap-2 mt-3">
                    <button
                        onClick={() => { setInstallSource(SAMPLE_PLUGIN_SOURCE); setInstallError(''); }}
                        className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white transition-colors"
                    >
                        {t('pluginManager.loadExample')}
                    </button>
                    <button
                        onClick={() => { setInstallSource(SAMPLE_EXTENSION_SOURCE); setInstallError(''); }}
                        className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white transition-colors"
                        title={t('pluginManager.loadExamplePanelHint', 'Loads a sample editor extension (a Notepad panel). Open it from Tools → Extension Panels.')}
                    >
                        {t('pluginManager.loadExamplePanel', 'Load Example Panel')}
                    </button>
                    <label className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white transition-colors cursor-pointer">
                        {t('pluginManager.importFromFile')}
                        <input type="file" accept=".js,.txt,.flourishext,.zip" onChange={handleImportFile} className="hidden" />
                    </label>
                    <button
                        onClick={() => { setInstallSource(''); setInstallError(''); }}
                        className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white transition-colors"
                    >
                        {t('pluginManager.clear')}
                    </button>
                    <button
                        onClick={handleInstallPlugin}
                        className="text-xs px-4 py-1.5 rounded bg-violet-600 hover:bg-violet-500 text-white font-bold transition-colors"
                    >
                        <PlusIcon className="w-3 h-3 inline mr-1" />
                        {t('pluginManager.installButton')}
                    </button>
                </div>
                <p className="text-[11px] mt-2 flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                    <span>⬇️</span>{t('pluginManager.dragDropHint', 'Tip: drag a .flourishext or .js file from your computer and drop it anywhere in Flourish to install it.')}
                </p>
            </div>
        </div>
    );

    const renderDetails = () => {
        if (!selectedPlugin) {
            return (
                <div className="flex-1 flex items-center justify-center">
                    <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{t('pluginManager.noPluginSelected')}</p>
                </div>
            );
        }

        const m = selectedPlugin.manifest;
        const ownedCommands = pluginManager.getRegisteredCommands().filter(c => c.type.startsWith(m.id + '.'));
        const ownedEffects = pluginManager.getRegisteredEffects().filter(e => e.type.startsWith(m.id + '.'));
        const settingsSchema = (m as any).settings as Array<{ name: string; label?: string; type: string; defaultValue?: any; options?: Array<{ label: string; value: string }> }> | undefined;

        return (
            <div className="flex-1 overflow-y-auto p-4">
                <div className="max-w-2xl mx-auto space-y-4">
                    <div className="flex items-start gap-3">
                        <div className="text-3xl">
                            {categoryIcon(m.category)}
                        </div>
                        <div>
                            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>{m.name}</h3>
                            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{m.description}</p>
                        </div>
                    </div>

                    <div className="rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border-subtle)' }}>
                        <table className="w-full text-xs">
                            <tbody>
                                {[
                                    [t('pluginManager.metaId'), m.id],
                                    [t('pluginManager.metaVersion'), m.version],
                                    [t('pluginManager.metaAuthor'), m.author || '—'],
                                    [t('pluginManager.metaCategory'), m.category ? CATEGORY_LABELS[m.category] || m.category : '—'],
                                    [t('pluginManager.metaState'), waiting(selectedPlugin) ? t('pluginManager.stateWaiting', 'not allowed yet') : selectedPlugin.state],
                                    [t('pluginManager.metaCapabilities'), (m.capabilities || []).join(', ') || '—'],
                                ].map(([label, value], i) => (
                                    <tr key={label} className={i % 2 === 0 ? '' : ''} style={{ background: i % 2 === 0 ? 'var(--bg-primary)' : 'var(--bg-elevated)' }}>
                                        <td className="px-3 py-1.5 font-semibold w-32" style={{ color: 'var(--text-secondary)' }}>{label}</td>
                                        <td className="px-3 py-1.5" style={{ color: 'var(--text-primary)' }}>{value}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {ownedCommands.length > 0 && (
                        <div>
                            <h4 className="text-xs font-bold mb-1.5" style={{ color: 'var(--text-primary)' }}>{t('pluginManager.registeredCommandsTitle')}</h4>
                            <div className="space-y-1">
                                {ownedCommands.map(cmd => (
                                    <div key={cmd.type} className="p-2 rounded text-xs border" style={{ background: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                                        <span className="font-bold text-sky-300">{cmd.displayName}</span>
                                        {cmd.description && <span className="ml-2" style={{ color: 'var(--text-secondary)' }}>{cmd.description}</span>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {ownedEffects.length > 0 && (
                        <div>
                            <h4 className="text-xs font-bold mb-1.5" style={{ color: 'var(--text-primary)' }}>{t('pluginManager.registeredEffectsTitle')}</h4>
                            <div className="space-y-1">
                                {ownedEffects.map(eff => (
                                    <div key={eff.type} className="p-2 rounded text-xs border" style={{ background: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                                        <span className="font-bold text-violet-300">{eff.displayName}</span>
                                        {eff.description && <span className="ml-2" style={{ color: 'var(--text-secondary)' }}>{eff.description}</span>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {settingsSchema && settingsSchema.length > 0 && (
                        <div>
                            <h4 className="text-xs font-bold mb-1.5" style={{ color: 'var(--text-primary)' }}>{t('pluginManager.settingsTitle')}</h4>
                            <div className="space-y-2 p-2 rounded border" style={{ background: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                                {settingsSchema.map(field => {
                                    const current = selectedPlugin.config?.[field.name] ?? field.defaultValue ?? '';
                                    const setField = (value: any) => {
                                        dispatch({ type: 'UPDATE_PLUGIN_CONFIG', payload: { pluginId: m.id, config: { ...selectedPlugin.config, [field.name]: value } } });
                                    };
                                    return (
                                        <label key={field.name} className="block text-xs">
                                            <span className="block mb-0.5" style={{ color: 'var(--text-secondary)' }}>{field.label || field.name}</span>
                                            {field.type === 'boolean' ? (
                                                <input type="checkbox" checked={!!current} onChange={e => setField(e.target.checked)} />
                                            ) : field.type === 'select' ? (
                                                <select value={String(current)} onChange={e => setField(e.target.value)} className="w-full bg-slate-900 text-white px-2 py-1 rounded border border-slate-700">
                                                    {(field.options || []).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                                </select>
                                            ) : (
                                                <input type={field.type === 'number' ? 'number' : 'text'} value={String(current)} onChange={e => setField(field.type === 'number' ? (parseFloat(e.target.value) || 0) : e.target.value)} className="w-full bg-slate-900 text-white px-2 py-1 rounded border border-slate-700" />
                                            )}
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {selectedPlugin.config && Object.keys(selectedPlugin.config).length > 0 && (
                        <div>
                            <h4 className="text-xs font-bold mb-1.5" style={{ color: 'var(--text-primary)' }}>{t('pluginManager.configurationTitle')}</h4>
                            <pre className="p-2 rounded text-xs font-mono overflow-x-auto" style={{ background: '#0d1117', color: '#c9d1d9' }}>
                                {JSON.stringify(selectedPlugin.config, null, 2)}
                            </pre>
                        </div>
                    )}

                    <div>
                        <h4 className="text-xs font-bold mb-1.5" style={{ color: 'var(--text-primary)' }}>{t('pluginManager.buildInclusionTitle', 'Exported game')}</h4>
                        {m.target === 'editor' ? (
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                {t('pluginManager.editorOnlyNote', 'Editor extension — runs only in the editor and is never included in exported games.')}
                            </p>
                        ) : (
                            <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                <input
                                    type="checkbox"
                                    checked={selectedPlugin.includeInBuild !== false}
                                    onChange={e => dispatch({ type: 'SET_PLUGIN_BUILD_INCLUDED', payload: { pluginId: m.id, included: e.target.checked } })}
                                />
                                {t('pluginManager.includeInBuild', 'Include this plugin in exported games')}
                            </label>
                        )}
                        {(m.target === 'editor' || m.target === 'both') && (
                            <label className="flex items-center gap-2 text-xs cursor-pointer mt-1.5" style={{ color: 'var(--text-secondary)' }}>
                                <input
                                    type="checkbox"
                                    checked={selectedPlugin.hideInTestPlay === true}
                                    onChange={e => dispatch({ type: 'SET_PLUGIN_HIDE_IN_TESTPLAY', payload: { pluginId: m.id, hidden: e.target.checked } })}
                                />
                                {t('pluginManager.hideInTestPlay', 'Hide this extension during test play')}
                            </label>
                        )}
                    </div>

                    <div>
                        <h4 className="text-xs font-bold mb-1.5" style={{ color: 'var(--text-primary)' }}>{t('pluginManager.resourcesTitle', 'Resources')}</h4>
                        <p className="text-[11px] mb-1.5" style={{ color: 'var(--text-muted)' }}>{t('pluginManager.resourcesHint', 'Files bundled with this extension. The code reads them with game.getResource(name) / api.getResource(name).')}</p>
                        {Object.keys(selectedPlugin.resources || {}).length > 0 ? (
                            <div className="flex flex-col gap-1 mb-2">
                                {Object.keys(selectedPlugin.resources || {}).map(name => (
                                    <div key={name} className="flex items-center gap-2 text-xs px-2 py-1 rounded" style={{ background: 'var(--bg-primary)' }}>
                                        <span className="flex-1 truncate" style={{ color: 'var(--text-secondary)' }}>{name}</span>
                                        <button onClick={() => handleRemoveResource(m.id, name)} className="text-[var(--text-muted)] hover:text-red-400">✕</button>
                                    </div>
                                ))}
                            </div>
                        ) : <div className="text-[11px] mb-2" style={{ color: 'var(--text-muted)' }}>{t('pluginManager.resourcesNone', 'No resources.')}</div>}
                        <label className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white transition-colors cursor-pointer inline-block">
                            {t('pluginManager.addResources', '+ Add files')}
                            <input type="file" multiple onChange={e => { handleAddResources(m.id, e.target.files); e.target.value = ''; }} className="hidden" />
                        </label>
                    </div>

                    <div className="flex gap-2">
                        {selectedPlugin.state === 'enabled' ? (
                            <button
                                onClick={() => handleDisablePlugin(m.id)}
                                className="text-xs px-3 py-1.5 rounded bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 transition-colors"
                            >
                                {t('pluginManager.detailsDisable')}
                            </button>
                        ) : (
                            <button
                                onClick={() => handleEnablePlugin(m.id)}
                                className="text-xs px-3 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 transition-colors"
                            >
                                {t('pluginManager.detailsEnable')}
                            </button>
                        )}
                        <button
                            onClick={() => handleExportPlugin(m.id)}
                            className="text-xs px-3 py-1.5 rounded bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 transition-colors"
                            title={t('pluginManager.detailsExportJsHint', 'Export the code as a single .js file')}
                        >
                            {t('pluginManager.detailsExport')}
                        </button>
                        <button
                            onClick={() => handleExportBundle(m.id)}
                            className="text-xs px-3 py-1.5 rounded bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 transition-colors"
                            title={t('pluginManager.detailsExportBundleHint', 'Export as a .flourishext bundle (code + resources)')}
                        >
                            {t('pluginManager.detailsExportBundle', 'Export .flourishext')}
                        </button>
                        <button
                            onClick={() => updateFileRef.current?.click()}
                            className="text-xs px-3 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 transition-colors"
                            title={t('pluginManager.detailsUpdateHint', 'Replace with a newer version file — keeps your settings & data')}
                        >
                            {t('pluginManager.detailsUpdate', 'Update…')}
                        </button>
                        <input ref={updateFileRef} type="file" accept=".js,.txt,.flourishext,.zip" onChange={handleUpdateFile} className="hidden" />
                        <button
                            onClick={() => handleExportData(m.id)}
                            className="text-xs px-3 py-1.5 rounded bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 transition-colors"
                            title={t('pluginManager.detailsExportDataHint', "Export this plugin's saved data (e.g. a Story Bible) to a file")}
                        >
                            {t('pluginManager.detailsExportData', 'Export data')}
                        </button>
                        <button
                            onClick={() => dataFileRef.current?.click()}
                            className="text-xs px-3 py-1.5 rounded bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 transition-colors"
                            title={t('pluginManager.detailsImportDataHint', "Import saved data into this plugin (merges by key)")}
                        >
                            {t('pluginManager.detailsImportData', 'Import data')}
                        </button>
                        <input ref={dataFileRef} type="file" accept=".json" onChange={handleImportData} className="hidden" />
                        <button
                            onClick={() => { handleUninstallPlugin(m.id); setActiveTab('installed'); }}
                            className="text-xs px-3 py-1.5 rounded bg-red-600/20 hover:bg-red-600/30 text-red-300 transition-colors"
                        >
                            {t('pluginManager.detailsUninstall')}
                        </button>
                        <button
                            onClick={() => setActiveTab('installed')}
                            className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white transition-colors ml-auto"
                        >
                            {t('pluginManager.detailsBack')}
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.6)' }}>
            <div className="rounded-xl overflow-hidden flex flex-col" style={{ width: '80vw', height: '75vh', maxWidth: '1100px', background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}>
                <div className="flex items-center justify-between px-4 py-2 border-b" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)' }}>
                    <div className="flex items-center gap-2">
                        <span className="text-lg">🧩</span>
                        <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t('pluginManager.title')}</h2>
                        <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'var(--accent-violet, #7c3aed)', color: '#fff' }}>
                            {t('pluginManager.activeCount', { count: enabledCount })}
                        </span>
                        {disabledCount > 0 && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-600 text-white">
                                {t('pluginManager.inactiveCount', { count: disabledCount })}
                            </span>
                        )}
                    </div>
                    <button onClick={onClose} className="text-xs px-3 py-1 rounded hover:bg-red-500/20 text-red-400 transition-colors">
                        {t('pluginManager.close')}
                    </button>
                </div>

                <div className="flex border-b" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-primary)' }}>
                    {([
                        { key: 'installed' as TabView, label: t('pluginManager.tabInstalled'), icon: '📦' },
                        { key: 'install' as TabView, label: t('pluginManager.tabInstallPlugin'), icon: '➕' },
                    ]).map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`px-4 py-2 text-xs font-semibold transition-colors border-b-2 ${
                                activeTab === tab.key
                                    ? 'border-violet-500 text-violet-300'
                                    : 'border-transparent hover:text-white'
                            }`}
                            style={{ color: activeTab === tab.key ? undefined : 'var(--text-secondary)' }}
                        >
                            {tab.icon} {tab.label}
                        </button>
                    ))}
                    {activeTab === 'details' && (
                        <div className="px-4 py-2 text-xs font-semibold border-b-2 border-violet-500 text-violet-300">
                            {t('pluginManager.tabDetails')}
                        </div>
                    )}
                </div>

                <div className="flex-1 min-h-0 flex flex-col">
                    {activeTab === 'installed' && renderInstalled()}
                    {activeTab === 'install' && renderInstallTab()}
                    {activeTab === 'details' && renderDetails()}
                </div>

                {consoleLog.length > 0 && (
                    <div className="h-24 border-t flex flex-col" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div className="flex items-center justify-between px-3 py-1" style={{ background: 'var(--bg-elevated)' }}>
                            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('pluginManager.logLabel')}</span>
                            <button onClick={() => setConsoleLog([])} className="text-xs text-slate-400 hover:text-white transition-colors">{t('pluginManager.clearLog')}</button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-2 font-mono text-xs select-text" style={{ background: '#0d1117', color: '#8b949e' }}>
                            {consoleLog.map((line, i) => (
                                <div key={i} className={
                                    line.startsWith('✖') ? 'text-red-400' :
                                    line.startsWith('✓') ? 'text-emerald-400' :
                                    'text-slate-300'
                                }>{line}</div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {(pendingInstall || pendingAllow) && (() => {
                const manifest = pendingInstall || pendingAllow!.manifest;
                const allowing = !pendingInstall;
                const cancel = () => { setPendingInstall(null); setPendingAllow(null); };
                return (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm" onMouseDown={e => { if (e.target === e.currentTarget) cancel(); }}>
                        <div role="dialog" aria-modal="true" className="w-[440px] max-w-[92vw] rounded-xl border p-4 flex flex-col gap-3" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }} onClick={e => e.stopPropagation()}>
                            <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {allowing
                                    ? t('pluginManager.trustAllowTitle', 'Allow “{{name}}” to run?', { name: manifest.name })
                                    : <>{t('pluginManager.trustTitle', 'Install')} “{manifest.name}”?</>}
                            </div>
                            <div className="text-xs flex flex-col gap-1" style={{ color: 'var(--text-secondary)' }}>
                                <div>v{manifest.version} · {t('pluginManager.trustBy', 'by')} {manifest.author || 'unknown'}</div>
                                {manifest.description && <div style={{ color: 'var(--text-muted)' }}>{manifest.description}</div>}
                                <div className="mt-1">
                                    {t('pluginManager.trustType', 'Type')}: <strong>{manifest.target === 'editor' ? t('pluginManager.trustTypeEditor', 'Editor extension') : manifest.target === 'both' ? t('pluginManager.trustTypeBoth', 'Editor + game') : t('pluginManager.trustTypeRuntime', 'Game (runtime) plugin')}</strong>
                                </div>
                                {manifest.capabilities && manifest.capabilities.length > 0 && (
                                    <div>{t('pluginManager.trustCapabilities', 'Capabilities')}: {manifest.capabilities.join(', ')}</div>
                                )}
                                {allowing && <div className="mt-1">{t('pluginManager.trustAllowFrom', 'This plugin came with the project. It stays off until you allow it.')}</div>}
                            </div>
                            <div className="text-[11px] rounded p-2" style={{ background: 'rgba(245,158,11,0.12)', color: '#fbbf24' }}>
                                {manifest.target === 'both'
                                    ? t('pluginManager.trustWarnBoth', '⚠️ This add-on runs code in your editor with full access to your machine. It also runs inside the games you export, on your players’ devices. Only install add-ons from sources you trust.')
                                    : manifest.target === 'editor'
                                    ? t('pluginManager.trustWarnEditor', '⚠️ This add-on runs code in your editor with full access to your machine. Only install add-ons from sources you trust.')
                                    : t('pluginManager.trustWarnRuntime', '⚠️ This plugin runs code inside your game. Only install add-ons from sources you trust.')}
                            </div>
                            <div className="flex justify-end gap-2">
                                <button onClick={cancel} className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white">{t('common:cancel', 'Cancel')}</button>
                                <button onClick={allowing ? confirmAllow : confirmInstall} className="text-xs px-3 py-1.5 rounded bg-violet-600 hover:bg-violet-500 text-white">
                                    {allowing ? t('pluginManager.trustAllow', 'Allow') : t('pluginManager.trustInstall', 'Install')}
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}
            <ConfirmationModal isOpen={!!otherData} onClose={() => setOtherData(null)}
                onConfirm={() => { if (otherData) importData(otherData.pid, otherData.data); setOtherData(null); }}
                title={t('pluginManager.importOtherTitle', 'Data of another plugin')}
                confirmLabel={t('pluginManager.importOtherConfirm', 'Import anyway')}>
                {otherData && t('pluginManager.importOtherBody', 'This file holds the data of “{{from}}”, not of “{{to}}”. Its data goes into “{{to}}” and replaces any of the same name there. Undo takes it back.', { from: pluginName(otherData.from), to: pluginName(otherData.pid) })}
            </ConfirmationModal>
        </div>
    );
};

export default PluginManagerUI;
