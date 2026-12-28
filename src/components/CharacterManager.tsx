import { characterEffectLabel, editGroupText } from '../features/dialogue-effects/groups';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useInlineRename } from '../hooks/useInlineRename';
import { VNID } from '../types';
import { VNProject } from '../types/project';
import { VNCharacter } from '../features/character/types';
import { useProject } from '../contexts/ProjectContext';
import { useToast } from '../contexts/ToastContext';
import { resolveFieldUrl } from '../utils/assetStore';
import {
    exportCharacterPackage, importCharacterPackage, CharacterExportIncludes,
} from '../features/character/package/characterPackager';
import { savePackageFile, openPackageFile } from '../utils/packageFileIO';
import CharacterEditor from './CharacterEditor';
import { PlusIcon, TrashIcon, SparkleIcon, PencilIcon, UploadIcon, DuplicateIcon } from './icons';
import { characterThumbnail } from '../features/character/thumbnail';
import { useRememberedState } from '../hooks/useRememberedState';
import { isCtrlLetter, isEditorShortcutBlocked } from '../utils/editorShortcuts';

interface CharacterManagerProps {
    project: VNProject;
    activeCharacterId: VNID | null;
    setActiveCharacterId: (id: VNID | null) => void;
    selectedExpressionId: string | null;
    setSelectedExpressionId: (id: string | null) => void;
}

export function withBroughtIn(now: VNProject, before: VNProject, result: VNProject): VNProject {
    if (now === before) return result;
    const next: any = { ...now };
    for (const key of ['characters', 'audio', 'fonts', 'backgrounds', 'videos', 'textboxThemes'] as const) {
        const had = (before as any)[key] ?? {}, came = (result as any)[key] ?? {};
        const added = Object.keys(came).filter(id => !(id in had));
        if (added.length) next[key] = { ...(next[key] ?? {}), ...Object.fromEntries(added.map(id => [id, came[id]])) };
    }
    return next;
}

const CharacterManager: React.FC<CharacterManagerProps> = ({
    project,
    activeCharacterId,
    setActiveCharacterId,
    selectedExpressionId,
    setSelectedExpressionId
}) => {
    const { dispatch, getProject } = useProject();
    const toast = useToast();
    const { t } = useTranslation(['characters', 'common']);
    const [renamingId, setRenamingId] = useState<VNID | null>(null);
    const [draggedCharacterId, setDraggedCharacterId] = useState<VNID | null>(null);
    const [dropTargetId, setDropTargetId] = useState<VNID | null>(null);
    const [closedFolders, setClosedFolders] = useRememberedState<string[]>(project.id, 'characters.closedFolders', r => Array.isArray(r) ? r : []);
    const [folderDropTarget, setFolderDropTarget] = useState<string | null>(null);
    const [exportForId, setExportForId] = useState<VNID | null>(null);
    const [packageBusy, setPackageBusy] = useState(false);
    const importInputRef = useRef<HTMLInputElement>(null);

    const charactersArray = useMemo(() => Object.values(project.characters) as VNCharacter[], [project.characters]);
    const folders = useMemo(() => [...new Set(charactersArray.map(c => c.folder).filter(Boolean) as string[])], [charactersArray]);
    const moveToFolder = (ids: VNID[], folder: string | null) => {
        dispatch({ type: 'SET_CHARACTER_FOLDER', payload: { characterIds: ids, folder } });
        if (folder) setClosedFolders(closedFolders.filter(f => f !== folder));
    };

    const addCharacter = () => {
        const name = t('newCharacterName', { n: Object.keys(project.characters).length + 1 });
        dispatch({ type: 'ADD_CHARACTER', payload: { name, color: '#FFFFFF' } });
    };

    const handleDeleteCharacter = (characterId: VNID) => {
        if (activeCharacterId === characterId) setActiveCharacterId(null);
        dispatch({ type: 'DELETE_CHARACTER', payload: { characterId } });
    };

    const handleDuplicateCharacter = (characterId: VNID) => {
        const character = project.characters[characterId];
        if (!character) return;
        const newCharacterId = `char-${Math.random().toString(36).substring(2, 9)}` as VNID;
        dispatch({ type: 'DUPLICATE_CHARACTER', payload: { characterId, newCharacterId, name: t('copyName', '{{name}} (copy)', { name: characterEffectLabel(character) }) } });
        setActiveCharacterId(newCharacterId);
    };

    const duplicateOpen = useRef(() => {});
    duplicateOpen.current = () => { if (activeCharacterId) handleDuplicateCharacter(activeCharacterId); };
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (!isCtrlLetter(e, 'd') || isEditorShortcutBlocked(e)) return;
            e.preventDefault();
            if (!e.repeat) duplicateOpen.current();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const handleRenameCharacter = (characterId: VNID, name: string) => {
        const character=project.characters[characterId];
        const edited=character?.nameTextEffectGroups?editGroupText(character.name,character.nameTextEffectGroups,name):undefined;
        dispatch({ type: 'UPDATE_CHARACTER', payload: { characterId, updates: edited?{name:edited.text,nameTextEffectGroups:edited.textEffectGroups}:{name} } });
        setRenamingId(null);
    };

    const runExport = async (characterId: VNID, include: CharacterExportIncludes) => {
        setPackageBusy(true);
        try {
            const { bytes, filename, missing } = await exportCharacterPackage(project, characterId, include);
            const res = await savePackageFile(bytes, filename, 'flourishchar');
            if (res.canceled) return;
            if (missing.length) {
                toast.error(t('charPackage.missingWarn',
                    "Saved, but {{n}} pictures or sounds couldn't be read and were left out.", { n: missing.length }));
            } else {
                toast.success(t('charPackage.exported', 'Saved {{char}} to a character file.',
                    { char: project.characters[characterId]?.name || '' }));
            }
        } catch (e: any) {
            toast.error(t('charPackage.exportFailed', "Couldn't save the character file: {{msg}}", { msg: e?.message || e }));
        } finally {
            setPackageBusy(false);
            setExportForId(null);
        }
    };

    const runImport = async (data: File | Uint8Array) => {
        setPackageBusy(true);
        try {
            const res = await importCharacterPackage(project, data);
            dispatch({ type: 'SET_PROJECT', payload: withBroughtIn(getProject?.() ?? project, project, res.project) });
            const extras: string[] = [
                ...res.added.audio.map(n => t('charPackage.addedSound', 'sound "{{n}}"', { n })),
                ...res.added.fonts.map(n => t('charPackage.addedFont', 'font "{{n}}"', { n })),
                ...(res.added.textboxTheme ? [t('charPackage.addedTheme', 'textbox "{{n}}"', { n: res.added.textboxTheme })] : []),
            ];
            const reusedCount = res.reused.audio.length + res.reused.fonts.length
                + res.reused.images.length + res.reused.videos.length + (res.reused.textboxTheme ? 1 : 0);
            toast.success([
                t('charPackage.imported', 'Brought in {{char}}: {{layers}} layers, {{assets}} pictures, {{exprs}} expressions, {{anims}} animations.', {
                    char: res.characterName,
                    layers: res.counts.layers, assets: res.counts.assets,
                    exprs: res.counts.expressions, anims: res.counts.animations,
                }),
                extras.length ? t('charPackage.importedExtras', 'Also added: {{list}}.', { list: extras.join(', ') }) : '',
                reusedCount ? t('charPackage.importedReused', 'Matched {{n}} things you already had by name.', { n: reusedCount }) : '',
            ].filter(Boolean).join(' '));
            setActiveCharacterId(res.characterId);
        } catch (e: any) {
            toast.error(e?.message || t('charPackage.importFailed', "Couldn't read that character file."));
        } finally {
            setPackageBusy(false);
        }
    };

    const pickImportFile = async () => {
        const data = await openPackageFile(
            t('charPackage.openTitle', 'Bring in a character'),
            'Flourish Character',
            ['flourishchar'],
        );
        if (data === undefined) { importInputRef.current?.click(); return; }
        if (data) await runImport(data);
    };

    const handleDragStart = (characterId: VNID) => {
        setDraggedCharacterId(characterId);
    };

    const handleDragOver = (e: React.DragEvent, characterId: VNID) => {
        e.preventDefault();
        if (draggedCharacterId && draggedCharacterId !== characterId) {
            setDropTargetId(characterId);
        }
    };

    const handleDragLeave = () => {
        setDropTargetId(null);
    };

    const handleDrop = (e: React.DragEvent, targetCharacterId: VNID) => {
        e.preventDefault();
        if (!draggedCharacterId || draggedCharacterId === targetCharacterId) {
            setDraggedCharacterId(null);
            setDropTargetId(null);
            return;
        }

        const characterIds = charactersArray.map(c => c.id);
        const fromIndex = characterIds.indexOf(draggedCharacterId);
        const toIndex = characterIds.indexOf(targetCharacterId);

        if (fromIndex !== -1 && toIndex !== -1) {
            const newCharacterIds = [...characterIds];
            newCharacterIds.splice(fromIndex, 1);
            newCharacterIds.splice(toIndex, 0, draggedCharacterId);
            dispatch({ type: 'REORDER_CHARACTERS', payload: { characterIds: newCharacterIds } });
            const from = project.characters[draggedCharacterId]?.folder ?? null, to = project.characters[targetCharacterId]?.folder ?? null;
            if (from !== to) moveToFolder([draggedCharacterId], to);
        }

        setDraggedCharacterId(null);
        setDropTargetId(null);
    };

    return (
        <div className="flex h-full">
            <div className="bg-slate-800 border-r border-slate-700 flex flex-col" style={{ width: 'var(--sidebar-width)' }}>
                <div className="p-4 border-b border-slate-700">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <SparkleIcon className="w-5 h-5" />
                        {t('listTitle')}
                    </h2>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {(() => {
                    const item = (character: VNCharacter) => (
                        <CharacterItem
                            key={character.id}
                            character={character}
                            isSelected={activeCharacterId === character.id}
                            isRenaming={renamingId === character.id}
                            isDragging={draggedCharacterId === character.id}
                            isDropTarget={dropTargetId === character.id}
                            onSelect={() => setActiveCharacterId(character.id)}
                            onStartRenaming={() => setRenamingId(character.id)}
                            onCommitRename={(name) => handleRenameCharacter(character.id, name)}
                            onDelete={() => handleDeleteCharacter(character.id)}
                            onDuplicate={() => handleDuplicateCharacter(character.id)}
                            onExport={() => setExportForId(character.id)}
                            onDragStart={() => handleDragStart(character.id)}
                            onDragOver={(e) => handleDragOver(e, character.id)}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => handleDrop(e, character.id)}
                            folders={folders}
                            onMoveToFolder={folder => moveToFolder([character.id], folder)}
                        />
                    );
                    const dropZone = (folder: string | null) => ({
                        onDragOver: (e: React.DragEvent) => { if (draggedCharacterId) { e.preventDefault(); setFolderDropTarget(folder ?? ''); } },
                        onDragLeave: () => setFolderDropTarget(null),
                        onDrop: (e: React.DragEvent) => { e.preventDefault(); if (draggedCharacterId) moveToFolder([draggedCharacterId], folder); setDraggedCharacterId(null); setDropTargetId(null); setFolderDropTarget(null); },
                    });
                    return <>
                        {folders.map(folder => {
                            const members = charactersArray.filter(c => c.folder === folder), open = !closedFolders.includes(folder);
                            return <div key={'folder-' + folder} className="space-y-1">
                                <CharacterFolderHeader name={folder} count={members.length} open={open} isDropTarget={folderDropTarget === folder} {...dropZone(folder)}
                                    onToggle={() => setClosedFolders(open ? [...closedFolders, folder] : closedFolders.filter(f => f !== folder))}
                                    onRename={name => { dispatch({ type: 'RENAME_CHARACTER_FOLDER', payload: { from: folder, to: name } }); if (!open) setClosedFolders(closedFolders.map(f => f === folder ? name : f)); }}
                                    onUngroup={() => dispatch({ type: 'RENAME_CHARACTER_FOLDER', payload: { from: folder, to: null } })} />
                                {open && members.map(c => <div key={c.id} className="ml-3">{item(c)}</div>)}
                            </div>;
                        })}
                        {folders.length > 0 && <div {...dropZone(null)} className={`px-2 pt-2 text-[10px] font-bold uppercase tracking-wider rounded ${folderDropTarget === '' ? 'ring-2 ring-sky-400' : ''}`} style={{ color: 'var(--text-muted)' }}>{t('folderNone', 'Not in a folder')}</div>}
                        {charactersArray.filter(c => !c.folder).map(c => <React.Fragment key={c.id}>{item(c)}</React.Fragment>)}
                    </>;
                    })()}
                </div>

                <div className="p-2 border-t border-slate-700 space-y-1.5">
                    <button
                        onClick={addCharacter}
                        className="w-full bg-sky-500 hover:bg-sky-600 text-white p-2 rounded-md flex items-center justify-center gap-2 font-bold transition-colors"
                    >
                        <PlusIcon className="w-4 h-4" />
                        {t('addCharacter')}
                    </button>
                    <button
                        onClick={pickImportFile}
                        disabled={packageBusy}
                        title={t('charPackage.importHint', 'Open a character file saved from another project')}
                        className="w-full border border-slate-600 hover:border-sky-500 text-slate-300 hover:text-sky-300 p-1.5 rounded-md flex items-center justify-center gap-2 text-sm transition-colors disabled:opacity-50"
                    >
                        <UploadIcon className="w-3.5 h-3.5" />
                        {t('charPackage.importButton', 'Bring in a character…')}
                    </button>
                    <input
                        ref={importInputRef}
                        type="file"
                        accept=".flourishchar"
                        className="hidden"
                        onChange={e => {
                            const f = e.target.files?.[0];
                            if (f) runImport(f);
                            e.target.value = '';
                        }}
                    />
                </div>
            </div>

            {exportForId && project.characters[exportForId] && (
                <ExportIncludesDialog
                    character={project.characters[exportForId] as VNCharacter}
                    project={project}
                    busy={packageBusy}
                    onCancel={() => setExportForId(null)}
                    onExport={include => runExport(exportForId, include)}
                />
            )}

            <div className="flex-1 flex flex-col min-w-0">
                {activeCharacterId ? (
                    <CharacterEditor
                        activeCharacterId={activeCharacterId}
                        selectedExpressionId={selectedExpressionId}
                        setSelectedExpressionId={setSelectedExpressionId}
                    />
                ) : (
                    <div className="flex-1 flex items-center justify-center text-slate-400">
                        <div className="text-center">
                            <SparkleIcon className="w-16 h-16 mx-auto mb-4 opacity-50" />
                            <p className="text-lg">{t('selectToEdit')}</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

interface CharacterItemProps {
    character: VNCharacter;
    isSelected: boolean;
    isRenaming: boolean;
    isDragging: boolean;
    isDropTarget: boolean;
    onSelect: () => void;
    onStartRenaming: () => void;
    onCommitRename: (name: string) => void;
    onDelete: () => void;
    onDuplicate: () => void;
    onExport: () => void;
    onDragStart: () => void;
    onDragOver: (e: React.DragEvent) => void;
    onDragLeave: () => void;
    onDrop: (e: React.DragEvent) => void;
    folders?: string[];
    onMoveToFolder?: (folder: string | null) => void;
}

const CharacterFolderHeader: React.FC<{ name: string; count: number; open: boolean; isDropTarget: boolean; onToggle: () => void; onRename: (name: string) => void; onUngroup: () => void;
    onDragOver: (e: React.DragEvent) => void; onDragLeave: () => void; onDrop: (e: React.DragEvent) => void }> = ({ name, count, open, isDropTarget, onToggle, onRename, onUngroup, onDragOver, onDragLeave, onDrop }) => {
    const { t } = useTranslation('characters');
    const [renaming, setRenaming] = useState(false);
    return (
        <div data-character-folder={name} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}
            className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-slate-700/60 ${isDropTarget ? 'ring-2 ring-sky-400' : ''}`} title={t('folderDropHint', 'Drop a character here to put it in this folder')}>
            <button onClick={onToggle} aria-expanded={open} className="flex items-center gap-1.5 flex-1 min-w-0 text-left" aria-label={t('folderToggle', 'Show or hide this folder')}>
                <span className="text-[10px] w-3 text-slate-400">{open ? '▾' : '▸'}</span>
                <span aria-hidden>📁</span>
                {renaming ? (
                    <input autoFocus defaultValue={name} aria-label={t('folderRename', 'Rename folder')} onClick={e => e.stopPropagation()}
                        onBlur={e => { setRenaming(false); const v = e.target.value.trim(); if (v && v !== name) onRename(v); }}
                        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(false); }}
                        className="bg-slate-900 text-white px-1.5 py-0.5 rounded text-sm outline-none ring-1 ring-sky-500 w-28" />
                ) : <span className="text-sm font-semibold text-white truncate">{name}</span>}
                <span className="text-[10px] text-slate-400">{count}</span>
            </button>
            <button onClick={() => setRenaming(true)} className="p-1 text-slate-500 hover:text-sky-400 opacity-0 group-hover:opacity-100" title={t('folderRename', 'Rename folder')} aria-label={t('folderRename', 'Rename folder')}><PencilIcon className="w-3 h-3" /></button>
            <button onClick={onUngroup} className="text-[10px] px-1 text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100" title={t('folderUngroup', 'Take everyone out of this folder (the characters stay)')}>{t('folderUngroupShort', 'Take out')}</button>
        </div>
    );
};

const CharacterItem: React.FC<CharacterItemProps> = ({
    character,
    isSelected,
    isRenaming,
    isDragging,
    isDropTarget,
    onSelect,
    onStartRenaming,
    onCommitRename,
    onDelete,
    onDuplicate,
    onExport,
    onDragStart,
    onDragOver,
    onDragLeave,
    onDrop,
    folders = [],
    onMoveToFolder,
}) => {
    const { t } = useTranslation('common');
    const [folderOpen, setFolderOpen] = useState(false);
    const [newFolder, setNewFolder] = useState<string | null>(null);
    const { t: tChars } = useTranslation('characters');
    const { project: cardProject } = useProject();
    const { inputProps: renameInputProps } = useInlineRename(characterEffectLabel(character), onCommitRename);
    const [suppressDrag, setSuppressDrag] = useState(false);

    const thumbnailUrl = resolveFieldUrl(cardProject.id, characterThumbnail(character)?.imageUrl) || undefined;

    return (
        <div>
        <div
            draggable={!isRenaming && !suppressDrag}
            onClick={onSelect}
            onDoubleClick={onStartRenaming}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={`group flex items-center gap-2 p-2 rounded-md cursor-pointer transition-colors ${
                isSelected
                    ? 'bg-sky-500/20 border border-sky-500/50'
                    : 'hover:bg-slate-700'
            } ${isDragging ? 'opacity-40' : ''} ${isDropTarget ? 'ring-2 ring-sky-400' : ''}`}
        >
            {thumbnailUrl ? (
                <img
                    src={thumbnailUrl}
                    alt={characterEffectLabel(character)}
                    className="w-8 h-8 rounded-md object-cover flex-shrink-0 bg-slate-700"
                />
            ) : (
                <div className="w-8 h-8 rounded-md bg-slate-700 flex items-center justify-center flex-shrink-0">
                    <SparkleIcon className="w-4 h-4 text-slate-400" />
                </div>
            )}

            <div className="flex-grow truncate">
                {isRenaming ? (
                    <input
                        type="text"
                        {...renameInputProps}
                        className="w-full bg-slate-900 text-white p-1 rounded text-sm outline-none ring-1 ring-sky-500"
                    />
                ) : (
                    <span
                        className="text-sm block cursor-text"
                        onMouseDown={() => setSuppressDrag(true)}
                        onMouseUp={() => setSuppressDrag(false)}
                        onMouseLeave={() => setSuppressDrag(false)}
                        onDoubleClick={(e) => { e.stopPropagation(); onStartRenaming(); }}
                        title={t('doubleClickToRename', 'Double-click to rename')}
                    >{characterEffectLabel(character)}</span>
                )}
            </div>

            <div className="flex items-center gap-1 flex-shrink-0">
                {onMoveToFolder && <button
                    onClick={(e) => { e.stopPropagation(); setFolderOpen(o => !o); setNewFolder(null); }}
                    className={`p-1 text-[11px] leading-none hover:text-sky-400 transition-opacity ${folderOpen ? 'opacity-100 text-sky-400' : 'text-slate-500 opacity-0 group-hover:opacity-100'}`}
                    title={tChars('folderMoveTo', 'Move to a folder')} aria-label={tChars('folderMoveTo', 'Move to a folder')}
                >📁</button>}
                <button
                    onClick={(e) => { e.stopPropagation(); onDuplicate(); }}
                    className="p-1 text-slate-500 hover:text-sky-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={tChars('duplicateCharacterTip', 'Make a copy with all their art, poses and animations')}
                    aria-label={tChars('duplicateCharacterTip', 'Make a copy with all their art, poses and animations')}
                    data-testid="character-duplicate"
                >
                    <DuplicateIcon className="w-3 h-3" />
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onExport(); }}
                    className="p-1 text-slate-500 hover:text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={tChars('charPackage.exportHint', 'Save this character to a file you can bring into another project')}
                >
                    <span className="text-[11px] leading-none font-bold">⇩</span>
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onStartRenaming(); }}
                    className="p-1 text-slate-500 hover:text-sky-400 transition-colors"
                    title={t('rename')}
                >
                    <PencilIcon className="w-3 h-3" />
                </button>

                <button
                    onClick={(e) => { e.stopPropagation(); onDelete(); }}
                    className="p-1 text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={t('delete')}
                >
                    <TrashIcon className="w-3 h-3" />
                </button>
            </div>
        </div>
        {folderOpen && onMoveToFolder && (
            <div className="ml-10 mt-1 mb-1 flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                {newFolder === null ? (
                    <select autoFocus aria-label={tChars('folderMoveTo', 'Move to a folder')} value={character.folder ?? ''} className="text-xs rounded px-1.5 py-1 bg-slate-900 text-white border border-slate-600 max-w-[11rem]"
                        onChange={e => { const v = e.target.value; if (v === '\u0000new') { setNewFolder(''); return; } onMoveToFolder(v || null); setFolderOpen(false); }}>
                        <option value="">{tChars('folderNone', 'Not in a folder')}</option>
                        {folders.map(f => <option key={f} value={f}>📁 {f}</option>)}
                        <option value={'\u0000new'}>{tChars('folderNew', 'New folder…')}</option>
                    </select>
                ) : (
                    <>
                        <input autoFocus value={newFolder} onChange={e => setNewFolder(e.target.value)} placeholder={tChars('folderName', 'Folder name')} aria-label={tChars('folderName', 'Folder name')}
                            onKeyDown={e => { if (e.key === 'Enter' && newFolder.trim()) { onMoveToFolder(newFolder.trim()); setFolderOpen(false); setNewFolder(null); } if (e.key === 'Escape') { setFolderOpen(false); setNewFolder(null); } }}
                            className="text-xs rounded px-1.5 py-1 bg-slate-900 text-white border border-slate-600 w-32" />
                        <button disabled={!newFolder.trim()} onClick={() => { onMoveToFolder(newFolder.trim()); setFolderOpen(false); setNewFolder(null); }} className="text-xs px-2 py-1 rounded bg-sky-600 text-white disabled:opacity-40">{tChars('folderCreate', 'Make folder')}</button>
                    </>
                )}
            </div>
        )}
        </div>
    );
};

const ExportIncludesDialog: React.FC<{
    character: VNCharacter;
    project: VNProject;
    busy: boolean;
    onCancel: () => void;
    onExport: (include: CharacterExportIncludes) => void;
}> = ({ character, project, busy, onCancel, onExport }) => {
    const { t } = useTranslation('characters');
    const ch = character as any;
    const hasVoice = !!ch.defaultVoiceId && !!(project.audio as any)?.[ch.defaultVoiceId];
    const hasBlip = !!ch.typingBlip?.audioId && !!(project.audio as any)?.[ch.typingBlip.audioId];
    const hasRingtone = !!ch.phoneRingtoneAudioId && !!(project.audio as any)?.[ch.phoneRingtoneAudioId];
    const hasFont = !!ch.fontFamily && (Object.values(project.fonts || {}) as any[])
        .some(f => (f.name || '').trim().toLowerCase() === String(ch.fontFamily).trim().toLowerCase());
    const hasTheme = !!ch.textboxThemeId && !!(project as any).textboxThemes?.[ch.textboxThemeId];

    const [include, setInclude] = useState<CharacterExportIncludes>({
        voice: true, blip: true, ringtone: true, font: true, textboxTheme: true,
    });
    const rows: Array<{ key: keyof CharacterExportIncludes; show: boolean; label: string }> = [
        { key: 'voice', show: hasVoice, label: t('charPackage.incVoice', 'Their voice sound') },
        { key: 'blip', show: hasBlip, label: t('charPackage.incBlip', 'Their typing blip sound') },
        { key: 'ringtone', show: hasRingtone, label: t('charPackage.incRingtone', 'Their phone ringtone') },
        { key: 'font', show: hasFont, label: t('charPackage.incFont', 'Their font') },
        { key: 'textboxTheme', show: hasTheme, label: t('charPackage.incTheme', 'Their textbox design') },
    ];
    const visible = rows.filter(r => r.show);

    return (
        <div className="fixed inset-0 z-[100000] bg-black/70 flex items-center justify-center p-4"
            onMouseDown={e => { if (e.target === e.currentTarget) onCancel(); }}>
            <div className="rounded-xl w-full max-w-sm p-4 space-y-3"
                style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}
                onClick={e => e.stopPropagation()}>
                <div>
                    <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {t('charPackage.exportTitle', 'Save {{char}} to a file', { char: characterEffectLabel(character) })}
                    </h2>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {visible.length
                            ? t('charPackage.exportSubtitle', 'Their sprites, expressions, poses and animations always come along. What else should travel with them?')
                            : t('charPackage.exportSubtitleSimple', 'Their sprites, expressions, poses and animations will all come along.')}
                    </p>
                </div>
                {visible.length > 0 && (
                    <div className="space-y-1.5">
                        {visible.map(r => (
                            <label key={r.key} className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                <input type="checkbox" checked={include[r.key] !== false}
                                    onChange={e => setInclude(prev => ({ ...prev, [r.key]: e.target.checked }))} />
                                {r.label}
                            </label>
                        ))}
                    </div>
                )}
                <div className="flex justify-end gap-2 pt-1">
                    <button onClick={onCancel} className="px-3 py-1.5 rounded-md text-xs border"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                        {t('common.cancel', 'Cancel')}
                    </button>
                    <button onClick={() => onExport(include)} disabled={busy}
                        className="px-3 py-1.5 rounded-md text-xs font-semibold disabled:opacity-40"
                        style={{ background: 'var(--accent-purple)', color: '#fff' }}>
                        {busy ? t('charPackage.exporting', 'Saving…') : t('charPackage.exportGo', 'Save to file')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default React.memo(CharacterManager);