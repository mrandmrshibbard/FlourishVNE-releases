import React, { useMemo, useRef, useState } from 'react';
import ChangedFields from './ChangedFields';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { VNProject } from '../../types/project';
import { importProject } from '../../utils/projectPackager';
import { diffProjects, sharesAncestry, DiffCategory, DiffEntry, DiffStatus } from '../../utils/projectDiff';
import { computeImportPlan, applyImport, ImportPlan, EntityRef } from '../../utils/projectMerge';
import { bringMediaHome } from '../../utils/mergeMedia';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import { XMarkIcon } from '../icons';
import { useModalFocus } from '../ui/useModalFocus';
import { startOfText } from '../../features/dialogue-effects/model';

const STATUS_META: Record<DiffStatus, { label: string; color: string; bg: string }> = {
    changed:   { label: 'Changed',    color: '#fbbf24', bg: 'rgba(251,191,36,0.15)' },
    new:       { label: 'New',        color: '#34d399', bg: 'rgba(52,211,153,0.15)' },
    yoursOnly: { label: 'Yours only', color: '#94a3b8', bg: 'rgba(148,163,184,0.12)' },
    identical: { label: 'Same',       color: '#64748b', bg: 'transparent' },
};

const prettyType = (t: string) => (t || '').replace(/([A-Z])/g, ' $1').trim();
const isImageUrl = (v: any) => typeof v === 'string' && (v.startsWith('data:image') || /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(v) || v.startsWith('http'));

function commandLabel(cmd: any, t: TFunction<'ui'>): string {
    if (!cmd || typeof cmd !== 'object') return String(cmd);
    const typeLabel = prettyType(cmd.type || t('hc.command', 'Command'));
    if (typeof cmd.text === 'string' && cmd.text.trim()) {
        const snip = startOfText(cmd.text.replace(/\s+/g, ' ').trim(), 40);
        return `${typeLabel}: "${snip}${cmd.text.length > 40 ? '…' : ''}"`;
    }
    if (cmd.targetSceneId) return t('hc.typeToScene', '{{type}} → scene', { type: typeLabel });
    return typeLabel;
}

function sig(cmd: any): string {
    try { return JSON.stringify(cmd); } catch { return String(cmd); }
}

const Thumb: React.FC<{ url?: string }> = ({ url }) =>
    url && isImageUrl(url)
        ? <img src={url} alt="" className="w-full h-32 object-contain rounded bg-black/30 border border-[var(--border-subtle)]" />
        : <div className="w-full h-32 rounded bg-black/20 border border-[var(--border-subtle)] flex items-center justify-center text-3xl opacity-50">🗎</div>;

const FieldTable: React.FC<{ entity: any }> = ({ entity }) => {
    const { t } = useTranslation('ui');
    if (!entity || typeof entity !== 'object') return <div className="text-xs text-[var(--text-muted)]">—</div>;
    const rows: Array<[string, string]> = [];
    let thumb: string | undefined;
    for (const [k, v] of Object.entries(entity)) {
        if (v == null) continue;
        if (typeof v === 'string') {
            if (isImageUrl(v)) { if (!thumb) thumb = v; continue; }
            if (v.startsWith('data:')) { rows.push([k, t('hc.mediaPlaceholder', '[media]')]); continue; }
            rows.push([k, v.length > 60 ? startOfText(v, 60) + '…' : v]);
        } else if (typeof v === 'number' || typeof v === 'boolean') {
            rows.push([k, String(v)]);
        } else if (Array.isArray(v)) {
            rows.push([k, v.length === 1 ? t('hc.oneItem', '{{count}} item', { count: v.length }) : t('hc.manyItems', '{{count}} items', { count: v.length })]);
        } else if (typeof v === 'object') {
            const n = Object.keys(v).length;
            rows.push([k, n === 1 ? t('hc.oneField', '{{count}} field', { count: n }) : t('hc.manyFields', '{{count}} fields', { count: n })]);
        }
    }
    return (
        <div className="space-y-1.5">
            {thumb && <Thumb url={thumb} />}
            <div className="text-[11px]">
                {rows.map(([k, v]) => (
                    <div key={k} className="flex gap-2 py-0.5 border-b border-[var(--border-subtle)]/40">
                        <span className="text-[var(--text-muted)] min-w-[90px]">{prettyType(k)}</span>
                        <span className="text-[var(--text-secondary)] break-all">{v}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const CommandList: React.FC<{ entity: any; otherEntity: any }> = ({ entity, otherEntity }) => {
    const { t } = useTranslation('ui');
    const cmds: any[] = Array.isArray(entity?.commands) ? entity.commands : [];
    const otherSigs = useMemo(() => new Set((otherEntity?.commands || []).map(sig)), [otherEntity]);
    if (!cmds.length) return <div className="text-xs text-[var(--text-muted)] italic">{t('hc.noCommands', 'No commands')}</div>;
    return (
        <div className="space-y-0.5">
            <div className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] mb-1">{cmds.length === 1 ? t('hc.oneCommand', '{{count}} command', { count: cmds.length }) : t('hc.manyCommands', '{{count}} commands', { count: cmds.length })}</div>
            {cmds.map((c, i) => {
                const differs = otherEntity && !otherSigs.has(sig(c));
                return (
                    <div key={c.id || i} className="text-[11px] px-2 py-1 rounded flex items-center gap-2"
                        style={{ background: differs ? 'rgba(251,191,36,0.12)' : 'var(--bg-tertiary)', borderLeft: `2px solid ${differs ? '#fbbf24' : 'transparent'}` }}>
                        <span className="text-[var(--text-muted)] w-5 text-right">{i + 1}</span>
                        <span className="text-[var(--text-secondary)] truncate">{commandLabel(c, t)}</span>
                    </div>
                );
            })}
        </div>
    );
};

const EntityDetail: React.FC<{ kind: string; entity: any; other: any }> = ({ kind, entity, other }) => {
    const { t } = useTranslation('ui');
    if (!entity) return <div className="text-xs text-[var(--text-muted)] italic">{t('hc.notInThisProject', '(not in this project)')}</div>;
    switch (kind) {
        case 'imageAsset':
            return <Thumb url={entity.imageUrl} />;
        case 'audioAsset':
            return <div className="text-sm text-[var(--text-secondary)] flex items-center gap-2"><span className="text-2xl">🔊</span>{entity.name || t('hc.audio', 'audio')}</div>;
        case 'videoAsset':
            return <div className="text-sm text-[var(--text-secondary)] flex items-center gap-2"><span className="text-2xl">🎬</span>{entity.name || t('hc.video', 'video')}</div>;
        case 'character':
            return (
                <div className="space-y-2">
                    <Thumb url={entity.baseImageUrl || (Object.values(entity.expressions || {})[0] as any)?.imageUrl} />
                    <div className="text-[11px] space-y-0.5">
                        <div className="flex items-center gap-2"><span className="text-[var(--text-muted)]">{t('hc.color', 'Color')}</span><span className="w-4 h-4 rounded" style={{ background: entity.color || '#fff' }} />{entity.color}</div>
                        <div><span className="text-[var(--text-muted)]">{t('hc.expressionsColon', 'Expressions: ')}</span>{Object.keys(entity.expressions || {}).length}</div>
                        <div><span className="text-[var(--text-muted)]">{t('hc.layersColon', 'Layers: ')}</span>{Object.keys(entity.layers || {}).length}</div>
                    </div>
                </div>
            );
        case 'variable':
            return (
                <div className="text-[11px] space-y-1">
                    {['type', 'scope', 'defaultValue', 'min', 'max'].map(f => entity[f] !== undefined && (
                        <div key={f} className="flex gap-2"><span className="text-[var(--text-muted)] min-w-[80px]">{prettyType(f)}</span><span className="text-[var(--text-secondary)]">{String(entity[f])}</span></div>
                    ))}
                </div>
            );
        case 'screen':
            return (
                <div className="text-[11px] space-y-1">
                    <div><span className="text-[var(--text-muted)]">{t('hc.elementsColon', 'Elements: ')}</span>{Array.isArray(entity.elements) ? entity.elements.length : 0}</div>
                    {entity.screenType && <div><span className="text-[var(--text-muted)]">{t('hc.typeColon', 'Type: ')}</span>{entity.screenType}</div>}
                </div>
            );
        case 'scene':
        case 'commonEvent':
            return <CommandList entity={entity} otherEntity={other} />;
        default:
            return <FieldTable entity={entity} />;
    }
};

export const CompareMergeModal: React.FC<{ project: VNProject; onClose: () => void }> = ({ project, onClose }) => {
    const { t } = useTranslation('ui');
    const { dispatch } = useProject();
    const toast = useToast();
    const statusLabel: Record<DiffStatus, string> = {
        changed: t('hc.changed', 'Changed'),
        new: t('hc.new', 'New'),
        yoursOnly: t('hc.yoursOnly', 'Yours only'),
        identical: t('hc.same', 'Same'),
    };
    const fileRef = useRef<HTMLInputElement>(null);
    const [theirName, setTheirName] = useState('');
    const [theirProject, setTheirProject] = useState<VNProject | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [catKey, setCatKey] = useState<string | null>(null);
    const [entryId, setEntryId] = useState<string | null>(null);
    const [showIdentical, setShowIdentical] = useState(false);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [pending, setPending] = useState<ImportPlan | null>(null);
    const reviewedProject=useRef(project);

    const diff = useMemo(() => (theirProject ? diffProjects(project, theirProject) : null), [project, theirProject]);

    const pick = () => fileRef.current?.click();

    const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setLoading(true); setError(''); setTheirProject(null); setCatKey(null); setEntryId(null); setSelected(new Set()); setPending(null);
        try {
            const { project: theirs } = await importProject(file);
            const d = diffProjects(project, theirs);
            setTheirProject(theirs);
            setTheirName(file.name);
            const firstWithChanges = d.categories.find(c => c.counts.new + c.counts.changed > 0) || d.categories[0];
            setCatKey(firstWithChanges?.key ?? null);
        } catch (err: any) {
            setError(t('hc.couldntReadThatFlourishFile', "Couldn't read that .flourish file: {{message}}", { message: err?.message || t('hc.unknownError', 'unknown error') }));
        } finally {
            setLoading(false);
            if (fileRef.current) fileRef.current.value = '';
        }
    };

    const cat: DiffCategory | undefined = diff?.categories.find(c => c.key === catKey);
    const visibleEntries = useMemo(
        () => (cat?.entries || []).filter(e => showIdentical || e.status !== 'identical'),
        [cat, showIdentical]
    );
    const entry: DiffEntry | undefined = visibleEntries.find(e => e.id === entryId) || visibleEntries[0];

    const selKey = (catKey: string, id: string) => `${catKey}:${id}`;
    const toggleSelect = (catK: string, id: string) => setSelected(prev => {
        const next = new Set(prev); const k = selKey(catK, id);
        next.has(k) ? next.delete(k) : next.add(k);
        return next;
    });
    const selectAllNewInCat = (c: DiffCategory) => setSelected(prev => {
        const next = new Set(prev);
        const news = c.entries.filter(e => e.status === 'new');
        const allOn = news.every(e => next.has(selKey(c.key, e.id)));
        news.forEach(e => allOn ? next.delete(selKey(c.key, e.id)) : next.add(selKey(c.key, e.id)));
        return next;
    });

    const reviewImport = () => {
        if (!theirProject || selected.size === 0) return;
        const refs: EntityRef[] = Array.from(selected).map((k: string) => { const i = k.indexOf(':'); return { category: k.slice(0, i), id: k.slice(i + 1) }; });
        reviewedProject.current=project;
        setPending(computeImportPlan(project, theirProject, refs));
    };

    const applying = useRef(false);
    const applyPlan = async () => {
        if (!theirProject || !pending || applying.current) return;
        applying.current = true;
        let merged;
        try { merged = await bringMediaHome(applyImport(project, theirProject, pending.toImport), theirProject.id, project.id); }
        finally { applying.current = false; }
        const accepted=dispatch({type:'APPLY_PROJECT_TRANSACTION',payload:{label:'Import reviewed content',guard:{projectId:project.id,path:[],value:reviewedProject.current},actions:[{type:'UPDATE_PROJECT',payload:merged}]}});
        if((accepted as unknown)===false){setPending(null);return;}
        toast.success(pending.toImport.length === 1
            ? t('hc.broughtOneItemIntoYourProject', 'Brought {{count}} item into your project.', { count: pending.toImport.length })
            : t('hc.broughtManyItemsIntoYourProject', 'Brought {{count}} items into your project.', { count: pending.toImport.length }));
        setSelected(new Set());
        setPending(null);
    };

    const dialogRef = useModalFocus(true, () => { if (pending) setPending(null); else onClose(); });

    return (
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div ref={dialogRef} role="dialog" aria-label={t('hc.compareMerge', 'Compare & Merge')} tabIndex={-1} className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl w-full max-w-6xl h-[88vh] flex flex-col overflow-hidden outline-none" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-subtle)]">
                    <div>
                        <h2 className="text-base font-bold text-[var(--text-primary)]">{t('hc.compareMerge', 'Compare & Merge')}</h2>
                        <p className="text-[11px] text-[var(--text-muted)]">{t('hc.seeWhatDiffersBetween', "See what differs between your project and a collaborator's, then pick what to import. Every import is a single undoable step (Ctrl+Z).")}</p>
                    </div>
                    <button onClick={onClose} aria-label={t('common:close', 'Close')} title={t('common:close', 'Close')} className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"><XMarkIcon className="w-5 h-5" /></button>
                </div>

                {!diff ? (
                    <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
                        <div className="text-5xl">🤝</div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">{t('hc.compareWithAFriendsProject', "Compare with a friend's project")}</h3>
                        <p className="text-sm text-[var(--text-secondary)] max-w-md">
                            {t('hc.chooseYourCollaboratorsExported', "Choose your collaborator's exported")} <span className="font-mono text-[var(--accent-cyan)]">.flourish</span> {t('hc.fileFlourishWillShow', "file. Flourish will show, scene by scene and character by character, what they've added or changed — so you can plan what to bring into")} <span className="font-semibold">{project.title || t('hc.yourProject', 'your project')}</span>.
                        </p>
                        <p className="text-xs text-[var(--text-muted)] max-w-md">
                            {t('hc.tipComparisonsWorkBest', 'Tip: comparisons work best when you both started from the')} <em>{t('hc.sameEmphasis', 'same')}</em> {t('hc.sharedProjectSeparatelyMade', 'shared project. Separately-made projects will simply show everything as “New”.')}
                        </p>
                        {error && <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-2">{error}</div>}
                        <button onClick={pick} disabled={loading}
                            className="btn-primary-gradient text-white font-semibold px-5 py-2.5 rounded-xl disabled:opacity-50">
                            {loading ? t('hc.reading', 'Reading…') : t('hc.chooseAFlourishFile', 'Choose a .flourish file…')}
                        </button>
                        <input ref={fileRef} type="file" accept=".flourish,.zip" onChange={onFile} className="hidden" />
                    </div>
                ) : (
                    <>
                        <div className="px-5 py-2.5 border-b border-[var(--border-subtle)] flex items-center gap-4 flex-wrap">
                            <span className="text-xs text-[var(--text-muted)]">{t('hc.comparing', 'Comparing')} <span className="text-[var(--text-secondary)] font-medium">{theirName}</span> → <span className="text-[var(--text-secondary)] font-medium">{project.title || t('hc.yourProject', 'your project')}</span></span>
                            <div className="flex items-center gap-2 text-[11px]">
                                <span style={{ color: STATUS_META.changed.color }}>● {diff.totals.changed} {t('hc.changedLower', 'changed')}</span>
                                <span style={{ color: STATUS_META.new.color }}>● {diff.totals.new} {t('hc.newLower', 'new')}</span>
                                <span style={{ color: STATUS_META.yoursOnly.color }}>● {diff.totals.yoursOnly} {t('hc.yoursOnlyLower', 'yours-only')}</span>
                                <span style={{ color: STATUS_META.identical.color }}>● {diff.totals.identical} {t('hc.sameLower', 'same')}</span>
                            </div>
                            <label className="ml-auto text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 cursor-pointer">
                                <input type="checkbox" checked={showIdentical} onChange={e => setShowIdentical(e.target.checked)} /> {t('hc.showIdentical', 'show identical')}
                            </label>
                            <button onClick={pick} className="text-[11px] text-[var(--accent-cyan)] hover:underline">{t('hc.changeFile', 'change file')}</button>
                            <input ref={fileRef} type="file" accept=".flourish,.zip" onChange={onFile} className="hidden" />
                        </div>

                        <p className="px-5 py-2 text-sm border-b">{t('f03.importCoverage', 'Compare covers the sections listed. Your project’s own details (ID, version, plugins) and anything not listed stay as they are. A selected item replaces the whole item, so check changed values before importing. Links made by scripts can’t be checked automatically.')}</p>
                        {!sharesAncestry(diff) && (
                            <div className="px-5 py-2 text-[11px] text-amber-300 bg-amber-500/10 border-b border-amber-500/20">
                                {t('hc.theseTwoProjectsDontShare', '⚠ These two projects don\'t share any items — they were started separately, so everything shows as “New”. Merging works best from a shared project.')}
                            </div>
                        )}

                        <div className="flex-1 flex min-h-0">
                            <div className="w-48 border-r border-[var(--border-subtle)] overflow-y-auto py-2 flex-shrink-0">
                                {diff.categories.map(c => {
                                    const active = c.key === catKey;
                                    const changes = c.counts.new + c.counts.changed;
                                    return (
                                        <button key={c.key} onClick={() => { setCatKey(c.key); setEntryId(null); }}
                                            className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between ${active ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'}`}>
                                            <span>{c.label}</span>
                                            {changes > 0
                                                ? <span className="text-[10px] px-1.5 rounded-full" style={{ background: STATUS_META.changed.bg, color: STATUS_META.changed.color }}>{changes}</span>
                                                : <span className="text-[10px] text-[var(--text-muted)]">{c.entries.length}</span>}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="w-64 border-r border-[var(--border-subtle)] overflow-y-auto py-1 flex-shrink-0">
                                {cat && cat.counts.new > 0 && (
                                    <button onClick={() => selectAllNewInCat(cat)}
                                        className="w-full text-left px-3 py-1 text-[10px] text-[var(--accent-mint)] hover:underline border-b border-[var(--border-subtle)]/40 mb-0.5">
                                        {t('hc.selectAllNewIn', '☑ Select all new in {{category}}', { category: cat.label })}
                                    </button>
                                )}
                                {visibleEntries.length === 0
                                    ? <div className="px-3 py-3 text-[11px] text-[var(--text-muted)] italic">{t('hc.noDifferencesHere', 'No differences here')}{cat && cat.counts.identical > 0 ? t('hc.everythingIdentical', ' (everything identical)') : ''}.</div>
                                    : visibleEntries.map(e => {
                                        const m = STATUS_META[e.status];
                                        const active = entry?.id === e.id;
                                        const isSelectable = e.status === 'new' || e.status === 'changed';
                                        const checked = !!cat && selected.has(selKey(cat.key, e.id));
                                        return (
                                            <div key={e.id}
                                                className={`w-full px-3 py-1.5 flex items-center gap-2 cursor-pointer ${active ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-tertiary)]'}`}
                                                onClick={() => setEntryId(e.id)}>
                                                {isSelectable
                                                    ? <input type="checkbox" checked={checked} onClick={ev => ev.stopPropagation()} onChange={() => cat && toggleSelect(cat.key, e.id)} className="flex-shrink-0" title={e.status === 'new' ? t('hc.importThisIntoYourProject', 'Import this into your project') : t('hc.replaceYourVersionWithTheirs', 'Replace your version with theirs')} />
                                                    : <span className="w-3.5 flex-shrink-0" />}
                                                <span className="text-[9px] px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: m.bg, color: m.color, border: `1px solid ${m.color}40` }}>{statusLabel[e.status]}</span>
                                                <span className="text-xs text-[var(--text-secondary)] truncate">{e.name}</span>
                                            </div>
                                        );
                                    })}
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 min-w-0">
                                {entry ? (
                                    <>
                                        {entry.status==='changed'&&<ChangedFields yours={entry.yours} theirs={entry.theirs}/>}
                                        <div className="flex items-center gap-2 mb-3">
                                            <span className="text-sm font-semibold text-[var(--text-primary)]">{entry.name}</span>
                                            <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: STATUS_META[entry.status].bg, color: STATUS_META[entry.status].color }}>{statusLabel[entry.status]}</span>
                                            {cat && (entry.status === 'new' || entry.status === 'changed') && (() => {
                                                const on = selected.has(selKey(cat.key, entry.id));
                                                const takeLabel = entry.status === 'new' ? t('hc.importThis', 'Import this') : t('hc.useTheirVersion', 'Use their version');
                                                return (
                                                    <button onClick={() => toggleSelect(cat.key, entry.id)}
                                                        className={`ml-auto text-[11px] px-2.5 py-1 rounded-lg font-medium ${on ? 'bg-[var(--accent-mint)]/20 text-[var(--accent-mint)] border border-[var(--accent-mint)]/40' : 'border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'}`}>
                                                        {on ? (entry.status === 'new' ? t('hc.willImportKeepMine', '✓ Will import — keep mine?') : t('hc.takingTheirsKeepMine', '✓ Taking theirs — keep mine?')) : takeLabel}
                                                    </button>
                                                );
                                            })()}
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <div className="text-[10px] uppercase tracking-wide text-[var(--accent-cyan)] mb-2">{t('hc.theirVersionName', 'Their version ({{name}})', { name: theirName })}</div>
                                                <EntityDetail kind={cat!.kind} entity={entry.theirs} other={entry.yours} />
                                            </div>
                                            <div>
                                                <div className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] mb-2">{t('hc.yourVersion', 'Your version')}</div>
                                                <EntityDetail kind={cat!.kind} entity={entry.yours} other={entry.theirs} />
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-sm text-[var(--text-muted)] flex items-center justify-center h-full">{t('hc.selectAnItemToSee', 'Select an item to see the side-by-side comparison.')}</div>
                                )}
                            </div>
                        </div>

                        <div className="px-5 py-2.5 border-t border-[var(--border-subtle)] flex items-center gap-3">
                            <span className="text-[11px] text-[var(--text-muted)]">
                                {t('hc.tick', 'Tick')} <span style={{ color: STATUS_META.new.color }}>{t('hc.new', 'New')}</span> {t('hc.itemsToAddOr', 'items to add, or')} <span style={{ color: STATUS_META.changed.color }}>{t('hc.changed', 'Changed')}</span> {t('hc.itemsToTakeTheirVersion', 'items to take their version.')} {selected.size > 0 ? <b className="text-[var(--text-secondary)]">{t('hc.numSelected', '{{count}} selected', { count: selected.size })}</b> : t('hc.yourVersionsStayUnless', 'Your versions stay unless you pick theirs.')}
                            </span>
                            <button onClick={reviewImport} disabled={selected.size === 0}
                                className="ml-auto btn-primary-gradient text-white font-semibold px-4 py-1.5 rounded-lg text-xs disabled:opacity-40">
                                {t('hc.reviewImport', 'Review import')}{selected.size > 0 ? ` (${selected.size})` : ''}
                            </button>
                        </div>
                    </>
                )}

                {pending && (
                    <div className="absolute inset-0 z-10 bg-black/60 flex items-center justify-center p-6" onMouseDown={e => { if (e.target === e.currentTarget) setPending(null); }}>
                        <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                            <div className="px-5 py-3 border-b border-[var(--border-subtle)]">
                                {(() => {
                                    const adds = pending.toImport.filter(i => i.mode === 'add').length;
                                    const repl = pending.toImport.filter(i => i.mode === 'replace').length;
                                    const title = project.title || t('hc.yourProject', 'your project');
                                    return <h3 className="text-sm font-bold text-[var(--text-primary)]">{pending.toImport.length === 1
                                        ? t('hc.bringOneItemInto', 'Bring {{count}} item into “{{title}}”', { count: pending.toImport.length, title })
                                        : t('hc.bringManyItemsInto', 'Bring {{count}} items into “{{title}}”', { count: pending.toImport.length, title })} <span className="font-normal text-[11px] text-[var(--text-muted)]">({t('hc.numAdded', '{{count}} added', { count: adds })}{repl ? `, ${t('hc.numReplaced', '{{count}} replaced', { count: repl })}` : ''})</span></h3>;
                                })()}
                                <p className="text-[11px] text-[var(--text-muted)]">{t('hc.nothingIsDeleted', 'Nothing is deleted.')} <span style={{ color: STATUS_META.changed.color }}>{t('hc.replaced', 'Replaced')}</span> {t('hc.itemsOverwriteYourVersion', 'items overwrite your version with theirs. You can undo the whole thing with Ctrl+Z.')}</p>
                            </div>
                            <div className="flex-1 overflow-y-auto px-5 py-3 space-y-1">
                                {pending.toImport.map(it => (
                                    <div key={`${it.category}:${it.id}`} className="text-xs flex items-center gap-2">
                                        {it.mode === 'replace'
                                            ? <span style={{ color: STATUS_META.changed.color }} title={t('hc.overwritesYourVersion', 'Overwrites your version')}>⟳</span>
                                            : <span style={{ color: STATUS_META.new.color }} title={t('hc.addedNewToYourProject', 'Added (new to your project)')}>＋</span>}
                                        <span className="text-[var(--text-secondary)]">{it.name}</span>
                                        {it.mode === 'replace' && <span className="text-[10px]" style={{ color: STATUS_META.changed.color }}>{t('hc.replacesYours', 'replaces yours')}</span>}
                                        {it.pulledIn && <span className="text-[10px] text-[var(--accent-cyan)]" title={t('hc.pulledInBecauseASelected', 'Pulled in because a selected item needs it')}>{t('hc.neededDependency', 'needed dependency')}</span>}
                                    </div>
                                ))}
                                {pending.retainedConflicts.length>0&&<div className="p-3 border rounded text-sm text-amber-300"><strong>{t('ui:f03.link_4',"Your existing dependencies will be kept.")}</strong><p>{t('ui:f03.link_5',"These differ from the imported project. Cancel and select their versions too if you want to replace them.")}</p><ul>{pending.retainedConflicts.map((c,i)=><li key={i}>{c.fromName} uses {c.name} ({c.category})</li>)}</ul></div>}
                                <p className="text-xs">{t('ui:f03.link_6',"Only links Flourish recognizes are included. Scripts and plugins may need other content. Fix broken links later in Tools → References and repair.")}</p>
                                {pending.broken.length > 0 && (
                                    <div className="mt-3 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5">
                                        {pending.broken.length === 1
                                            ? t('hc.oneBrokenReference', "⚠ {{count}} reference points to an item that isn’t in either project (it may have been deleted). The import will continue, but that link may be empty:", { count: pending.broken.length })
                                            : t('hc.manyBrokenReferences', "⚠ {{count}} references point to items that aren't in either project (they may have been deleted). The import will proceed, but those links may be empty:", { count: pending.broken.length })}
                                        <div className="mt-1 opacity-80">{pending.broken.slice(0, 6).map(b => `${b.fromName} → ${b.refId}`).join('; ')}{pending.broken.length > 6 ? '…' : ''}</div>
                                    </div>
                                )}
                            </div>
                            <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex justify-end gap-2">
                                <button onClick={() => setPending(null)} className="px-4 py-1.5 rounded-lg text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]">{t('hc.cancel', 'Cancel')}</button>
                                <button onClick={applyPlan} className="btn-primary-gradient text-white font-semibold px-4 py-1.5 rounded-lg text-xs">{t('hc.addToMyProject', 'Add to my project')}</button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CompareMergeModal;
