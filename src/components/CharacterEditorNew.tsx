import { ShadowLightCard } from '../features/lighting/ShadowLightCard';
import PlayerPartStrip from './character/PlayerPartStrip';
import { DEFAULT_POSE_OWNER, expressionForPose, expressionsInPose, layerInPose, poseOwnedItems, posesWithoutExpression, expressionStartForPose } from '../features/character/poseVersions';
import { PoseOwnerSelect } from './character-poses/PoseOwnerSelect';
import { characterEffectLabel } from '../features/dialogue-effects/groups';
import { CharacterNameField } from '../features/dialogue-effects/CharacterNameField';
import { useRememberedState } from '../hooks/useRememberedState';

import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useInlineRename } from '../hooks/useInlineRename';
import { useProject } from '../contexts/ProjectContext';
import { useToast } from '../contexts/ToastContext';
import { VNID } from '../types';
import { VNCharacter, VNCharacterExpression, VNCharacterLayer, VNCharacterPose, VNLayerAsset, VNCharacterTextbox } from '../features/character/types';
import { CharacterTextEffectsEditor } from '../features/dialogue-effects/TextEffectEditor';
import { assetArtForPose, assetHasPoseArt, characterBaseArtForPose } from '../features/character/poseArt';
import { layerBoxStyle, layerOrderForPose, poseHiddenLayerIds, resolveLayerBox, normalizeLayerBox } from '../features/character/layout';
import { CLIP_BASE, clipTargets, clipsOnto, clipGroupsFor, hasClipping, type ClipSource } from '../features/character/clipping';
import ClipMask from './ui/ClipMask';
import MatchPoseArtModal from './character-poses/MatchPoseArtModal';
import PoseStudio from './character-poses/PoseStudio';
import AnimationStudio from './character-anim/AnimationStudio';
import { fileToBase64 } from '../utils/file';
import { ingestUpload, resolveFieldUrl } from '../utils/assetStore';
import { PlusIcon, TrashIcon, UploadIcon, PencilIcon, ScissorsIcon } from './icons';
import { FormField, TextInput, Select, ColorInput } from './ui/Form';
import VideoTrimFields from './ui/VideoTrimFields';
import { hasBaseSprite } from '../features/character/baseLayer';
import TrimmedVideo from './ui/TrimmedVideo';
import TextboxStyleFields from './ui/TextboxStyleFields';
import { FontFamilySelect } from './ui/FontFamilySelect';
import ConfirmationModal from './ui/ConfirmationModal';
import SpriteImportModal from './character-import/SpriteImportModal';
import { partLayerName } from '../features/character/import/nameGrouping';
import { characterNameInitial } from '../utils/variableInterpolation';
import { sanitizeFontFamily, analyzeFontComplexity, rendererFreezesOnComplexFonts } from '../utils/styleUtils';
import TypingBlipFields from './ui/TypingBlipFields';
import TextboxThemeSummary from './character/TextboxThemeSummary';
import CharacterVariablesSection from './character/CharacterVariablesSection';
import { stepLayer } from '../utils/layerReorder';
import { assetValues } from '../utils/assetFolders';
import { characterThumbnail } from '../features/character/thumbnail';

type EditorArea = 'appearance' | 'voice' | 'variables';



const AppearanceLayerCard: React.FC<{
    characterId: VNID;
    layer: VNCharacterLayer;
    activeAssetId: VNID | null;
    onPick: (assetId: VNID | null) => void;
    activePoseId?: VNID | null;
    selected?: boolean;
    onToggleSelect?: (e: React.MouseEvent) => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    poseOwner?: React.ReactNode;
}> = ({ characterId, layer, activeAssetId, onPick, activePoseId, selected, onToggleSelect, onMoveUp, onMoveDown, canMoveUp, canMoveDown, poseOwner }) => {
    const { t } = useTranslation('characters');
    const { project, dispatch } = useProject();
    const toast = useToast();
    const artPose = layer.poseId ? null : activePoseId;
    const [isRenaming, setIsRenaming] = useState(false);
    const [clipOpen, setClipOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const poseArtInputRef = useRef<HTMLInputElement>(null);
    const poseArtTargetRef = useRef<VNID | null>(null);
    const handlePoseArtUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        const assetId = poseArtTargetRef.current;
        if (!file || !assetId || !activePoseId) return;
        const isVideo = file.type.startsWith('video/');
        const url = await ingestUpload(project.id, 'characters', `${characterId}-pose-${activePoseId}-${assetId}-${Math.random().toString(36).substring(2, 9)}` as any, file);
        dispatch({ type: 'SET_ASSET_POSE_ART', payload: { characterId, layerId: layer.id, assetId, poseId: activePoseId, art: isVideo ? { videoUrl: url, isVideo: true, loop: true } : { imageUrl: url } } });
        if (poseArtInputRef.current) poseArtInputRef.current.value = '';
        poseArtTargetRef.current = null;
    };

    const { inputProps: renameProps } = useInlineRename(layer.name, (newName) => {
        if (newName.trim()) dispatch({ type: 'UPDATE_CHARACTER_LAYER', payload: { characterId, layerId: layer.id, name: newName.trim() } });
        setIsRenaming(false);
    });

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const isVideo = file.type.startsWith('video/');
        const id = `asset-${Math.random().toString(36).substring(2, 9)}`;
        const url = await ingestUpload(project.id, 'characters', id as any, file);
        const art = isVideo ? { videoUrl: url, isVideo: true, loop: true } : { imageUrl: url };
        dispatch({
            type: 'ADD_LAYER_ASSET',
            payload: {
                characterId, layerId: layer.id, id, name: file.name.split('.')[0],
                ...(artPose ? { poseArt: { [artPose]: art } } : art),
            },
        });
        onPick(id as any);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleDeleteLayer = () => {
        dispatch({ type: 'DELETE_CHARACTER_LAYER', payload: { characterId, layerId: layer.id } });
    };
    const handleDeleteAsset = (assetId: VNID, name: string) => {
        dispatch({ type: 'DELETE_LAYER_ASSET', payload: { characterId, layerId: layer.id, assetId } });
    };

    const handleSplitAsset = (asset: VNLayerAsset) => {
        const character = project.characters[characterId];
        if (!character) return;
        const newLayerId = `layer-${Math.random().toString(36).substring(2, 9)}` as VNID;
        const newLayerName = partLayerName(layer.name, asset.name);

        const layers: Record<VNID, VNCharacterLayer> = {};
        for (const [id, l] of Object.entries(character.layers) as [VNID, VNCharacterLayer][]) {
            if (id === layer.id) {
                const rest = { ...l.assets };
                delete rest[asset.id];
                layers[id] = { ...l, assets: rest };
                layers[newLayerId] = { id: newLayerId, name: newLayerName, assets: { [asset.id]: asset }, ...(l.clipTo?.length ? { clipTo: [...l.clipTo] } : {}) };
            } else {
                layers[id] = l;
            }
        }

        const expressions: Record<VNID, VNCharacterExpression> = {};
        for (const [id, e] of Object.entries(character.expressions) as [VNID, VNCharacterExpression][]) {
            const cfg = { ...e.layerConfiguration };
            if (cfg[layer.id] === asset.id) cfg[layer.id] = null;
            cfg[newLayerId] = asset.id;
            expressions[id] = { ...e, layerConfiguration: cfg };
        }

        dispatch({ type: 'UPDATE_CHARACTER', payload: { characterId, updates: { layers, expressions } } });
        toast.success(t('editor.splitAssetDone', '"{{sprite}}" now has its own layer — "{{layer}}".', { sprite: asset.name, layer: newLayerName }));
    };

    const assets = Object.values(layer.assets) as VNLayerAsset[];
    const activeName = activeAssetId ? layer.assets[activeAssetId]?.name : null;

    const owner = project.characters[characterId];
    const clipIds = owner ? clipTargets(owner, layer.id) : [];
    const hasBaseArt = !!owner && (!!owner.baseImageUrl || (Object.values(owner.poses || {}) as VNCharacterPose[]).some(p => !!p.baseImageUrl));
    const clipChoices: Array<{ id: VNID; name: string }> = owner ? [
        ...(hasBaseArt ? [{ id: CLIP_BASE as VNID, name: t('editor.clipBase', 'Base sprite') }] : []),
        ...layerOrderForPose(owner, null).filter(l => l.id !== layer.id && !clipsOnto(owner, l.id, layer.id)).map(l => ({ id: l.id, name: l.name })),
    ] : [];
    const clipName = (id: VNID) => id === CLIP_BASE ? t('editor.clipBase', 'Base sprite') : owner?.layers[id]?.name ?? '';
    const toggleClip = (id: VNID) => {
        const next = clipIds.includes(id) ? clipIds.filter(x => x !== id) : [...clipIds, id];
        dispatch({ type: 'UPDATE_CHARACTER_LAYER', payload: { characterId, layerId: layer.id, clipTo: next.length ? next : undefined } });
    };
    const tile = (selected: boolean) => `relative rounded-md overflow-hidden aspect-square cursor-pointer transition-all ${selected ? 'ring-2 ring-[var(--accent-cyan)]' : 'ring-1 ring-[var(--border-subtle)] hover:ring-[var(--accent-cyan)]/50'}`;

    return (
        <div className="rounded-lg border" style={{ borderColor: selected ? 'var(--accent-cyan)' : 'var(--border-subtle)', background: 'var(--bg-primary)' }}>
            <div className="flex items-center gap-2 px-3 py-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                {onToggleSelect && (
                    <input
                        type="checkbox"
                        checked={!!selected}
                        onChange={() => {  }}
                        onClick={onToggleSelect}
                        className="cursor-pointer flex-shrink-0"
                        title={t('editor.selectLayer', 'Select this piece (Shift-click to select a run)')}
                    />
                )}
                {isRenaming ? (
                    <input {...renameProps} className="bg-slate-900 text-white px-2 py-0.5 rounded text-sm outline-none ring-1 ring-sky-500 flex-1" />
                ) : (
                    <span className="text-sm font-semibold flex-1 truncate" style={{ color: 'var(--text-primary)' }}>{layer.name}</span>
                )}
                {poseOwner}
                <span className="text-[10px] px-1.5 py-0.5 rounded-full truncate max-w-[8rem]" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-muted)' }} title={activeName || t('editor.none')}>
                    {activeName || t('editor.none')}
                </span>
                {onMoveUp && (
                    <button onClick={onMoveUp} disabled={!canMoveUp} className="p-1 text-slate-500 hover:text-sky-400 disabled:opacity-25" title={t('editor.layerUp', 'Bring forward — in front of the piece above') + '\n' + t('poseStudio.orderHint', 'Top of the list = in front. ▲ brings a piece forward, ▼ sends it back.')}>▲</button>
                )}
                {onMoveDown && (
                    <button onClick={onMoveDown} disabled={!canMoveDown} className="p-1 text-slate-500 hover:text-sky-400 disabled:opacity-25" title={t('editor.layerDown', 'Send back — behind the piece below') + '\n' + t('poseStudio.orderHint', 'Top of the list = in front. ▲ brings a piece forward, ▼ sends it back.')}>▼</button>
                )}
                <button
                    onClick={() => setClipOpen(o => !o)}
                    aria-expanded={clipOpen}
                    className={`p-1 hover:text-sky-400 ${clipIds.length ? 'text-[var(--accent-cyan)]' : 'text-slate-500'}`}
                    title={t('editor.clipButton', 'Clip to other layers: show this layer only inside them')}
                    aria-label={t('editor.clipButton', 'Clip to other layers: show this layer only inside them')}
                ><ScissorsIcon className="w-3 h-3" /></button>
                <button onClick={() => setIsRenaming(true)} className="p-1 text-slate-500 hover:text-sky-400" title={t('editor.renameLayer')}><PencilIcon className="w-3 h-3" /></button>
                <button onClick={handleDeleteLayer} className="p-1 text-slate-500 hover:text-red-400" title={t('editor.deleteLayer')}><TrashIcon className="w-3 h-3" /></button>
            </div>
            {clipOpen ? (
                <div className="px-3 py-2.5 border-b space-y-2" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-secondary)' }}>
                    <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{t('editor.clipHeading', 'Show this layer only inside:')}</p>
                    {clipChoices.length === 0 ? (
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('editor.clipNoChoices', 'Add another layer first. Then this one can be clipped to it.')}</p>
                    ) : (
                        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('editor.clipHeading', 'Show this layer only inside:')}>
                            {clipChoices.map(c => {
                                const on = clipIds.includes(c.id);
                                return (
                                    <label key={c.id} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs cursor-pointer"
                                        style={{ borderColor: on ? 'var(--accent-cyan)' : 'var(--border-default)', color: on ? 'var(--text-primary)' : 'var(--text-secondary)', background: on ? 'color-mix(in srgb, var(--accent-cyan) 12%, transparent)' : 'transparent' }}>
                                        <input type="checkbox" checked={on} onChange={() => toggleClip(c.id)} className="cursor-pointer" />
                                        {c.name}
                                    </label>
                                );
                            })}
                        </div>
                    )}
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('editor.clipHint', 'Like clipping in an art program: blush stays inside the face. Tick several layers to use their shapes together.')}</p>
                    <button onClick={() => setClipOpen(false)} className="text-xs px-2.5 py-1 rounded-md border" style={{ borderColor: 'var(--border-default)', color: 'var(--text-secondary)' }}>{t('common:done', 'Done')}</button>
                </div>
            ) : clipIds.length > 0 && (
                <button onClick={() => setClipOpen(true)} className="w-full text-left flex items-center gap-1.5 px-3 py-1 border-b text-xs hover:bg-[var(--bg-secondary)]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-cyan)' }}
                    title={t('editor.clipButton', 'Clip to other layers: show this layer only inside them')}>
                    <ScissorsIcon className="w-3 h-3 flex-shrink-0" />
                    <span className="truncate">{t('editor.clipSummary', 'Only inside {{names}}', { names: clipIds.map(clipName).join(', ') })}</span>
                </button>
            )}
            <PlayerPartStrip characterId={characterId} layer={layer} />
            <div className="p-2 grid grid-cols-4 gap-1.5">
                <div className={tile(!activeAssetId)} onClick={() => onPick(null)} title={t('editor.none')}>
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-center px-1" style={{ color: 'var(--text-muted)', background: 'var(--bg-tertiary)' }}>{t('editor.none')}</div>
                </div>
                {assets.map(asset => {
                    const art = assetArtForPose(asset, activePoseId || undefined);
                    const missingPoseArt = !!artPose && !assetHasPoseArt(asset, artPose);
                    const hasDefaultArt = !!(asset.imageUrl || asset.videoUrl);
                    return (
                    <div key={asset.id} className={`group ${tile(activeAssetId === asset.id)}`} onClick={() => onPick(asset.id)} title={asset.name}>
                        {art.videoUrl ? (
                            <video src={resolveFieldUrl(project.id, art.videoUrl) || undefined} muted loop playsInline className="w-full h-full object-contain bg-slate-800" />
                        ) : art.imageUrl ? (
                            <img src={resolveFieldUrl(project.id, art.imageUrl) || undefined} alt={asset.name} className="w-full h-full object-contain bg-slate-800" />
                        ) : <div className="w-full h-full bg-slate-800" />}
                        {artPose && (
                            missingPoseArt ? (
                                <button
                                    onClick={e => { e.stopPropagation(); poseArtTargetRef.current = asset.id; poseArtInputRef.current?.click(); }}
                                    title={hasDefaultArt
                                        ? t('poses.usesDefaultArt', 'No art for this pose yet — the normal art will show. Click to upload this piece for this pose.')
                                        : t('poses.noArtHere', 'This piece has no art for this pose, so it won’t show here. Click to upload art for this pose.')}
                                    className="absolute bottom-4 right-0.5 px-1 py-0.5 rounded text-[9px] font-bold text-black opacity-90 hover:opacity-100"
                                    style={{ background: '#f59e0b' }}
                                >
                                    !
                                </button>
                            ) : (
                                <button
                                    onClick={e => { e.stopPropagation(); dispatch({ type: 'SET_ASSET_POSE_ART', payload: { characterId, layerId: layer.id, assetId: asset.id, poseId: activePoseId, art: null } }); }}
                                    title={t('poses.removePoseArt', 'This piece has its own art for this pose — click to remove it')}
                                    className="absolute bottom-4 right-0.5 px-1 py-0.5 rounded text-[9px] font-bold text-white opacity-0 group-hover:opacity-90"
                                    style={{ background: 'var(--accent-lavender)' }}
                                >
                                    ✓
                                </button>
                            )
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1 py-0.5">
                            <input
                                value={asset.name}
                                onChange={e => dispatch({ type: 'UPDATE_LAYER_ASSET', payload: { characterId, layerId: layer.id, assetId: asset.id, updates: { name: e.target.value } } })}
                                onClick={e => e.stopPropagation()}
                                onPointerDown={e => e.stopPropagation()}
                                onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                                title={asset.name + '\n' + t('editor.renameSprite', 'Rename this sprite')}
                                className="text-[9px] text-white truncate block w-full bg-transparent outline-none rounded px-0.5 focus:bg-black/70 focus:ring-1 focus:ring-sky-500"
                            />
                        </div>
                        {assets.length > 1 && (
                            <button
                                onClick={e => { e.stopPropagation(); handleSplitAsset(asset); }}
                                title={t('editor.splitAssetHint', 'Give this sprite its own layer, so it always shows instead of being one of the choices (e.g. the whites, iris and pupil of an eye)')}
                                className="absolute top-0.5 left-0.5 px-1 py-0.5 rounded text-[9px] font-bold text-white opacity-80 group-hover:opacity-100 transition-opacity"
                                style={{ background: 'color-mix(in srgb, var(--accent-mint) 80%, black)' }}
                            >
                                ⤴
                            </button>
                        )}
                        <button onClick={e => { e.stopPropagation(); handleDeleteAsset(asset.id, asset.name); }} className="absolute top-0.5 right-0.5 p-0.5 bg-red-600/80 hover:bg-red-500 rounded text-white opacity-0 group-hover:opacity-100 transition-opacity"><TrashIcon className="w-2.5 h-2.5" /></button>
                    </div>
                    );
                })}
                <button onClick={() => fileInputRef.current?.click()} className="rounded-md aspect-square flex flex-col items-center justify-center gap-0.5 border-2 border-dashed transition-colors hover:border-[var(--accent-cyan)]/60" style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)' }}>
                    <UploadIcon /><span className="text-[9px]">{t('editor.upload')}</span>
                </button>
                <input type="file" ref={fileInputRef} onChange={handleUpload} accept="image/*,video/*" className="hidden" />
                <input type="file" ref={poseArtInputRef} onChange={handlePoseArtUpload} accept="image/*,video/*" className="hidden" />
            </div>
            {(() => {
                const picked = activeAssetId ? layer.assets[activeAssetId] : undefined;
                if (!picked) return null;
                const posed = !!artPose && assetHasPoseArt(picked, artPose) ? picked.poseArt![artPose] : null;
                const art = posed ?? picked;
                if (!art.videoUrl) return null;
                return <div className="px-2 pb-2"><VideoTrimFields start={art.trimStart} end={art.trimEnd} onChange={patch => posed && artPose
                    ? dispatch({ type: 'SET_ASSET_POSE_ART', payload: { characterId, layerId: layer.id, assetId: picked.id, poseId: artPose, art: { ...posed, ...patch } } })
                    : dispatch({ type: 'UPDATE_LAYER_ASSET', payload: { characterId, layerId: layer.id, assetId: picked.id, updates: patch } })} /></div>;
            })()}
        </div>
    );
};


const LayerFolderHeader: React.FC<{ name: string; count: number; open: boolean; onToggle: () => void; onRename: (name: string) => void; onUngroup: () => void }> = ({ name, count, open, onToggle, onRename, onUngroup }) => {
    const { t } = useTranslation('characters');
    const [renaming, setRenaming] = useState(false);
    return (
        <div className="flex items-center gap-2 px-2 py-1.5 rounded-md border" data-layer-folder={name} style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-secondary)' }}>
            <button onClick={onToggle} aria-expanded={open} className="flex items-center gap-1.5 flex-1 min-w-0 text-left" title={t('editor.folderToggle', 'Show or hide the layers in this folder')}>
                <span className="text-[10px] w-3" style={{ color: 'var(--text-muted)' }}>{open ? '▾' : '▸'}</span>
                <span aria-hidden>📁</span>
                {renaming ? (
                    <input autoFocus defaultValue={name} aria-label={t('editor.folderRename', 'Rename folder')} onClick={e => e.stopPropagation()}
                        onBlur={e => { setRenaming(false); const v = e.target.value.trim(); if (v && v !== name) onRename(v); }}
                        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(false); }}
                        className="bg-slate-900 text-white px-1.5 py-0.5 rounded text-xs outline-none ring-1 ring-sky-500 w-40" />
                ) : <span className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{name}</span>}
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }} title={t('editor.folderCount', '{{count}} layers', { count })}>{count}</span>
            </button>
            <button onClick={() => setRenaming(true)} className="p-1 text-slate-500 hover:text-sky-400" title={t('editor.folderRename', 'Rename folder')} aria-label={t('editor.folderRename', 'Rename folder')}><PencilIcon className="w-3 h-3" /></button>
            <button onClick={onUngroup} className="text-[10px] px-1.5 py-0.5 rounded text-slate-400 hover:text-red-400" title={t('editor.folderUngroup', 'Take the layers out of this folder (they stay on the character)')}>{t('editor.folderUngroupShort', 'Take out')}</button>
        </div>
    );
};

const CharacterEditorNew: React.FC<{
    activeCharacterId: VNID;
    selectedExpressionId: VNID | null;
    setSelectedExpressionId: (id: VNID | null) => void;
    headerSlot?: React.ReactNode;
}> = ({ activeCharacterId, selectedExpressionId, setSelectedExpressionId, headerSlot }) => {
    const { t } = useTranslation('characters');
    const { project, dispatch } = useProject();
    const toast = useToast();
    const character = project.characters[activeCharacterId];
    const [area, setArea] = useRememberedState<EditorArea>(project.id, `character.${activeCharacterId}.area`, r => r ?? 'appearance');
    const [importOpen, setImportOpen] = useState(false);
    const [importFiles, setImportFiles] = useState<File[] | null>(null);
    const [dragOver, setDragOver] = useState(false);
    const spriteInputRef = useRef<HTMLInputElement>(null);
    const [renamingExprId, setRenamingExprId] = useState<VNID | null>(null);
    const [confirmDeleteExpr, setConfirmDeleteExpr] = useState<VNCharacterExpression | null>(null);
    const fontFileInputRef = useRef<HTMLInputElement>(null);
    const [activePoseId, setActivePoseId] = useRememberedState<VNID | null>(project.id, `character.${activeCharacterId}.pose`, r => r && character?.poses?.[r] ? r : null);
    const [renamingPoseId, setRenamingPoseId] = useState<VNID | null>(null);
    const [confirmDeletePose, setConfirmDeletePose] = useState<VNCharacterPose | null>(null);
    const [matchPoseOpen, setMatchPoseOpen] = useState(false);
    const [poseStudioOpen, setPoseStudioOpen] = useState(false);
    const [animationsOpen, setAnimationsOpen] = useState(false);

    const expressionsArray = useMemo(
        () => character ? expressionsInPose(character, activePoseId) : [],
        [character?.expressions, character?.poses, activePoseId]
    );
    const layersArray = useMemo(
        () => character ? layerOrderForPose(character, activePoseId).filter(l => layerInPose(character, l, activePoseId)) : [],
        [character?.layers, character?.poses, activePoseId]
    );
    const posesArray = useMemo(
        () => character ? Object.values(character.poses || {}) as VNCharacterPose[] : [],
        [character?.poses]
    );
    useEffect(() => {
        if (activePoseId && !character?.poses?.[activePoseId]) setActivePoseId(null);
    }, [activePoseId, character?.poses]);

    useEffect(() => {
        if (!character || expressionsArray.length === 0) return;
        if (selectedExpressionId && expressionsArray.some(e => e.id === selectedExpressionId)) return;
        const here = selectedExpressionId ? expressionForPose(character, selectedExpressionId, activePoseId) : undefined;
        setSelectedExpressionId(here && expressionsArray.some(e => e.id === here.id) ? here.id : expressionsArray[0].id);
    }, [character, selectedExpressionId, expressionsArray, setSelectedExpressionId, activePoseId]);

    const [selectedLayerIds, setSelectedLayerIds] = useState<Set<VNID>>(new Set());
    const [closedLayerFolders, setClosedLayerFolders] = useRememberedState<string[]>(project.id, `character.${activeCharacterId}.closedLayerFolders`, r => Array.isArray(r) ? r : []);
    const [folderDraft, setFolderDraft] = useState('');
    const lastLayerClickRef = useRef<number | null>(null);
    useEffect(() => {
        setSelectedLayerIds(new Set());
        lastLayerClickRef.current = null;
    }, [activeCharacterId]);

    if (!character) return (
        <div className="flex-1 flex items-center justify-center" style={{ color: 'var(--text-muted)' }}>
            <p>{t('editor.selectCharacter')}</p>
        </div>
    );

    const selectedExpression = selectedExpressionId ? character.expressions[selectedExpressionId] : null;


    const updateCharacter = (updates: Partial<Pick<VNCharacter, 'name' | 'color' | 'fontFamily' | 'fontUrl' | 'fontSize' | 'fontWeight' | 'fontItalic' | 'baseImageUrl' | 'baseVideoUrl' | 'isBaseVideo' | 'baseVideoLoop' | 'baseVideoTrimStart' | 'baseVideoTrimEnd' | 'textbox' | 'textboxThemeId' | 'defaultVoiceId' | 'phoneRingtoneAudioId' | 'textEffect' | 'nameTextEffect' | 'textEffects' | 'nameTextEffects' | 'nameTextEffectGroups' | 'dialogueTextColorMode' | 'dialogueTextColor' | 'typingBlip' | 'variables' | 'startPoseId'>>) => {
        dispatch({ type: 'UPDATE_CHARACTER', payload: { characterId: activeCharacterId, updates } });
    };
    const updateTextbox = (patch: Partial<VNCharacterTextbox>) => {
        updateCharacter({ textbox: { ...character.textbox, ...patch } });
    };

    const handleFontUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!file.name.toLowerCase().endsWith('.ttf') && !file.name.toLowerCase().endsWith('.otf')) {
            toast.warning(t('editor.fontUploadWarning'));
            return;
        }
        if (file.size > 20 * 1024 * 1024) {
            toast.warning(t('editor.fontSizeWarning', 'This font is very large ({{mb}} MB), so your project file will be bigger and slower to save. A smaller version of the font, with fewer characters, would work better.', { mb: Math.round(file.size / 1024 / 1024) }));
        }
        const complexity = analyzeFontComplexity(await file.arrayBuffer());
        if (complexity?.tooComplex && rendererFreezesOnComplexFonts()) {
            toast.error(t('editor.fontTooComplex', "This font can't be used — its letters are drawn with extremely detailed outlines (about {{kb}} KB per letter) that would freeze the app. If the font has a simpler version, use that one.", { kb: Math.round(complexity.avgGlyphBytes / 1024) }));
            return;
        }
        const dataUrl = await fileToBase64(file);
        const fontName = sanitizeFontFamily(file.name.replace(/\.(ttf|otf)$/i, ''));
        updateCharacter({ fontUrl: dataUrl, fontFamily: fontName });
    };

    const handleAddExpression = () => {
        const newExpressionId = `expr-${Math.random().toString(36).substring(2, 9)}` as VNID;
        dispatch({ type: 'ADD_EXPRESSION', payload: { characterId: activeCharacterId, name: t('editor.newExpressionName', { n: expressionsArray.length + 1 }), newExpressionId, ...(selectedExpression ? { copyFrom: selectedExpression.id } : {}), ...(activePoseId ? { poseId: activePoseId } : {}) } });
        setSelectedExpressionId(newExpressionId);
    };
    const handleMakeExpressionVersion = (expr: VNCharacterExpression) => {
        const newExpressionId = `expr-${Math.random().toString(36).substring(2, 9)}` as VNID;
        dispatch({ type: 'ADD_EXPRESSION', payload: { characterId: activeCharacterId, name: expr.name, newExpressionId, copyFrom: expr.id, poseId: activePoseId || DEFAULT_POSE_OWNER } });
        setSelectedExpressionId(newExpressionId);
    };
    const poseNeedsExpression = !!activePoseId && posesWithoutExpression(character).includes(activePoseId);
    const poseExpressionStart = activePoseId ? expressionStartForPose(character, activePoseId) : undefined;
    const handleAddPoseExpression = () => {
        if (!activePoseId) return;
        if (!poseExpressionStart) { handleAddExpression(); return; }
        const newExpressionId = `expr-${Math.random().toString(36).substring(2, 9)}` as VNID;
        dispatch({ type: 'ADD_EXPRESSION', payload: { characterId: activeCharacterId, name: poseExpressionStart.name, newExpressionId, copyFrom: poseExpressionStart.copyFrom, poseId: activePoseId } });
        setSelectedExpressionId(newExpressionId);
    };
    const handleCommitExprRename = (exprId: VNID, name: string) => {
        dispatch({ type: 'UPDATE_EXPRESSION', payload: { characterId: activeCharacterId, expressionId: exprId, updates: { name } } });
        setRenamingExprId(null);
    };
    const handleDeleteExprRequest = (expr: VNCharacterExpression) => {
        if (Object.keys(character.expressions).length <= 1) { toast.warning(t('editor.cannotDeleteLast')); return; }
        setConfirmDeleteExpr(expr);
    };
    const handleConfirmDeleteExpr = () => {
        if (!confirmDeleteExpr) return;
        dispatch({ type: 'DELETE_EXPRESSION', payload: { characterId: activeCharacterId, expressionId: confirmDeleteExpr.id } });
        if (selectedExpressionId === confirmDeleteExpr.id) {
            const remaining = expressionsArray.filter(e => e.id !== confirmDeleteExpr.id);
            setSelectedExpressionId(remaining[0]?.id || null);
        }
        setConfirmDeleteExpr(null);
    };

    const handleLayerAssetChange = (layerId: VNID, assetId: VNID | null) => {
        if (!selectedExpression) return;
        const newConfig = { ...selectedExpression.layerConfiguration, [layerId]: assetId };
        dispatch({ type: 'UPDATE_EXPRESSION', payload: { characterId: activeCharacterId, expressionId: selectedExpression.id, updates: { layerConfiguration: newConfig } } });
    };
    const handleAddLayer = () => {
        dispatch({ type: 'ADD_CHARACTER_LAYER', payload: { characterId: activeCharacterId, name: t('editor.newLayerName', { n: layersArray.length + 1 }), ...(activePoseId ? { poseId: activePoseId } : {}) } });
    };


    const handleToggleLayerSelect = (layerId: VNID, index: number, e: React.MouseEvent) => {
        setSelectedLayerIds(prev => {
            const next = new Set(prev);
            if (e.shiftKey && lastLayerClickRef.current !== null) {
                const [from, to] = [lastLayerClickRef.current, index].sort((a, b) => a - b);
                for (let i = from; i <= to; i++) next.add(layersArray[i].id);
            } else if (e.ctrlKey || e.metaKey) {
                next.has(layerId) ? next.delete(layerId) : next.add(layerId);
            } else {
                next.has(layerId) ? next.delete(layerId) : next.add(layerId);
            }
            return next;
        });
        lastLayerClickRef.current = index;
    };

    const handleDeleteSelectedLayers = () => {
        const ids = layersArray.filter(l => selectedLayerIds.has(l.id)).map(l => l.id);
        if (ids.length === 0) return;
        dispatch({ type: 'DELETE_CHARACTER_LAYERS', payload: { characterId: activeCharacterId, layerIds: ids } });
        setSelectedLayerIds(new Set());
        lastLayerClickRef.current = null;
    };

    const handleMoveLayer = (index: number, dir: -1 | 1) => {
        const order = layersArray.map(l => l.id);
        const next = stepLayer(order, index, dir);
        if (!next) return;
        dispatch({ type: 'APPLY_CHARACTER_LAYOUT', payload: { characterId: activeCharacterId,
            ...(activePoseId ? { poseLayerOrders: { [activePoseId]: next } } : { baseLayerOrder: next }) } });
    };

    const handleAddPose = () => {
        const newPoseId = `pose-${crypto.randomUUID()}` as VNID;
        dispatch({ type: 'ADD_POSE', payload: { characterId: activeCharacterId, newPoseId, name: t('poses.newPoseName', 'Pose {{n}}', { n: posesArray.length + 1 }) } });
        setActivePoseId(newPoseId);
    };
    const handleCommitPoseRename = (poseId: VNID, name: string) => {
        dispatch({ type: 'UPDATE_POSE', payload: { characterId: activeCharacterId, poseId, updates: { name } } });
        setRenamingPoseId(null);
    };
    const handleConfirmDeletePose = () => {
        if (!confirmDeletePose) return;
        dispatch({ type: 'DELETE_POSE', payload: { characterId: activeCharacterId, poseId: confirmDeletePose.id } });
        if (activePoseId === confirmDeletePose.id) setActivePoseId(null);
        setConfirmDeletePose(null);
    };
    const handleDuplicatePose = (poseId: VNID) => {
        const newPoseId = `pose-${Math.random().toString(36).substring(2, 9)}` as VNID;
        dispatch({ type: 'DUPLICATE_POSE', payload: { characterId: activeCharacterId, poseId, newPoseId } });
        setActivePoseId(newPoseId);
    };
    const activePose = activePoseId ? character.poses?.[activePoseId] : null;
    const headerPicture = characterThumbnail(character);


    const previewBaseArt = characterBaseArtForPose(character, activePoseId || undefined);
    const previewHidden = poseHiddenLayerIds(character, activePoseId || undefined);
    const previewShowsArt = !!(previewBaseArt.imageUrl || previewBaseArt.videoUrl) || (!!selectedExpression && layersArray.some(l => {
        if (previewHidden.has(l.id)) return false;
        const assetId = selectedExpression.layerConfiguration[l.id];
        const asset = assetId ? l.assets[assetId] : undefined;
        const art = asset ? assetArtForPose(asset, activePoseId || undefined) : null;
        return !!(art?.imageUrl || art?.videoUrl);
    }));
    const renderPreview = () => (
        <div className="flex-1 relative overflow-hidden" style={{ background: 'linear-gradient(180deg, #1a1a2e 0%, #16213e 100%)' }}>
            <div className="absolute inset-0 opacity-5" style={{ backgroundImage: 'repeating-conic-gradient(#fff 0% 25%, transparent 0% 50%)', backgroundSize: '16px 16px' }} />
            <div className="absolute inset-0 flex items-center justify-center p-2" style={{ containerType: 'size' } as React.CSSProperties}>
            <div className="relative" style={{ width: 'min(100cqw, 75cqh)', aspectRatio: '3 / 4', outline: '1px dashed rgba(148,163,184,0.15)' }}>
            {previewBaseArt.videoUrl ? (
                <TrimmedVideo src={resolveFieldUrl(project.id, previewBaseArt.videoUrl) || undefined} autoPlay muted loop={previewBaseArt.loop} trimStart={previewBaseArt.trimStart} trimEnd={previewBaseArt.trimEnd} playsInline className="absolute inset-0 w-full h-full object-contain" />
            ) : previewBaseArt.imageUrl ? (
                <img src={resolveFieldUrl(project.id, previewBaseArt.imageUrl) || undefined} alt="Base" className="absolute inset-0 w-full h-full object-contain" />
            ) : null}
            {selectedExpression && (() => {
                const hidden = poseHiddenLayerIds(character, activePoseId || undefined);
                const clipSources: ClipSource[] | null = hasClipping(character) ? [
                    { layerId: null, url: !previewBaseArt.videoUrl && previewBaseArt.imageUrl ? resolveFieldUrl(project.id, previewBaseArt.imageUrl) || '' : '', box: null },
                    ...layerOrderForPose(character, activePoseId || undefined).flatMap((layer: VNCharacterLayer) => {
                        const asset = hidden.has(layer.id) ? null : layer.assets[selectedExpression.layerConfiguration[layer.id] as VNID];
                        const art = asset ? assetArtForPose(asset, activePoseId || undefined) : null;
                        return art?.imageUrl && !art.videoUrl ? [{ layerId: layer.id, url: resolveFieldUrl(project.id, art.imageUrl) || '', box: normalizeLayerBox(resolveLayerBox(layer, asset, activePoseId || undefined)) ?? null }] : [];
                    }),
                ] : null;
                return layerOrderForPose(character, activePoseId || undefined).map((layer: VNCharacterLayer, stackIdx: number) => {
                    if (hidden.has(layer.id)) return null;
                    const assetId = selectedExpression.layerConfiguration[layer.id];
                    if (!assetId) return null;
                    const asset = layer.assets[assetId];
                    if (!asset) return null;
                    const art = assetArtForPose(asset, activePoseId || undefined);
                    const boxStyle = { zIndex: stackIdx + 1, ...layerBoxStyle(resolveLayerBox(layer, asset, activePoseId || undefined)) };
                    const piece = art.videoUrl ? <TrimmedVideo key={layer.id} src={resolveFieldUrl(project.id, art.videoUrl) || undefined} autoPlay muted loop={art.loop} trimStart={art.trimStart} trimEnd={art.trimEnd} playsInline className="absolute inset-0 w-full h-full object-contain" style={boxStyle} />
                        : art.imageUrl ? <img key={layer.id} src={resolveFieldUrl(project.id, art.imageUrl) || undefined} alt={asset.name} className="absolute inset-0 w-full h-full object-contain" style={boxStyle} />
                        : null;
                    const clip = piece && clipSources ? clipGroupsFor(character, layer.id, clipSources) : null;
                    return clip ? <ClipMask key={layer.id} groups={clip} zIndex={stackIdx + 1}>{piece}</ClipMask> : piece;
                });
            })()}
            </div>
            </div>
            {!previewShowsArt && layersArray.length > 0 && selectedExpression && (
                <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
                    <p className="text-xs text-center max-w-[16rem] px-3 py-2 rounded-lg" style={{ color: 'var(--text-secondary)', background: 'rgba(0,0,0,0.45)' }}>
                        {t('editor.previewEmpty', 'Nothing to show for “{{name}}” yet. Pick a picture for it in Sprite Layers.', { name: selectedExpression.name })}
                    </p>
                </div>
            )}
            {!character.baseImageUrl && !character.baseVideoUrl && layersArray.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center" style={{ color: 'var(--text-muted)' }}>
                        <span className="text-3xl block mb-2">👤</span>
                        <p className="text-xs">{t('editor.uploadBaseHint')}</p>
                    </div>
                </div>
            )}
        </div>
    );


    return (
        <div
            className="flex-1 flex flex-col min-w-0 min-h-0 relative"
            onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragOver(true); } }}
            onDragLeave={e => { e.preventDefault(); setDragOver(false); }}
            onDrop={e => {
                if (!e.dataTransfer.types.includes('Files')) return;
                e.preventDefault();
                setDragOver(false);
                const files = Array.from(e.dataTransfer.files);
                if (files.length) { setImportFiles(files); setImportOpen(true); }
            }}
        >
            {dragOver && (
                <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none rounded-lg"
                    style={{ background: 'color-mix(in srgb, var(--accent-lavender) 18%, transparent)', border: '2px dashed var(--accent-lavender)' }}>
                    <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {t('spriteImport.dropHere', 'Drop your layers here — PNGs, or a .psd / .ora file')}
                    </span>
                </div>
            )}
            {importOpen && (
                <SpriteImportModal
                    isOpen={importOpen}
                    onClose={() => { setImportOpen(false); setImportFiles(null); }}
                    character={character}
                    initialFiles={importFiles}
                    poseId={activePoseId}
                />
            )}
            <div className="px-4 pt-2.5 border-b flex-shrink-0" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)' }}>
            <div className="flex items-center gap-3 pb-2">
                <div className="w-9 h-9 rounded-lg flex-shrink-0 overflow-hidden bg-slate-700/50 flex items-center justify-center">
                    {headerPicture?.videoUrl ? (
                        <video src={resolveFieldUrl(project.id, headerPicture.videoUrl) || undefined} muted loop playsInline className="w-full h-full object-cover" />
                    ) : headerPicture?.imageUrl ? (
                        <img src={resolveFieldUrl(project.id, headerPicture.imageUrl) || undefined} alt="" className="w-full h-full object-cover" />
                    ) : (
                        <span className="text-lg font-bold" style={{ color: character.color }}>{characterNameInitial(characterEffectLabel(character))}</span>
                    )}
                </div>
                <CharacterNameField character={character} project={project} onChange={updateCharacter} inline/>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                    <ColorInput value={character.color} onChange={v => updateCharacter({ color: v })} />
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{t('editor.color')}</span>
                </div>

                <div className="flex-1" />
                <button
                    onClick={() => { setImportFiles(null); setImportOpen(true); spriteInputRef.current?.click(); }}
                    title={t('spriteImport.buttonHint', 'Import all your layers at once — drop many PNGs, a Photoshop (.psd) / Krita (.ora) file, or a sprite sheet with its JSON file')}
                    className="text-[11px] px-2 py-1 rounded-md border flex items-center gap-1 flex-shrink-0 hover:bg-[var(--bg-tertiary)] transition-colors"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                    <UploadIcon className="w-3 h-3" /> {t('spriteImport.button', 'Import sprites')}
                </button>
                <input
                    ref={spriteInputRef}
                    type="file"
                    multiple
                    accept="image/*,.psd,.ora,.json"
                    className="hidden"
                    onChange={e => {
                        const files = Array.from(e.target.files || []);
                        if (files.length) { setImportFiles(files); setImportOpen(true); }
                        e.target.value = '';
                    }}
                />

                {headerSlot}
            </div>
            <div role="tablist" className="flex items-end gap-1 -mb-px">
                {([['appearance', t('editor.areaAppearance', 'Appearance')], ['voice', t('editor.areaDialogueVoice', 'Dialogue & Voice')], ['variables', t('editor.areaVariables', 'Variables')]] as const).map(([key, label]) => (
                    <button
                        key={key}
                        role="tab"
                        aria-selected={area === key}
                        onClick={() => setArea(key as EditorArea)}
                        className={`text-xs font-semibold px-3 py-1.5 border-b-2 transition-colors ${area === key ? 'border-[var(--accent-cyan)] text-[var(--accent-cyan)]' : 'border-transparent hover:text-white'}`}
                        style={{ color: area === key ? undefined : 'var(--text-secondary)' }}
                    >
                        {label}
                    </button>
                ))}
            </div>
            </div>

            {area === 'appearance' ? (
                <div className="flex-1 flex min-h-0 overflow-hidden">
                    <div className="w-2/5 flex flex-col border-r" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div className="px-3 py-1.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-primary)' }}>
                            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('editor.preview')}</span>
                            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{selectedExpression?.name || t('editor.noExpression')}</span>
                        </div>
                        {renderPreview()}
                    </div>

                    <div className="flex-1 flex flex-col min-w-0">
                        <div className="px-3 py-2 border-b flex-shrink-0 space-y-1" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-primary)' }}>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <label htmlFor={`pose-picker-${character.id}`} className="text-[10px] font-bold uppercase tracking-wider mr-1" style={{ color: 'var(--text-muted)' }}>{t('poses.title', 'Poses')}</label>
                                {renamingPoseId && activePose && renamingPoseId === activePose.id ? (
                                    <input
                                        autoFocus
                                        defaultValue={activePose.name}
                                        aria-label={t('editor.rename')}
                                        onBlur={e => handleCommitPoseRename(activePose.id, e.target.value.trim() || activePose.name)}
                                        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenamingPoseId(null); }}
                                        className="bg-slate-900 text-white px-2 py-1 rounded text-xs outline-none ring-1 ring-[var(--accent-lavender)] w-40"
                                    />
                                ) : (
                                    <select
                                        id={`pose-picker-${character.id}`}
                                        value={activePoseId || ''}
                                        onChange={e => setActivePoseId((e.target.value || null) as VNID | null)}
                                        className="text-xs rounded-md px-2 py-1 border max-w-[14rem]"
                                        style={{ background: 'var(--bg-tertiary)', borderColor: activePoseId ? 'color-mix(in srgb, var(--accent-lavender) 55%, transparent)' : 'var(--border-subtle)', color: 'var(--text-primary)' }}
                                    >
                                        <option value="">{t('poses.default', 'Default')}{posesArray.length && !character.startPoseId ? ' ★' : ''}</option>
                                        {posesArray.map(pose => <option key={pose.id} value={pose.id}>{pose.name}{character.startPoseId === pose.id ? ' ★' : ''}</option>)}
                                    </select>
                                )}
                                {posesArray.length > 0 && ((character.startPoseId ?? null) === (activePoseId ?? null)
                                    ? <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: 'color-mix(in srgb, var(--accent-lavender) 15%, transparent)', color: 'var(--accent-lavender)' }} title={t('poses.startHint', 'Show Character uses this pose when no pose is picked.')}>★ {t('poses.startsHere', 'Starting pose')}</span>
                                    : <button onClick={() => updateCharacter({ startPoseId: activePoseId ?? undefined })} className="px-2 py-1 rounded-md text-[10px] border hover:bg-[var(--bg-tertiary)]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }} title={t('poses.startHint', 'Show Character uses this pose when no pose is picked.')}>☆ {t('poses.startHere', 'Make it the starting pose')}</button>)}
                                <button onClick={handleAddPose} className="flex items-center gap-1 px-2 py-1 rounded-md text-xs bg-[var(--accent-lavender)]/10 hover:bg-[var(--accent-lavender)]/20 text-[var(--accent-lavender)]" title={t('poses.addHint', 'Add another stance or angle of this character (e.g. side view, arms crossed)')}>
                                    <PlusIcon className="w-3 h-3" /> {t('poses.add', 'Add pose')}
                                </button>
                                {activePose && (
                                    <>
                                        <button onClick={() => setRenamingPoseId(activePose.id)} className="p-1 rounded text-slate-400 hover:text-[var(--accent-lavender)]" title={t('editor.rename')} aria-label={t('editor.rename')}><PencilIcon className="w-3 h-3" /></button>
                                        <button onClick={() => handleDuplicatePose(activePose.id)} className="p-1 rounded text-slate-400 hover:text-[var(--accent-cyan)] text-xs leading-none" title={t('poses.duplicate', 'Duplicate pose (art + layout)')} aria-label={t('poses.duplicate', 'Duplicate pose (art + layout)')}>⧉</button>
                                        <button onClick={() => setConfirmDeletePose(activePose)} className="p-1 rounded text-slate-400 hover:text-red-400" title={t('editor.delete')} aria-label={t('editor.delete')}><TrashIcon className="w-3 h-3" /></button>
                                        <button onClick={() => setMatchPoseOpen(true)} className="flex items-center gap-1 px-2 py-1 rounded-md text-xs border hover:bg-[var(--bg-tertiary)]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }} title={t('poses.matchByNameHint', 'Drop many files at once — they are matched to your pieces by file name')}>
                                            <UploadIcon className="w-3 h-3" /> {t('poses.matchByName', 'Match art by file name')}
                                        </button>
                                    </>
                                )}
                                <div className="flex-1" />
                                <button onClick={() => setPoseStudioOpen(true)} className="flex items-center gap-1 px-2 py-1 rounded-md text-xs border hover:bg-[var(--bg-tertiary)]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }} title={t('poses.arrangeHint', 'Move, resize, tilt, reorder, or hide each piece of this character — per pose')}>
                                    🧍 {t('poses.arrange', 'Pose Studio')}
                                </button>
                                <button onClick={() => setAnimationsOpen(true)} className="flex items-center gap-1 px-2 py-1 rounded-md text-xs border hover:bg-[var(--bg-tertiary)]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }} title={t('anim.openHint', 'Make this character blink, talk, or move pieces on a loop — using their existing pieces as frames')}>
                                    🎞️ {t('anim.open', 'Animations')}
                                </button>
                            </div>
                            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{t('poses.hintVersions', 'Versions of this character, like a side view or a growth stage. A pose can have its own layers, expressions and animations. Change Pose switches them all.')}</p>
                        </div>

                        <div className="flex-1 flex min-h-0">
                        <div className="w-44 flex-shrink-0 border-r flex flex-col min-h-0" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-primary)' }}>
                            <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('editor.expressions')}</div>
                            <div className="flex-1 overflow-y-auto px-1.5 pb-1 space-y-0.5" role="listbox" aria-label={t('editor.expressions')}>
                                {expressionsArray.map(expr => {
                                    const selected = selectedExpressionId === expr.id;
                                    const configured = layersArray.filter(l => expr.layerConfiguration?.[l.id]).length;
                                    return (
                                        <div
                                            key={expr.id}
                                            role="option"
                                            aria-selected={selected}
                                            onClick={() => setSelectedExpressionId(expr.id)}
                                            className={`group flex items-center gap-1 pl-2 pr-1 py-1.5 rounded-md cursor-pointer transition-colors ${selected ? 'bg-[var(--accent-cyan)]/15 ring-1 ring-[var(--accent-cyan)]/40' : 'hover:bg-[var(--bg-tertiary)]'}`}
                                        >
                                            <div className="flex-1 min-w-0">
                                                {renamingExprId === expr.id ? (
                                                    <input
                                                        autoFocus
                                                        defaultValue={expr.name}
                                                        onClick={e => e.stopPropagation()}
                                                        onBlur={e => handleCommitExprRename(expr.id, e.target.value.trim() || expr.name)}
                                                        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenamingExprId(null); }}
                                                        className="bg-slate-900 text-white px-1.5 py-0.5 rounded text-xs outline-none ring-1 ring-[var(--accent-cyan)] w-full"
                                                    />
                                                ) : (
                                                    <div className="text-xs truncate" style={{ color: selected ? 'var(--accent-cyan)' : 'var(--text-primary)' }} title={expr.name}>{expr.name}</div>
                                                )}
                                                {layersArray.length > 0 && <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{t('editor.layersCount', '{{configured}}/{{total}} layers', { configured, total: layersArray.length })}{expr.poseId ? ` · ${expr.poseId === DEFAULT_POSE_OWNER ? t('poses.default', 'Default') : character.poses?.[expr.poseId]?.name ?? ''}` : ''}</div>}
                                            </div>
                                            <button onClick={e => { e.stopPropagation(); setRenamingExprId(expr.id); }} className="p-0.5 text-slate-500 hover:text-[var(--accent-cyan)] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity" title={t('editor.rename')} aria-label={t('editor.rename')}><PencilIcon className="w-2.5 h-2.5" /></button>
                                            <button onClick={e => { e.stopPropagation(); handleDeleteExprRequest(expr); }} className="p-0.5 text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity" title={t('editor.delete')} aria-label={t('editor.delete')}><TrashIcon className="w-2.5 h-2.5" /></button>
                                        </div>
                                    );
                                })}
                            </div>
                            <button onClick={handleAddExpression} className="m-1.5 flex items-center justify-center gap-1 px-2 py-1 rounded-md text-xs bg-[var(--accent-cyan)]/10 hover:bg-[var(--accent-cyan)]/20 text-[var(--accent-cyan)]" title={t('editor.add')}>
                                <PlusIcon className="w-3 h-3" /> {t('editor.add')}
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-3 space-y-3 min-w-0">
                            <p className="text-xs text-[var(--text-secondary)]" role="status">{activePose
                                ? t('poses.editScopeVersions', 'Editing {{pose}}. Art, layer order, and new layers, expressions and animations stay in {{pose}}. Its own expression or animation replaces a shared one with the same name.', { pose: activePose.name })
                                : posesArray.length
                                    ? t('poses.defaultScopeVersions', 'Editing Default. New layers, expressions and animations are shared by every pose. Poses without their own art or layout use these.')
                                    : t('poses.defaultScope', 'Editing Default. Poses without their own art or layout use these defaults.')}</p>
                            {poseNeedsExpression && activePose && (
                                <div role="status" data-testid="pose-no-expression" className="rounded border border-amber-400/40 bg-amber-400/10 p-2 text-xs text-[var(--text-primary)] flex flex-wrap items-center gap-2">
                                    <span className="flex-1 min-w-[12rem]">{t('ui:poseCheck.noExpression', 'The pose “{{pose}}” has no expression, so its pictures only show while an animation plays. Add an expression to this pose.', { pose: activePose.name })}</span>
                                    <button type="button" onClick={handleAddPoseExpression} className="px-2 py-1 rounded-md border hover:bg-[var(--bg-tertiary)]" style={{ borderColor: 'var(--border-subtle)' }}>
                                        {t('poses.addExpressionHere', 'Add “{{name}}” to this pose', { name: poseExpressionStart?.name ?? t('editor.newExpressionName', { n: 1 }) })}
                                    </button>
                                </div>
                            )}
                            {selectedExpression && posesArray.length > 0 && (
                                <div className="flex items-center gap-2 flex-wrap text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                                    <span>{t('poses.exprShowsIn', '“{{name}}” is for', { name: selectedExpression.name })}</span>
                                    <PoseOwnerSelect character={character} value={selectedExpression.poseId} label={t('poses.exprShowsInLabel', 'Expression is for')}
                                        onChange={poseId => dispatch({ type: 'UPDATE_EXPRESSION', payload: { characterId: activeCharacterId, expressionId: selectedExpression.id, updates: { poseId } } })} />
                                    {!selectedExpression.poseId && (
                                        <button onClick={() => handleMakeExpressionVersion(selectedExpression)} className="px-2 py-0.5 rounded-md border hover:bg-[var(--bg-tertiary)]" style={{ borderColor: 'var(--border-subtle)' }}
                                            title={t('poses.makeVersionHint', 'Give this pose its own copy, with the same name. While in this pose, it is used instead of the shared one.')}>
                                            {t('poses.makeVersion', 'Make a {{pose}} version', { pose: activePose?.name ?? t('poses.default', 'Default') })}
                                        </button>
                                    )}
                                </div>
                            )}
                            {hasBaseSprite(character) && (
                                <div className="flex items-center gap-2 rounded-lg border p-2" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-primary)' }}>
                                    <p className="flex-1 min-w-0 text-[11px]" style={{ color: 'var(--text-secondary)' }}>{t('editor.oldBaseSprite', 'This character still has an old Base Sprite. Make it a layer to edit it.')}</p>
                                    <button onClick={() => dispatch({ type: 'CONVERT_BASE_SPRITE', payload: { characterId: activeCharacterId, name: t('editor.baseLayerName', 'Base') } })}
                                        className="text-xs px-2 py-1 rounded-md flex-shrink-0" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>
                                        {t('editor.makeBaseLayer', 'Make it a layer')}
                                    </button>
                                </div>
                            )}

                            <TextboxThemeSummary character={character} project={project} onEdit={() => setArea('voice')} />

                            <ShadowLightCard character={character} onChange={patch => updateCharacter(patch as any)} />

                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>{t('editor.spriteLayers')}</h3>
                                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                        {selectedExpression ? t('editor.pickAssetHint', 'Click a thumbnail to set this layer for the selected expression.') : t('editor.spriteLayersHint')}
                                    </p>
                                </div>
                                <button onClick={handleAddLayer} className="text-xs px-2.5 py-1 rounded-md flex items-center gap-1 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 flex-shrink-0"><PlusIcon className="w-3 h-3" /> {t('editor.addLayer')}</button>
                            </div>

                            {selectedLayerIds.size > 0 && (
                                <div className="flex items-center gap-2 flex-wrap rounded-lg border px-3 py-2" style={{ borderColor: 'var(--accent-cyan)', background: 'color-mix(in srgb, var(--accent-cyan) 8%, transparent)' }}>
                                    <span className="text-xs flex-1" style={{ color: 'var(--text-secondary)' }}>
                                        {t('editor.layersSelected', '{{count}} pieces selected').replace('{{count}}', String(selectedLayerIds.size))}
                                    </span>
                                    <input value={folderDraft} onChange={e => setFolderDraft(e.target.value)} list={`layer-folders-${character.id}`} placeholder={t('editor.folderPlaceholder', 'Folder name')}
                                        aria-label={t('editor.folderPlaceholder', 'Folder name')} className="text-xs rounded-md px-2 py-1 border w-32" style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                                        onKeyDown={e => { if (e.key === 'Enter') (e.currentTarget.nextElementSibling?.nextElementSibling as HTMLButtonElement | null)?.click(); }} />
                                    <datalist id={`layer-folders-${character.id}`}>{[...new Set((Object.values(character.layers) as VNCharacterLayer[]).map(l => l.folder).filter(Boolean) as string[])].map(f => <option key={f} value={f} />)}</datalist>
                                    <button disabled={!folderDraft.trim()} onClick={() => { const folder = folderDraft.trim(); dispatch({ type: 'SET_LAYER_FOLDER', payload: { characterId: activeCharacterId, layerIds: [...selectedLayerIds], folder } }); setClosedLayerFolders(closedLayerFolders.filter(f => f !== folder)); setFolderDraft(''); setSelectedLayerIds(new Set()); }}
                                        className="text-xs px-2 py-1 rounded-md disabled:opacity-40" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }} title={t('editor.putInFolderHint', 'Folders keep related layers together in this list, and next to each other in the drawing order.')}>
                                        📁 {t('editor.putInFolder', 'Put in folder')}
                                    </button>
                                    {[...selectedLayerIds].some(id => character.layers[id]?.folder) && (
                                        <button onClick={() => { dispatch({ type: 'SET_LAYER_FOLDER', payload: { characterId: activeCharacterId, layerIds: [...selectedLayerIds], folder: null } }); setSelectedLayerIds(new Set()); }}
                                            className="text-xs px-2 py-1 rounded-md" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>
                                            {t('editor.takeOutOfFolder', 'Take out of folder')}
                                        </button>
                                    )}
                                    <button onClick={() => setSelectedLayerIds(new Set())} className="text-xs px-2 py-1 rounded-md" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>
                                        {t('editor.clearSelection', 'Clear')}
                                    </button>
                                    {selectedLayerIds.size > 1 && <button onClick={handleDeleteSelectedLayers} className="text-xs px-2 py-1 rounded-md text-red-400 hover:bg-red-500/10">
                                        {t('editor.deleteSelected', 'Delete these')}
                                    </button>}
                                </div>
                            )}

                            {layersArray.length === 0 ? (
                                <div className="text-center py-8 rounded-lg border" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-primary)' }}>
                                    <span className="text-3xl block mb-2">🖼️</span>
                                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('editor.noLayersComposite')}</p>
                                </div>
                            ) : !selectedExpression ? (
                                <div className="text-center py-4 rounded-lg border" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-primary)' }}>
                                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('editor.noExpression')}</p>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {(() => {
                                    const card = (layer: VNCharacterLayer, row: number) => {
                                        const index = layersArray.length - 1 - row;
                                        return (
                                        <AppearanceLayerCard
                                            key={layer.id}
                                            characterId={character.id}
                                            layer={layer}
                                            activeAssetId={selectedExpression.layerConfiguration[layer.id] || null}
                                            onPick={(assetId) => handleLayerAssetChange(layer.id, assetId)}
                                            activePoseId={activePoseId}
                                            selected={selectedLayerIds.has(layer.id)}
                                            onToggleSelect={(e) => handleToggleLayerSelect(layer.id, index, e)}
                                            onMoveUp={() => handleMoveLayer(index, 1)}
                                            onMoveDown={() => handleMoveLayer(index, -1)}
                                            canMoveUp={index < layersArray.length - 1}
                                            canMoveDown={index > 0}
                                            poseOwner={<PoseOwnerSelect character={character} value={layer.poseId} label={t('poses.layerShowsIn', 'Layer shows in')}
                                                onChange={poseId => dispatch({ type: 'UPDATE_CHARACTER_LAYER', payload: { characterId: activeCharacterId, layerId: layer.id, poseId } })} />}
                                        />
                                        );
                                    };
                                    const front = [...layersArray].reverse(), out: React.ReactNode[] = [];
                                    for (let row = 0; row < front.length;) {
                                        const folder = front[row].folder;
                                        if (!folder) { out.push(card(front[row], row)); row++; continue; }
                                        let end = row; while (end + 1 < front.length && front[end + 1].folder === folder) end++;
                                        const open = !closedLayerFolders.includes(folder), start = row;
                                        out.push(<LayerFolderHeader key={`folder-${start}-${folder}`} name={folder} count={end - start + 1} open={open}
                                            onToggle={() => setClosedLayerFolders(open ? [...closedLayerFolders, folder] : closedLayerFolders.filter(f => f !== folder))}
                                            onRename={name => { dispatch({ type: 'RENAME_LAYER_FOLDER', payload: { characterId: activeCharacterId, from: folder, to: name } }); if (!open) setClosedLayerFolders(closedLayerFolders.map(f => f === folder ? name : f)); }}
                                            onUngroup={() => dispatch({ type: 'RENAME_LAYER_FOLDER', payload: { characterId: activeCharacterId, from: folder, to: null } })} />);
                                        if (open) for (let r = start; r <= end; r++) out.push(<div key={`in-${front[r].id}`} className="ml-4">{card(front[r], r)}</div>);
                                        row = end + 1;
                                    }
                                    return out;
                                    })()}
                                </div>
                            )}
                        </div>
                        </div>
                    </div>
                </div>
            ) : area === 'variables' ? (
                <div className="flex-1 overflow-y-auto p-4">
                    <div className="max-w-md">
                        <CharacterVariablesSection character={character} project={project} onUpdate={updateCharacter} />
                    </div>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto p-4">
                    <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2 max-w-5xl items-start">
                        <div className="space-y-5 min-w-0">
                        <div>
                            <h3 className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>{t('editor.dialogueFont')}</h3>
                            <p className="text-[10px] mb-2" style={{ color: 'var(--text-muted)' }}>{t('editor.dialogueFontHint')}</p>
                            <FormField label={t('editor.fontFamily')}>
                                <FontFamilySelect value={character.fontFamily || undefined}
                                    onChange={f => updateCharacter({ fontFamily: f })}
                                    optionalLabel={t('editor.fontDefault')} />
                            </FormField>
                            <div className="flex items-center gap-2 mb-3">
                                <button onClick={() => fontFileInputRef.current?.click()} className="flex-1 text-xs py-1.5 rounded-md flex items-center justify-center gap-1" style={{ background: 'var(--bg-primary)', color: 'var(--text-secondary)' }}>
                                    <UploadIcon /> {character.fontUrl ? t('editor.changeFontFile') : t('editor.uploadFontFile')}
                                </button>
                                {character.fontUrl && (
                                    <button onClick={() => updateCharacter({ fontUrl: undefined, fontFamily: '' })} className="p-1.5 rounded text-red-400 hover:bg-red-500/10"><TrashIcon className="w-3.5 h-3.5" /></button>
                                )}
                                <input type="file" ref={fontFileInputRef} onChange={handleFontUpload} accept=".ttf,.otf" className="hidden" />
                            </div>
                            {character.fontUrl && <p className="text-[10px] text-[var(--accent-cyan)] mb-3">{t('editor.customFont', { name: character.fontFamily })}</p>}
                            <div className="grid grid-cols-2 gap-3">
                                <FormField label={t('editor.fontSize')}>
                                    <TextInput type="number" value={character.fontSize || ''} onChange={e => updateCharacter({ fontSize: e.target.value ? parseInt(e.target.value, 10) : undefined })} placeholder={t('editor.fontSizeDefault')} />
                                </FormField>
                                <FormField label={t('editor.weight')}>
                                    <Select value={character.fontWeight || 'normal'} onChange={e => updateCharacter({ fontWeight: e.target.value as 'normal' | 'bold' })}>
                                        <option value="normal">{t('editor.normal')}</option>
                                        <option value="bold">{t('editor.bold')}</option>
                                    </Select>
                                </FormField>
                            </div>
                            <label className="flex items-center gap-2 text-xs cursor-pointer mt-1" style={{ color: 'var(--text-secondary)' }}>
                                <input type="checkbox" checked={character.fontItalic || false} onChange={e => updateCharacter({ fontItalic: e.target.checked })} className="accent-[var(--accent-cyan)]" />
                                {t('editor.italic')}
                            </label>

                            <CharacterTextEffectsEditor character={character} project={project} onChange={updateCharacter} />
                        </div>

                        </div>

                        <div className="space-y-5 min-w-0">

                        <div>
                            <h3 className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>{t('hc.dialogueTextbox', 'Dialogue Textbox')}</h3>
                            <p className="text-[10px] mb-2" style={{ color: 'var(--text-muted)' }}>{t('hc.pickAReusableThemeAnd', 'Pick a reusable theme and/or set a custom look. Anything left blank uses your project\'s default dialogue UI.')}</p>
                            <FormField label={t('hc.textboxTheme', 'Character textbox')}>
                                <Select value={character.textboxThemeId || ''} onChange={e => updateCharacter({ textboxThemeId: e.target.value || undefined })}>
                                    <option value="">{t('hc.noneUseProjectDefault', 'None (use project default)')}</option>
                                    {Object.values(project.textboxThemes || {}).map((th: any) => (<option key={th.id} value={th.id}>{th.name}</option>))}
                                </Select>
                            </FormField>
                            <p className="text-[10px] mb-2" style={{ color: 'var(--text-muted)' }}>{t('hc.createAndEditThemesIn', 'Create and edit them in UI / Screens → In-Game UI → Dialogue Box → Character Textboxes.')}</p>
                            <FormField label={t('hc.speakInColor', 'Speak in color')}>
                                <Select value={character.dialogueTextColorMode || 'off'} onChange={e => updateCharacter({ dialogueTextColorMode: (e.target.value === 'off' ? undefined : e.target.value) as any })}>
                                    <option value="off">{t('hc.offUseTheTextboxText', 'Off — use the textbox text color')}</option>
                                    <option value="character">My name color ({character.color})</option>
                                    <option value="custom">{t('hc.aCustomColor', 'A custom color…')}</option>
                                </Select>
                            </FormField>
                            {character.dialogueTextColorMode === 'custom' && (
                                <FormField label={t('hc.dialogueTextColor', 'Dialogue text color')}>
                                    <ColorInput value={character.dialogueTextColor || character.color} onChange={(v: string) => updateCharacter({ dialogueTextColor: v })} />
                                </FormField>
                            )}
                            {(character.dialogueTextColorMode === 'character' || character.dialogueTextColorMode === 'custom') && (
                                <p className="text-[10px] mb-2" style={{ color: 'var(--text-muted)' }}>{t('hc.everyLineThisCharacterSpeaks', 'Every line this character speaks renders in this color — an instant “who’s talking” cue.')}</p>
                            )}
                            <label className="flex items-center gap-2 text-xs cursor-pointer mb-2" style={{ color: 'var(--text-secondary)' }}>
                                <input type="checkbox" checked={!!character.textbox} onChange={e => updateCharacter({ textbox: e.target.checked ? (character.textbox ?? {}) : undefined })} className="accent-[var(--accent-cyan)]" />
                                Custom override for this character {character.textboxThemeId ? '(layers on top of the theme)' : ''}
                            </label>
                            {character.textbox && <TextboxStyleFields value={character.textbox} onChange={updateTextbox} />}
                        </div>

                        <hr style={{ borderColor: 'var(--border-subtle)' }} />

                        <div>
                            <h3 className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>{t('editor.defaultVoice')}</h3>
                            <p className="text-[10px] mb-2" style={{ color: 'var(--text-muted)' }}>{t('editor.defaultVoiceHint')}</p>
                            <FormField label={t('editor.voiceClip')}>
                                <Select value={character.defaultVoiceId || ''} onChange={e => updateCharacter({ defaultVoiceId: e.target.value || null })}>
                                    <option value="">{t('editor.voiceNone')}</option>
                                    {assetValues(project.audio).map((a: any) => (<option key={a.id} value={a.id}>{a.name || a.id}</option>))}
                                </Select>
                            </FormField>
                            <FormField label={t('editor.phoneRingtone', 'Phone ringtone')}>
                                <Select value={character.phoneRingtoneAudioId || ''} onChange={e => updateCharacter({ phoneRingtoneAudioId: e.target.value || null })}>
                                    <option value="">{t('editor.voiceNone')}</option>
                                    {assetValues(project.audio).map((a: any) => (<option key={a.id} value={a.id}>{a.name || a.id}</option>))}
                                </Select>
                                <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{t('editor.phoneRingtoneHint', 'Default ringtone when this character calls (an Incoming Call command can override it).')}</p>
                            </FormField>
                            <FormField label={t('editor.typingBlip', 'Typing sound (letter blips)')}>
                                <label className="flex items-center gap-1.5 mb-1.5">
                                    <input type="checkbox" checked={!!character.typingBlip}
                                        onChange={e => updateCharacter({ typingBlip: e.target.checked ? { audioId: null } : undefined })}
                                        className="w-4 h-4" />
                                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('editor.typingBlipEnable', 'Play a little sound as their words type out')}</span>
                                </label>
                                {character.typingBlip && (
                                    <TypingBlipFields value={character.typingBlip} onChange={blip => updateCharacter({ typingBlip: blip })} project={project} />
                                )}
                                <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{t('editor.typingBlipHint', 'Plays on every line this character speaks. Lines with a voice clip stay silent unless the line sets its own typing sound.')}</p>
                            </FormField>
                        </div>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmationModal isOpen={!!confirmDeleteExpr} onClose={() => setConfirmDeleteExpr(null)} onConfirm={handleConfirmDeleteExpr} title={t('editor.deleteExpression')}>
                {t('editor.deleteExpressionConfirm', { name: confirmDeleteExpr?.name })}
            </ConfirmationModal>
            <ConfirmationModal isOpen={!!confirmDeletePose} onClose={() => setConfirmDeletePose(null)} onConfirm={handleConfirmDeletePose} title={t('poses.delete', 'Delete pose')}>
                {t('poses.deleteConfirm', 'Delete the pose "{{name}}"? Art you added for this pose will be removed. Story commands that used it will show the Default pose.', { name: confirmDeletePose?.name })}
                {confirmDeletePose && (() => { const own = poseOwnedItems(character, confirmDeletePose.id);
                    const items = [
                        own.layers.length ? t('poses.ownLayers', { count: own.layers.length }) : null,
                        own.expressions.length ? t('poses.ownExpressions', { count: own.expressions.length }) : null,
                        own.animations.length ? t('poses.ownAnimations', { count: own.animations.length }) : null,
                    ].filter(Boolean) as string[];
                    return items.length ? <div className="mt-2">
                        <p className="font-semibold">{t('poses.deleteOwnedHead', 'These belong only to this pose, so they go too:')}</p>
                        <ul className="list-disc ml-5 mt-1">{items.map(item => <li key={item}>{item}</li>)}</ul>
                    </div> : null; })()}
            </ConfirmationModal>
            {matchPoseOpen && activePoseId && character.poses?.[activePoseId] && (
                <MatchPoseArtModal
                    character={character}
                    pose={character.poses[activePoseId]}
                    onClose={() => setMatchPoseOpen(false)}
                />
            )}
            {poseStudioOpen && (
                <PoseStudio
                    character={character}
                    project={project}
                    initialPoseId={activePoseId}
                    onClose={() => setPoseStudioOpen(false)}
                />
            )}
            {animationsOpen && (
                <AnimationStudio
                    character={character}
                    projectId={project.id}
                    onClose={() => setAnimationsOpen(false)}
                    poseId={activePoseId}
                    onPoseChange={setActivePoseId}
                />
            )}
        </div>
    );
};

export default CharacterEditorNew;
