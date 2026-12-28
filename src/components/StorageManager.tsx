import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAllAutoSavedProjects, getAutoSaveMetadata } from '../utils/storage';
import { assetStoresIn } from '../utils/assetStore';
import { readDraftRecords, parseDraft } from '../utils/draftRecovery';
import { formatBytes } from '../utils/projectAssetSize';
import { useToast } from '../contexts/ToastContext';

interface ProjectStore { id: string; bytes: number; files: number; lastModified: number; versions?: number; title?: string; use: 'open' | 'recovery' | 'shared' | null }

export default function StorageManager({ onClose, titleFor }: { onClose: () => void; titleFor: (projectId: string) => string | undefined }) {
    const { t } = useTranslation('hub');
    const toast = useToast();
    const [stores, setStores] = useState<ProjectStore[] | null>(null);
    const [error, setError] = useState('');
    const [unreadable, setUnreadable] = useState(false);
    const [confirming, setConfirming] = useState<string[] | null>(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        setError('');
        try {
            const api = (window as any).electronAPI;
            const [listed, autosaves, drafts, copies] = await Promise.all([
                api.listProjectStores(),
                getAutoSaveMetadata().catch(() => null),
                readDraftRecords().catch(() => null),
                getAllAutoSavedProjects().catch(() => null),
            ]);
            if (!listed?.success) throw new Error(listed?.error || 'Storage could not be listed.');
            const recovery = new Set<string>(), titles = new Map<string, string>();
            let unknown = !autosaves || !drafts || !copies || drafts.errors.length > 0;
            for (const meta of autosaves || []) { recovery.add(meta.projectId); if (meta.title) titles.set(meta.projectId, meta.title); }
            for (const record of drafts?.records || []) { try { recovery.add(parseDraft(record).projectId); } catch { unknown = true; } }
            const pointedInto = new Set<string>();
            for (const { project } of copies || []) assetStoresIn(project, pointedInto);
            for (const store of (listed.stores as ProjectStore[]).filter(s => s.versions && api.projectVersionsList)) {
                const versions = await api.projectVersionsList(store.id).catch(() => null);
                for (const version of versions?.success ? versions.versions || [] : []) {
                    const read = await api.projectVersionsRead(store.id, version.id).catch(() => null);
                    try { if (read?.success) assetStoresIn(JSON.parse(read.json), pointedInto); } catch {  }
                }
            }
            setUnreadable(unknown);
            setStores((listed.stores as ProjectStore[])
                .map(s => ({ ...s, title: titleFor(s.id) ?? titles.get(s.id), use: s.id === listed.openProjectId ? 'open' as const : recovery.has(s.id) ? 'recovery' as const : pointedInto.has(s.id) ? 'shared' as const : null }))
                .sort((a, b) => b.bytes - a.bytes));
        } catch {
            setError(t('storage.error', 'Storage couldn’t be measured. Try again.'));
            setStores([]);
        }
    }, [t, titleFor]);
    useEffect(() => { void load(); }, [load]);

    const all = stores || [];
    const removable = unreadable ? [] : all.filter(s => !s.use).map(s => s.id);
    const versionsOf = (ids: string[]) => all.filter(s => ids.includes(s.id)).reduce((n, s) => n + (s.versions || 0), 0);
    const allUnused = removable.filter(id => !versionsOf([id]));
    const sizeOf = (ids: string[]) => all.filter(s => ids.includes(s.id)).reduce((n, s) => n + s.bytes, 0);
    const remove = async (ids: string[]) => {
        setBusy(true);
        let freed = 0, failed = 0;
        for (const id of ids) {
            const result = await (window as any).electronAPI.removeProjectStore(id).catch(() => null);
            if (result?.success) freed += result.bytes; else failed++;
        }
        setBusy(false); setConfirming(null);
        if (freed) toast.success(t('storage.removed', 'Freed {{size}}.', { size: formatBytes(freed) }));
        if (failed) toast.error(t('storage.failed', 'Some media couldn’t be removed. Close any other program that may be using these files, then try again.'));
        await load();
    };
    const button = 'px-4 py-2 rounded-lg transition-colors text-sm disabled:opacity-50';

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="storage-title">
            <div className="bg-[var(--bg-secondary)] border border-[var(--accent-cyan)]/30 rounded-2xl p-6 max-w-2xl w-full shadow-2xl max-h-[85vh] flex flex-col">
                <h2 id="storage-title" className="text-xl font-bold mb-2 text-[var(--accent-cyan)]">{t('storage.title', 'Storage used by projects')}</h2>
                <p className="text-[var(--text-secondary)] text-sm mb-3">{t('storage.intro', 'Flourish keeps a copy of each project’s images and sounds on this computer. A saved project file carries its own copy: opening it again brings its media back. Older versions in History are only on this computer and are deleted with the media.')}</p>
                {stores === null ? <p className="text-sm mb-4">{t('storage.loading', 'Measuring storage…')}</p> : <>
                    {error && <p role="alert" className="text-red-300 text-sm mb-2">{error}</p>}
                    {all.length > 0 && <p className="text-sm mb-2">{t('storage.summary', '{{total}} used on this computer · {{free}} can be freed', { total: formatBytes(sizeOf(all.map(s => s.id))), free: formatBytes(sizeOf(removable)) })}</p>}
                    {unreadable && <p role="alert" className="text-amber-300 text-sm mb-2">{t('storage.recoveryUnreadable', 'Some recovery copies couldn’t be read, so Flourish can’t tell which media they need. Nothing can be removed until they’re reviewed in Recovery.')}</p>}
                    {!error && all.length === 0 && <p className="text-sm mb-4">{t('storage.empty', 'No stored project media yet.')}</p>}
                    <ul className="overflow-y-auto flex-1 space-y-2 mb-4 pr-1">
                        {all.map(s => (
                            <li key={s.id} className="flex items-center gap-3 p-2 rounded-lg bg-[var(--bg-tertiary)]">
                                <div className="flex-1 min-w-0">
                                    <p className="truncate text-sm font-semibold">{s.title || t('storage.unknown', 'Unknown project')}</p>
                                    <p className="text-xs text-[var(--text-secondary)]">{formatBytes(s.bytes)}{s.lastModified ? ` · ${t('storage.lastChanged', 'Last changed {{date}}', { date: new Date(s.lastModified).toLocaleDateString() })}` : ''}</p>
                                    {!!s.versions && <p className="text-xs text-[var(--text-secondary)]">{t('storage.versions', 'Older versions in History: {{number}}', { number: s.versions })}</p>}
                                </div>
                                <span className={`text-xs whitespace-nowrap ${s.use ? 'text-[var(--accent-cyan)]' : 'text-[var(--text-secondary)]'}`}>
                                    {s.use === 'open' ? t('storage.inUseOpen', 'In use: open now') : s.use === 'recovery' ? t('storage.inUseRecovery', 'In use: has recovery copies') : s.use === 'shared' ? t('storage.inUseShared', 'In use: another project’s copies use it') : t('storage.notInUse', 'Not in use')}
                                </span>
                                {removable.includes(s.id) && <button type="button" disabled={busy || !!confirming} onClick={() => setConfirming([s.id])} className={`${button} bg-red-900/40 hover:bg-red-800/50 text-red-300`}>{t('storage.remove', 'Remove')}</button>}
                            </li>
                        ))}
                    </ul>
                    {allUnused.length > 0 && allUnused.length < removable.length && <p className="text-xs text-[var(--text-secondary)] mb-3">{t('storage.versionsLeftOut', '“Remove all unused” leaves out projects with older versions in History. You can remove those one by one.')}</p>}
                </>}
                {confirming && (
                    <div role="alertdialog" aria-label={t('storage.confirmTitle', 'Remove stored media')} className="p-3 rounded-lg bg-red-950/40 border border-red-700/50 mb-3">
                        <p className="text-sm mb-2">{t('storage.confirm', 'Remove the selected stored media ({{size}})? Saved project files keep their own copies. This can’t be undone.', { size: formatBytes(sizeOf(confirming)) })}</p>
                        {versionsOf(confirming) > 0 && <p className="text-sm font-semibold text-amber-300 mb-2">{t('storage.confirmVersions', 'This also deletes its older versions in History ({{number}}). The project file doesn’t have those.', { number: versionsOf(confirming) })}</p>}
                        <div className="flex gap-2">
                            <button type="button" disabled={busy} onClick={() => void remove(confirming)} className={`${button} bg-red-800 hover:bg-red-700 text-white`}>{t('storage.confirmButton', 'Remove')}</button>
                            <button type="button" disabled={busy} onClick={() => setConfirming(null)} className={`${button} bg-[var(--bg-tertiary)] text-[var(--text-secondary)]`}>{t('common:cancel', 'Cancel')}</button>
                        </div>
                    </div>
                )}
                <div className="flex gap-3">
                    <button type="button" onClick={onClose} disabled={busy} className={`${button} flex-1 bg-[var(--bg-tertiary)] hover:bg-[var(--bg-tertiary)]/80 text-[var(--text-secondary)]`}>{t('common:close', 'Close')}</button>
                    {allUnused.length > 0 && !confirming && (
                        <button type="button" disabled={busy} onClick={() => setConfirming(allUnused)} className={`${button} bg-red-900/50 hover:bg-red-800/50 text-red-300`}>
                            {t('storage.removeAll', 'Remove all unused ({{size}})', { size: formatBytes(sizeOf(allUnused)) })}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
