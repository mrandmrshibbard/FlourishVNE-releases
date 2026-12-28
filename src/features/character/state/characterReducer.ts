import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNCommand, CommandType } from '../../scene/types';
import { VNCharacter, VNCharacterAnimation, VNCharacterExpression, VNCharacterLayer, VNCharacterPose, VNLayerAsset, VNLayerBox, VNPoseArt } from '../types';
import { normalizeLayerBox } from '../layout';
import { removeLayersFromCharacter, removePoseArt } from '../layerLinks';
import { convertBaseSprite, firstPieceId } from '../baseLayer';
import { duplicateCharacterInProject } from '../copyCharacter';
import { withoutCharacterMovements } from '../../player-controls/movementLeftovers';

const generateId = () => Math.random().toString(36).substring(2, 9);

const sortAnimationKeys = (anim: VNCharacterAnimation): VNCharacterAnimation => {
    const next: VNCharacterAnimation = { ...anim };
    next.tracks = (next.tracks || []).map(tr => ({
        ...tr,
        keys: [...(tr.keys || [])].sort((a, b) => a.atMs - b.atMs),
        ...(tr.rotationKeys ? { rotationKeys: [...tr.rotationKeys].sort((a, b) => a.atMs - b.atMs) } : {}),
        ...(tr.scaleKeys ? { scaleKeys: [...tr.scaleKeys].sort((a, b) => a.atMs - b.atMs) } : {}),
        ...(tr.moveKeys ? { moveKeys: [...tr.moveKeys].sort((a, b) => a.atMs - b.atMs) } : {}),
        ...(tr.fadeKeys ? { fadeKeys: [...tr.fadeKeys].sort((a, b) => a.atMs - b.atMs) } : {}),
    }));
    if (next.motionKeys) next.motionKeys = [...next.motionKeys].sort((a, b) => a.atMs - b.atMs);
    return next;
};

export type CharacterAction =
    | { type: 'ADD_CHARACTER'; payload: { name: string; color: string } }
    | { type: 'DELETE_CHARACTER'; payload: { characterId: VNID } }
    | { type: 'DUPLICATE_CHARACTER'; payload: { characterId: VNID; name: string; newCharacterId?: VNID } }
    | { type: 'UPDATE_CHARACTER'; payload: { characterId: VNID; updates: Partial<VNCharacter> } }
    | { type: 'ADD_CHARACTER_LAYER', payload: { characterId: VNID, name: string, poseId?: string } }
    | { type: 'UPDATE_CHARACTER_LAYER', payload: { characterId: VNID, layerId: VNID, name?: string, outfitVariableId?: VNID | null, poseId?: string | null } }
    | { type: 'DELETE_CHARACTER_LAYER', payload: { characterId: VNID, layerId: VNID } }
    | { type: 'DELETE_CHARACTER_LAYERS', payload: { characterId: VNID, layerIds: VNID[] } }
    | { type: 'ADD_LAYER_ASSET', payload: { characterId: VNID, layerId: VNID, name: string } & Partial<VNLayerAsset> }
    | { type: 'DELETE_LAYER_ASSET', payload: { characterId: VNID, layerId: VNID, assetId: VNID } }
    | { type: 'UPDATE_LAYER_ASSET', payload: { characterId: VNID, layerId: VNID, assetId: VNID, updates: Partial<VNLayerAsset> } }
    | { type: 'ADD_EXPRESSION', payload: { characterId: VNID, name: string, poseId?: string, copyFrom?: VNID, newExpressionId?: VNID } }
    | { type: 'UPDATE_EXPRESSION', payload: { characterId: VNID, expressionId: VNID, updates: Omit<Partial<VNCharacterExpression>, 'poseId'> & { poseId?: string | null } } }
    | { type: 'DELETE_EXPRESSION', payload: { characterId: VNID, expressionId: VNID } }
    | { type: 'REORDER_CHARACTERS', payload: { characterIds: VNID[] } }
    | { type: 'ADD_POSE', payload: { characterId: VNID, name: string, newPoseId?: VNID } }
    | { type: 'UPDATE_POSE', payload: { characterId: VNID, poseId: VNID, updates: Partial<VNCharacterPose> } }
    | { type: 'DELETE_POSE', payload: { characterId: VNID, poseId: VNID } }
    | { type: 'SET_ASSET_POSE_ART', payload: { characterId: VNID, layerId: VNID, assetId: VNID, poseId: VNID, art: VNPoseArt | null } }
    | { type: 'APPLY_CHARACTER_LAYOUT', payload: {
        characterId: VNID,
        layerBoxes?: Record<VNID, VNLayerBox | null>,
        layerPoseBoxes?: Record<VNID, Record<VNID, VNLayerBox | null>>,
        assetBoxes?: Record<VNID, Record<VNID, VNLayerBox | null>>,
        assetPoseBoxes?: Record<VNID, Record<VNID, Record<VNID, VNLayerBox | null>>>,
        poseLayerOrders?: Record<VNID, VNID[] | null>,
        poseHiddenLayers?: Record<VNID, VNID[] | null>,
        baseLayerOrder?: VNID[],
      } }
    | { type: 'DUPLICATE_POSE', payload: { characterId: VNID, poseId: VNID, newPoseId?: VNID, newName?: string } }
    | { type: 'ADD_CHARACTER_ANIMATION', payload: { characterId: VNID, name: string, poseId?: string, newAnimationId?: VNID } }
    | { type: 'UPDATE_CHARACTER_ANIMATION', payload: { characterId: VNID, animationId: VNID, updates: Omit<Partial<VNCharacterAnimation>, 'poseId'> & { poseId?: string | null } } }
    | { type: 'DUPLICATE_CHARACTER_ANIMATION', payload: { characterId: VNID, animationId: VNID, newAnimationId?: VNID, newName?: string,  poseId?: string | null } }
    | { type: 'IMPORT_CHARACTER_ANIMATION', payload: { characterId: VNID, animation: VNCharacterAnimation } }
    | { type: 'DELETE_CHARACTER_ANIMATION', payload: { characterId: VNID, animationId: VNID } }
    | { type: 'SET_LAYER_FOLDER', payload: { characterId: VNID, layerIds: VNID[], folder: string | null } }
    | { type: 'RENAME_LAYER_FOLDER', payload: { characterId: VNID, from: string, to: string | null } }
    | { type: 'SET_CHARACTER_FOLDER', payload: { characterIds: VNID[], folder: string | null } }
    | { type: 'RENAME_CHARACTER_FOLDER', payload: { from: string, to: string | null } }
    | { type: 'CONVERT_BASE_SPRITE', payload: { characterId: VNID, name: string } };

export function groupedOrder(order: VNID[], members: ReadonlySet<VNID>): VNID[] {
    const anchor = order.reduce((at, id, i) => members.has(id) ? i : at, -1);
    if (anchor < 0) return order;
    const next = order.find((id, i) => i > anchor && !members.has(id));
    const rest = order.filter(id => !members.has(id)), group = order.filter(id => members.has(id));
    const at = next === undefined ? rest.length : rest.indexOf(next);
    return [...rest.slice(0, at), ...group, ...rest.slice(at)];
}
const folderName = (name: string | null | undefined) => (name ?? '').trim() || null;

export const characterReducer = (state: VNProject, action: CharacterAction): VNProject => {
  switch (action.type) {
    case 'ADD_CHARACTER': {
        const { name, color } = action.payload;
        const newId = `char-${generateId()}`;
        const newExprId = `expr-${generateId()}`;
        const newExpression: VNCharacterExpression = { id: newExprId, name: 'Default', layerConfiguration: {} };
        const newCharacter: VNCharacter = { 
            id: newId, 
            name, 
            color, 
            baseImageUrl: null, 
            layers: {}, 
            expressions: { [newExprId]: newExpression } 
        };
        return {
            ...state,
            characters: {
                ...state.characters,
                [newId]: newCharacter
            }
        };
    }

    case 'DELETE_CHARACTER': {
        const { [action.payload.characterId]: removed, ...characters } = state.characters;
        return removed ? withoutCharacterMovements({...state, characters}, id => id === action.payload.characterId) : state;
    }

    case 'DUPLICATE_CHARACTER': {
        const { characterId, name, newCharacterId } = action.payload;
        return duplicateCharacterInProject(state, characterId, name, newCharacterId)?.project ?? state;
    }

    case 'UPDATE_CHARACTER': {
        const { characterId, updates } = action.payload;
        const character = state.characters[characterId];
        if (!character) return state;
        const updatedCharacter = { ...character, ...updates };
        return {
            ...state,
            characters: {
                ...state.characters,
                [characterId]: updatedCharacter
            }
        };
    }

    case 'ADD_CHARACTER_LAYER': {
        const { characterId, name } = action.payload;
        const character = state.characters[characterId];
        if (!character) return state;
        const newLayerId = `layer-${generateId()}`;
        const newLayer: VNCharacterLayer = { id: newLayerId, name, assets: {}, ...(action.payload.poseId ? { poseId: action.payload.poseId } : {}) };
        const newLayers = { ...character.layers, [newLayerId]: newLayer };
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, layers: newLayers } } };
    }

    case 'UPDATE_CHARACTER_LAYER': {
        const { characterId, layerId, ...updates } = action.payload;
        const character = state.characters[characterId];
        if (!character?.layers[layerId]) return state;
        const updatedLayer: any = { ...character.layers[layerId], ...updates };
        if (updatedLayer.poseId == null) delete updatedLayer.poseId;
        const newLayers = { ...character.layers, [layerId]: updatedLayer };
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, layers: newLayers } } };
    }

    case 'DELETE_CHARACTER_LAYER': {
        const { characterId, layerId } = action.payload;
        const character = state.characters[characterId];
        if (!character?.layers[layerId]) return state;
        const updatedChar = removeLayersFromCharacter(character, new Set([layerId]));
        return { ...state, characters: { ...state.characters, [characterId]: updatedChar } };
    }

    case 'DELETE_CHARACTER_LAYERS': {
        const { characterId, layerIds } = action.payload;
        const character = state.characters[characterId];
        if (!character || !layerIds?.length) return state;
        const wanted = new Set(layerIds.filter(id => character.layers[id]));
        if (wanted.size === 0) return state;
        const updatedChar = removeLayersFromCharacter(character, wanted);
        return { ...state, characters: { ...state.characters, [characterId]: updatedChar } };
    }

    case 'ADD_LAYER_ASSET': {
        const { characterId, layerId, name, imageUrl, videoUrl, isVideo, loop, autoplay, poseArt } = action.payload;
        const character = state.characters[characterId];
        if (!character?.layers[layerId]) return state;
        const newAssetId = (action.payload as any).id || `asset-${generateId()}`;
        const newAsset: VNLayerAsset = {
            id: newAssetId,
            name,
            imageUrl,
            videoUrl,
            isVideo,
            loop,
            autoplay,
            ...(poseArt ? { poseArt } : {}),
        };
        const newAssets = { ...character.layers[layerId].assets, [newAssetId]: newAsset };
        const newLayers = { ...character.layers, [layerId]: { ...character.layers[layerId], assets: newAssets } };
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, layers: newLayers } } };
    }

    case 'DELETE_LAYER_ASSET': {
        const {characterId,layerId,assetId}=action.payload, character=state.characters[characterId];
        if(!character?.layers[layerId]?.assets[assetId])return state;
        const {[assetId]:removed,...assets}=character.layers[layerId].assets;
        return {...state,characters:{...state.characters,[characterId]:{...character,layers:{...character.layers,[layerId]:{...character.layers[layerId],assets}}}}};
    }

    case 'UPDATE_LAYER_ASSET': {
        const { characterId, layerId, assetId, updates } = action.payload;
        const character = state.characters[characterId];
        const asset = character?.layers[layerId]?.assets[assetId];
        if (!asset) return state;
        const newAssets = { ...character.layers[layerId].assets, [assetId]: { ...asset, ...updates } };
        const newLayers = { ...character.layers, [layerId]: { ...character.layers[layerId], assets: newAssets } };
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, layers: newLayers } } };
    }

    case 'ADD_EXPRESSION': {
        const { characterId, name } = action.payload;
        const character = state.characters[characterId];
        if (!character) return state;
        const newExprId = action.payload.newExpressionId && !character.expressions[action.payload.newExpressionId] ? action.payload.newExpressionId : `expr-${generateId()}`;
        const newExpression: VNCharacterExpression = { id: newExprId, name, layerConfiguration: {}, ...(action.payload.poseId ? { poseId: action.payload.poseId } : {}) };
        const from = action.payload.copyFrom ? character.expressions[action.payload.copyFrom] : undefined;
        Object.keys(character.layers).forEach(layerId => {
            const layer = character.layers[layerId];
            newExpression.layerConfiguration[layerId] = from && Object.prototype.hasOwnProperty.call(from.layerConfiguration, layerId) ? from.layerConfiguration[layerId] ?? null
                : layer?.isBase ? firstPieceId(layer) : null;
        });
        const newExpressions = { ...character.expressions, [newExprId]: newExpression };
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, expressions: newExpressions } } };
    }

    case 'UPDATE_EXPRESSION': {
        const { characterId, expressionId, updates } = action.payload;
        const character = state.characters[characterId];
        if (!character?.expressions[expressionId]) return state;
        const newExpression: any = { ...character.expressions[expressionId], ...updates };
        if (newExpression.poseId == null) delete newExpression.poseId;
        const newExpressions = { ...character.expressions, [expressionId]: newExpression };
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, expressions: newExpressions } } };
    }

    case 'DELETE_EXPRESSION': {
        const {characterId,expressionId}=action.payload, character=state.characters[characterId];
        if(!character?.expressions?.[expressionId])return state;
        const {[expressionId]:removed,...remaining}=character.expressions;
        return {...state,characters:{...state.characters,[characterId]:{...character,expressions:remaining}}};
    }

    case 'ADD_POSE': {
        const { characterId, name } = action.payload;
        const character = state.characters[characterId];
        if (!character) return state;
        const newPoseId = action.payload.newPoseId || `pose-${generateId()}`;
        if (character.poses?.[newPoseId]) return state;
        const newPose: VNCharacterPose = { id: newPoseId, name };
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, poses: { ...(character.poses || {}), [newPoseId]: newPose } } } };
    }

    case 'UPDATE_POSE': {
        const { characterId, poseId, updates } = action.payload;
        const character = state.characters[characterId];
        const pose = character?.poses?.[poseId];
        if (!character || !pose) return state;
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, poses: { ...character.poses, [poseId]: { ...pose, ...updates } } } } };
    }

    case 'DELETE_POSE': {
        const {characterId,poseId}=action.payload, character=state.characters[characterId];
        if(!character?.poses?.[poseId])return state;
        const ownLayers=new Set(Object.values(character.layers).filter(l=>l.poseId===poseId).map(l=>l.id));
        let next:any={...removePoseArt(ownLayers.size?removeLayersFromCharacter(character,ownLayers):character,new Set([poseId]))};
        const {[poseId]:removed,...remaining}=next.poses as Record<VNID,VNCharacterPose>;
        next.poses=remaining;
        next.expressions=Object.fromEntries(Object.entries(next.expressions??{}).filter(([,e])=>(e as any).poseId!==poseId));
        if(next.animations){const kept=Object.entries(next.animations as Record<string,VNCharacterAnimation>).filter(([,a])=>a.poseId!==poseId);if(kept.length)next.animations=Object.fromEntries(kept);else delete next.animations;}
        if(next.startPoseId===poseId)delete next.startPoseId;
        return {...state,characters:{...state.characters,[characterId]:next}};
    }

    case 'ADD_CHARACTER_ANIMATION': {
        const { characterId, name } = action.payload;
        const character = state.characters[characterId];
        if (!character) return state;
        const id = action.payload.newAnimationId && !character.animations?.[action.payload.newAnimationId] ? action.payload.newAnimationId : `anim-${generateId()}`;
        const anim: VNCharacterAnimation = { id, name, durationMs: 1000, tracks: [], loop: false, atEnd: 'back', ...(action.payload.poseId ? { poseId: action.payload.poseId } : {}) };
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, animations: { ...(character.animations || {}), [id]: anim } } } };
    }

    case 'UPDATE_CHARACTER_ANIMATION': {
        const { characterId, animationId, updates } = action.payload;
        const character = state.characters[characterId];
        const anim = character?.animations?.[animationId];
        if (!character || !anim) return state;
        const next: any = sortAnimationKeys({ ...anim, ...updates } as VNCharacterAnimation);
        if (next.poseId == null) delete next.poseId;
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, animations: { ...character.animations, [animationId]: next } } } };
    }

    case 'DUPLICATE_CHARACTER_ANIMATION': {
        const { characterId, animationId, newAnimationId, newName } = action.payload;
        const character = state.characters[characterId];
        const src = character?.animations?.[animationId];
        if (!character || !src) return state;
        const newId = newAnimationId || `anim-${generateId()}`;
        if (character.animations![newId]) return state;
        const copy: VNCharacterAnimation = { ...JSON.parse(JSON.stringify(src)), id: newId, name: newName || `${src.name} (copy)` };
        if (action.payload.poseId !== undefined) { if (action.payload.poseId) copy.poseId = action.payload.poseId; else delete copy.poseId; }
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, animations: { ...character.animations, [newId]: copy } } } };
    }

    case 'IMPORT_CHARACTER_ANIMATION': {
        const { characterId, animation } = action.payload;
        const character = state.characters[characterId];
        if (!character || !animation?.id) return state;
        if (character.animations?.[animation.id]) return state;
        const stored = sortAnimationKeys(JSON.parse(JSON.stringify(animation)));
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, animations: { ...(character.animations || {}), [animation.id]: stored } } } };
    }

    case 'DELETE_CHARACTER_ANIMATION': {
        const { characterId, animationId } = action.payload;
        const character = state.characters[characterId];
        if (!character?.animations?.[animationId]) return state;
        const { [animationId]: _gone, ...rest } = character.animations;
        const nextChar = { ...character } as any;
        if (Object.keys(rest).length) nextChar.animations = rest; else delete nextChar.animations;
        return { ...state, characters: { ...state.characters, [characterId]: nextChar } };
    }

    case 'SET_ASSET_POSE_ART': {
        const { characterId, layerId, assetId, poseId, art } = action.payload;
        const character = state.characters[characterId];
        const asset = character?.layers[layerId]?.assets[assetId];
        if (!character || !asset) return state;
        let newAsset: VNLayerAsset;
        if (art === null) {
            if (!asset.poseArt || !(poseId in asset.poseArt)) return state;
            const { [poseId]: _art, ...restArt } = asset.poseArt;
            newAsset = Object.keys(restArt).length
                ? { ...asset, poseArt: restArt }
                : (() => { const { poseArt: _pa, ...rest } = asset; return rest as VNLayerAsset; })();
        } else {
            newAsset = { ...asset, poseArt: { ...(asset.poseArt || {}), [poseId]: art } };
        }
        const newAssets = { ...character.layers[layerId].assets, [assetId]: newAsset };
        const newLayers = { ...character.layers, [layerId]: { ...character.layers[layerId], assets: newAssets } };
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, layers: newLayers } } };
    }

    case 'APPLY_CHARACTER_LAYOUT': {
        const { characterId, layerBoxes, layerPoseBoxes, assetBoxes, assetPoseBoxes, poseLayerOrders, poseHiddenLayers, baseLayerOrder } = action.payload;
        const character = state.characters[characterId];
        if (!character) return state;

        const patchBoxRecord = (
            existing: Record<VNID, VNLayerBox> | undefined,
            patch: Record<VNID, VNLayerBox | null>
        ): Record<VNID, VNLayerBox> | undefined => {
            const next: Record<VNID, VNLayerBox> = { ...(existing || {}) };
            for (const [key, value] of Object.entries(patch)) {
                const norm = normalizeLayerBox(value || undefined);
                if (norm) next[key] = norm; else delete next[key];
            }
            return Object.keys(next).length ? next : undefined;
        };
        const withOpt = <T extends object>(obj: T, key: keyof T & string, val: unknown): T => {
            const { [key]: _drop, ...rest } = obj as Record<string, unknown>;
            return (val === undefined ? rest : { ...rest, [key]: val }) as T;
        };

        let newLayers: Record<VNID, VNCharacterLayer> = {};
        for (const [layerId, layer] of Object.entries(character.layers)) {
            let l = layer;
            if (layerBoxes && layerId in layerBoxes) {
                l = withOpt(l, 'box', normalizeLayerBox(layerBoxes[layerId] || undefined));
            }
            if (layerPoseBoxes?.[layerId]) {
                l = withOpt(l, 'poseBoxes', patchBoxRecord(l.poseBoxes, layerPoseBoxes[layerId]));
            }
            const assetBoxPatch = assetBoxes?.[layerId];
            const assetPosePatch = assetPoseBoxes?.[layerId];
            if (assetBoxPatch || assetPosePatch) {
                const newAssets: Record<VNID, VNLayerAsset> = {};
                for (const [assetId, asset] of Object.entries(l.assets)) {
                    let a = asset;
                    if (assetBoxPatch && assetId in assetBoxPatch) {
                        a = withOpt(a, 'box', normalizeLayerBox(assetBoxPatch[assetId] || undefined));
                    }
                    if (assetPosePatch?.[assetId]) {
                        a = withOpt(a, 'poseBoxes', patchBoxRecord(a.poseBoxes, assetPosePatch[assetId]));
                    }
                    newAssets[assetId] = a;
                }
                l = { ...l, assets: newAssets };
            }
            newLayers[layerId] = l;
        }

        if (baseLayerOrder) {
            const ordered: Record<VNID, VNCharacterLayer> = {};
            baseLayerOrder.forEach(id => { if (newLayers[id]) ordered[id] = newLayers[id]; });
            for (const id in newLayers) {
                if (!ordered[id]) ordered[id] = newLayers[id];
            }
            newLayers = ordered;
        }

        let newPoses = character.poses;
        if ((poseLayerOrders || poseHiddenLayers) && character.poses) {
            const baseOrder = Object.keys(newLayers);
            const posesNext: Record<VNID, VNCharacterPose> = {};
            for (const [poseId, pose] of Object.entries(character.poses)) {
                let p = pose;
                if (poseLayerOrders && poseId in poseLayerOrders) {
                    const requested = poseLayerOrders[poseId];
                    const cleaned = requested ? requested.filter(id => !!newLayers[id]) : null;
                    const sameAsBase = !!cleaned && cleaned.length === baseOrder.length && cleaned.every((id, i) => id === baseOrder[i]);
                    p = withOpt(p, 'layerOrder', (!cleaned || sameAsBase) ? undefined : cleaned);
                }
                if (poseHiddenLayers && poseId in poseHiddenLayers) {
                    const requested = poseHiddenLayers[poseId];
                    const cleaned = requested ? requested.filter(id => !!newLayers[id]) : null;
                    p = withOpt(p, 'hiddenLayers', (!cleaned || cleaned.length === 0) ? undefined : cleaned);
                }
                posesNext[poseId] = p;
            }
            newPoses = posesNext;
        }

        const updatedChar: VNCharacter = newPoses !== character.poses
            ? { ...character, layers: newLayers, poses: newPoses }
            : { ...character, layers: newLayers };
        return { ...state, characters: { ...state.characters, [characterId]: updatedChar } };
    }

    case 'DUPLICATE_POSE': {
        const { characterId, poseId, newPoseId, newName } = action.payload;
        const character = state.characters[characterId];
        const src = character?.poses?.[poseId];
        if (!character || !src) return state;
        const newId = newPoseId || `pose-${generateId()}`;
        if (character.poses![newId]) return state;
        const layerMap = new Map<VNID, VNID>();
        for (const layer of Object.values(character.layers)) if (layer.poseId === poseId) layerMap.set(layer.id, `layer-${generateId()}`);
        const mapIds = (ids: VNID[]) => ids.map(id => layerMap.get(id) ?? id);
        const moveKey = <T extends object>(rec: Record<VNID, T>): Record<VNID, T> => {
            if (!rec[poseId]) return rec;
            const { [poseId]: entry, ...rest } = rec;
            return { ...rest, [newId]: { ...entry } };
        };
        const copy: VNCharacterPose = { ...src, id: newId, name: newName || `${src.name} (copy)` };
        if (src.layerOrder) copy.layerOrder = mapIds(src.layerOrder);
        if (src.hiddenLayers) copy.hiddenLayers = mapIds(src.hiddenLayers);
        const newLayers: Record<VNID, VNCharacterLayer> = {};
        for (const [layerId, layer] of Object.entries(character.layers)) {
            const copyId = layerMap.get(layerId);
            if (copyId) {
                newLayers[layerId] = layer;
                const assets: Record<VNID, VNLayerAsset> = {};
                for (const [assetId, asset] of Object.entries(layer.assets)) {
                    const a: VNLayerAsset = { ...asset };
                    if (asset.box) a.box = { ...asset.box };
                    if (asset.poseArt) a.poseArt = moveKey(asset.poseArt);
                    if (asset.poseBoxes) a.poseBoxes = moveKey(asset.poseBoxes);
                    assets[assetId] = a;
                }
                const c: VNCharacterLayer = { ...layer, id: copyId, poseId: newId, assets };
                if (layer.box) c.box = { ...layer.box };
                if (layer.poseBoxes) c.poseBoxes = moveKey(layer.poseBoxes);
                if (layer.clipTo) c.clipTo = mapIds(layer.clipTo);
                newLayers[copyId] = c;
                continue;
            }
            let l = layer;
            if (layer.clipTo?.some(id => layerMap.has(id))) {
                l = { ...l, clipTo: [...layer.clipTo, ...layer.clipTo.filter(id => layerMap.has(id)).map(id => layerMap.get(id)!)] };
            }
            if (layer.poseBoxes?.[poseId]) {
                l = { ...l, poseBoxes: { ...l.poseBoxes, [newId]: { ...layer.poseBoxes[poseId] } } };
            }
            if (Object.values(l.assets).some(a => a.poseArt?.[poseId] || a.poseBoxes?.[poseId])) {
                const newAssets: Record<VNID, VNLayerAsset> = {};
                for (const [assetId, asset] of Object.entries(l.assets)) {
                    let a = asset;
                    if (asset.poseArt?.[poseId]) {
                        a = { ...a, poseArt: { ...a.poseArt, [newId]: { ...asset.poseArt[poseId] } } };
                    }
                    if (asset.poseBoxes?.[poseId]) {
                        a = { ...a, poseBoxes: { ...a.poseBoxes, [newId]: { ...asset.poseBoxes[poseId] } } };
                    }
                    newAssets[assetId] = a;
                }
                l = { ...l, assets: newAssets };
            }
            newLayers[layerId] = l;
        }
        let expressions = character.expressions;
        let animations = character.animations;
        if (layerMap.size || Object.values(character.expressions).some(e => e.poseId === poseId) || Object.values(character.animations ?? {}).some(a => a.poseId === poseId)) {
            expressions = { ...character.expressions };
            for (const [id, e] of Object.entries(character.expressions)) {
                const config = e.layerConfiguration || {};
                if (e.poseId === poseId) {
                    const newExprId = `expr-${generateId()}`;
                    expressions[newExprId] = { ...e, id: newExprId, poseId: newId, layerConfiguration: Object.fromEntries(Object.entries(config).map(([lid, v]) => [layerMap.get(lid) ?? lid, v])) };
                } else if (Object.keys(config).some(lid => layerMap.has(lid))) {
                    const extra = Object.fromEntries(Object.entries(config).filter(([lid]) => layerMap.has(lid)).map(([lid, v]) => [layerMap.get(lid)!, v]));
                    expressions[id] = { ...e, layerConfiguration: { ...config, ...extra } };
                }
            }
            if (character.animations) {
                const next: Record<VNID, VNCharacterAnimation> = { ...character.animations };
                for (const [id, a] of Object.entries(character.animations)) {
                    if (a.poseId === poseId) {
                        const newAnimId = `anim-${generateId()}`;
                        const c: VNCharacterAnimation = JSON.parse(JSON.stringify(a));
                        c.id = newAnimId; c.poseId = newId;
                        c.tracks = (c.tracks || []).map(t => ({ ...t, layerId: layerMap.get(t.layerId) ?? t.layerId }));
                        next[newAnimId] = c;
                    } else if (a.tracks?.some(t => layerMap.has(t.layerId))) {
                        const added = a.tracks.filter(t => layerMap.has(t.layerId)).map(t => ({ ...JSON.parse(JSON.stringify(t)), layerId: layerMap.get(t.layerId)! }));
                        next[id] = { ...a, tracks: [...a.tracks, ...added] };
                    }
                }
                animations = next;
            }
        }
        return {
            ...state,
            characters: {
                ...state.characters,
                [characterId]: { ...character, layers: newLayers, expressions, ...(animations ? { animations } : {}), poses: { ...character.poses, [newId]: copy } },
            },
        };
    }

    case 'SET_LAYER_FOLDER': {
        const { characterId, layerIds } = action.payload, folder = folderName(action.payload.folder);
        const character = state.characters[characterId];
        const ids = new Set((layerIds ?? []).filter(id => character?.layers[id]));
        if (!character || !ids.size) return state;
        const layers: Record<VNID, VNCharacterLayer> = {};
        for (const [id, layer] of Object.entries(character.layers)) {
            if (!ids.has(id)) { layers[id] = layer; continue; }
            const { folder: _old, ...rest } = layer;
            layers[id] = folder ? { ...rest, folder } : rest;
        }
        if (!folder) return { ...state, characters: { ...state.characters, [characterId]: { ...character, layers } } };
        const members = new Set(Object.values(layers).filter(l => l.folder === folder).map(l => l.id));
        const ordered = Object.fromEntries(groupedOrder(Object.keys(layers), members).map(id => [id, layers[id]]));
        const poses = character.poses && Object.fromEntries(Object.entries(character.poses).map(([pid, pose]) =>
            [pid, pose.layerOrder?.length ? { ...pose, layerOrder: groupedOrder(pose.layerOrder, members) } : pose]));
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, layers: ordered, ...(poses ? { poses } : {}) } } };
    }

    case 'RENAME_LAYER_FOLDER': {
        const { characterId, from } = action.payload, to = folderName(action.payload.to);
        const character = state.characters[characterId];
        if (!character || !Object.values(character.layers).some(l => l.folder === from)) return state;
        const layers = Object.fromEntries(Object.entries(character.layers).map(([id, l]) => {
            if (l.folder !== from) return [id, l];
            const { folder: _old, ...rest } = l;
            return [id, to ? { ...rest, folder: to } : rest];
        }));
        return { ...state, characters: { ...state.characters, [characterId]: { ...character, layers } } };
    }

    case 'SET_CHARACTER_FOLDER': {
        const folder = folderName(action.payload.folder), ids = new Set(action.payload.characterIds ?? []);
        let changed = false;
        const characters = Object.fromEntries(Object.entries(state.characters).map(([id, c]) => {
            if (!ids.has(id) || (c.folder ?? null) === folder) return [id, c];
            changed = true;
            const { folder: _old, ...rest } = c;
            return [id, folder ? { ...rest, folder } : rest];
        }));
        return changed ? { ...state, characters } : state;
    }

    case 'RENAME_CHARACTER_FOLDER': {
        const { from } = action.payload, to = folderName(action.payload.to);
        if (!Object.values(state.characters).some(c => c.folder === from)) return state;
        const characters = Object.fromEntries(Object.entries(state.characters).map(([id, c]) => {
            if (c.folder !== from) return [id, c];
            const { folder: _old, ...rest } = c;
            return [id, to ? { ...rest, folder: to } : rest];
        }));
        return { ...state, characters };
    }

    case 'CONVERT_BASE_SPRITE': {
        const character = state.characters[action.payload.characterId];
        if (!character) return state;
        const next = convertBaseSprite(character, action.payload.name);
        return next === character ? state : { ...state, characters: { ...state.characters, [character.id]: next } };
    }

    case 'REORDER_CHARACTERS': {
        const { characterIds } = action.payload;
        const newCharacters: Record<VNID, VNCharacter> = {};
        characterIds.forEach(id => {
            if (state.characters[id]) newCharacters[id] = state.characters[id];
        });
        for (const id in state.characters) {
            if (!newCharacters[id]) newCharacters[id] = state.characters[id];
        }
        return { ...state, characters: newCharacters };
    }

    default:
      return state;
  }
};
