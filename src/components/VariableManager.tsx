import React, { useState, useMemo, useEffect } from 'react';
import { useRememberedState } from '../hooks/useRememberedState';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useInlineRename } from '../hooks/useInlineRename';
import { VNProject } from '../types/project';
import { VNVariable } from '../features/variables/types';
import { useProject } from '../contexts/ProjectContext';
import { VariableInspector } from './variables/VariableInspector';
import { VariableOverview } from './variables/VariableOverview';
import { NewVariableDialog, NewVariableSpec } from './variables/NewVariableDialog';
import { KindBadge, startValueText } from './variables/variableDisplay';
import { resolveBoolLabels } from '../features/variables/booleanLabels';
import { PlusIcon, TrashIcon, PencilIcon } from './icons';
import { buildVariableUsageIndex, UsageLocation, VariableUsage } from '../utils/variableUsage';
import {variableOwners} from '../utils/referenceChange';

interface VariableManagerProps {
    project: VNProject;
    selectedVariableId?: string | null;
    setSelectedVariableId?: (id: string | null) => void;
    onJumpToUsage?: (location: UsageLocation) => void;
}

const VariableManager: React.FC<VariableManagerProps> = ({
    project,
    selectedVariableId: controlledSelectedId,
    setSelectedVariableId: setControlledSelectedId,
    onJumpToUsage,
}) => {
    const { dispatch } = useProject();
    const { t } = useTranslation(['variables', 'common']);
    const [internalSelectedVariableId, setInternalSelectedVariableId] = useRememberedState<string | null>(project.id, 'variables.selected', r => (r && project.variables?.[r]) ? r : null);
    const [renamingId, setRenamingId] = useState<string | null>(null);

    const usageIndex = useMemo(
        () => buildVariableUsageIndex(project),
        [project],
    );

    const isControlledSelection = controlledSelectedId !== undefined && typeof setControlledSelectedId === 'function';
    const selectedVariableId = isControlledSelection ? controlledSelectedId ?? null : internalSelectedVariableId;

    const setSelectedVariableId = (id: string | null) => {
        if (isControlledSelection && setControlledSelectedId) {
            setControlledSelectedId(id);
        } else {
            setInternalSelectedVariableId(id);
        }
    };

    const variablesArray = useMemo(
        () => (Object.values(project.variables || {}) as VNVariable[]).filter(v => !v.isInternal),
        [project.variables]
    );

    const [variableSearch, setVariableSearch] = useRememberedState<string>(project.id, 'variables.search', r => r ?? '');
    type ListFilter = 'all' | 'number' | 'boolean' | 'string' | 'look';
    const [listFilter, setListFilter] = useRememberedState<ListFilter>(project.id, 'variables.filter', r => r ?? 'all');
    const problemOf = (id: string): string | undefined => {
        const h = usageIndex.health.get(id as any);
        if (!h) return undefined;
        if (h.orphan) return t('xray.lookOrphan', 'Flourish didn’t find anything that uses this yet.');
        if (h.neverChanged) return t('xray.lookNeverChanged', 'Flourish didn’t find anything that changes this, so it may stay at its starting value.');
        if (h.neverUsed) return t('xray.lookNeverUsed', 'Flourish didn’t find anything that checks or shows this, so changing it may not affect what the player sees.');
        if (h.impossible.length > 0) return h.impossible.join('\n');
        return undefined;
    };
    const [sortMode, setSortMode] = useState<'project' | 'az' | 'type'>(() =>
        (localStorage.getItem('flourish.variableManager.sort') as 'project' | 'az' | 'type') || 'project');
    const [groupByPrefix, setGroupByPrefix] = useState<boolean>(() =>
        localStorage.getItem('flourish.variableManager.group') === '1');
    useEffect(() => { try { localStorage.setItem('flourish.variableManager.sort', sortMode); } catch {  } }, [sortMode]);
    useEffect(() => { try { localStorage.setItem('flourish.variableManager.group', groupByPrefix ? '1' : '0'); } catch {  } }, [groupByPrefix]);

    const prefixOf = (name: string): string | null => {
        const m = /^([^_\-\s]+)[_-]./.exec(name || '');
        return m ? m[1] : null;
    };

    const folders = useMemo(
        () => (Object.values(project.variableFolders || {}) as { id: string; name: string }[])
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
        [project.variableFolders]
    );
    const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(() => {
        try {
            const raw = localStorage.getItem('flourish.variableManager.collapsedFolders');
            const parsed = raw ? JSON.parse(raw) : null;
            return Array.isArray(parsed) ? new Set(parsed) : new Set();
        } catch { return new Set(); }
    });
    useEffect(() => {
        try { localStorage.setItem('flourish.variableManager.collapsedFolders', JSON.stringify(Array.from(collapsedFolders))); } catch {  }
    }, [collapsedFolders]);
    const toggleFolder = (id: string) => setCollapsedFolders(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });
    const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
    const [dragVarId, setDragVarId] = useState<string | null>(null);
    const [dropTarget, setDropTarget] = useState<string | null>(null);
    const dropVariable = (target: string) => {
        if (dragVarId && project.variables[dragVarId]) {
            const folderId = target === 'loose' ? undefined : target;
            if (project.variables[dragVarId].folderId !== folderId) {
                dispatch({ type: 'UPDATE_VARIABLE', payload: { variableId: dragVarId, updates: { folderId } } });
            }
        }
        setDragVarId(null);
        setDropTarget(null);
    };
    const addFolder = () => {
        const name = t('list.newFolderName', 'New folder');
        dispatch({ type: 'ADD_VARIABLE_FOLDER', payload: { name } });
    };
    const deleteFolder = (folderId: string) => {
        dispatch({ type: 'DELETE_VARIABLE_FOLDER', payload: { folderId } });
    };

    const visibleList = useMemo(() => {
        const q = variableSearch.trim().toLowerCase();
        const list = variablesArray.filter(v =>
            (!q || v.name.toLowerCase().includes(q) || (v.description || '').toLowerCase().includes(q))
            && (listFilter === 'all' || (listFilter === 'look' ? !!problemOf(v.id) : v.type === listFilter)));
        if (sortMode === 'az') list.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        else if (sortMode === 'type') list.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        return list;
    }, [variablesArray, variableSearch, sortMode, listFilter, usageIndex]);

    const { folderSections, looseVariables } = useMemo(() => {
        const validFolderIds = new Set(folders.map(f => f.id));
        const byFolder = new Map<string, VNVariable[]>();
        const loose: VNVariable[] = [];
        for (const v of visibleList) {
            if (v.folderId && validFolderIds.has(v.folderId)) {
                const g = byFolder.get(v.folderId) || [];
                g.push(v);
                byFolder.set(v.folderId, g);
            } else {
                loose.push(v);
            }
        }
        return {
            folderSections: folders.map(f => ({ folder: f, items: byFolder.get(f.id) || [] })),
            looseVariables: loose,
        };
    }, [folders, visibleList]);

    const looseGroups = useMemo(() => {
        if (!groupByPrefix) return [{ label: null as string | null, items: looseVariables }];
        const groups = new Map<string, VNVariable[]>();
        const loose: VNVariable[] = [];
        for (const v of looseVariables) {
            const p = prefixOf(v.name);
            if (p) { const g = groups.get(p) || []; g.push(v); groups.set(p, g); }
            else loose.push(v);
        }
        const out: { label: string | null; items: VNVariable[] }[] = [];
        const looseAll = [...loose];
        for (const [label, items] of Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
            if (items.length >= 2) out.push({ label, items });
            else looseAll.push(...items);
        }
        if (looseAll.length) {
            if (sortMode !== 'project') looseAll.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
            out.push({ label: null, items: looseAll });
        }
        return out;
    }, [looseVariables, groupByPrefix, sortMode]);

    const [newVariableFolder, setNewVariableFolder] = useState<string | null | undefined>(undefined);
    const addVariable = () => setNewVariableFolder(null);
    const addVariableInFolder = (folderId: string) => setNewVariableFolder(folderId);
    const createVariable = (spec: NewVariableSpec) => {
        const folderId = newVariableFolder || undefined;
        const id = `var-${crypto.randomUUID()}`;
        dispatch({ type: 'ADD_VARIABLE', payload: { id, ...spec, ...(folderId ? { folderId } : {}) } });
        setNewVariableFolder(undefined);
        if (folderId) setCollapsedFolders(prev => { const next = new Set(prev); next.delete(folderId); return next; });
        setVariableSearch('');
        setListFilter('all');
        setSelectedVariableId(id);
    };

    const handleRequestDelete = (variableId: string) => {
        if (!project.variables[variableId]) return;
        dispatch({type:'DELETE_VARIABLE',payload:{variableId}});
    };

    const handleRenameVariable = (variableId: string, name: string) => {
        dispatch({ type: 'UPDATE_VARIABLE', payload: { variableId, updates: { name } } });
        setRenamingId(null);
    };

    const handleUpdateVariable = (variableId: string, updates: Partial<VNVariable>) => {
        dispatch({ type: 'UPDATE_VARIABLE', payload: { variableId, updates } });
    };

    return (
        <div className="flex h-full">
            <div className="w-80 bg-[var(--bg-primary)] border-r border-[var(--border-subtle)] flex flex-col">
                <div className="p-4 border-b border-[var(--border-subtle)] space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                        <h2 className="text-lg text-[var(--text-primary)]">{t('listTitle')}</h2>
                        <span className="text-xs text-[var(--text-muted)]">{t('list.count', { count: variablesArray.length })}</span>
                    </div>
                    <button
                        onClick={addVariable}
                        className="w-full py-2 rounded-lg font-bold flex items-center justify-center gap-1.5 text-[var(--bg-primary)] hover:brightness-110 transition"
                        style={{ background: 'var(--gradient-primary)' }}
                    >
                        <PlusIcon className="w-4 h-4" />
                        {t('list.newVariable', 'New variable')}
                    </button>
                    <input
                        type="text"
                        value={variableSearch}
                        onChange={e => setVariableSearch(e.target.value)}
                        autoFocus
                        placeholder={t('list.searchPlaceholder', 'Search variables…')}
                        className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-lg px-2.5 py-1.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent-lavender)]"
                    />
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('list.filterLabel', 'Show only')}>
                        {([
                            ['all', t('list.filterAll', 'All')],
                            ['number', t('list.filterNumbers', 'Numbers')],
                            ['boolean', t('types.boolean')],
                            ['string', t('types.string')],
                            ['look', t('list.filterLook', 'Needs a look')],
                        ] as const).map(([id, label]) => (
                            <button
                                key={id}
                                aria-pressed={listFilter === id}
                                onClick={() => setListFilter(id)}
                                className={`px-2.5 py-0.5 rounded-full text-xs border transition-colors ${listFilter === id
                                    ? 'bg-[var(--bg-tertiary)] border-[var(--accent-lavender)] text-[var(--text-primary)]'
                                    : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]'}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-2">
                        <select
                            value={sortMode}
                            onChange={e => setSortMode(e.target.value as 'project' | 'az' | 'type')}
                            className="flex-1 bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded px-1.5 py-1 text-xs text-white"
                            title={t('list.sortTitle', 'How the list is ordered')}
                        >
                            <option value="project">{t('list.sortProject', 'Creation order')}</option>
                            <option value="az">{t('list.sortAz', 'A → Z')}</option>
                            <option value="type">{t('list.sortType', 'By type')}</option>
                        </select>
                        <label className="flex items-center gap-1 text-xs text-[var(--text-secondary)] cursor-pointer whitespace-nowrap" title={t('list.groupHint', 'Variables named like "hero_gold" and "hero_trust" group under a "hero" heading')}>
                            <input type="checkbox" checked={groupByPrefix} onChange={e => setGroupByPrefix(e.target.checked)} />
                            {t('list.group', 'Group')}
                        </label>
                        <button
                            onClick={addFolder}
                            className="px-1.5 py-1 rounded text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white hover:border-sky-500/50 whitespace-nowrap"
                            title={t('list.newFolder', 'New folder — drag variables into it to organise them')}
                        >
                            📁+
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto px-2 pt-1 pb-3 space-y-0.5">
                    {(() => {
                        const renderVariableRow = (variable: VNVariable) => {
                            const { yes, no } = resolveBoolLabels(variable, t('boolean.true'), t('boolean.false'));
                            return (
                                <VariableItem
                                    key={variable.id}
                                    variable={variable}
                                    startValue={startValueText(variable, project, yes, no)}
                                    problem={problemOf(variable.id)}
                                    isSelected={selectedVariableId === variable.id}
                                    isRenaming={renamingId === variable.id}
                                    onSelect={() => setSelectedVariableId(variable.id)}
                                    onStartRenaming={() => {setSelectedVariableId(variable.id);if(!variableOwners(project,variable.id).length)setRenamingId(variable.id);}}
                                    onCommitRename={(name) => handleRenameVariable(variable.id, name)}
                                    onDelete={() => handleRequestDelete(variable.id)}
                                    onDragStartRow={() => setDragVarId(variable.id)}
                                    onDragEndRow={() => { setDragVarId(null); setDropTarget(null); }}
                                />
                            );
                        };
                        const searching = !!variableSearch.trim() || listFilter !== 'all';
                        const empty = folderSections.every(s => s.items.length === 0) && looseVariables.length === 0;
                        return <>
                            {folderSections.filter(s => !searching || s.items.length > 0).map(({ folder, items }) => {
                                const collapsed = collapsedFolders.has(folder.id) && !searching;
                                const isTarget = dropTarget === folder.id && !!dragVarId;
                                return (
                                    <div
                                        key={folder.id}
                                        onDragOver={(e) => { if (dragVarId) { e.preventDefault(); if (dropTarget !== folder.id) setDropTarget(folder.id); } }}
                                        onDragLeave={() => setDropTarget(prev => prev === folder.id ? null : prev)}
                                        onDrop={(e) => { e.preventDefault(); dropVariable(folder.id); }}
                                        className={`rounded-md transition-colors ${isTarget ? 'ring-1 ring-sky-400 bg-sky-500/10' : ''}`}
                                    >
                                        <VariableFolderHeader
                                            folder={folder}
                                            count={items.length}
                                            collapsed={collapsed}
                                            isRenaming={renamingFolderId === folder.id}
                                            onToggle={() => toggleFolder(folder.id)}
                                            onStartRename={() => setRenamingFolderId(folder.id)}
                                            onAddVariable={() => addVariableInFolder(folder.id)}
                                            onCommitRename={(name) => { if (name.trim()) dispatch({ type: 'RENAME_VARIABLE_FOLDER', payload: { folderId: folder.id, name: name.trim() } }); setRenamingFolderId(null); }}
                                            onDelete={() => deleteFolder(folder.id)}
                                        />
                                        {!collapsed && items.map(renderVariableRow)}
                                        {!collapsed && items.length === 0 && !searching && (
                                            <p className="pl-7 pb-1 text-[10px] text-[var(--text-muted)] italic">{t('list.dragHere', 'Drag variables here')}</p>
                                        )}
                                    </div>
                                );
                            })}

                            <div
                                onDragOver={(e) => { if (dragVarId) { e.preventDefault(); if (dropTarget !== 'loose') setDropTarget('loose'); } }}
                                onDragLeave={() => setDropTarget(prev => prev === 'loose' ? null : prev)}
                                onDrop={(e) => { e.preventDefault(); dropVariable('loose'); }}
                                className={`rounded-md transition-colors min-h-[2rem] ${dropTarget === 'loose' && dragVarId ? 'ring-1 ring-sky-400 bg-sky-500/10' : ''}`}
                            >
                                {folderSections.length > 0 && looseVariables.length > 0 && (
                                    <div className="px-1 pt-2 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                                        {t('list.noFolder', 'Not in a folder')}
                                    </div>
                                )}
                                {looseGroups.map((group, gi) => (
                                    <React.Fragment key={group.label ?? `loose-${gi}`}>
                                        {group.label && (
                                            <div className="px-1 pt-2 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)] flex items-center gap-1">
                                                <span className="truncate">{group.label}</span>
                                                <span className="font-normal">({group.items.length})</span>
                                            </div>
                                        )}
                                        {group.items.map(renderVariableRow)}
                                    </React.Fragment>
                                ))}
                            </div>
                            {empty && (
                                <p className="text-xs text-[var(--text-muted)] italic p-2">{t('list.noResults', 'No variables match your search.')}</p>
                            )}
                        </>;
                    })()}
                </div>
            </div>

            <div className="flex-1 flex flex-col min-w-0">
                {selectedVariableId ? (
                    <VariableInspector
                        key={selectedVariableId}
                        variableId={selectedVariableId}
                        usageIndex={usageIndex}
                        project={project}
                        onUpdate={(updates) => handleUpdateVariable(selectedVariableId, updates)}
                        onJumpToUsage={onJumpToUsage}
                    />
                ) : (
                    <VariableOverview
                        project={project}
                        variables={variablesArray}
                        usageIndex={usageIndex}
                        problemOf={problemOf}
                        onSelect={setSelectedVariableId}
                        onAdd={addVariable}
                    />
                )}
            </div>

            {newVariableFolder !== undefined && (
                <NewVariableDialog
                    takenNames={Object.values(project.variables || {}).map(v => (v as VNVariable).name)}
                    onCreate={createVariable}
                    onClose={() => setNewVariableFolder(undefined)}
                />
            )}
        </div>
    );
};

interface VariableItemProps {
    variable: VNVariable;
    startValue: string;
    problem?: string;
    isSelected: boolean;
    isRenaming: boolean;
    onSelect: () => void;
    onStartRenaming: () => void;
    onCommitRename: (name: string) => void;
    onDelete: () => void;
    onDragStartRow?: () => void;
    onDragEndRow?: () => void;
}

const VariableFolderHeader: React.FC<{
    onAddVariable: () => void;
    folder: { id: string; name: string };
    count: number;
    collapsed: boolean;
    isRenaming: boolean;
    onToggle: () => void;
    onStartRename: () => void;
    onCommitRename: (name: string) => void;
    onDelete: () => void;
}> = ({ folder, count, collapsed, isRenaming, onToggle, onStartRename, onCommitRename, onDelete, onAddVariable }) => {
    const { t } = useTranslation(['variables', 'common']);
    const { inputProps: renameInputProps } = useInlineRename(folder.name, onCommitRename);
    return (
        <div
            onDoubleClick={(e) => { e.stopPropagation(); onStartRename(); }}
            className="group/folder flex items-center gap-1 px-1 pt-2.5 pb-1 rounded cursor-pointer text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
            <span className="text-[9px] w-3 text-center">{collapsed ? '▶' : '▼'}</span>
            <span>📁</span>
            {isRenaming ? (
                <input
                    type="text"
                    {...renameInputProps}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 min-w-0 bg-[var(--bg-primary)] text-white px-1 py-0.5 rounded text-xs outline-none ring-1 ring-sky-500 font-normal"
                />
            ) : (
                <button type="button" aria-expanded={!collapsed} onClick={onToggle} className="flex-1 min-w-0 truncate uppercase tracking-wider text-left">{folder.name}</button>
            )}
            <span className="font-normal tabular-nums">{count}</span>
            <button
                onClick={(e) => { e.stopPropagation(); onAddVariable(); }}
                className="p-0.5 opacity-0 group-hover/folder:opacity-100 text-[var(--text-muted)] hover:text-emerald-400"
                title={t('list.addInFolder', 'New variable in this folder')}
            >
                <PlusIcon className="w-3 h-3" />
            </button>
            <button
                onClick={(e) => { e.stopPropagation(); onStartRename(); }}
                className="p-0.5 opacity-0 group-hover/folder:opacity-100 text-[var(--text-muted)] hover:text-sky-400"
                title={t('common:rename')}
            >
                <PencilIcon className="w-3 h-3" />
            </button>
            <button
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                className="p-0.5 opacity-0 group-hover/folder:opacity-100 text-[var(--text-muted)] hover:text-red-400"
                title={t('common:delete')}
            >
                <TrashIcon className="w-3 h-3" />
            </button>
        </div>
    );
};

const VariableItem: React.FC<VariableItemProps> = ({
    variable,
    startValue,
    problem,
    isSelected,
    isRenaming,
    onSelect,
    onStartRenaming,
    onCommitRename,
    onDelete,
    onDragStartRow,
    onDragEndRow
}) => {
    const { t } = useTranslation(['variables', 'common']);
    const { inputProps: renameInputProps } = useInlineRename(variable.name, onCommitRename);
    const tooltip = [variable.description ? `${variable.name} — ${variable.description}` : variable.name, problem && `⚠ ${problem}`].filter(Boolean).join('\n');

    return (
        <div
            onClick={onSelect}
            onDoubleClick={onStartRenaming}
            draggable={!!onDragStartRow && !isRenaming}
            onDragStart={onDragStartRow}
            onDragEnd={onDragEndRow}
            className={`group flex items-center gap-2.5 px-2 py-1.5 rounded-lg cursor-pointer border transition-colors ${
                isSelected
                    ? 'bg-[var(--bg-tertiary)] border-[var(--accent-lavender)]'
                    : 'border-transparent hover:bg-[var(--bg-tertiary)]'
            }`}
            style={variable.color ? { boxShadow: `inset 3px 0 0 ${variable.color}` } : undefined}
        >
            <KindBadge type={variable.type} title={t(`types.${variable.type}`)} />

            <div className="flex-grow min-w-0">
                {isRenaming ? (
                    <input
                        type="text"
                        {...renameInputProps}
                        className="w-full bg-[var(--bg-primary)] text-[var(--text-primary)] p-1 rounded text-sm outline-none ring-1 ring-[var(--accent-lavender)]"
                    />
                ) : (
                    <span
                        className="text-sm block leading-tight text-[var(--text-primary)]"
                        title={tooltip}
                        style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as any, overflow: 'hidden', wordBreak: 'break-word' }}
                    >
                        {variable.icon && <span className="mr-1">{variable.icon}</span>}
                        {variable.name}
                    </span>
                )}
            </div>

            <div className="relative flex items-center justify-end flex-shrink-0 min-w-[44px] max-w-[42%]">
                <span className="flex items-center gap-1.5 min-w-0 text-xs text-[var(--text-muted)] tabular-nums transition-opacity group-hover:opacity-0 group-focus-within:opacity-0">
                    <span className="truncate">{startValue}</span>
                    {problem && <span role="img" aria-label={problem} className="w-[7px] h-[7px] rounded-full flex-shrink-0" style={{ background: 'var(--accent-yellow)' }} />}
                </span>
                <span className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                    <button
                        onClick={(e) => { e.stopPropagation(); onStartRenaming(); }}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--accent-sky)]"
                        title={t('common:rename')}
                        aria-label={t('common:rename')}
                    >
                        <PencilIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onDelete(); }}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--accent-coral)]"
                        title={t('common:delete')}
                        aria-label={t('common:delete')}
                    >
                        <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                </span>
            </div>
        </div>
    );
};

export { VariableInspector };

export default React.memo(VariableManager);
