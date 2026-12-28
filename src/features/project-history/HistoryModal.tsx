import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import type { VNProject } from '../../types/project';
import { newProjectId } from '../../utils/projectIds';
import { migrateOpenedProject } from '../project/openMigrations';
import { playersIdOf } from '../project/copyIdentity';
import type { VersionSummary } from './projectHistory';

interface Version { id: string; time: number; title: string; summary: VersionSummary | null; size: number }

export function HistoryModal({ onClose }: { onClose: () => void }) {
    const { project, dispatch } = useProject();
    const toast = useToast();
    const { t, i18n } = useTranslation(['ui', 'characters']);
    const [versions, setVersions] = useState<Version[] | null>(null);
    const [asking, setAsking] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const api = (window as any).electronAPI;
    useEffect(() => {
        let live = true;
        if (!api?.projectVersionsList) { setVersions([]); return; }
        api.projectVersionsList(project.id).then((r: any) => { if (live) setVersions(r?.versions ?? []); }).catch(() => { if (live) setVersions([]); });
        return () => { live = false; };
    }, [project.id]);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const when = (ms: number) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
    const summary = (s: VersionSummary | null) => {
        if (!s) return '';
        if (s.first) return t('history.first', 'The first version kept for this project.');
        const parts = Object.entries(s.cats).map(([cat, c]) => {
            const bits = [c.added && t('history.added', '{{n}} new', { n: c.added }), c.changed && t('history.changed', '{{n}} changed', { n: c.changed }), c.removed && t('history.removed', '{{n}} removed', { n: c.removed })].filter(Boolean);
            return `${t('history.cat.' + cat, cat)}: ${bits.join(', ')}`;
        });
        if (s.settings) parts.push(t('history.settings', 'Settings changed'));
        return parts.join(' · ') || t('history.nothing', 'No changes');
    };
    const load = async (id: string): Promise<VNProject | null> => {
        const r = await api.projectVersionsRead(project.id, id).catch(() => null);
        if (!r?.success) { toast.error(t('history.unreadable', 'That version couldn’t be read.')); return null; }
        try { return migrateOpenedProject(JSON.parse(r.json), t('characters:editor.baseLayerName', 'Base')); }
        catch { toast.error(t('history.unreadable', 'That version couldn’t be read.')); return null; }
    };
    const restore = async (v: Version) => {
        setBusy(true);
        const old = await load(v.id);
        setBusy(false); setAsking(null);
        if (!old) return;
        dispatch({ type: 'RESTORE_PROJECT_SNAPSHOT', payload: { ...old, id: project.id, ...(project.copyOf && { copyOf: project.copyOf }) } } as any);
        toast.success(t('history.restored', 'Restored the version from {{time}}. Undo takes it back.', { time: when(v.time) }));
        onClose();
    };
    const saveCopy = async (v: Version) => {
        setBusy(true);
        try {
            const old = await load(v.id);
            if (!old) return;
            const { exportProject } = await import('../../utils/projectPackager');
            const copy = { ...old, id: newProjectId(), copyOf: { id: playersIdOf(project), sameGame: true }, title: t('history.copyTitle', '{{title}} ({{time}})', { title: old.title || project.title, time: when(v.time) }) } as VNProject;
            const result = await exportProject(copy);
            if (result.saved) toast.success(t('history.copySaved', 'Saved a copy. Open it from the Project Hub.'));
        } catch { toast.error(t('history.copyFailed', 'The copy couldn’t be saved.')); }
        finally { setBusy(false); }
    };

    const btn = 'px-2.5 py-1 rounded-md text-xs font-medium border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)]/60 disabled:opacity-40';
    return <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div role="dialog" aria-modal="true" aria-label={t('history.title', 'History')} data-testid="history"
            className="bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-lg shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
                <h2 className="text-lg font-semibold">{t('history.title', 'History')}</h2>
                <button type="button" className="text-xl leading-none px-2" aria-label={t('history.close', 'Close')} onClick={onClose}>×</button>
            </div>
            <p className="px-4 pt-3 text-xs text-[var(--text-secondary)]">{t('history.intro', 'Flourish keeps a version each time you save: the last 10 saves, and one a day for 14 days. Pictures and sounds aren’t copied, so it takes little room.')}</p>
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2" data-testid="history-list">
                {!api?.projectVersionsList ? <p className="text-sm text-[var(--text-muted)]">{t('history.desktopOnly', 'History is kept by the Flourish desktop app.')}</p>
                    : versions === null ? <p className="text-sm text-[var(--text-muted)]">…</p>
                    : !versions.length ? <p className="text-sm text-[var(--text-muted)]">{t('history.empty', 'No versions yet. One is kept each time you save.')}</p>
                    : versions.map((v, i) => <div key={v.id} className="rounded-md border border-[var(--border-subtle)] p-2.5" data-testid="history-row">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium">{when(v.time)}{i === 0 && <span className="ml-2 text-[10px] uppercase tracking-wide text-[var(--accent-cyan)]">{t('history.latest', 'latest save')}</span>}</span>
                            <span className="flex gap-1.5">
                                <button type="button" className={btn} disabled={busy} onClick={() => { void saveCopy(v); }} data-testid="history-copy">{t('history.saveCopy', 'Save as a copy…')}</button>
                                <button type="button" className={btn} disabled={busy} onClick={() => setAsking(v.id)} data-testid="history-restore">{t('history.restore', 'Restore')}</button>
                            </span>
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] mt-1">{summary(v.summary)}</div>
                        {asking === v.id && <div role="alertdialog" className="mt-2 p-2 rounded-md border border-amber-400/50 text-xs flex flex-wrap items-center gap-2" data-testid="history-ask">
                            <span>{t('history.restoreAsk', 'Put this version in place of your project? One Undo takes it back.')}</span>
                            <button type="button" className={btn + ' bg-amber-500/20'} disabled={busy} onClick={() => { void restore(v); }} data-testid="history-restore-yes">{t('history.restoreYes', 'Restore it')}</button>
                            <button type="button" className={btn} onClick={() => setAsking(null)}>{t('history.cancel', 'Cancel')}</button>
                        </div>}
                    </div>)}
            </div>
        </div>
    </div>;
}
