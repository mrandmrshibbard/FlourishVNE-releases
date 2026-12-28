import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNCharacter, VNCharacterExpression, VNCharacterLayer, VNCharacterPose, VNLayerAsset, VNPoseArt } from './types';
import { CLIP_BASE } from './clipping';

export const HIDE_BASE_KEY = CLIP_BASE;

const BASE_FIELDS = ['baseImageUrl', 'baseVideoUrl', 'isBaseVideo', 'baseVideoLoop', 'baseVideoTrimStart', 'baseVideoTrimEnd'] as const;
type BaseFields = Partial<Record<typeof BASE_FIELDS[number], unknown>>;

const hasArt = (o: BaseFields | null | undefined) => !!(o && (o.baseImageUrl || o.baseVideoUrl));

export function hasBaseSprite(character: Partial<VNCharacter> | null | undefined): boolean {
    if (!character || typeof character !== 'object') return false;
    return hasArt(character as BaseFields) || Object.values(character.poses ?? {}).some(p => hasArt(p as BaseFields));
}

function artOf(o: BaseFields): VNPoseArt {
    const art: VNPoseArt = {};
    if (o.baseImageUrl) art.imageUrl = o.baseImageUrl as string;
    if (o.baseVideoUrl) art.videoUrl = o.baseVideoUrl as string;
    if (o.isBaseVideo) art.isVideo = true;
    if (o.baseVideoLoop) art.loop = true;
    if (typeof o.baseVideoTrimStart === 'number') art.trimStart = o.baseVideoTrimStart;
    if (typeof o.baseVideoTrimEnd === 'number') art.trimEnd = o.baseVideoTrimEnd;
    return art;
}

const withoutBaseFields = <T extends object>(o: T): T => {
    if (!BASE_FIELDS.some(k => k in o)) return o;
    const copy: any = { ...o };
    for (const k of BASE_FIELDS) delete copy[k];
    return copy;
};

const freeId = (wanted: string, taken: Record<string, unknown> | undefined) => {
    if (!taken?.[wanted]) return wanted;
    let n = 2;
    while (taken[`${wanted}-${n}`]) n++;
    return `${wanted}-${n}`;
};

export function convertBaseSprite(character: VNCharacter, name: string): VNCharacter {
    if (!hasBaseSprite(character)) return character;
    const layerId = freeId(`layer-base-${character.id}`, character.layers) as VNID;
    const assetId = `asset-base-${character.id}` as VNID;
    const piece: VNLayerAsset = { id: assetId, name, ...artOf(character as BaseFields) };
    const poseArt: Record<VNID, VNPoseArt> = {};
    for (const [poseId, pose] of Object.entries(character.poses ?? {})) if (hasArt(pose as BaseFields)) poseArt[poseId] = artOf(pose as BaseFields);
    if (Object.keys(poseArt).length) piece.poseArt = poseArt;
    const baseLayer: VNCharacterLayer = { id: layerId, name, isBase: true, assets: { [assetId]: piece } };

    const layers: Record<VNID, VNCharacterLayer> = { [layerId]: baseLayer };
    for (const [id, layer] of Object.entries(character.layers ?? {})) {
        layers[id] = layer?.clipTo?.includes(CLIP_BASE) ? { ...layer, clipTo: layer.clipTo.map(c => c === CLIP_BASE ? layerId : c) } : layer;
    }
    const expressions: Record<VNID, VNCharacterExpression> = {};
    for (const [id, expr] of Object.entries(character.expressions ?? {})) {
        expressions[id] = expr ? { ...expr, layerConfiguration: { [layerId]: assetId, ...(expr.layerConfiguration ?? {}) } } : expr;
    }
    let poses: Record<VNID, VNCharacterPose> | undefined;
    if (character.poses) {
        poses = {};
        for (const [id, pose] of Object.entries(character.poses)) {
            if (!pose) { poses[id] = pose; continue; }
            const p = withoutBaseFields(pose);
            poses[id] = p.layerOrder ? { ...p, layerOrder: [layerId, ...p.layerOrder.filter(l => l !== layerId)] } : p;
        }
    }
    const next: VNCharacter = { ...withoutBaseFields(character), layers, expressions };
    if (poses) next.poses = poses;
    return next;
}

let layerName = 'Base';
export const setBaseLayerName = (name: string | null | undefined) => { if (name) layerName = name; };
export const baseLayerName = () => layerName;

export function migrateBaseSprites(project: VNProject, name: string): VNProject {
    let characters: Record<VNID, VNCharacter> | null = null;
    for (const [id, c] of Object.entries(project.characters ?? {})) {
        if (!hasBaseSprite(c)) continue;
        (characters ??= { ...project.characters })[id] = convertBaseSprite(c, name);
    }
    return characters ? { ...project, characters } : project;
}

export const firstPieceId = (layer: Pick<VNCharacterLayer, 'assets'>): VNID | null => (Object.keys(layer.assets ?? {})[0] as VNID) ?? null;

export function layerPick(layer: Pick<VNCharacterLayer, 'id' | 'isBase' | 'assets'>, selections: Record<VNID, VNID | null>): VNID | null | undefined {
    if (Object.prototype.hasOwnProperty.call(selections, layer.id)) return selections[layer.id];
    if (layer.isBase && selections[HIDE_BASE_KEY] !== null) return firstPieceId(layer);
    return undefined;
}

export const unmentionedPick = (layer: Pick<VNCharacterLayer, 'isBase' | 'assets'>): VNID | null => layer.isBase ? firstPieceId(layer) : null;

export const dressUpLayers = <T extends Pick<VNCharacterLayer, 'isBase'>>(layers: T[]): T[] => layers.filter(l => !l?.isBase);

export function baseLayerOf(character: Pick<VNCharacter, 'layers'> | null | undefined): VNCharacterLayer | undefined {
    return Object.values(character?.layers ?? {}).find(l => l?.isBase);
}
