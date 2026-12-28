import React, { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useInlineRename } from '../hooks/useInlineRename';
import { VNID } from '../types';
import { VNProject } from '../types/project';
import { VNScene, VNAct, VNCommand, CommandType } from '../features/scene/types';
import { useProject } from '../contexts/ProjectContext';
import { useToast } from '../contexts/ToastContext';
import SceneEditor from './SceneEditor';
import StagingArea from './StagingArea';
import CommandPalette, { getCommandColor } from './CommandPalette';
import HelpTip from './ui/HelpTip';
import { PlusIcon, TrashIcon, BookOpenIcon, PencilIcon, SparkleIcon, DuplicateIcon, ChevronRightIcon, ChevronDownIcon, FolderIcon } from './icons';
import { ContextMenu } from './ui/ContextMenu';
import { CommandRadialProvider } from './inspector/CommandRadialContext';
import { isManagerWindow, isMultiWindowSupported, openManagerWindow, onPanelWindowState } from '../utils/windowManager';
import { useSceneListTools, type SceneListRow } from './scene-list/useSceneListTools';
import { useSceneListDrag, type SceneDragProps } from './scene-list/useSceneListDrag';
import { buildSceneSections } from '../features/scene/sceneSections';
import { ScriptImportModal } from '../features/writing/ScriptImportModal';
import { ScriptExportModal } from '../features/writing/ScriptExportModal';

const EXPANDED_SCENES_STORAGE_KEY = 'flourish.sceneManager.expandedScenes';
const COLLAPSED_ACTS_STORAGE_KEY = 'flourish.sceneManager.collapsedActs';

const COMMAND_CHIP: Partial<Record<string, string>> = {
    [CommandType.Dialogue]: 'DLG', [CommandType.Choice]: 'CHO',
    [CommandType.ShowCharacter]: 'CHR', [CommandType.HideCharacter]: 'CHR', [CommandType.MoveCharacter]: 'CHR',
    [CommandType.SetBackground]: 'BG', [CommandType.ShowImage]: 'IMG', [CommandType.HideImage]: 'IMG',
    [CommandType.ShowText]: 'TXT', [CommandType.HideText]: 'TXT',
    [CommandType.ShowButton]: 'BTN', [CommandType.HideButton]: 'BTN', [CommandType.ShowItem]: 'ITM',
    [CommandType.PlayMusic]: 'MUS', [CommandType.StopMusic]: 'MUS',
    [CommandType.PlaySoundEffect]: 'SFX', [CommandType.StopSoundEffect]: 'SFX',
    [CommandType.PlayMovie]: 'MOV', [CommandType.StopMovie]: 'MOV',
    [CommandType.Jump]: 'JMP', [CommandType.Label]: 'LBL', [CommandType.JumpToLabel]: 'LBL',
    [CommandType.SetVariable]: 'VAR', [CommandType.TextInput]: 'INP', [CommandType.Wait]: 'WAI',
    [CommandType.BranchStart]: 'IF', [CommandType.BranchElseIf]: 'IF', [CommandType.BranchElse]: 'IF', [CommandType.BranchEnd]: 'IF',
    [CommandType.ShowScreen]: 'SCR', [CommandType.HideScreen]: 'SCR', [CommandType.CallCommonEvent]: 'EVT',
};
const commandChip = (type: string): string =>
    COMMAND_CHIP[type] || (type.replace(/[a-z]/g, '').slice(0, 3) || type.slice(0, 3)).toUpperCase();

const commandTreeSummary = (cmd: any, project: VNProject): string => {
    switch (cmd.type as CommandType) {
        case CommandType.Dialogue: {
            const speaker = cmd.characterId ? (project.characters[cmd.characterId]?.name || '') : '';
            return `${speaker ? speaker + ': ' : ''}${cmd.text || ''}`;
        }
        case CommandType.Choice:
            return cmd.prompt || (cmd.options || []).map((o: any) => o.text).filter(Boolean).join(' / ');
        case CommandType.ShowCharacter:
        case CommandType.HideCharacter:
        case CommandType.MoveCharacter:
            return project.characters[cmd.characterId]?.name || '';
        case CommandType.SetBackground:
            return project.backgrounds[cmd.backgroundId]?.name || project.images?.[cmd.backgroundId]?.name || project.videos?.[cmd.backgroundId]?.name || '';
        case CommandType.ShowImage:
            return project.images?.[cmd.imageId]?.name || project.backgrounds[cmd.imageId]?.name || '';
        case CommandType.ShowText:
        case CommandType.ShowButton:
            return cmd.text || '';
        case CommandType.PlayMusic:
        case CommandType.PlaySoundEffect:
            return project.audio[cmd.audioId]?.name || '';
        case CommandType.PlayMovie:
            return project.videos[cmd.videoId]?.name || '';
        case CommandType.Jump:
            return project.scenes[cmd.targetSceneId]?.name || '';
        case CommandType.Label:
        case CommandType.JumpToLabel:
            return cmd.labelId || '';
        case CommandType.SetVariable:
            return project.variables[cmd.variableId]?.name || '';
        case CommandType.ShowScreen:
        case CommandType.HideScreen:
            return project.uiScreens[cmd.screenId]?.name || '';
        case CommandType.CallCommonEvent:
            return project.commonEvents?.[cmd.commonEventId]?.name || '';
        default:
            return '';
    }
};

type CmdTreeNode = { cmd: VNCommand; index: number; children: CmdTreeNode[] };

const buildCommandTree = (commands: VNCommand[]): CmdTreeNode[] => {
    let i = 0;
    const walk = (isTop: boolean): CmdTreeNode[] => {
        const nodes: CmdTreeNode[] = [];
        while (i < commands.length) {
            const cmd = commands[i];
            if (cmd.type === CommandType.BranchEnd) {
                if (isTop) { i++; continue; }
                return nodes;
            }
            if (cmd.type === CommandType.BranchStart) {
                const index = i;
                i++;
                const children = walk(false);
                if (i < commands.length && commands[i].type === CommandType.BranchEnd) i++;
                nodes.push({ cmd, index, children });
                continue;
            }
            nodes.push({ cmd, index: i, children: [] });
            i++;
        }
        return nodes;
    };
    return walk(true);
};

export interface SceneManagerProps {
    project: VNProject;
    activeSceneId: VNID;
    setActiveSceneId: (id: VNID) => void;
    selectedCommandIndex: number | null;
    branchIfIndex?: number | null;
    setBranchIfIndex?: (i: number | null) => void;
    setSelectedCommandIndex: (index: number | null) => void;
    setSelectedVariableId: (id: VNID | null) => void;
    onConfigureScene: () => void;
    isCollapsed: boolean;
    onToggleCollapse: () => void;
    onPlayFromHere?: (index: number) => void;
    headerSlot?: React.ReactNode;
    onOpenCommonEvent?: (eventId: VNID, commandIndex: number) => void;
}

const SceneManagerList: React.FC<SceneManagerProps> = ({
    project,
    activeSceneId,
    setActiveSceneId,
    selectedCommandIndex,
    branchIfIndex,
    setBranchIfIndex,
    setSelectedCommandIndex,
    setSelectedVariableId,
    onConfigureScene,
    isCollapsed,
    onToggleCollapse,
    onPlayFromHere,
    headerSlot,
    onOpenCommonEvent
}) => {
    const { dispatch } = useProject();
    const toast = useToast();
    const { t } = useTranslation(['scenes', 'common']);
    const [renamingId, setRenamingId] = useState<VNID | null>(null);
    const [showScriptImport, setShowScriptImport] = useState(false);
    const [showScriptExport, setShowScriptExport] = useState(false);
    const [showScriptMenu, setShowScriptMenu] = useState(false);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; sceneId: VNID } | null>(null);
    const [renamingActId, setRenamingActId] = useState<VNID | null>(null);
    const [actContextMenu, setActContextMenu] = useState<{ x: number; y: number; actId: VNID; sectionSceneId?: VNID } | null>(null);

    const [collapsedActs, setCollapsedActs] = useState<Set<VNID>>(() => {
        try {
            const raw = localStorage.getItem(COLLAPSED_ACTS_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : null;
            return Array.isArray(parsed) ? new Set(parsed as VNID[]) : new Set();
        } catch { return new Set(); }
    });
    useEffect(() => {
        try { localStorage.setItem(COLLAPSED_ACTS_STORAGE_KEY, JSON.stringify(Array.from(collapsedActs))); } catch {  }
    }, [collapsedActs]);
    const toggleActCollapsed = (actId: VNID) => {
        setCollapsedActs(prev => {
            const next = new Set(prev);
            if (next.has(actId)) next.delete(actId); else next.add(actId);
            return next;
        });
    };
    useEffect(() => {
        const actId = project.scenes[activeSceneId]?.actId;
        if (actId && collapsedActs.has(actId)) {
            setCollapsedActs(prev => { const next = new Set(prev); next.delete(actId); return next; });
        }
    }, [activeSceneId]);

    const [expandedScenes, setExpandedScenes] = useState<Set<VNID>>(() => {
        try {
            const raw = localStorage.getItem(EXPANDED_SCENES_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : null;
            return Array.isArray(parsed) ? new Set(parsed as VNID[]) : new Set();
        } catch { return new Set(); }
    });
    useEffect(() => {
        try { localStorage.setItem(EXPANDED_SCENES_STORAGE_KEY, JSON.stringify(Array.from(expandedScenes))); } catch {  }
    }, [expandedScenes]);
    const toggleSceneExpanded = (sceneId: VNID) => {
        setExpandedScenes(prev => {
            const next = new Set(prev);
            if (next.has(sceneId)) next.delete(sceneId); else next.add(sceneId);
            return next;
        });
    };

    const [canvasPoppedOut, setCanvasPoppedOut] = useState<boolean>(() => !!((window as any).__FLOURISH_PANELS_OPEN__?.canvas));
    useEffect(() => {
        onPanelWindowState((panels) => setCanvasPoppedOut(!!panels?.canvas));
    }, []);

    const scenesArray = useMemo(() => Object.values(project.scenes) as VNScene[], [project.scenes]);
    const sections = useMemo(() => buildSceneSections(scenesArray, project.acts), [scenesArray, project.acts]);
    const rows = useMemo<SceneListRow[]>(() => sections.flatMap(section => [
        ...(section.act ? [{ rowKey: `act:${section.act.id}:${section.scenes[0]?.id ?? 'empty'}`, selectionKey: `act:${section.act.id}`, target: { kind: 'act' as const, id: section.act.id, sectionSceneId: section.scenes[0]?.id } }] : []),
        ...(!section.act || !collapsedActs.has(section.act.id) ? section.scenes.map(scene => ({ rowKey: `scene:${scene.id}`, selectionKey: `scene:${scene.id}`, target: { kind: 'scene' as const, id: scene.id } })) : []),
    ]), [sections, collapsedActs]);
    const tools = useSceneListTools(project, rows, setActiveSceneId, (row, direction) => {
        if (row.target.kind === 'act') setCollapsedActs(previous => {
            const next = new Set(previous), id = row.target.id;
            if (direction === 'open' || !direction && next.has(id)) next.delete(id); else next.add(id); return next;
        });
        else setExpandedScenes(previous => {
            const next = new Set(previous), id = row.target.id;
            if (direction === 'open' || !direction && !next.has(id)) next.add(id); else next.delete(id); return next;
        });
    });
    const sceneRow = (id: string) => rows.find(row => row.rowKey === `scene:${id}`)!;
    const drag = useSceneListDrag(project, tools.owner, tools.dragSelection, id => {
        setCollapsedActs(previous => { const next = new Set(previous); next.delete(id); return next; });
    });
    const selectionOptions = [
        { label: t('selection.copy', 'Copy selection') + ' (Ctrl/Cmd+C)', onClick: tools.copy, disabled: !tools.count },
        { label: t('selection.paste', 'Paste') + ' (Ctrl/Cmd+V)', onClick: () => tools.paste(), disabled: !tools.canPaste },
        { label: t('selection.selectAll', 'Select all') + ' (Ctrl/Cmd+A)', onClick: tools.selectAll },
        { label: t('selection.delete', 'Delete selection') + ' (Delete)', onClick: tools.remove, disabled: !tools.count },
    ];

    const addScene = (actId?: VNID, sectionSceneId?: VNID) => {
        const name = t('newSceneName', { n: Object.keys(project.scenes).length + 1 });
        dispatch({ type: 'ADD_SCENE', payload: actId ? { name, actId, sectionSceneId } : { name } });
    };

    const addAct = () => {
        const name = t('acts.newName', { defaultValue: 'Act {{n}}', n: Object.keys(project.acts || {}).length + 1 });
        dispatch({ type: 'ADD_ACT', payload: { name } });
    };

    const handleRenameAct = (actId: VNID, name: string) => {
        if (name.trim()) dispatch({ type: 'RENAME_ACT', payload: { actId, name: name.trim() } });
        setRenamingActId(null);
    };

    const handleDeleteAct = (actId: VNID) => {
        dispatch({ type: 'DELETE_ACT', payload: { actId } });
    };

    const handleDeleteScene = (sceneId: VNID) => {
        if (Object.keys(project.scenes).length <= 1) {
            toast.warning(t('cannotDeleteLast'));
            return;
        }
        dispatch({ type: 'DELETE_SCENE', payload: { sceneId } });
    };

    const handleDuplicateScene = (sceneId: VNID) => {
        dispatch({ type: 'DUPLICATE_SCENE', payload: { sceneId } });
    };

    const handleRenameScene = (sceneId: VNID, name: string) => {
        dispatch({ type: 'UPDATE_SCENE', payload: { sceneId, name } });
        setRenamingId(null);
    };

    const handleSetStartScene = (sceneId: VNID) => {
        dispatch({ type: 'SET_START_SCENE', payload: { sceneId } });
    };

    const handleContextMenu = (e: React.MouseEvent, sceneId: VNID) => {
        e.preventDefault();
        tools.context(sceneRow(sceneId));
        setContextMenu({ x: e.clientX, y: e.clientY, sceneId });
    };

    return (
        <CommandRadialProvider activeSceneId={activeSceneId} setSelectedCommandIndex={setSelectedCommandIndex}>
        <div className="flex h-full overflow-hidden">
            <div className="panel border-r-2 border-[var(--border-subtle)] flex flex-col flex-shrink-0" style={{ width: 'var(--sidebar-width)', minWidth: '240px', maxWidth: '320px' }}>
                <div ref={tools.owner} tabIndex={0} data-scene-list onKeyDown={tools.keyDown} role="region" aria-label={t('selection.region', 'Scenes and acts')} className="flex-none max-h-[55%] flex flex-col border-b-2 border-[var(--border-subtle)] min-h-0 outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
                    <div className="px-1.5 py-1 border-b border-[var(--border-subtle)] flex-shrink-0 flex items-center justify-between gap-1">
                        <h2 className="text-xs font-bold text-white flex items-center gap-1">
                            <BookOpenIcon className="w-3 h-3" />
                            {t('listTitle')}
                            <HelpTip topic={t('selection.help', 'Selection & shortcuts')}>
                                <p className="mt-1 first:mt-0">{t('selection.keys', 'Ctrl/Cmd-click adds or removes a selection. Shift-click or Shift+arrows selects a range. Ctrl/Cmd+A selects visible scenes when a scene is focused, or acts and scenes outside acts when an act is focused. Escape clears the selection.')}</p>
                                <p className="mt-1 first:mt-0">{t('selection.scope', 'Acts can be selected together with scenes outside acts. To select individual scenes inside acts, select scene rows instead. Copying or dragging an act includes all its scenes. Deleting an act keeps its scenes. Shortcuts work while this list has focus.')}</p>
                                <p className="mt-1 first:mt-0">{t('selection.clipboard', 'Copies are available in this editor window for this project. Paste scenes after the focused scene or inside the focused act; pasted acts keep their own groups.')}</p>
                                <p className="mt-1 first:mt-0">{t('drag.help', 'Drag any selected row to move the selection. Drop scenes on an act heading to put them inside it. Acts move with all their scenes. The blue marker shows the destination; Escape cancels. Undo reverses the whole move.')}</p>
                            </HelpTip>
                        </h2>
                        {headerSlot}
                    </div>

                    <div role="tree" onDragLeave={drag.leave} aria-label={t('selection.region', 'Scenes and acts')} aria-multiselectable="true" className="flex-1 overflow-y-auto px-1.5 py-1 space-y-0.5 min-h-0">
                        {sections.map((section, si) => {
                        const act = section.act;
                        const isActCollapsed = !!act && collapsedActs.has(act.id);
                        const sceneRows = (!act || !isActCollapsed) && section.scenes.map(scene => (
                            <SceneItem
                                key={scene.id}
                                scene={scene}
                                rowKey={`scene:${scene.id}`}
                                isMultiSelected={tools.selected.has(`scene:${scene.id}`)}
                                level={act ? 2 : 1}
                                isSelected={activeSceneId === scene.id}
                                isStartScene={project.startSceneId === scene.id}
                                isRenaming={renamingId === scene.id}
                                dragProps={drag.rowProps(sceneRow(scene.id))}
                                onSelect={e => tools.click(sceneRow(scene.id), e)}
                                onStartRenaming={() => setRenamingId(scene.id)}
                                onCommitRename={(name) => handleRenameScene(scene.id, name)}
                                onDelete={() => handleDeleteScene(scene.id)}
                                onDuplicate={() => handleDuplicateScene(scene.id)}
                                onSetStartScene={() => handleSetStartScene(scene.id)}
                                onContextMenu={(e) => handleContextMenu(e, scene.id)}
                                isExpanded={expandedScenes.has(scene.id)}
                                onToggleExpanded={() => toggleSceneExpanded(scene.id)}
                                selectedCommandIndex={activeSceneId === scene.id ? selectedCommandIndex : null}
                                project={project}
                                onSelectCommand={(index) => {
                                    setActiveSceneId(scene.id);
                                    setSelectedCommandIndex(index);
                                }}
                            />
                        ));
                        if (!act) return <React.Fragment key={`loose-${si}`}>{sceneRows}</React.Fragment>;
                        const actRow = rows.find(row => row.rowKey === `act:${act.id}:${section.scenes[0]?.id ?? 'empty'}`)!;
                        const groupId = `act-scenes-${act.id}-${section.scenes[0]?.id ?? 'empty'}`;
                        return (
                            <div key={`${act.id}-${section.scenes[0]?.id ?? 'empty'}`} {...drag.sectionProps(actRow)}>
                                <ActHeader
                                    act={act}
                                    rowKey={actRow.rowKey}
                                    groupId={groupId}
                                    isSelected={tools.selected.has(actRow.selectionKey)}
                                    onSelect={e => tools.click(actRow, e)}
                                    sceneCount={section.scenes.length}
                                    isCollapsed={isActCollapsed}
                                    isRenaming={renamingActId === act.id}
                                    dragProps={drag.rowProps(actRow)}
                                    onToggle={() => toggleActCollapsed(act.id)}
                                    onStartRenaming={() => setRenamingActId(act.id)}
                                    onCommitRename={(name) => handleRenameAct(act.id, name)}
                                    onAddScene={() => addScene(act.id, section.scenes[0]?.id)}
                                    onDelete={() => handleDeleteAct(act.id)}
                                    onContextMenu={(e) => { e.preventDefault(); tools.context(actRow); setActContextMenu({ x: e.clientX, y: e.clientY, actId: act.id, sectionSceneId: section.scenes[0]?.id }); }}
                                />
                                {!isActCollapsed && (
                                    <div id={groupId} role="group" className="ml-2 border-l border-[var(--border-subtle)] pl-1 space-y-0.5">
                                        {section.scenes.length === 0 && (
                                            <div data-empty-act-drop {...drag.rowProps(actRow)} className="text-[10px] text-[var(--text-muted)] italic px-1 py-0.5">{t('acts.dropHint', 'Drag scenes here')}</div>
                                        )}
                                        {sceneRows}
                                    </div>
                                )}
                            </div>
                        );
                        })}
                        {drag.active && <div data-scene-drop-end {...drag.endProps} className="rounded border-2 border-dashed border-sky-400 bg-slate-800 text-white p-2 text-xs min-h-10">{t('drag.end', 'Move to the end (outside acts)')}</div>}
                    </div>

                    {(tools.count > 0 || tools.canPaste || drag.active) && <div className="px-2 py-1.5 border-t border-[var(--border-subtle)] text-xs space-y-1 bg-[var(--bg-secondary)]">
                        <p role="status" aria-live="polite" className="text-[var(--text-secondary)]">{t('selection.count', 'Selected: {{scenes}} scenes · {{acts}} acts', { scenes: tools.selection.sceneIds.length, acts: tools.selection.actIds.length })}</p>
                        {drag.active && <p role="status" aria-live="polite" className="text-sky-300 text-xs">{drag.movingText}<br/>{drag.message}</p>}
                        <div className="flex gap-1">
                            <button className="flex-1 rounded border border-slate-500 bg-slate-800 text-white px-2 py-1 disabled:opacity-40" title="Ctrl/Cmd+C" disabled={!tools.count} onClick={tools.copy}>{t('selection.copyShort', 'Copy')}</button>
                            <button className="flex-1 rounded border border-slate-500 bg-slate-800 text-white px-2 py-1 disabled:opacity-40" title="Ctrl/Cmd+V" disabled={!tools.canPaste} onClick={() => tools.paste()}>{t('selection.paste', 'Paste')}</button>
                            <button className="flex-1 rounded border border-slate-500 bg-slate-800 text-white px-2 py-1 disabled:opacity-40" title={t('selection.delete', 'Delete selection') + ' (Delete)'} disabled={!tools.count} onClick={tools.remove}>{t('common:delete')}</button>
                        </div>
                    </div>}
                    <div className="px-1.5 py-1 border-t border-[var(--border-subtle)] flex-shrink-0 flex gap-1">
                        <button
                            onClick={() => addScene()}
                            className="flex-1 bg-sky-500 hover:bg-sky-600 text-white py-1 px-1.5 rounded text-xs flex items-center justify-center gap-1 font-bold transition-colors"
                        >
                            <PlusIcon className="w-3 h-3" />
                            {t('common:add')}
                        </button>
                        <button
                            onClick={addAct}
                            title={t('acts.addTitle', 'Add an act — a collapsible section for grouping scenes')}
                            className="flex-shrink-0 bg-[var(--bg-secondary)] hover:bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white py-1 px-2 rounded text-xs flex items-center justify-center gap-1 font-bold transition-colors"
                        >
                            <FolderIcon className="w-3 h-3" />
                            {t('acts.add', 'Act')}
                        </button>
                        <div className="relative flex-shrink-0">
                            <button
                                onClick={() => setShowScriptMenu(v => !v)}
                                aria-expanded={showScriptMenu}
                                title={t('scriptMenu.title', 'Import a written script, or export the story as a document')}
                                data-testid="script-menu-button"
                                className="h-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white py-1 px-2 rounded text-xs flex items-center justify-center gap-1 font-bold transition-colors"
                            >
                                {t('scriptMenu.button', 'Script')} ▾
                            </button>
                            {showScriptMenu && <div className="absolute bottom-full right-0 mb-1 z-40 w-48 rounded-md border border-[var(--border-default)] bg-[var(--bg-secondary)] shadow-lg py-1 text-xs" role="menu" onMouseLeave={() => setShowScriptMenu(false)}>
                                <button role="menuitem" className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-tertiary)]" data-testid="script-import-button" onClick={() => { setShowScriptMenu(false); setShowScriptImport(true); }}>{t('scriptMenu.import', 'Import a script…')}</button>
                                <button role="menuitem" className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-tertiary)]" data-testid="script-export-button" onClick={() => { setShowScriptMenu(false); setShowScriptExport(true); }}>{t('scriptMenu.export', 'Export the script…')}</button>
                            </div>}
                        </div>
                    </div>
                    {showScriptImport && <ScriptImportModal onClose={() => setShowScriptImport(false)} onImported={id => setActiveSceneId(id)} />}
                    {showScriptExport && <ScriptExportModal onClose={() => setShowScriptExport(false)} startSceneId={activeSceneId} />}
                </div>

                <div className="flex-[1] flex flex-col min-h-0">
                    <CommandPalette onDragStart={(commandType) => console.log('Dragging:', commandType)} />
                </div>
            </div>

            {contextMenu && (
                <ContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    onClose={() => setContextMenu(null)}
                    options={[
                        ...selectionOptions,
                        {
                            label: t('common:rename'),
                            icon: <PencilIcon className="w-4 h-4" />,
                            onClick: () => setRenamingId(contextMenu.sceneId)
                        },
                        {
                            label: t('common:duplicate'),
                            icon: <DuplicateIcon className="w-4 h-4" />,
                            onClick: () => handleDuplicateScene(contextMenu.sceneId)
                        },
                        {
                            label: project.startSceneId === contextMenu.sceneId ? t('startSceneMarked') : t('setAsStartScene'),
                            icon: <SparkleIcon className="w-4 h-4" />,
                            onClick: () => handleSetStartScene(contextMenu.sceneId)
                        },
                        ...(project.scenes[contextMenu.sceneId]?.actId ? [{
                            label: t('acts.removeFromAct', 'Move out of its act'),
                            icon: <FolderIcon className="w-4 h-4" />,
                            onClick: () => dispatch({ type: 'MOVE_SCENE_TO_ACT', payload: { sceneId: contextMenu.sceneId, actId: null } })
                        }] : []),
                    ]}
                />
            )}

            {actContextMenu && (
                <ContextMenu
                    x={actContextMenu.x}
                    y={actContextMenu.y}
                    onClose={() => setActContextMenu(null)}
                    options={[
                        ...selectionOptions,
                        {
                            label: t('common:rename'),
                            icon: <PencilIcon className="w-4 h-4" />,
                            onClick: () => setRenamingActId(actContextMenu.actId)
                        },
                        {
                            label: t('acts.addScene', 'Add a scene in this act'),
                            icon: <PlusIcon className="w-4 h-4" />,
                            onClick: () => addScene(actContextMenu.actId, actContextMenu.sectionSceneId)
                        },
                        {
                            label: t('acts.moveUp', 'Move act up'),
                            icon: <ChevronRightIcon className="w-4 h-4 -rotate-90" />,
                            onClick: () => dispatch({ type: 'MOVE_ACT', payload: { actId: actContextMenu.actId, direction: 'up', sectionSceneId: actContextMenu.sectionSceneId } })
                        },
                        {
                            label: t('acts.moveDown', 'Move act down'),
                            icon: <ChevronRightIcon className="w-4 h-4 rotate-90" />,
                            onClick: () => dispatch({ type: 'MOVE_ACT', payload: { actId: actContextMenu.actId, direction: 'down', sectionSceneId: actContextMenu.sectionSceneId } })
                        },
                    ]}
                />
            )}

            <div className="flex-1 flex flex-col min-w-[600px] panel border-r-2 overflow-hidden">
                {!canvasPoppedOut && (
                    <div data-workspace-stage className="flex-[3] flex flex-col border-b-2 border-[var(--border-subtle)] min-h-0 overflow-hidden">
                        <div className="relative h-full p-2 overflow-hidden">
                            <StagingArea
                                project={project}
                                headerAction={isMultiWindowSupported() && !isManagerWindow() ? (
                                    <button
                                        onClick={() => openManagerWindow('canvas')}
                                        title={t('common:popOutCanvas', { defaultValue: 'Open the canvas in its own window' })}
                                        aria-label={t('common:popOutCanvas', { defaultValue: 'Open the canvas in its own window' })}
                                        className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-black/30 hover:bg-black/50 border border-[var(--border-subtle)] transition-all"
                                    >
                                        ⧉
                                    </button>
                                ) : undefined}
                                activeSceneId={activeSceneId}
                                selectedCommandIndex={selectedCommandIndex}
                                onSelectCommand={setSelectedCommandIndex}
                                onOpenCommonEvent={onOpenCommonEvent}
                                className="h-full w-full border-2 border-[var(--border-subtle)] rounded-lg"
                                style={{ height: '100%' }}
                            />
                        </div>
                    </div>
                )}

                <div data-workspace-commands className="flex-[2] flex flex-col overflow-hidden min-h-0">
                    <div className="flex-1 overflow-y-auto min-h-0">
                        <SceneEditor
                            activeSceneId={activeSceneId}
                            selectedCommandIndex={selectedCommandIndex}
                            setSelectedCommandIndex={setSelectedCommandIndex}
                            branchIfIndex={branchIfIndex}
                            setBranchIfIndex={setBranchIfIndex}
                            setSelectedVariableId={setSelectedVariableId}
                            onConfigureScene={onConfigureScene}
                            isCollapsed={false}
                            onToggleCollapse={onToggleCollapse}
                            onPlayFromHere={onPlayFromHere}
                            className="h-full"
                        />
                    </div>
                </div>
            </div>
        </div>
        </CommandRadialProvider>
    );
};

interface ActHeaderProps {
    act: VNAct;
    rowKey: string;
    groupId: string;
    isSelected: boolean;
    onSelect: (e: React.MouseEvent) => void;
    sceneCount: number;
    isCollapsed: boolean;
    isRenaming: boolean;
    dragProps: SceneDragProps;
    onToggle: () => void;
    onStartRenaming: () => void;
    onCommitRename: (name: string) => void;
    onAddScene: () => void;
    onDelete: () => void;
    onContextMenu: (e: React.MouseEvent) => void;
}

const ActHeader: React.FC<ActHeaderProps> = ({
    act, rowKey, groupId, isSelected, onSelect, sceneCount, isCollapsed, isRenaming, dragProps,
    onToggle, onStartRenaming, onCommitRename, onAddScene, onDelete,
    onContextMenu
}) => {
    const { t } = useTranslation(['scenes', 'common']);
    const { inputProps: renameInputProps } = useInlineRename(act.name, onCommitRename);
    return (
        <div
            data-scene-list-row={rowKey} tabIndex={-1} role="treeitem" aria-level={1} aria-selected={isSelected} aria-expanded={!isCollapsed} aria-owns={!isCollapsed ? groupId : undefined} aria-label={act.name}
            draggable={!isRenaming} {...dragProps}
            onClick={onSelect}
            onDoubleClick={(e) => { e.stopPropagation(); onStartRenaming(); }}
            onContextMenu={onContextMenu}
            className={`group flex items-center gap-1 px-1 py-1 rounded cursor-pointer transition-all outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${isSelected ? 'ring-2 ring-sky-400 bg-sky-500/20' : 'bg-[var(--bg-secondary)]/60 hover:bg-[var(--bg-secondary)]'}`}
        >
            <button onClick={e => { e.stopPropagation(); onToggle(); }} title={isCollapsed ? t('acts.expand', 'Show this act’s scenes') : t('acts.collapse', 'Hide this act’s scenes')} className="p-0.5 text-[var(--text-secondary)]">
                {isCollapsed ? <ChevronRightIcon className="w-3 h-3" /> : <ChevronDownIcon className="w-3 h-3" />}
            </button>
            <FolderIcon className="w-3 h-3 text-amber-400/80 flex-shrink-0" />
            <div className="flex-1 min-w-0 overflow-hidden">
                {isRenaming ? (
                    <input
                        type="text"
                        {...renameInputProps}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full bg-[var(--bg-primary)] text-white px-1 py-0.5 rounded text-xs outline-none ring-1 ring-sky-500"
                    />
                ) : (
                    <span className="text-xs font-bold block overflow-hidden text-ellipsis whitespace-nowrap" title={act.name}>{act.name}</span>
                )}
            </div>
            <span className="text-[9px] text-[var(--text-muted)] flex-shrink-0" title={t('acts.sceneCount', { defaultValue: '{{count}} scenes in this act', count: sceneCount })}>{sceneCount}</span>
            <div className="flex items-center gap-0.5 flex-shrink-0">
                <button
                    onClick={(e) => { e.stopPropagation(); onAddScene(); }}
                    className="p-0.5 text-[var(--text-muted)] hover:text-sky-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={t('acts.addScene', 'Add a scene in this act')}
                >
                    <PlusIcon className="w-3 h-3" />
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onStartRenaming(); }}
                    className="p-0.5 text-[var(--text-muted)] hover:text-sky-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={t('common:rename')}
                >
                    <PencilIcon className="w-3 h-3" />
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onDelete(); }}
                    className="p-0.5 text-[var(--text-muted)] hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={t('acts.delete', 'Delete act (keeps its scenes)')}
                >
                    <TrashIcon className="w-3 h-3" />
                </button>
            </div>
        </div>
    );
};

interface SceneItemProps {
    scene: VNScene;
    rowKey: string;
    isMultiSelected: boolean;
    level: number;
    isSelected: boolean;
    isStartScene: boolean;
    isRenaming: boolean;
    dragProps: SceneDragProps;
    onSelect: (e: React.MouseEvent) => void;
    onStartRenaming: () => void;
    onCommitRename: (name: string) => void;
    onDelete: () => void;
    onDuplicate: () => void;
    onSetStartScene: () => void;
    onContextMenu: (e: React.MouseEvent) => void;
    isExpanded: boolean;
    onToggleExpanded: () => void;
    selectedCommandIndex: number | null;
    project: VNProject;
    onSelectCommand: (index: number) => void;
}

const SceneItem: React.FC<SceneItemProps> = ({
    scene, rowKey, isMultiSelected, level,
    isSelected,
    isStartScene,
    isRenaming,
    dragProps,
    onSelect,
    onStartRenaming,
    onCommitRename,
    onDelete,
    onDuplicate,
    onSetStartScene,
    onContextMenu,
    isExpanded,
    onToggleExpanded,
    selectedCommandIndex,
    project,
    onSelectCommand
}) => {
    const { t } = useTranslation(['scenes', 'common']);
    const { inputProps: renameInputProps } = useInlineRename(scene.name, onCommitRename);
    const commands = (scene.commands || []) as VNCommand[];
    const hasCommands = commands.length > 0;
    const commandTree = useMemo(() => buildCommandTree(commands), [commands]);
    const [collapsedBranches, setCollapsedBranches] = useState<Set<string>>(new Set());
    const toggleBranch = (cmdId: string) => setCollapsedBranches(prev => {
        const next = new Set(prev);
        if (next.has(cmdId)) next.delete(cmdId); else next.add(cmdId);
        return next;
    });

    return (
        <div>
        <div
            data-scene-list-row={rowKey} tabIndex={-1} role="treeitem" aria-level={level} aria-selected={isMultiSelected} aria-label={scene.name}
            draggable={!isRenaming} {...dragProps}
            onClick={onSelect}
            onDoubleClick={onStartRenaming}
            onContextMenu={onContextMenu}
            className={`group flex items-center gap-1 px-1 py-1 rounded cursor-pointer transition-all outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${isMultiSelected ? 'ring-2 ring-sky-400' : ''} ${
                isSelected
                    ? 'bg-sky-500/20 border border-sky-500/50'
                    : 'hover:bg-[var(--bg-secondary)]'
            }`}
        >
            <button
                onClick={(e) => { e.stopPropagation(); onToggleExpanded(); }}
                className={`p-0.5 rounded flex-shrink-0 transition-colors ${
                    hasCommands ? 'text-[var(--text-secondary)] hover:text-white' : 'text-[var(--text-muted)] opacity-30 cursor-default'
                }`}
                title={hasCommands ? (isExpanded ? t('collapseCommands', 'Hide commands') : t('expandCommands', 'Show commands')) : t('noCommands', 'No commands yet')}
                disabled={!hasCommands}
            >
                {isExpanded ? <ChevronDownIcon className="w-3 h-3" /> : <ChevronRightIcon className="w-3 h-3" />}
            </button>

            <BookOpenIcon className="w-3 h-3 text-[var(--text-secondary)] flex-shrink-0" />

            <div className="flex-1 min-w-0 overflow-hidden">
                {isRenaming ? (
                    <input
                        type="text"
                        {...renameInputProps}
                        className="w-full bg-[var(--bg-primary)] text-white px-1 py-0.5 rounded text-xs outline-none ring-1 ring-sky-500"
                    />
                ) : (
                    <span className="text-xs block overflow-hidden text-ellipsis whitespace-nowrap" title={scene.name}>{scene.name}</span>
                )}
            </div>

            <div className="flex items-center gap-0.5 flex-shrink-0">
                {isStartScene && (
                    <span className="px-1.5 py-px rounded-full text-[9px] font-bold uppercase tracking-wide bg-yellow-400/15 text-yellow-300 border border-yellow-400/40" title={t('startScene')}>{t('startBadge', 'Start')}</span>
                )}

                <button
                    onClick={(e) => { e.stopPropagation(); onDuplicate(); }}
                    className="p-0.5 text-[var(--text-muted)] hover:text-green-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={t('duplicateScene')}
                >
                    <DuplicateIcon className="w-3 h-3" />
                </button>

                {!isStartScene && (
                    <button
                        onClick={(e) => { e.stopPropagation(); onSetStartScene(); }}
                        className="p-0.5 rounded transition-colors text-[var(--text-muted)] hover:text-yellow-400 opacity-0 group-hover:opacity-100 focus:opacity-100"
                        title={t('setAsStartScene')}
                    >
                        <SparkleIcon className="w-3 h-3" />
                    </button>
                )}

                <button
                    onClick={(e) => { e.stopPropagation(); onStartRenaming(); }}
                    className="p-0.5 text-[var(--text-muted)] hover:text-sky-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={t('common:rename')}
                >
                    <PencilIcon className="w-3 h-3" />
                </button>

                <button
                    onClick={(e) => { e.stopPropagation(); onDelete(); }}
                    className="p-0.5 text-[var(--text-muted)] hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={t('common:delete')}
                >
                    <TrashIcon className="w-3 h-3" />
                </button>
            </div>
        </div>

        {isExpanded && hasCommands && (
            <div data-scene-command-list className="ml-5 mt-0.5 mb-1 border-l border-[var(--border-subtle)] pl-1.5 space-y-px">
                {(function renderNodes(nodes: CmdTreeNode[], depth: number): React.ReactNode {
                    return nodes.map(({ cmd, index, children }) => {
                        const isBranch = cmd.type === CommandType.BranchStart;
                        const isCollapsed = collapsedBranches.has(cmd.id);
                        const summary = commandTreeSummary(cmd, project);
                        const typeName = t(`names.${cmd.type}`, { defaultValue: (cmd.type as string).replace(/([A-Z])/g, ' $1').trim() });
                        return (
                            <React.Fragment key={cmd.id || index}>
                                <div
                                    tabIndex={-1}
                                    onClick={(e) => { e.stopPropagation(); onSelectCommand(index); }}
                                    style={depth > 0 ? { marginLeft: depth * 10 } : undefined}
                                    className={`flex items-center gap-1 px-1 py-0.5 rounded cursor-pointer text-[11px] transition-colors ${
                                        selectedCommandIndex === index
                                            ? 'bg-sky-500/20 text-sky-200'
                                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-white'
                                    }`}
                                    title={`${typeName}${summary ? ` — ${summary}` : ''}`}
                                >
                                    {isBranch && (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); toggleBranch(cmd.id); }}
                                            className="p-0 text-[var(--text-secondary)] hover:text-white flex-shrink-0"
                                            title={isCollapsed ? t('expandCommands', 'Show commands') : t('collapseCommands', 'Hide commands')}
                                        >
                                            {isCollapsed ? <ChevronRightIcon className="w-2.5 h-2.5" /> : <ChevronDownIcon className="w-2.5 h-2.5" />}
                                        </button>
                                    )}
                                    <span className={`text-[8px] font-mono px-1 rounded border flex-shrink-0 w-8 text-center ${getCommandColor(cmd.type)}`}>{commandChip(cmd.type)}</span>
                                    <span className="truncate flex-grow">{summary || typeName}</span>
                                    {isBranch && isCollapsed && children.length > 0 && (
                                        <span className="text-[9px] text-[var(--text-muted)] flex-shrink-0">{children.length}</span>
                                    )}
                                </div>
                                {isBranch && !isCollapsed && children.length > 0 && renderNodes(children, depth + 1)}
                            </React.Fragment>
                        );
                    });
                })(commandTree, 0)}
            </div>
        )}
        </div>
    );
};

export default React.memo(SceneManagerList);
