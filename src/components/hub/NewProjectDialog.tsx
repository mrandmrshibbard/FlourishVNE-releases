import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { UI_THEMES, DEFAULT_THEME_ID, themeById } from '../../features/themes/themes';
import type { UITheme } from '../../features/themes/types';
import { themePreviewPictures } from '../../features/themes/previews';

export interface NewProjectChoice { title: string; themeId: string; pixelArt?: boolean }

const LAST_THEME_KEY = 'flourish.newProject.themeId';
const lastTheme = (): string => {
    try { const id = localStorage.getItem(LAST_THEME_KEY); return id && themeById(id) ? id : DEFAULT_THEME_ID; } catch { return DEFAULT_THEME_ID; }
};

export default function NewProjectDialog({ onCreate, onClose }: {
    onCreate: (choice: NewProjectChoice) => Promise<void> | void;
    onClose: () => void;
}) {
    const { t } = useTranslation('hub');
    const { t: tu } = useTranslation('ui');
    const { t: tn } = useTranslation('nav');
    const { t: ts } = useTranslation('settings');
    const pixelArtWhere = [tn('tabs.settings', 'Settings'), ts('sections.general', 'General'), ts('general.tabs.window', 'Game window')].join(' → ');
    const [title, setTitle] = useState('');
    const [themeId, setThemeId] = useState<string>(lastTheme);
    const [pixelArt, setPixelArt] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const nameRef = useRef<HTMLInputElement>(null);
    const theme = themeById(themeId) ?? (themeById(DEFAULT_THEME_ID) as UITheme);
    const pictures = themePreviewPictures(theme.id);

    useEffect(() => { nameRef.current?.focus(); }, []);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) { e.stopPropagation(); onClose(); } };
        document.addEventListener('keydown', onKey, true);
        return () => document.removeEventListener('keydown', onKey, true);
    }, [busy, onClose]);

    const create = async () => {
        if (busy) return;
        setBusy(true); setError('');
        try {
            try { localStorage.setItem(LAST_THEME_KEY, theme.id); } catch {  }
            await onCreate({ title: title.trim(), themeId: theme.id, ...(pixelArt ? { pixelArt: true } : {}) });
        } catch {
            setError(t('newProject.failed', 'The project couldn’t be created. Please try again.'));
            setBusy(false);
        }
    };

    const swatch = (th: UITheme, className: string) => (
        <div className={`${className} relative overflow-hidden`} style={{ background: th.swatches.background }} aria-hidden>
            <div className="absolute left-[10%] top-[14%] w-[46%] h-[52%] rounded-sm" style={{ background: th.swatches.panel }} />
            <div className="absolute right-[10%] bottom-[14%] w-[30%] h-[16%] rounded-sm" style={{ background: th.swatches.accent }} />
        </div>
    );
    const card = (th: UITheme) => {
        const pic = themePreviewPictures(th.id).title;
        const selected = th.id === theme.id;
        return (
            <button key={th.id} type="button" role="radio" aria-checked={selected} data-theme-card={th.id} disabled={busy}
                onClick={() => setThemeId(th.id)} onDoubleClick={create}
                className={`text-left rounded-lg overflow-hidden border-2 transition-colors ${selected ? 'border-sky-400 bg-sky-500/10' : 'border-[var(--border-subtle)] hover:border-[var(--border-default)]'}`}>
                {pic ? <img src={pic} alt="" className="block w-full" style={{ aspectRatio: '16 / 9', objectFit: 'cover' }} draggable={false} />
                    : swatch(th, 'w-full aspect-video')}
                <div className="px-2 py-1.5 text-xs font-medium text-white truncate">{tu(th.nameKey, th.name)}</div>
            </button>
        );
    };
    const big = (url: string | undefined, label: string) => (
        <figure className="m-0">
            {url ? <img src={url} alt={label} className="block w-full rounded-md border border-black/40" style={{ aspectRatio: '16 / 9', objectFit: 'cover' }} draggable={false} />
                : swatch(theme, 'w-full aspect-video rounded-md border border-black/40')}
            <figcaption className="text-[11px] text-[var(--text-muted)] mt-1">{label}</figcaption>
        </figure>
    );

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label={t('newProject.title', 'New project')}
            onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
            <form className="w-full max-w-5xl max-h-[94vh] overflow-hidden flex flex-col rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] shadow-2xl"
                onSubmit={e => { e.preventDefault(); void create(); }}>
                <div className="px-5 py-3 border-b border-[var(--border-subtle)]">
                    <h2 className="text-lg font-bold text-white">{t('newProject.title', 'New project')}</h2>
                </div>
                <div className="flex-1 min-h-0 flex gap-5 p-5 overflow-hidden">
                    <div className="flex-1 min-w-0 overflow-y-auto pr-1 space-y-4">
                        <label className="block">
                            <span className="block text-sm font-semibold text-white mb-1">{t('newProject.name', 'Name')}</span>
                            <input ref={nameRef} type="text" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} disabled={busy}
                                placeholder={t('newProject.namePlaceholder', 'New Visual Novel')}
                                className="w-full rounded-md bg-[var(--bg-primary)] border border-[var(--border-default)] px-3 py-2 text-sm text-white placeholder:text-[var(--text-muted)]" />
                        </label>
                        <label className="flex items-start gap-2 cursor-pointer" data-testid="new-project-pixel-art">
                            <input type="checkbox" checked={pixelArt} onChange={e => setPixelArt(e.target.checked)} disabled={busy} className="mt-0.5 w-4 h-4 flex-shrink-0" />
                            <span>
                                <span className="block text-sm font-semibold text-white">{t('newProject.pixelArt', 'Pixel art game')}</span>
                                <span className="block text-xs text-[var(--text-secondary)]">{t('newProject.pixelArtHint', 'Keeps pixel art sharp instead of smoothing it. You can change it later in {{where}}.', { where: pixelArtWhere })}</span>
                            </span>
                        </label>
                        <div>
                            <div className="text-sm font-semibold text-white">{t('newProject.look', 'Pick a look')}</div>
                            <p className="text-xs text-[var(--text-secondary)] mb-2">{t('newProject.lookHint', 'For your menus and text boxes. You can change it any time.')}</p>
                            <div role="radiogroup" aria-label={t('newProject.look', 'Pick a look')} className="grid grid-cols-2 sm:grid-cols-3 gap-2" data-theme-grid>
                                {UI_THEMES.map(card)}
                            </div>
                        </div>
                    </div>
                    <aside className="w-[40%] flex-shrink-0 overflow-y-auto space-y-3" data-theme-detail={theme.id}>
                        <div>
                            <div className="text-base font-bold text-white">{tu(theme.nameKey, theme.name)}</div>
                            <div className="text-xs text-[var(--text-secondary)]">{tu(theme.descriptionKey, theme.description)}</div>
                        </div>
                        {big(pictures.title, t('newProject.pictureTitle', 'Title screen'))}
                        {big(pictures.game, t('newProject.pictureGame', 'In the game'))}
                    </aside>
                </div>
                <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
                    {error && <p role="alert" className="mr-auto text-xs text-red-300">{error}</p>}
                    <button type="button" onClick={onClose} disabled={busy} className="px-3 py-2 rounded-md text-sm border border-[var(--border-default)] hover:bg-[var(--bg-tertiary)]">{t('newProject.cancel', 'Cancel')}</button>
                    <button type="submit" disabled={busy} className="px-4 py-2 rounded-md text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-50">
                        {busy ? t('newProject.creating', 'Creating…') : t('newProject.create', 'Create project')}
                    </button>
                </div>
            </form>
        </div>,
        document.body,
    );
}
