import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNCharacter, VNCharacterExpression, VNCharacterLayer } from '../character/types';
import { firstExpressionId, layerInPose } from '../character/poseVersions';

export interface DressUpPart {
    layer: VNCharacterLayer;
    pieces: number;
    changedBy: string[];
    otherPose?: string;
    suggested: boolean;
}

export function expressionsChanging(character: Pick<VNCharacter, 'expressions' | 'poses' | 'startPoseId'>, layer: Pick<VNCharacterLayer, 'id' | 'poseId'>): string[] {
    const all = Object.values(character.expressions ?? {}).filter(e =>
        Object.values(e.layerConfiguration ?? {}).some(Boolean)
        && Object.prototype.hasOwnProperty.call(e.layerConfiguration, layer.id)
        && !(e.poseId && layer.poseId && e.poseId !== layer.poseId));
    const start = all.find(e => e.id === firstExpressionId(character)) ?? all[0];
    if (!start) return [];
    const pick = (e: VNCharacterExpression) => e.layerConfiguration[layer.id] ?? null;
    const usual = pick(start), filledIn = all.filter(pick).length >= 2;
    return [...new Set(all.filter(e => pick(e) !== usual && (pick(e) || filledIn)).map(e => e.name))];
}

export function dressUpPartsOf(character: VNCharacter | null | undefined): DressUpPart[] {
    if (!character) return [];
    return (Object.values(character.layers ?? {}) as VNCharacterLayer[]).map(layer => {
        const pieces = Object.keys(layer.assets ?? {}).length, changedBy = expressionsChanging(character, layer);
        const here = layerInPose(character, layer, character.startPoseId);
        return {
            layer, pieces, changedBy,
            ...(here ? {} : { otherPose: layer.poseId }),
            suggested: !layer.isBase && pieces >= 2 && !changedBy.length && here,
        };
    });
}

export const suggestedDressUpLayers = (character: VNCharacter | null | undefined): VNCharacterLayer[] =>
    dressUpPartsOf(character).filter(p => p.suggested).map(p => p.layer);

export function startingPick(character: Pick<VNCharacter, 'expressions' | 'poses' | 'startPoseId'> | null | undefined, layer: Pick<VNCharacterLayer, 'id' | 'assets'>): VNID | '' {
    const pick = character?.expressions?.[firstExpressionId(character)]?.layerConfiguration?.[layer.id];
    return pick && layer.assets[pick] ? pick : (Object.keys(layer.assets)[0] as VNID) || '';
}

export const storyLook = (character: Pick<VNCharacter, 'expressions' | 'poses' | 'startPoseId'>): { poseId?: VNID; expressionId?: VNID } =>
    character.startPoseId && character.poses?.[character.startPoseId]
        ? { poseId: character.startPoseId, expressionId: firstExpressionId(character) || undefined } : { poseId: undefined, expressionId: undefined };

export const playerPicksLayer = (project: Pick<VNProject, 'variables'>, layer: Pick<VNCharacterLayer, 'outfitVariableId'>): boolean =>
    !!layer.outfitVariableId && project.variables?.[layer.outfitVariableId]?.type === 'string';

export const partsExpressionsCannotChange = (project: Pick<VNProject, 'variables'>, character: VNCharacter | null | undefined): DressUpPart[] =>
    dressUpPartsOf(character).filter(p => p.changedBy.length > 0 && playerPicksLayer(project, p.layer));
