import { layerInPose } from './poseVersions';
import type React from 'react';
import { VNID } from '../../types';
import { VNCharacter, VNCharacterLayer, VNLayerAsset, VNLayerBox } from './types';

const EPS = 0.005;

const near = (a: number, b: number): boolean => Math.abs(a - b) < EPS;

export function isFullBox(box: VNLayerBox): boolean {
    return near(box.x, 0) && near(box.y, 0) && near(box.width, 100) && near(box.height, 100)
        && !box.rotation && !box.flipH;
}

export function normalizeLayerBox(box?: VNLayerBox | null): VNLayerBox | undefined {
    if (!box) return undefined;
    if (isFullBox(box)) return undefined;
    const out: VNLayerBox = { x: box.x, y: box.y, width: box.width, height: box.height };
    if (box.rotation) out.rotation = box.rotation;
    if (box.flipH) out.flipH = true;
    return out;
}

export function resolveBoxChain(
    assetPoseBox?: VNLayerBox | null,
    assetBox?: VNLayerBox | null,
    layerPoseBox?: VNLayerBox | null,
    layerBox?: VNLayerBox | null,
): VNLayerBox | undefined {
    return assetPoseBox || assetBox || layerPoseBox || layerBox || undefined;
}

export function resolveLayerBox(
    layer: VNCharacterLayer,
    asset?: VNLayerAsset | null,
    poseId?: VNID | null
): VNLayerBox | undefined {
    return resolveBoxChain(
        poseId ? asset?.poseBoxes?.[poseId] : undefined,
        asset?.box,
        poseId ? layer.poseBoxes?.[poseId] : undefined,
        layer.box,
    );
}

export function layerOrderForPose(
    char: Pick<VNCharacter, 'layers' | 'poses'>,
    poseId?: VNID | null
): VNCharacterLayer[] {
    const base = Object.values(char.layers || {});
    const order = poseId ? char.poses?.[poseId]?.layerOrder : undefined;
    if (!order || order.length === 0) return base;
    const byId = char.layers || {};
    const listed = order.map(id => byId[id]).filter((l): l is VNCharacterLayer => !!l);
    const listedIds = new Set(order);
    const appended = base.filter(l => !listedIds.has(l.id));
    return [...listed, ...appended];
}

export function poseHiddenLayerIds(
    char: Pick<VNCharacter, 'poses'> & Partial<Pick<VNCharacter, 'layers'>>,
    poseId?: VNID | null
): ReadonlySet<VNID> {
    const hidden = new Set(poseId ? char.poses?.[poseId]?.hiddenLayers || [] : []);
    for (const layer of Object.values(char.layers ?? {})) if (!layerInPose(char, layer, poseId)) hidden.add(layer.id);
    return hidden;
}

export function layerBoxStyle(box?: VNLayerBox | null): React.CSSProperties {
    if (!box) return {};
    const style: React.CSSProperties = {
        left: `${box.x}%`,
        top: `${box.y}%`,
        width: `${box.width}%`,
        height: `${box.height}%`,
    };
    const transform = layerBoxTransform(box);
    if (transform) style.transform = transform;
    return style;
}

export function layerBoxTransform(box?: VNLayerBox | null): string {
    if (!box) return '';
    const parts: string[] = [];
    if (box.rotation) parts.push(`rotate(${box.rotation}deg)`);
    if (box.flipH) parts.push('scaleX(-1)');
    return parts.join(' ');
}
