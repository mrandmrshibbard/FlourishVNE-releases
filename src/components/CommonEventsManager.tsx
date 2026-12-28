import EventParametersEditor, { EventParametersContext } from './variables/EventParametersEditor';
import { EventLabelsContext, labelsIn } from './ui/eventLabels';
import RelatedUses from './references/RelatedUses';
import HelpTip from './ui/HelpTip';

import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useRememberedState } from '../hooks/useRememberedState';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useProject } from '../contexts/ProjectContext';
import { VNCommonEvent, CommonEventTrigger, createDefaultCommonEvent } from '../types/commonEvents';
import { CommandType, VNCommand } from '../features/scene/types';
import { VNID } from '../types';
import {
    PlusIcon, TrashIcon, PencilIcon, DuplicateIcon,
    ChevronDownIcon, ChevronRightIcon, SearchIcon,
    CommonEventsIcon, BoltIcon, GripVerticalIcon
} from './icons';
import { getCommandColor, COMMAND_CATEGORIES } from './CommandPalette';
import { createCommand } from '../utils/commandFactory';
import { isReorderableCommand, moveCommonEventCommand, stepCommonEventCommand } from '../utils/commonEventReorder';
import { CommandGroupAccordion } from './inspector/CommandGroupFields';
import { runsInParallel, neverEndsInParallel, parallelCallers } from './live-preview/runtime/parallelExecution';
import { describeConditions } from '../utils/conditionLogic';
import { findAssetById } from '../features/assets/assetOptions';
import { useCommandDefaults, useChoiceActionNormalization } from './PropertiesInspector';
import { useToast } from '../contexts/ToastContext';
import { startOfText } from '../features/dialogue-effects/model';


const generateId = (): string => Math.random().toString(36).substring(2, 9);

const TRIGGER_LABELS: Record<CommonEventTrigger, { label: string; description: string; color: string }> = {
    called: {
        label: 'Called',
        description: 'Only runs when explicitly invoked via "Call Common Event" command',
        color: 'bg-purple-500/20 text-purple-300 border-purple-500/40'
    },
    parallel: {
        label: 'Parallel',
        description: 'Runs alongside the current scene automatically',
        color: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
    },
    auto: {
        label: 'Auto-Run',
        description: 'Runs once automatically when the scene starts',
        color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
    },
};

const getTriggerInfo = (trigger: unknown) =>
    typeof trigger === 'string' && Object.prototype.hasOwnProperty.call(TRIGGER_LABELS, trigger)
        ? TRIGGER_LABELS[trigger as CommonEventTrigger]
        : null;
const UNKNOWN_TRIGGER_COLOR = 'bg-slate-500/20 text-slate-300 border-slate-500/40';

const formatCommandName = (type: string): string =>
    i18n.t(`commands:names.${type}`, { defaultValue: type.replace(/([A-Z])/g, ' $1').trim() });


interface CommonEventsManagerProps {
    project: any;
    initialSelection?: { eventId: VNID; commandIndex?: number } | null;
    onSelectionConsumed?: () => void;
}

const CommonEventsManager: React.FC<CommonEventsManagerProps> = ({ project, initialSelection, onSelectionConsumed }) => {
    const { dispatch } = useProject();
    const { t } = useTranslation(['commonEvents', 'common']);
    const toast = useToast();
    const commonEvents = useMemo(
        () => Object.values(project.commonEvents || {}) as VNCommonEvent[],
        [project.commonEvents]
    );

    const [selectedEventId, setSelectedEventId] = useRememberedState<VNID | null>(project.id, 'commonEvents.event', r => (r && project.commonEvents?.[r]) ? r : (commonEvents[0]?.id || null));
    const [searchQuery, setSearchQuery] = useRememberedState<string>(project.id, 'events.search', r => r ?? '');
    const [showNewDialog, setShowNewDialog] = useState(false);
    const [newEventName, setNewEventName] = useState('');
    const [namingInCenter, setNamingInCenter] = useState(false);
    const [renamingEventId, setRenamingEventId] = useState<VNID | null>(null);
    const [renameValue, setRenameValue] = useState('');
    const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
    const [selectedCommandIndex, setSelectedCommandIndex] = useRememberedState<number | null>(project.id, 'commonEvents.command', r => r ?? null);
    const [dropLine, setDropLine] = useState<number | null>(null);
    const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
    const [openCommandCats, setOpenCommandCats] = useState<Set<string>>(new Set());
    const [branchIfIndex, setBranchIfIndex] = useState<number | null>(null);
    const propertiesRef = useRef<HTMLDivElement | null>(null);
    const reorderRef = useRef<{
        fromIndex: number; startX: number; startY: number; started: boolean;
        mids: number[];
        rowIdx: number[];
    } | null>(null);
    const justDraggedRef = useRef(false);
    const commandListRef = useRef<HTMLDivElement | null>(null);
    const [expandedSections, setExpandedSections] = useState<Set<string>>(
        new Set(['properties', 'commands'])
    );

    const selectedEvent = selectedEventId ? (project.commonEvents || {})[selectedEventId] as VNCommonEvent | undefined : undefined;
    const selectedTriggerInfo = getTriggerInfo(selectedEvent?.trigger);
    const isParallelEvent = selectedEvent?.trigger === 'parallel';
    const parallelCallerNames = useMemo(() => selectedEvent && !isParallelEvent ? parallelCallers(project).get(selectedEvent.id) : undefined,
        [project.commonEvents, selectedEvent, isParallelEvent]);
    const parallelRules = isParallelEvent || !!parallelCallerNames?.length;
    const skippedCount = isParallelEvent ? (selectedEvent?.commands ?? []).filter(c => !runsInParallel(c.type)).length : 0;
    const triggerInputId = React.useId();

    const rowDepths = useMemo(() => {
        const depths: number[] = [];
        let d = 0;
        for (const c of (selectedEvent?.commands || []) as VNCommand[]) {
            if (c.type === CommandType.BranchEnd) d = Math.max(0, d - 1);
            const isMidMarker = c.type === CommandType.BranchElseIf || c.type === CommandType.BranchElse;
            depths.push(isMidMarker ? Math.max(0, d - 1) : d);
            if (c.type === CommandType.BranchStart) d += 1;
        }
        return depths;
    }, [selectedEvent?.commands]);

    const hiddenRows = useMemo(() => {
        const hidden = new Set<number>();
        let hideDepth = 0;
        ((selectedEvent?.commands || []) as VNCommand[]).forEach((c, i) => {
            if (c.type === CommandType.BranchEnd) {
                if (hideDepth > 0) { hidden.add(i); hideDepth -= 1; }
                return;
            }
            if (hideDepth > 0) hidden.add(i);
            if (c.type === CommandType.BranchStart && (hideDepth > 0 || (c as { isCollapsed?: boolean }).isCollapsed)) {
                hideDepth += 1;
            }
        });
        return hidden;
    }, [selectedEvent?.commands]);

    const toggleBranchCollapse = useCallback((index: number, collapsed: boolean) => {
        if (!selectedEventId) return;
        dispatch({ type: 'UPDATE_COMMON_EVENT_COMMAND', payload: { commonEventId: selectedEventId, commandIndex: index, updates: { isCollapsed: collapsed } as Partial<VNCommand> } });
    }, [dispatch, selectedEventId]);

    const branchBlock = useCallback((cmds: VNCommand[], startIndex: number) => {
        let depth = 0, endIndex = -1, elseIndex = -1;
        for (let i = startIndex; i < cmds.length; i++) {
            const c = cmds[i];
            if (c.type === CommandType.BranchStart) { depth++; continue; }
            if (c.type === CommandType.BranchEnd) { depth--; if (depth === 0) { endIndex = i; break; } continue; }
            if (depth === 1 && c.type === CommandType.BranchElse && elseIndex === -1) elseIndex = i;
        }
        return { endIndex, elseIndex, hasElse: elseIndex !== -1 };
    }, []);

    const addBranchSegment = useCallback((startIndex: number, segType: CommandType.BranchElseIf | CommandType.BranchElse) => {
        if (!selectedEventId || !selectedEvent) return;
        const cmds = selectedEvent.commands;
        const branchId = (cmds[startIndex] as { branchId?: string })?.branchId;
        if (!branchId) return;
        const { endIndex, elseIndex } = branchBlock(cmds, startIndex);
        if (endIndex === -1) return;
        const insertAt = (segType === CommandType.BranchElseIf && elseIndex !== -1) ? elseIndex : endIndex;
        const marker = createCommand(segType, project, { branchId });
        if (!marker) return;
        dispatch({ type: 'ADD_COMMON_EVENT_COMMAND', payload: { commonEventId: selectedEventId, command: marker as VNCommand, index: insertAt } });
    }, [dispatch, selectedEventId, selectedEvent, project, branchBlock]);

    const pendingCommandIndexRef = useRef<{ eventId: VNID; index: number } | null>(null);

    useEffect(() => {
        if (!initialSelection) return;
        if ((project.commonEvents || {})[initialSelection.eventId]) {
            const idx = typeof initialSelection.commandIndex === 'number' ? initialSelection.commandIndex : null;
            if (initialSelection.eventId === selectedEventId) {
                if (idx !== null) setSelectedCommandIndex(idx);
            } else {
                if (idx !== null) pendingCommandIndexRef.current = { eventId: initialSelection.eventId, index: idx };
                setSelectedEventId(initialSelection.eventId);
            }
        }
        onSelectionConsumed?.();
    }, [initialSelection]);

    const selectedCommand: VNCommand | undefined =
        (selectedEvent && selectedCommandIndex !== null) ? selectedEvent.commands[selectedCommandIndex] : undefined;
    const updateSelectedCommand = useCallback((updates: Partial<VNCommand>) => {
        if (!selectedEventId || selectedCommandIndex === null) return;
        dispatch({ type: 'UPDATE_COMMON_EVENT_COMMAND', payload: { commonEventId: selectedEventId, commandIndex: selectedCommandIndex, updates } });
    }, [dispatch, selectedEventId, selectedCommandIndex]);

    useEffect(() => {
        if (selectedCommandIndex === null) return;
        propertiesRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, [selectedCommandIndex, selectedEventId]);

    const prevEventIdRef = useRef<VNID | null | undefined>(undefined);
    React.useEffect(() => {
        const prev = prevEventIdRef.current;
        prevEventIdRef.current = selectedEventId;
        const pending = pendingCommandIndexRef.current;
        if (pending && pending.eventId === selectedEventId) {
            setSelectedCommandIndex(pending.index);
            pendingCommandIndexRef.current = null;
        } else if (!pending && prev !== undefined && prev !== selectedEventId) {
            setSelectedCommandIndex(null);
        }
    }, [selectedEventId]);

    const commitCommandsReorder = useCallback((next: VNCommand[] | null) => {
        if (!next || !selectedEventId) return;
        dispatch({ type: 'UPDATE_COMMON_EVENT', payload: { commonEventId: selectedEventId, updates: { commands: next } } });
        setSelectedCommandIndex(null);
    }, [dispatch, selectedEventId]);

    const beginCommandReorder = useCallback((e: React.PointerEvent, index: number) => {
        if (e.button !== 0 || !selectedEvent) return;
        if (!isReorderableCommand(selectedEvent.commands[index])) return;
        const rows = (Array.from(commandListRef.current?.querySelectorAll('[data-ce-row]') || []) as HTMLElement[])
            .sort((a, b) => Number(a.dataset.ceRow) - Number(b.dataset.ceRow));
        const rowIdx = rows.map(r => Number(r.dataset.ceRow));
        const mids = rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
        reorderRef.current = { fromIndex: index, startX: e.clientX, startY: e.clientY, started: false, mids, rowIdx };

        const insertIndexAt = (clientY: number): number => {
            const st = reorderRef.current;
            if (!st || !selectedEvent) return 0;
            for (let i = 0; i < st.mids.length; i++) {
                if (clientY < st.mids[i]) return st.rowIdx[i];
            }
            return selectedEvent.commands.length;
        };
        const onMove = (ev: PointerEvent) => {
            const st = reorderRef.current;
            if (!st) return;
            if (!st.started) {
                if (Math.abs(ev.clientY - st.startY) + Math.abs(ev.clientX - st.startX) < 5) return;
                st.started = true;
                setDraggingIndex(st.fromIndex);
            }
            setDropLine(insertIndexAt(ev.clientY));
        };
        const onUp = (ev: PointerEvent) => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            const st = reorderRef.current;
            const insert = st ? insertIndexAt(ev.clientY) : 0;
            reorderRef.current = null;
            setDraggingIndex(null);
            setDropLine(null);
            if (!st || !st.started || !selectedEvent) return;
            justDraggedRef.current = true;
            setTimeout(() => { justDraggedRef.current = false; }, 0);
            commitCommandsReorder(moveCommonEventCommand(selectedEvent.commands, st.fromIndex, insert));
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    }, [selectedEvent, commitCommandsReorder]);

    useCommandDefaults(selectedCommand, project, updateSelectedCommand);
    useChoiceActionNormalization(selectedCommand, project, updateSelectedCommand);

    const filteredEvents = useMemo(() => {
        if (!searchQuery) return commonEvents;
        const q = searchQuery.toLowerCase();
        return commonEvents.filter(
            e => e.name.toLowerCase().includes(q) || (e.description || '').toLowerCase().includes(q)
        );
    }, [commonEvents, searchQuery]);


    const handleCreate = useCallback(() => {
        const name = newEventName.trim() || t('defaultName', { n: commonEvents.length + 1 });
        const ce = createDefaultCommonEvent(name);
        dispatch({ type: 'ADD_COMMON_EVENT', payload: { commonEvent: ce } });
        setSelectedEventId(ce.id);
        setNewEventName('');
        setShowNewDialog(false);
    }, [dispatch, newEventName, commonEvents.length]);

    const handleDelete = useCallback((id: VNID) => {
        dispatch({ type: 'DELETE_COMMON_EVENT', payload: { commonEventId: id } });
        if (selectedEventId === id) {
            const remaining = commonEvents.filter(e => e.id !== id);
            setSelectedEventId(remaining[0]?.id || null);
        }
    }, [dispatch, selectedEventId, commonEvents]);

    const handleDuplicate = useCallback((id: VNID) => {
        dispatch({ type: 'DUPLICATE_COMMON_EVENT', payload: { commonEventId: id } });
    }, [dispatch]);

    const handleExportLibrary = useCallback(() => {
        try {
            const payload = { flourishCommonEvents: commonEvents, exportedAt: new Date().toISOString() };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'common-events.json';
            a.click();
            URL.revokeObjectURL(url);
        } catch (e) { console.error('[CommonEvents] export failed:', e); }
    }, [commonEvents]);

    const handleImportLibrary = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result || '{}'));
                const list: VNCommonEvent[] = Array.isArray(parsed) ? parsed : (parsed.flourishCommonEvents || []);
                const idMap: Record<string, VNID> = {};
                const prepared = list.filter(ce => ce && ce.name).map(ce => {
                    const newId = `ce-${Math.random().toString(36).substring(2, 9)}` as VNID;
                    idMap[ce.id] = newId;
                    return { ...ce, id: newId };
                });
                const remapCmds = (cmds: any[] | undefined): any[] =>
                    (cmds || []).map(c => (c && c.type === 'CallCommonEvent' && c.commonEventId && idMap[c.commonEventId])
                        ? { ...c, commonEventId: idMap[c.commonEventId] }
                        : c);
                const stamp = new Date().toISOString();
                let lastId: VNID | null = null;
                for (const ce of prepared) {
                    const fresh: VNCommonEvent = { ...ce, commands: remapCmds(ce.commands), createdAt: stamp, updatedAt: stamp };
                    dispatch({ type: 'ADD_COMMON_EVENT', payload: { commonEvent: fresh } });
                    lastId = fresh.id;
                }
                if (lastId) setSelectedEventId(lastId);
            } catch (err) {
                console.error('[CommonEvents] import failed:', err);
                toast.error(t('importFailed', 'That file isn’t a Common Events file, so nothing was imported.'));
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    }, [dispatch, toast, t]);

    const handleRenameStart = useCallback((event: VNCommonEvent) => {
        setRenamingEventId(event.id);
        setRenameValue(event.name);
    }, []);

    const handleRenameConfirm = useCallback(() => {
        if (renamingEventId && renameValue.trim()) {
            dispatch({
                type: 'UPDATE_COMMON_EVENT',
                payload: { commonEventId: renamingEventId, updates: { name: renameValue.trim() } }
            });
        }
        setRenamingEventId(null);
        setRenameValue('');
    }, [dispatch, renamingEventId, renameValue]);


    const updateEvent = useCallback((updates: Partial<VNCommonEvent>) => {
        if (!selectedEventId) return;
        dispatch({ type: 'UPDATE_COMMON_EVENT', payload: { commonEventId: selectedEventId, updates } });
    }, [dispatch, selectedEventId]);


    const handleCommandDrop = useCallback((e: React.DragEvent, index?: number) => {
        e.preventDefault();
        setDragOverIndex(null);
        if (!selectedEventId) return;

        const commandType = e.dataTransfer.getData('application/vn-command-type') as CommandType;
        if (!commandType) return;
        if (project.commonEvents?.[selectedEventId]?.trigger === 'parallel' && !runsInParallel(commandType)) {
            toast.addToast(t('notAdded', { name: formatCommandName(commandType), defaultValue: 'Parallel events don’t run {{name}}, so it wasn’t added.' }), 'warning');
            return;
        }

        const withId = (built: Omit<VNCommand, 'id'> | null) => built ? ({ id: `cmd-${generateId()}`, ...built } as VNCommand) : null;

        if (commandType === CommandType.BranchStart) {
            const branchId = `branch-${generateId()}`;
            const start = withId(createCommand(CommandType.BranchStart, project, { branchId }));
            const end = withId(createCommand(CommandType.BranchEnd, project, { branchId }));
            if (start && end) {
                dispatch({ type: 'ADD_COMMON_EVENT_COMMAND', payload: { commonEventId: selectedEventId, command: start, index } });
                dispatch({ type: 'ADD_COMMON_EVENT_COMMAND', payload: { commonEventId: selectedEventId, command: end, index: index === undefined ? undefined : index + 1 } });
            }
            return;
        }

        const newCommand = withId(createCommand(commandType, project));
        if (!newCommand) return;
        dispatch({
            type: 'ADD_COMMON_EVENT_COMMAND',
            payload: { commonEventId: selectedEventId, command: newCommand, index }
        });
    }, [dispatch, selectedEventId, project, toast, t]);

    const handleDeleteCommand = useCallback((index: number) => {
        if (!selectedEventId) return;
        dispatch({ type: 'DELETE_COMMON_EVENT_COMMAND', payload: { commonEventId: selectedEventId, commandIndex: index } });
        setSelectedCommandIndex(null);
    }, [dispatch, selectedEventId]);


    const toggleSection = (section: string) => {
        setExpandedSections(prev => {
            const next = new Set(prev);
            if (next.has(section)) next.delete(section);
            else next.add(section);
            return next;
        });
    };

    const ownLabels = useMemo(() => labelsIn(selectedEvent?.commands), [selectedEvent?.commands]);


    return (
        <EventParametersContext.Provider value={selectedEvent?.parameters ?? []}>
        <EventLabelsContext.Provider value={ownLabels}>
        <div className="flex h-full overflow-hidden">
            <div
                className="w-72 flex-shrink-0 border-r flex flex-col"
                style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-primary)' }}
            >
                <div className="p-3 border-b flex items-center gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                    <CommonEventsIcon className="w-4 h-4 text-amber-400" />
                    <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t('title')}</h2>
                    <span className="text-xs ml-auto px-2 py-0.5 rounded-full" style={{ background: 'var(--accent-amber, #f59e0b)', color: '#fff' }}>
                        {commonEvents.length}
                    </span>
                </div>

                <div className="px-2 py-1.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="relative">
                        <SearchIcon className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            autoFocus
                            placeholder={t('searchPlaceholder')}
                            className="w-full pl-7 pr-2 py-1 rounded text-xs outline-none"
                            style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}
                        />
                    </div>
                </div>

                <div className="p-2 border-b space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                        onClick={() => setShowNewDialog(true)}
                        className="w-full py-1.5 px-2 rounded text-xs flex items-center justify-center gap-1 font-bold transition-colors"
                        style={{ background: 'var(--accent-amber, #f59e0b)', color: '#fff' }}
                    >
                        <PlusIcon className="w-3 h-3" /> {t('newEvent')}
                    </button>
                    <div className="flex gap-1">
                        <button
                            onClick={handleExportLibrary}
                            disabled={commonEvents.length === 0}
                            className="flex-1 py-1 px-2 rounded text-[11px] bg-slate-700 hover:bg-slate-600 text-white transition-colors disabled:opacity-40"
                            title={t('hc.exportAllCommonEventsTo', 'Export all common events to a JSON file')}
                        >
                            {t('hc.export', 'Export')}
                        </button>
                        <label className="flex-1 py-1 px-2 rounded text-[11px] bg-slate-700 hover:bg-slate-600 text-white transition-colors text-center cursor-pointer" title={t('hc.importCommonEventsFromA', 'Import common events from a JSON file')}>
                            {t('hc.import', 'Import')}
                            <input type="file" accept=".json" onChange={handleImportLibrary} className="hidden" />
                        </label>
                    </div>
                </div>

                {showNewDialog && (
                    <div className="p-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                        <input
                            type="text"
                            value={newEventName}
                            onChange={e => setNewEventName(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleCreate()}
                            placeholder={t('eventNamePlaceholder')}
                            className="w-full px-2 py-1 rounded text-xs outline-none ring-1 ring-amber-500 mb-1"
                            style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                            autoFocus
                        />
                        <div className="flex gap-1">
                            <button onClick={handleCreate} className="flex-1 py-1 rounded text-xs text-white" style={{ background: 'var(--accent-amber, #f59e0b)' }}>{t('create')}</button>
                            <button onClick={() => setShowNewDialog(false)} className="flex-1 py-1 rounded text-xs" style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>{t('common:cancel')}</button>
                        </div>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto">
                    {filteredEvents.length === 0 ? (
                        <div className="p-4 text-center">
                            <CommonEventsIcon className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                {commonEvents.length === 0
                                    ? t('emptyListNew')
                                    : t('emptyListNoMatch')}
                            </p>
                        </div>
                    ) : (
                        filteredEvents.map(event => {
                            const isSelected = selectedEventId === event.id;
                            const triggerInfo = getTriggerInfo(event.trigger);

                            return (
                                <div
                                    key={event.id}
                                    onClick={() => setSelectedEventId(event.id)}
                                    className={`group relative flex flex-col gap-0.5 px-3 py-2 cursor-pointer transition-colors border-b ${
                                        isSelected
                                            ? 'bg-amber-500/15 border-amber-500/30'
                                            : 'hover:bg-white/5 border-transparent'
                                    }`}
                                    style={{ borderBottomColor: isSelected ? undefined : 'var(--border-subtle)' }}
                                >
                                    <div className="flex items-center gap-1.5">
                                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${event.enabled ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                                        {renamingEventId === event.id ? (
                                            <input
                                                type="text"
                                                value={renameValue}
                                                onChange={e => setRenameValue(e.target.value)}
                                                onBlur={handleRenameConfirm}
                                                onKeyDown={e => { if (e.key === 'Enter') handleRenameConfirm(); if (e.key === 'Escape') setRenamingEventId(null); }}
                                                className="flex-1 text-xs px-1 py-0.5 rounded outline-none ring-1 ring-amber-500"
                                                style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                                                autoFocus
                                                onClick={e => e.stopPropagation()}
                                            />
                                        ) : (
                                            <span className="text-xs flex-1 truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                                                {event.name}
                                            </span>
                                        )}
                                        <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={e => { e.stopPropagation(); handleRenameStart(event); }}
                                                className="p-0.5 rounded hover:bg-white/10"
                                                title={t('common:rename')}
                                            >
                                                <PencilIcon className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
                                            </button>
                                            <button
                                                onClick={e => { e.stopPropagation(); handleDuplicate(event.id); }}
                                                className="p-0.5 rounded hover:bg-white/10"
                                                title={t('common:duplicate')}
                                            >
                                                <DuplicateIcon className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
                                            </button>
                                            <button
                                                onClick={e => { e.stopPropagation(); handleDelete(event.id); }}
                                                className="p-0.5 rounded hover:bg-red-500/20"
                                                title={t('common:delete')}
                                            >
                                                <TrashIcon className="w-3 h-3 text-red-400" />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 pl-3.5">
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${triggerInfo?.color ?? UNKNOWN_TRIGGER_COLOR}`}>
                                            {triggerInfo ? t(`triggers.${event.trigger}`) : t('triggerRecovery.choose')}
                                        </span>
                                        <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                            {t('cmdCount', { count: event.commands.length })}
                                        </span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            <div className="flex-1 flex flex-col min-w-0 overflow-hidden" style={{ background: 'var(--bg-secondary)' }}>
                {selectedEvent ? (
                    <div className="flex-1 overflow-y-auto">
                        <div className="px-4 py-3 border-b flex items-center gap-3" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)' }}>
                            <CommonEventsIcon className="w-5 h-5 text-amber-400" />
                            <div className="flex-1">
                                <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{selectedEvent.name}</h3>
                                {selectedEvent.description && (
                                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{selectedEvent.description}</p>
                                )}
                            </div>
                            <span className={`text-xs px-2 py-1 rounded-full border ${selectedTriggerInfo?.color ?? UNKNOWN_TRIGGER_COLOR}`}>
                                {selectedTriggerInfo ? t(`triggers.${selectedEvent.trigger}`) : t('triggerRecovery.choose')}
                            </span>
                        </div>

                        <RelatedUses key={selectedEvent.id} category="commonEvents" id={selectedEvent.id}/>
                        <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                            <button
                                onClick={() => toggleSection('properties')}
                                className="w-full flex items-center gap-2 px-4 py-2 hover:bg-white/5 transition-colors"
                            >
                                {expandedSections.has('properties') ? <ChevronDownIcon className="w-3 h-3" /> : <ChevronRightIcon className="w-3 h-3" />}
                                <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{t('properties')}</span>
                            </button>

                            {expandedSections.has('properties') && (
                                <div className="px-4 pb-3 space-y-2">
                                    <div>
                                        <label className="text-[10px] font-semibold block mb-0.5" style={{ color: 'var(--text-secondary)' }}>{t('name')}</label>
                                        <input
                                            type="text"
                                            value={selectedEvent.name}
                                            onChange={e => updateEvent({ name: e.target.value })}
                                            className="w-full px-2 py-1 rounded text-xs outline-none"
                                            style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}
                                        />
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-semibold block mb-0.5" style={{ color: 'var(--text-secondary)' }}>{t('description')}</label>
                                        <textarea
                                            value={selectedEvent.description || ''}
                                            onChange={e => updateEvent({ description: e.target.value })}
                                            placeholder={t('descriptionPlaceholder')}
                                            rows={2}
                                            className="w-full px-2 py-1 rounded text-xs outline-none resize-none"
                                            style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}
                                        />
                                    </div>

                                    <div>
                                        <div className="flex items-center gap-1.5 mb-0.5">
                                            <label htmlFor={triggerInputId} className="text-[10px] font-semibold block" style={{ color: 'var(--text-secondary)' }}>{t('trigger')}</label>
                                            <HelpTip topic={t('trigger')}>
                                                <p><strong>{t('triggers.called')}</strong> — {t('help.triggerCalled', 'Runs only when a Call Common Event command, or a button action, starts it.')}</p>
                                                <p><strong>{t('triggers.parallel')}</strong> — {t('help.triggerParallel', 'Repeats in the background while the game plays.')}</p>
                                                <p><strong>{t('triggers.auto')}</strong> — {t('help.triggerAuto', 'Runs once at the start of every scene.')}</p>
                                            </HelpTip>
                                        </div>
                                        <select
                                            id={triggerInputId}
                                            aria-describedby={selectedTriggerInfo ? undefined : `${triggerInputId}-hint`}
                                            value={selectedTriggerInfo ? selectedEvent.trigger : ''}
                                            onChange={e => {
                                                if (getTriggerInfo(e.target.value)) updateEvent({ trigger: e.target.value as CommonEventTrigger });
                                            }}
                                            className="w-full px-2 py-1 rounded text-xs outline-none"
                                            style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}
                                        >
                                            {!selectedTriggerInfo && <option value="" disabled>{t('triggerRecovery.choose')}</option>}
                                            {Object.keys(TRIGGER_LABELS).map((value) => (
                                                <option key={value} value={value}>{t(`triggers.${value}`)} — {t(`triggerDesc.${value}`)}</option>
                                            ))}
                                        </select>
                                        {!selectedTriggerInfo && (
                                            <p id={`${triggerInputId}-hint`} className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                                                {t('triggerRecovery.hint')}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={selectedEvent.enabled}
                                            onChange={e => updateEvent({ enabled: e.target.checked })}
                                            className="accent-amber-500"
                                        />
                                        <label className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('enabled')}</label>
                                    </div>

                                    {(selectedEvent.trigger === 'parallel' || selectedEvent.trigger === 'auto') && (
                                        <div>
                                            <label className="text-[10px] font-semibold block mb-0.5" style={{ color: 'var(--text-secondary)' }}>
                                                {t('conditionVariable')}
                                            </label>
                                            <select
                                                value={selectedEvent.conditionVariableId || ''}
                                                onChange={e => updateEvent({ conditionVariableId: e.target.value || null })}
                                                className="w-full px-2 py-1 rounded text-xs outline-none"
                                                style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}
                                            >
                                                <option value="">{t('noCondition')}</option>
                                                {Object.values(project.variables || {}).filter((v: any) => v.type === 'boolean' || v.id === selectedEvent.conditionVariableId).map((v: any) => (
                                                    <option key={v.id} value={v.id}>{v.name}</option>
                                                ))}
                                            </select>
                                            <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                                {t('conditionHint')}
                                            </p>
                                        </div>
                                    )}

                                    <EventParametersEditor parameters={selectedEvent.parameters ?? []} onChange={parameters => updateEvent({ parameters })} />
                                    {selectedEvent.trigger === 'parallel' && (
                                        <div className="flex items-start gap-1.5 text-[10px] rounded p-2" style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', color: 'var(--text-secondary)' }} data-testid="parallel-note">
                                            <div className="space-y-0.5">
                                                <p>{t('parallelNote', 'Only background commands run here; the Add a command list shows just those.')}</p>
                                                <p>{t('parallelPauses', 'It pauses during choices, menus and screens set to pause the game.')}</p>
                                            </div>
                                            <HelpTip topic={t('triggers.parallel')}>
                                                <p>{t('help.parallelBody', 'A Parallel event repeats in the background while the game plays. It can change variables, wait, start and stop timers, run scripts, play music and sounds, show and hide pictures, play character animations, stop or start a character moving, and call other Common Events.')}</p>
                                                <p>{t('help.parallelSkipped', 'Dialogue, choices, showing or hiding characters, backgrounds and jumps are skipped. Because it repeats, a picture that’s already showing stays, and an animation that’s already playing keeps going.')}</p>
                                                <p>{t('help.parallelPauses', 'It pauses while the game is paused, during choices and Text Input, and while a screen set to “The game pauses” is open. Your other screens don’t pause it.')}</p>
                                            </HelpTip>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div>
                            <button
                                onClick={() => toggleSection('commands')}
                                className="w-full flex items-center gap-2 px-4 py-2 hover:bg-white/5 transition-colors border-b"
                                style={{ borderColor: 'var(--border-subtle)' }}
                            >
                                {expandedSections.has('commands') ? <ChevronDownIcon className="w-3 h-3" /> : <ChevronRightIcon className="w-3 h-3" />}
                                <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{t('commands')}</span>
                                <span className="text-[10px] ml-auto px-1.5 py-0.5 rounded-full" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
                                    {selectedEvent.commands.length}
                                </span>
                            </button>

                            {expandedSections.has('commands') && (
                                <div className="px-4 py-3">
                                    <p className="text-[10px] mb-2" style={{ color: 'var(--text-muted)' }}>
                                        {t('commandsHint')}
                                    </p>
                                    {skippedCount > 0 && (
                                        <p className="text-[10px] mb-2 text-amber-300" data-testid="parallel-skipped-count">
                                            {t('skippedCount', { count: skippedCount, defaultValue_one: '{{count}} command here won’t run (marked Skipped). It runs again if you pick another trigger.', defaultValue_other: '{{count}} commands here won’t run (marked Skipped). They run again if you pick another trigger.' })}
                                        </p>
                                    )}
                                    {!!parallelCallerNames?.length && (
                                        <p className="text-[10px] mb-2 text-amber-300" data-testid="parallel-caller-note">
                                            {t('calledByParallel', { names: parallelCallerNames.join(', '), defaultValue: 'Called by a Parallel event ({{names}}): commands marked Skipped don’t run then.' })}
                                        </p>
                                    )}

                                    <div
                                        ref={commandListRef}
                                        className="min-h-[80px] rounded-lg p-2 space-y-1 mb-2 transition-colors"
                                        style={{
                                            background: dragOverIndex !== null ? 'rgba(245,158,11,0.1)' : 'var(--bg-primary)',
                                            border: `2px dashed ${dragOverIndex !== null ? 'var(--accent-amber, #f59e0b)' : 'var(--border-subtle)'}`,
                                        }}
                                        onDragOver={e => { e.preventDefault(); setDragOverIndex(-1); }}
                                        onDragLeave={() => setDragOverIndex(null)}
                                        onDrop={e => handleCommandDrop(e)}
                                    >
                                        {selectedEvent.commands.length === 0 ? (
                                            <div className="flex flex-col items-center justify-center py-6">
                                                <BoltIcon className="w-6 h-6 mb-1" style={{ color: 'var(--text-muted)' }} />
                                                <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                                                    {t('dropHere')}
                                                </p>
                                            </div>
                                        ) : (
                                            selectedEvent.commands.map((cmd: VNCommand, index: number) => {
                                                if (hiddenRows.has(index)) return null;
                                                const colorClass = getCommandColor(cmd.type);
                                                const isSelected = selectedCommandIndex === index;
                                                const reorderable = isReorderableCommand(cmd);
                                                const depth = rowDepths[index] || 0;
                                                const branchCmd = cmd.type === CommandType.BranchStart ? (cmd as { branchId?: string; name?: string; color?: string; isCollapsed?: boolean }) : null;
                                                if (cmd.type === CommandType.BranchElseIf || cmd.type === CommandType.BranchElse) {
                                                    const isElseIf = cmd.type === CommandType.BranchElseIf;
                                                    const segConds = (cmd as { conditions?: any[] }).conditions;
                                                    return (
                                                        <React.Fragment key={cmd.id}>
                                                            {dropLine === index && <div className="h-0.5 rounded" style={{ background: 'var(--accent-amber, #f59e0b)' }} />}
                                                            <div
                                                                data-ce-row={index}
                                                                onPointerDown={e => beginCommandReorder(e, index)}
                                                                onClick={() => { if (justDraggedRef.current) return; setBranchIfIndex(null); setSelectedCommandIndex(isSelected ? null : index); }}
                                                                className={`flex items-center gap-2 px-2 py-1 rounded text-xs border-2 border-dashed cursor-pointer ${isSelected ? 'ring-2 ring-amber-400' : ''}`}
                                                                style={{ marginLeft: depth * 14, borderColor: 'var(--accent-cyan)', backgroundColor: 'var(--accent-cyan)1a', ...(draggingIndex === index ? { opacity: 0.45 } : {}) }}
                                                                title={isElseIf
                                                                    ? t('segElseIfTip', 'Runs when these are true and nothing above matched. Click to set them.')
                                                                    : t('segElseTip', 'Runs when nothing above matched.')}
                                                            >
                                                                <span className="font-bold" style={{ color: 'var(--accent-cyan)' }}>
                                                                    {isElseIf ? t('otherwiseIf', 'Otherwise if') : t('otherwise', 'Otherwise')}
                                                                </span>
                                                                {isElseIf && (
                                                                    <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                                                                        {segConds && segConds.length > 0
                                                                            ? describeConditions(segConds as any, project.variables, project.characters, (id: string) => findAssetById(project, id)?.name)
                                                                            : t('setCondition', 'set a condition')}
                                                                    </span>
                                                                )}
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); handleDeleteCommand(index); }}
                                                                    onPointerDown={e => e.stopPropagation()}
                                                                    className="ml-auto p-0.5 rounded hover:bg-red-500/20 text-red-400"
                                                                    title={t('removeSegment', 'Remove this part')}
                                                                >✕</button>
                                                            </div>
                                                        </React.Fragment>
                                                    );
                                                }
                                                if (cmd.type === CommandType.BranchEnd) {
                                                    return (
                                                        <React.Fragment key={cmd.id}>
                                                            {dropLine === index && <div className="h-0.5 rounded" style={{ background: 'var(--accent-amber, #f59e0b)' }} />}
                                                            <div
                                                                data-ce-row={index}
                                                                onPointerDown={e => beginCommandReorder(e, index)}
                                                                className="flex items-center gap-1.5 px-2 py-0.5 text-[10px] select-none cursor-grab"
                                                                style={{ marginLeft: depth * 14, color: 'var(--text-muted)', ...(draggingIndex === index ? { opacity: 0.45 } : {}) }}
                                                                title={t('branchEndTip', 'Closes the Branch above — it moves and is removed together with it.')}
                                                            >
                                                                <span className="inline-block w-3 h-2 border-l-2 border-b-2 rounded-bl" style={{ borderColor: 'var(--border-subtle)' }} aria-hidden />
                                                                {t('branchEndLabel', 'end of branch')}
                                                            </div>
                                                        </React.Fragment>
                                                    );
                                                }
                                                return (
                                                    <React.Fragment key={cmd.id}>
                                                        {dropLine === index && <div className="h-0.5 rounded" style={{ background: 'var(--accent-amber, #f59e0b)' }} />}
                                                        <div
                                                            data-ce-row={index}
                                                            onClick={() => { if (justDraggedRef.current) return; setBranchIfIndex(null); setSelectedCommandIndex(isSelected ? null : index); }}
                                                            onPointerDown={e => beginCommandReorder(e, index)}
                                                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-xs border ${colorClass} group cursor-pointer ${isSelected ? 'ring-2 ring-amber-400' : ''}`}
                                                            style={{ marginLeft: depth * 14, ...(branchCmd?.color ? { borderColor: branchCmd.color } : {}), ...(draggingIndex === index ? { opacity: 0.45 } : {}) }}
                                                            title={reorderable ? t('dragToReorder', 'Click to edit · drag to reorder') : t('editCommand')}
                                                        >
                                                            <GripVerticalIcon className={`w-3 h-3 flex-shrink-0 ${reorderable ? 'opacity-40 cursor-grab' : 'opacity-10'}`} />
                                                            {branchCmd && (
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); toggleBranchCollapse(index, !branchCmd.isCollapsed); }}
                                                                    onPointerDown={e => e.stopPropagation()}
                                                                    className="p-0.5 rounded hover:bg-white/10 flex-shrink-0"
                                                                    title={branchCmd.isCollapsed ? t('expandBranch', 'Expand branch') : t('collapseBranch', 'Collapse branch')}
                                                                >
                                                                    <span className="inline-block text-[9px] transition-transform" style={{ transform: branchCmd.isCollapsed ? '' : 'rotate(90deg)' }}>▶</span>
                                                                </button>
                                                            )}
                                                            <span className="flex-1 truncate font-medium">
                                                                {formatCommandName(cmd.type)}
                                                                {branchCmd?.name && (
                                                                    <span className="ml-1 opacity-70 font-normal">({branchCmd.name})</span>
                                                                )}
                                                                {branchCmd?.isCollapsed && (
                                                                    <span className="ml-1 opacity-50 font-normal">⋯</span>
                                                                )}
                                                                {cmd.type === CommandType.Dialogue && (cmd as any).text && (
                                                                    <span className="ml-1 opacity-50 font-normal">"{startOfText((cmd as any).text, 30)}{(cmd as any).text.length > 30 ? '…' : ''}"</span>
                                                                )}
                                                                {cmd.type === CommandType.Label && (cmd as any).labelId && (
                                                                    <span className="ml-1 opacity-50 font-normal">({(cmd as any).labelId})</span>
                                                                )}
                                                                {cmd.type === CommandType.CallCommonEvent && (cmd as any).commonEventId && (
                                                                    <span className="ml-1 opacity-50 font-normal">
                                                                        → {(project.commonEvents || {})[(cmd as any).commonEventId]?.name || t('unknown')}
                                                                    </span>
                                                                )}
                                                            </span>
                                                            {parallelRules && !runsInParallel(cmd.type) && (
                                                                <span className="flex-shrink-0 px-1 rounded text-[9px] border border-amber-500/50 bg-amber-500/10 text-amber-300"
                                                                    title={isParallelEvent ? t('skippedTip', 'Parallel events skip this command. Put it in a Called event instead.') : t('calledSkippedTip', 'Skipped when a Parallel event calls this event.')} data-testid="parallel-skipped">
                                                                    {t('skippedTag', 'Skipped')}
                                                                </span>
                                                            )}
                                                            {parallelRules && neverEndsInParallel(cmd) && (
                                                                <span className="flex-shrink-0 px-1 rounded text-[9px] border border-amber-500/50 bg-amber-500/10 text-amber-300"
                                                                    title={t('clickWaitTip', 'Waiting for a click never ends in a Parallel event. Pick “A set time passes” instead.')} data-testid="parallel-click-wait">
                                                                    {t('clickWaitTag', 'Never ends')}
                                                                </span>
                                                            )}
                                                            {reorderable && <>
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); commitCommandsReorder(stepCommonEventCommand(selectedEvent.commands, index, -1)); }}
                                                                    onPointerDown={e => e.stopPropagation()}
                                                                    className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-white/10 transition-opacity"
                                                                    title={t('moveUp', 'Move up')}
                                                                >▲</button>
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); commitCommandsReorder(stepCommonEventCommand(selectedEvent.commands, index, 1)); }}
                                                                    onPointerDown={e => e.stopPropagation()}
                                                                    className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-white/10 transition-opacity"
                                                                    title={t('moveDown', 'Move down')}
                                                                >▼</button>
                                                            </>}
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); handleDeleteCommand(index); }}
                                                                onPointerDown={e => e.stopPropagation()}
                                                                className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400 transition-opacity"
                                                                title={branchCmd ? t('removeBranchTip', 'Remove the branch (the commands inside it stay)') : t('removeCommand')}
                                                            >
                                                                <TrashIcon className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                        {branchCmd && !branchCmd.isCollapsed && (() => {
                                                            const { hasElse } = branchBlock(selectedEvent.commands, index);
                                                            const btn = "px-2 py-1 rounded text-[10px] font-medium border border-[var(--accent-cyan)]/40 text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/10 hover:border-[var(--accent-cyan)]";
                                                            const btnOff = "px-2 py-1 rounded text-[10px] font-medium border border-[var(--border-subtle)] text-[var(--text-muted)] opacity-60 cursor-not-allowed";
                                                            const ifSelected = selectedCommandIndex === index && branchIfIndex === index;
                                                            const ifConds = (cmd as { conditions?: any[] }).conditions;
                                                            return (
                                                                <>
                                                                <div
                                                                    onClick={() => { setBranchIfIndex(index); setSelectedCommandIndex(index); }}
                                                                    className={`flex items-center gap-2 px-2 py-1 rounded text-xs border-2 border-dashed cursor-pointer mt-0.5 ${ifSelected ? 'ring-2 ring-amber-400' : ''}`}
                                                                    style={{ marginLeft: (depth + 1) * 14, borderColor: 'var(--accent-cyan)', backgroundColor: 'var(--accent-cyan)1a' }}
                                                                    title={t('segIfTip', 'Runs when these are true. Click to set them.')}
                                                                >
                                                                    <span className="font-bold" style={{ color: 'var(--accent-cyan)' }}>{t('ifLabel', 'If')}</span>
                                                                    <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                                                                        {ifConds && ifConds.length > 0
                                                                            ? describeConditions(ifConds as any, project.variables, project.characters, (id: string) => findAssetById(project, id)?.name)
                                                                            : t('setCondition', 'set a condition')}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center gap-1.5 mt-0.5 mb-0.5" style={{ marginLeft: (depth + 1) * 14 }}>
                                                                    <button
                                                                        onClick={() => addBranchSegment(index, CommandType.BranchElseIf)}
                                                                        className={btn}
                                                                        title={t('addOtherwiseIfTip', 'Add an “Otherwise if” — another check, tried when the ones above do not match')}
                                                                    >
                                                                        {t('addOtherwiseIf', '+ Otherwise if')}
                                                                    </button>
                                                                    <button
                                                                        onClick={() => { if (!hasElse) addBranchSegment(index, CommandType.BranchElse); }}
                                                                        disabled={hasElse}
                                                                        className={hasElse ? btnOff : btn}
                                                                        title={hasElse
                                                                            ? t('addOtherwiseAlready', 'This branch already has an “Otherwise” — a branch can only have one.')
                                                                            : t('addOtherwiseTip', 'Add an “Otherwise” — runs when nothing above matched')}
                                                                    >
                                                                        {t('addOtherwise', '+ Otherwise')}
                                                                    </button>
                                                                </div>
                                                                </>
                                                            );
                                                        })()}
                                                    </React.Fragment>
                                                );
                                            })
                                        )}
                                        {dropLine !== null && selectedEvent.commands.length > 0 && dropLine >= selectedEvent.commands.length && (
                                            <div className="h-0.5 rounded" style={{ background: 'var(--accent-amber, #f59e0b)' }} />
                                        )}
                                    </div>

                                    <div ref={propertiesRef}>
                                    {selectedCommand ? (
                                        <div className="rounded-lg border p-2" style={{ borderColor: 'var(--accent-amber, #f59e0b)', background: 'var(--bg-secondary)' }}>
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--accent-amber, #f59e0b)' }}>
                                                    {t('editingCommand', { name: formatCommandName(selectedCommand.type) })}
                                                </span>
                                                <button onClick={() => setSelectedCommandIndex(null)} className="text-[10px] px-1.5 py-0.5 rounded hover:bg-white/5" style={{ color: 'var(--text-muted)' }}>
                                                    {t('common:close')}
                                                </button>
                                            </div>
                                            <CommandGroupAccordion command={selectedCommand} updateCommand={updateSelectedCommand} branchIf={branchIfIndex != null && branchIfIndex === selectedCommandIndex}
                                                ctx={{ sceneId: '', commandIndex: selectedCommandIndex ?? 0, commonEventId: selectedEventId || undefined }} />
                                        </div>
                                    ) : selectedEvent.commands.length > 0 ? (
                                        <p className="text-[10px] py-2 px-2 rounded text-center" style={{ color: 'var(--text-muted)', background: 'var(--bg-secondary)' }}>{t('clickCommandToEdit')}</p>
                                    ) : null}
                                    </div>

                                    <div className="space-y-1">
                                        <p className="text-[9px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
                                            {t('addCommandHeading', 'Add a command')}<span className="block normal-case text-sm">{selectedCommandIndex===null?t('f10.insertEnd','Adds at the end of this event'):t('f10.insertAfter','Adds after command {{number}}',{number:selectedCommandIndex+1})}</span>
                                        </p>
                                        {isParallelEvent && <p className="text-[10px]" style={{ color: 'var(--text-muted)' }} data-testid="parallel-list-note">{t('listFiltered', 'Only commands a Parallel event runs are listed. Pick Called or Auto-Run to add the others.')}</p>}
                                        {Object.entries(COMMAND_CATEGORIES).map(([catName, cat]) => {
                                            const cmds = (cat.commands as readonly CommandType[]).filter(ct => ct !== CommandType.BranchEnd && (!isParallelEvent || runsInParallel(ct)));
                                            if (cmds.length === 0) return null;
                                            const open = openCommandCats.has(catName);
                                            return (
                                                <div key={catName}>
                                                    <button
                                                        onClick={() => setOpenCommandCats(prev => {
                                                            const next = new Set(prev);
                                                            if (next.has(catName)) next.delete(catName); else next.add(catName);
                                                            return next;
                                                        })}
                                                        className="w-full flex items-center gap-1 px-1 py-0.5 rounded hover:bg-white/5 transition-colors"
                                                        aria-expanded={open}
                                                    >
                                                        {open
                                                            ? <ChevronDownIcon className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--text-muted)' }} />
                                                            : <ChevronRightIcon className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--text-muted)' }} />}
                                                        <span className="text-[9px] uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{catName}</span>
                                                        <span className="text-[9px] ml-auto" style={{ color: 'var(--text-muted)' }}>{cmds.length}</span>
                                                    </button>
                                                    {open && (
                                                        <div className="flex flex-wrap gap-1 pl-4 pt-0.5 pb-1">
                                                            {cmds.map(cmdType => (
                                                                <button
                                                                    key={cmdType}
                                                                    onClick={() => {
                                                                        const fakeDropEvent = {
                                                                            preventDefault: () => {},
                                                                            dataTransfer: { getData: () => cmdType },
                                                                        } as any;
                                                                        handleCommandDrop(fakeDropEvent);
                                                                    }}
                                                                    className={`px-2 py-0.5 rounded text-[10px] border ${getCommandColor(cmdType)} hover:opacity-80 transition-opacity`}
                                                                    title={t('addCommandTitle', { name: formatCommandName(cmdType) })}
                                                                >
                                                                    + {formatCommandName(cmdType)}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="text-center">
                            <CommonEventsIcon className="w-12 h-12 mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
                            <h3 className="text-sm font-bold mb-1" style={{ color: 'var(--text-primary)' }}>{t('emptyTitle')}</h3>
                            <p className="text-xs max-w-xs mx-auto" style={{ color: 'var(--text-muted)' }}>
                                {commonEvents.length === 0
                                    ? t('emptyDescNew')
                                    : t('emptyDescSelect')}
                            </p>
                            {commonEvents.length === 0 && !namingInCenter && (
                                <button
                                    onClick={() => { setShowNewDialog(false); setNamingInCenter(true); }}
                                    className="mt-3 px-4 py-1.5 rounded text-xs font-bold text-white transition-colors"
                                    style={{ background: 'var(--accent-amber, #f59e0b)' }}
                                >
                                    <PlusIcon className="w-3 h-3 inline mr-1" /> {t('createFirst')}
                                </button>
                            )}
                            {commonEvents.length === 0 && namingInCenter && (
                                <div className="mt-3 w-64 mx-auto">
                                    <input
                                        type="text"
                                        value={newEventName}
                                        onChange={e => setNewEventName(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Enter') { handleCreate(); setNamingInCenter(false); } if (e.key === 'Escape') setNamingInCenter(false); }}
                                        placeholder={t('eventNamePlaceholder')}
                                        aria-label={t('eventNamePlaceholder')}
                                        className="w-full px-2 py-1.5 rounded text-xs outline-none ring-1 ring-amber-500 mb-1.5"
                                        style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                                        autoFocus
                                    />
                                    <div className="flex gap-1">
                                        <button onClick={() => { handleCreate(); setNamingInCenter(false); }} className="flex-1 py-1 rounded text-xs text-white" style={{ background: 'var(--accent-amber, #f59e0b)' }}>{t('create')}</button>
                                        <button onClick={() => setNamingInCenter(false)} className="flex-1 py-1 rounded text-xs" style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>{t('common:cancel')}</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
        </EventLabelsContext.Provider>
        </EventParametersContext.Provider>
    );
};

export default CommonEventsManager;
