import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { UI_THEMES, buildLook } from '../../features/themes/themes';
import type { ThemeFont, ThemePicture, UITheme } from '../../features/themes/types';
import { ThemeScope, themeTransactionActions } from '../../features/themes/apply';
import ThemePreview from './ThemePreview';
import { removeUnusedThemeFilesActions, unusedThemeFiles } from '../../features/themes/cleanup';

export default function ThemePicker({ onClose }: { onClose: () => void }) {
    const { t } = useTranslation('ui');
    const { project, dispatch } = useProject();
    const [selectedId, setSelectedId] = useState<string>(project.uiThemeId && UI_THEMES.some(x => x.id === project.uiThemeId) ? project.uiThemeId : UI_THEMES[0].id);
    const theme = UI_THEMES.find(x => x.id === selectedId) as UITheme;
    const [files, setFiles] = useState<{ id: string; pictures: Record<string, ThemePicture>; fonts: ThemeFont[] } | null>(null);
    const [scope, setScope] = useState<ThemeScope>({ screens: 'starter', inGame: true, backgrounds: true });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const unused = useMemo(() => unusedThemeFiles(project), [project]);
    const unusedCount = unused.pictures.length + unused.fonts.length;
    const [removed, setRemoved] = useState(0);
    const removeUnused = () => {
        const n = unusedCount;
        const ok = (dispatch as any)({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label: t('themes.cleanupUndo', 'Remove unused theme files'), actions: removeUnusedThemeFilesActions(project, unused) } });
        if (ok !== false) setRemoved(n);
    };

    useEffect(() => {
        let alive = true;
        setFiles(null);
        Promise.all([theme.loadPictures?.() ?? Promise.resolve({}), theme.loadFonts?.() ?? Promise.resolve([])])
            .then(([pictures, fonts]) => { if (alive) setFiles({ id: theme.id, pictures, fonts }); })
            .catch(() => { if (alive) setFiles({ id: theme.id, pictures: {}, fonts: [] }); });
        return () => { alive = false; };
    }, [theme]);

    const ready = files?.id === theme.id;
    const look = useMemo(() => buildLook(theme, ready ? Object.fromEntries(Object.keys(files!.pictures).map(k => [k, `preview:${k}`])) : {}), [theme, ready, files]);
    const pictureUrl = (id: string | undefined | null) => (id && ready && id.startsWith('preview:') ? files!.pictures[id.slice(8)]?.dataUrl ?? null : null);

    const apply = async () => {
        setBusy(true); setError('');
        try {
            const actions = await themeTransactionActions(project, theme, scope);
            const name = t(theme.nameKey, theme.name);
            const ok = (dispatch as any)({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label: t('themes.undoLabel', 'Apply theme: {{name}}', { name }), actions } });
            if (ok === false) throw new Error('rejected');
            onClose();
        } catch {
            setError(t('themes.applyFailed', 'The theme couldn’t be applied. Nothing was changed.'));
        } finally { setBusy(false); }
    };

    const card = (th: UITheme) => (
        <button key={th.id} type="button" onClick={() => setSelectedId(th.id)} aria-pressed={th.id === selectedId}
            className={`w-full text-left rounded-lg p-2 border transition-colors ${th.id === selectedId ? 'border-sky-400 bg-sky-500/10' : 'border-[var(--border-subtle)] hover:bg-[var(--bg-tertiary)]'}`}>
            <div className="flex items-center gap-2">
                <div className="w-10 h-7 rounded flex-shrink-0 relative overflow-hidden border border-black/30" style={{ background: th.swatches.background }}>
                    <div className="absolute left-1 top-1 w-5 h-4 rounded-sm" style={{ background: th.swatches.panel }} />
                    <div className="absolute right-1 bottom-1 w-3 h-1.5 rounded-sm" style={{ background: th.swatches.accent }} />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-white flex items-center gap-1.5">
                        {t(th.nameKey, th.name)}
                        {project.uiThemeId === th.id && <span className="text-[10px] px-1.5 rounded bg-emerald-500/20 text-emerald-300">{t('themes.inUse', 'In use')}</span>}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{t(th.descriptionKey, th.description)}</div>
                </div>
            </div>
        </button>
    );

    const radio = (value: ThemeScope['screens'], label: string) => (
        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input type="radio" name="theme-scope" checked={scope.screens === value} onChange={() => setScope(s => ({ ...s, screens: value }))} />{label}
        </label>
    );

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label={t('themes.title', 'Themes')}
            onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
            <div className="w-full max-w-5xl max-h-[92vh] overflow-hidden flex flex-col rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] shadow-2xl">
                <div className="px-5 py-3 border-b border-[var(--border-subtle)]">
                    <h2 className="text-lg font-bold text-white">{t('themes.title', 'Themes')}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">{t('themes.intro', 'A theme restyles your menus and in-game UI. It never moves or rewrites anything, and one Undo takes it back.')}</p>
                </div>
                <div className="flex-1 min-h-0 flex gap-4 p-4 overflow-hidden">
                    <div className="w-64 flex-shrink-0 overflow-y-auto space-y-1.5 pr-1" data-theme-list>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] px-1">{t('themes.fullThemes', 'Themes')}</div>
                        {UI_THEMES.filter(x => x.kind === 'full').map(card)}
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] px-1 pt-2">{t('themes.colorVariants', 'Color variants')}</div>
                        {UI_THEMES.filter(x => x.kind === 'color').map(card)}
                    </div>
                    <div className="flex-1 min-w-0 overflow-y-auto space-y-3">
                        {ready ? <ThemePreview look={look} pictureUrl={pictureUrl} fonts={files!.fonts} />
                            : <div className="w-full rounded-md bg-black/30 flex items-center justify-center text-sm text-[var(--text-muted)]" style={{ aspectRatio: '16 / 9' }}>{t('themes.loading', 'Loading preview…')}</div>}
                        <fieldset className="space-y-1.5">
                            <legend className="text-xs font-semibold text-white mb-1">{t('themes.restyle', 'Restyle')}</legend>
                            {radio('starter', t('themes.scopeStarter', 'The starter screens (title, settings, save, load, pause)'))}
                            {radio('all', t('themes.scopeAll', 'Every screen'))}
                            {radio('none', t('themes.scopeNone', 'No screens'))}
                            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer pt-1">
                                <input type="checkbox" checked={scope.inGame} onChange={e => setScope(s => ({ ...s, inGame: e.target.checked }))} />
                                {t('themes.scopeInGame', 'The in-game UI (dialogue box, choices, menus)')}
                            </label>
                            <label className={`flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer ${scope.screens === 'none' ? 'opacity-40' : ''}`}>
                                <input type="checkbox" disabled={scope.screens === 'none'} checked={scope.backgrounds} onChange={e => setScope(s => ({ ...s, backgrounds: e.target.checked }))} />
                                {t('themes.scopeBackgrounds', 'Use the theme’s background on those screens')}
                            </label>
                        </fieldset>
                        {theme.kind === 'full' && (theme.loadPictures || theme.loadFonts) && (
                            <p className="text-[11px] text-[var(--text-muted)]">{t('themes.addsFiles', 'Adds its pictures and fonts to your project (Assets → Themes).')}</p>
                        )}
                        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
                    </div>
                </div>
                <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
                    <div className="mr-auto text-xs text-[var(--text-secondary)]" data-theme-cleanup>
                        {removed > 0
                            ? <span>{t('themes.cleanupDone', 'Removed {{count}} unused theme files. Undo brings them back.', { count: removed })}</span>
                            : unusedCount > 0 && (
                                <button type="button" onClick={removeUnused} disabled={busy} className="underline hover:text-white"
                                    title={t('themes.cleanupHint', 'Pictures and fonts from themes you tried that nothing in your project uses.')}>
                                    {t('themes.cleanup', 'Remove unused theme files ({{count}})', { count: unusedCount })}
                                </button>
                            )}
                    </div>
                    <button type="button" onClick={onClose} disabled={busy} className="px-3 py-2 rounded-md text-sm border border-[var(--border-default)] hover:bg-[var(--bg-tertiary)]">{t('themes.cancel', 'Cancel')}</button>
                    <button type="button" onClick={apply} disabled={busy || !ready || (scope.screens === 'none' && !scope.inGame)}
                        className="px-4 py-2 rounded-md text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-50">
                        {busy ? t('themes.applying', 'Applying…') : t('themes.apply', 'Apply {{name}}', { name: t(theme.nameKey, theme.name) })}
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
}
