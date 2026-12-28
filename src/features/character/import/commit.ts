import { VNID } from '../../../types';
import { isPixelArt } from '../../pixel-art/pixelArt';
import { VNProject } from '../../../types/project';
import { VNCharacter, VNCharacterLayer, VNCharacterExpression, VNLayerAsset } from '../types';
import { ingestUpload, deleteAsset, refToRelPath } from '../../../utils/assetStore';
import { ImportPlan, ImportedLayer } from './types';
import { rasterizeLayers } from './raster';
import { partLayerName } from './nameGrouping';
import { poseKey, ownedByPose, expressionsInPose, DEFAULT_POSE_OWNER } from '../poseVersions';

const gid = () => Math.random().toString(36).substring(2, 9);

export interface CommitResult {
    layers: Record<VNID, VNCharacterLayer>;
    expressions: Record<VNID, VNCharacterExpression>;
    layerCount: number;
    assetCount: number;
    expressionCount: number;
    assetIdByKey: Record<string, VNID>;
    layerIdByName: Record<string, VNID>;
}

export interface CommitOptions {
    signal?: AbortSignal;
    onProgress?: (done: number, total: number, name: string) => void;
    poseId?: VNID | null;
}

export async function runSpriteImport(
    project: VNProject,
    character: VNCharacter,
    plan: ImportPlan,
    opts: CommitOptions = {},
): Promise<CommitResult> {
    const written: string[] = [];
    const assetByKey = new Map<string, { id: VNID; asset: VNLayerAsset }>();

    const included: ImportedLayer[] = [];
    const layerOfKey = new Map<string, string>();
    for (const pl of plan.layers) {
        for (const v of pl.variants) {
            if (!v.include) continue;
            const src = plan.doc.layers.find(l => l.key === v.key);
            if (src) { included.push(src); layerOfKey.set(v.key, pl.name); }
        }
    }

    try {
        await rasterizeLayers(plan.doc, included, {
            resizeTo: plan.resizeTo,
            crisp: isPixelArt(project),
            signal: opts.signal,
            onProgress: opts.onProgress,
        }, async (layer, file) => {
            const id = `asset-${gid()}` as VNID;
            const url = await ingestUpload(project.id, 'characters', id, file);
            const rel = refToRelPath(url);
            if (rel) written.push(rel);

            const planned = plan.layers.find(l => l.name === layerOfKey.get(layer.key));
            const variant = planned?.variants.find(v => v.key === layer.key);
            assetByKey.set(layer.key, {
                id,
                asset: { id, name: variant?.name || layer.name, imageUrl: url },
            });
        });
    } catch (err) {
        await Promise.allSettled(written.map(rel => deleteAsset(project.id, rel)));
        throw err;
    }

    const existing = character.layers ?? {};
    const layers: Record<VNID, VNCharacterLayer> = {};
    const layerIdByName = new Map<string, VNID>();
    const partPicks = new Map<VNID, VNID>();
    const poseOwner = poseKey(character, opts.poseId);
    const intoPose = poseOwner !== DEFAULT_POSE_OWNER ? poseOwner : null;
    const inPose = (l: VNCharacterLayer | undefined) => !!l && ownedByPose(l.poseId, poseOwner);

    for (const [id, l] of Object.entries(existing)) layers[id] = { ...l, assets: { ...l.assets } };
    const shownLayers = Object.values(existing).filter(inPose);
    for (const l of [...shownLayers.filter(l => l.poseId !== poseOwner), ...shownLayers.filter(l => l.poseId === poseOwner)]) {
        layerIdByName.set(l.name.trim().toLowerCase(), l.id as VNID);
    }

    const layerFor = (name: string): VNID => {
        const nameKey = name.trim().toLowerCase();
        let id = layerIdByName.get(nameKey);
        if (!id) {
            id = `layer-${gid()}` as VNID;
            layers[id] = { id, name, assets: {}, ...(intoPose ? { poseId: intoPose } : {}) };
            layerIdByName.set(nameKey, id);
        }
        return id;
    };
    const touched = new Set<VNID>();
    const place = (layerId: VNID, id: VNID, asset: VNLayerAsset) => {
        touched.add(layerId);
        if (intoPose && !layers[layerId].poseId) {
            const { imageUrl, ...rest } = asset;
            layers[layerId].assets[id] = { ...rest, poseArt: { [intoPose]: { imageUrl } } };
        } else {
            layers[layerId].assets[id] = asset;
        }
    };

    for (const pl of plan.layers) {
        const includedVariants = pl.variants.filter(v => v.include && assetByKey.has(v.key));
        if (!includedVariants.length) continue;

        if (pl.mode === 'parts') {
            for (const v of includedVariants) {
                const { id, asset } = assetByKey.get(v.key)!;
                const lid = layerFor(pl.variants.length === 1 ? pl.name : partLayerName(pl.name, v.name));
                place(lid, id, asset);
                partPicks.set(lid, id);
            }
            continue;
        }

        const layerId = layerFor(pl.name);
        for (const v of includedVariants) {
            const { id, asset } = assetByKey.get(v.key)!;
            place(layerId, id, asset);
        }
    }

    const expressions: Record<VNID, VNCharacterExpression> = {};
    for (const [id, e] of Object.entries(character.expressions ?? {})) {
        expressions[id] = { ...e, layerConfiguration: { ...e.layerConfiguration } };
    }

    const defaultAssetOf = (layerId: VNID): VNID | null => {
        const ids = Object.keys(layers[layerId]?.assets ?? {});
        return (ids[0] as VNID) ?? null;
    };

    if (plan.addLayersToExistingExpressions) {
        const newLayerIds = Object.keys(layers).filter(id => !(id in existing)) as VNID[];
        for (const e of Object.values(expressions)) {
            if (intoPose && !ownedByPose(e.poseId, intoPose)) continue;
            for (const lid of newLayerIds) {
                if (e.layerConfiguration[lid] === undefined) e.layerConfiguration[lid] = defaultAssetOf(lid);
            }
        }
    }

    const poseLayerIds = (Object.keys(layers) as VNID[]).filter(id => inPose(layers[id]));
    const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

    const currentLook = (): Record<VNID, VNID | null> => {
        const here = expressionsInPose({ poses: character.poses, expressions }, poseOwner);
        const look = here.find(e => sameName(e.name, 'Default')) ?? here[0];
        if (look) return { ...look.layerConfiguration };
        return Object.fromEntries(poseLayerIds.filter(lid => lid in existing).map(lid => [lid, defaultAssetOf(lid)]));
    };

    const layerNow = new Map(plan.layers.map(l => [l.plannedName ?? l.name, l.name]));
    for (const pe of plan.expressions) {
        if (!pe.include) continue;
        const named = Object.values(expressions).filter(e => sameName(e.name, pe.name));
        const hit = intoPose ? named.find(e => e.poseId === intoPose)
            : named.find(e => e.poseId === DEFAULT_POSE_OWNER) ?? named.find(e => !e.poseId);
        const shared = intoPose && !hit ? named.find(e => !e.poseId) : undefined;
        const config: Record<VNID, VNID | null> = hit ? { ...hit.layerConfiguration }
            : shared ? { ...currentLook(), ...shared.layerConfiguration } : currentLook();

        for (const [layerName, importKey] of Object.entries(pe.selection)) {
            const lid = layerIdByName.get((layerNow.get(layerName) ?? layerName).trim().toLowerCase());
            const made = importKey ? assetByKey.get(importKey) : undefined;
            if (!lid || !made || !layers[lid].assets[made.id]) continue;
            const had = existing[lid]?.assets ?? {}, shown = config[lid];
            if (pe.guesses?.includes(layerName) && Object.keys(had).length
                && !(shown && had[shown] && sameName(had[shown].name, made.asset.name))) continue;
            config[lid] = made.id;
        }
        for (const [lid, assetId] of partPicks) config[lid] = assetId;

        for (const lid of poseLayerIds) {
            if (!(lid in existing) ? config[lid] == null : !hit && layers[lid].isBase && !(lid in config)) config[lid] = defaultAssetOf(lid);
        }

        if (hit) {
            hit.layerConfiguration = config;
        } else {
            const id = `expr-${gid()}` as VNID;
            expressions[id] = { id, name: pe.name, ...(intoPose ? { poseId: intoPose } : {}), layerConfiguration: config };
        }
    }

    return {
        layers,
        expressions,
        layerCount: touched.size,
        assetCount: assetByKey.size,
        expressionCount: Object.keys(expressions).length,
        assetIdByKey: Object.fromEntries([...assetByKey.entries()].map(([k, v]) => [k, v.id])),
        layerIdByName: Object.fromEntries(layerIdByName),
    };
}
