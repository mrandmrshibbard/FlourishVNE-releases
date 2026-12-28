import { VNID } from '../../types';
import { VNCharacter, VNCharacterAnimation, VNAnimationTrack } from '../../features/character/types';
import { poseKey, ownedByPose } from '../../features/character/poseVersions';

export type AnimLaneKind = 'frames' | 'rot' | 'scl' | 'fade' | 'mov' | 'motion';

type FrameKey = { atMs: number; assetId: VNID | null; dx?: number; dy?: number };
type MoveLikeKey = { atMs: number; dx: number; dy: number };

export interface AnimClipboardAnimation {
    kind: 'animation';
    sourceCharacterId: VNID;
    anim: VNCharacterAnimation;
    layerNames: Record<VNID, string>;
    assetNames: Record<VNID, Record<VNID, string>>;
    refNames?: SelfRefNames;
}

const SELF_REF_KEYS = ['animationId', 'poseId', 'expressionId', 'layerId'] as const;
type SelfRefKey = typeof SELF_REF_KEYS[number];
export type SelfRefNames = Partial<Record<SelfRefKey, Record<VNID, string>>>;

function actionsOn(node: unknown, characterId: VNID, out: Array<Record<string, any>> = [], depth = 0): Array<Record<string, any>> {
    if (depth > 64 || !node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const n of node) actionsOn(n, characterId, out, depth + 1); return out; }
    const o = node as Record<string, any>;
    if (o.characterId === characterId && o.characterSource !== 'player') out.push(o);
    for (const v of Object.values(o)) if (v && typeof v === 'object') actionsOn(v, characterId, out, depth + 1);
    return out;
}

export interface AnimClipboardLane {
    kind: 'lane';
    lane: AnimLaneKind;
    sourceCharacterId: VNID;
    sourceLayerId?: VNID;
    sourceLayerName: string;
    keys: Array<{ atMs: number } & Record<string, unknown>>;
    assetNames?: Record<VNID, string>;
}

export interface AnimClipboardAnimations {
    kind: 'animations';
    sourceCharacterId: VNID;
    items: AnimClipboardAnimation[];
}

export type AnimClipboardEntry = AnimClipboardAnimation | AnimClipboardAnimations | AnimClipboardLane;

let clipboard: AnimClipboardEntry | null = null;
export const setAnimClipboard = (entry: AnimClipboardEntry | null): void => { clipboard = entry; };
export const getAnimClipboard = (): AnimClipboardEntry | null => clipboard;

const deep = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const norm = (s: string): string => s.trim().toLowerCase();

export const lanesCompatible = (a: AnimLaneKind, b: AnimLaneKind): boolean =>
    a === b || (['mov', 'motion'].includes(a) && ['mov', 'motion'].includes(b));

export function copyAnimationsToClipboard(character: VNCharacter, anims: VNCharacterAnimation[]): AnimClipboardAnimations {
    return { kind: 'animations', sourceCharacterId: character.id, items: anims.map(a => copyAnimationToClipboard(character, a)) };
}

export function copyAnimationToClipboard(character: VNCharacter, anim: VNCharacterAnimation): AnimClipboardAnimation {
    const layerNames: Record<VNID, string> = {};
    const assetNames: Record<VNID, Record<VNID, string>> = {};
    for (const track of anim.tracks || []) {
        if (!track?.layerId) continue;
        const layer = character.layers?.[track.layerId];
        if (!layer) continue;
        layerNames[track.layerId] = layer.name;
        for (const key of track.keys || []) {
            if (!key?.assetId) continue;
            const asset = layer.assets?.[key.assetId];
            if (!asset) continue;
            (assetNames[track.layerId] ??= {})[key.assetId] = asset.name;
        }
    }
    const refNames: SelfRefNames = {};
    const pools: Record<SelfRefKey, Record<string, { name?: string }> | undefined> = { animationId: character.animations, poseId: character.poses, expressionId: character.expressions, layerId: character.layers };
    for (const action of actionsOn(anim.clickActions, character.id)) for (const k of SELF_REF_KEYS) {
        const id = action[k], name = typeof id === 'string' ? pools[k]?.[id]?.name : undefined;
        if (name !== undefined) (refNames[k] ??= {})[id] = name;
    }
    return { kind: 'animation', sourceCharacterId: character.id, anim: deep(anim), layerNames, assetNames, refNames };
}

export function copyLaneToClipboard(
    character: VNCharacter,
    lane: AnimLaneKind,
    keys: Array<{ atMs: number } & Record<string, unknown>>,
    layerId?: VNID,
): AnimClipboardLane {
    const layer = layerId ? character.layers?.[layerId] : undefined;
    const assetNames: Record<VNID, string> = {};
    if (lane === 'frames' && layer) {
        for (const key of keys as FrameKey[]) {
            if (!key?.assetId) continue;
            const asset = layer.assets?.[key.assetId];
            if (asset) assetNames[key.assetId] = asset.name;
        }
    }
    return {
        kind: 'lane', lane,
        sourceCharacterId: character.id,
        sourceLayerId: layerId,
        sourceLayerName: layer?.name ?? '',
        keys: deep(keys),
        ...(lane === 'frames' ? { assetNames } : {}),
    };
}

export function remapAnimationForCharacter(
    entry: AnimClipboardAnimation,
    target: VNCharacter,
    newId: VNID,
    poseId?: VNID | null,
    pastedIds?: Map<VNID, VNID>,
): { animation: VNCharacterAnimation; matchedTracks: number; totalTracks: number; repointedActions: number; keptActions: number } {
    const anim = deep(entry.anim);
    anim.id = newId;
    const withLayer = (anim.tracks || []).filter(tr => tr?.layerId);
    const sameCharacter = target.id === entry.sourceCharacterId;
    const key = poseKey(target, poseId);
    const inPose = Object.values(target.layers || {}).filter(l => ownedByPose(l.poseId, key));
    const shown = new Set(inPose.map(l => l.id));
    const layerByName = new Map<string, { id: VNID; assets: Record<VNID, unknown>; assetsByName: Map<string, VNID> }>();
    for (const layer of [...inPose.filter(l => l.poseId === key), ...inPose.filter(l => l.poseId !== key)]) {
        if (layerByName.has(norm(layer.name))) continue;
        const assetsByName = new Map<string, VNID>();
        for (const asset of Object.values(layer.assets || {})) assetsByName.set(norm(asset.name), asset.id);
        layerByName.set(norm(layer.name), { id: layer.id, assets: layer.assets || {}, assetsByName });
    }
    let matched = 0;
    anim.tracks = (anim.tracks || []).map((track: VNAnimationTrack) => {
        if (!track?.layerId) return track;
        if (sameCharacter && shown.has(track.layerId)) { matched++; return track; }
        const srcName = entry.layerNames[track.layerId];
        const hit = srcName !== undefined ? layerByName.get(norm(srcName)) : undefined;
        if (!hit) {
            return { ...track, layerId: '' as VNID, keys: (track.keys || []).map(k => ({ ...k, assetId: null })) };
        }
        matched++;
        const srcAssets = entry.assetNames[track.layerId] || {};
        return {
            ...track,
            layerId: hit.id,
            keys: (track.keys || []).map(k => {
                if (!k?.assetId) return k;
                if (sameCharacter && hit.assets[k.assetId]) return k;
                const name = srcAssets[k.assetId];
                const id = name !== undefined ? hit.assetsByName.get(norm(name)) : undefined;
                return { ...k, assetId: id ?? null };
            }),
        };
    });
    let repointedActions = 0, keptActions = 0;
    if (!sameCharacter) {
        const byName = (items: Record<string, { id: VNID; name?: string; poseId?: string }> | undefined, name: string | undefined): VNID | undefined => {
            if (name === undefined) return undefined;
            const all = Object.values(items ?? {}).filter(x => norm(x.name ?? '') === norm(name));
            return (all.find(x => x.poseId === key) ?? all.find(x => !x.poseId) ?? all[0])?.id;
        };
        for (const action of actionsOn(anim.clickActions, entry.sourceCharacterId)) {
            const picks: Record<string, VNID> = {};
            let found = true;
            for (const k of SELF_REF_KEYS) {
                const id = action[k];
                if (typeof id !== 'string' || !id || (k === 'poseId' && id === 'default')) continue;
                const name = entry.refNames?.[k]?.[id];
                const hit = k === 'animationId' ? (id === entry.anim.id ? newId : pastedIds?.get(id) ?? byName(target.animations as any, name))
                    : k === 'poseId' ? byName(target.poses as any, name)
                    : k === 'expressionId' ? byName(target.expressions as any, name)
                    : name !== undefined ? layerByName.get(norm(name))?.id : undefined;
                if (!hit) { found = false; break; }
                picks[k] = hit;
            }
            if (!found) { keptActions++; continue; }
            Object.assign(action, picks, { characterId: target.id });
            repointedActions++;
        }
    }
    return { animation: anim, matchedTracks: matched, totalTracks: withLayer.length, repointedActions, keptActions };
}

export function remapLaneKeysForLayer(
    entry: AnimClipboardLane,
    target: VNCharacter,
    targetLayerId?: VNID,
): Array<{ atMs: number } & Record<string, unknown>> {
    const keys = deep(entry.keys);
    if (entry.lane !== 'frames') return keys;
    if (target.id === entry.sourceCharacterId && targetLayerId && targetLayerId === entry.sourceLayerId) return keys;
    const layer = targetLayerId ? target.layers?.[targetLayerId] : undefined;
    const assetsByName = new Map<string, VNID>();
    for (const asset of Object.values(layer?.assets || {})) assetsByName.set(norm(asset.name), asset.id);
    return (keys as FrameKey[]).map(k => {
        if (!k?.assetId) return k;
        const name = entry.assetNames?.[k.assetId];
        const id = name !== undefined ? assetsByName.get(norm(name)) : undefined;
        return { ...k, assetId: id ?? null };
    }) as Array<{ atMs: number } & Record<string, unknown>>;
}

export const keysPastDuration = (keys: Array<{ atMs: number }>, durationMs: number): boolean =>
    keys.some(k => k.atMs > durationMs);

export type { MoveLikeKey };
