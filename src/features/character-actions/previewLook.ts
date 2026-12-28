import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { UICharacterPreviewElement } from '../ui/types';
import type { VNCharacter, VNCharacterExpression, VNCharacterLayer } from '../character/types';
import { resolvePlayerCharacterId } from '../../utils/playerCharacter';
import { resolvePoseId } from '../character/poseArt';
import { layerOrderForPose, poseHiddenLayerIds } from '../character/layout';
import { expressionForPose, firstExpressionId } from '../character/poseVersions';
import { matchingExpression } from '../character/playerExpression';
import { unmentionedPick } from '../character/baseLayer';
import { poseFallbackExpression } from './poseExpressionFallback';

type Values = Record<string, string | number | boolean>;
type Picks = Record<VNID, VNID | null>;

export interface CharacterPreviewLook {
    character: VNCharacter;
    poseId: VNID | undefined;
    layers: VNCharacterLayer[];
    picks: Picks;
}

export const startingValues = (project: Pick<VNProject, 'variables'>): Values =>
    Object.fromEntries(Object.values(project.variables ?? {}).map(v => [v.id, v.defaultValue]));

export function characterPreviewLook(
    el: UICharacterPreviewElement, project: VNProject, values: Values, options: { onCanvas?: boolean } = {},
): CharacterPreviewLook | null {
    const forPlayer = el.characterSource === 'player';
    const characterId = forPlayer ? resolvePlayerCharacterId(project, values) || el.characterId : el.characterId;
    const character = characterId ? project.characters[characterId] : undefined;
    if (!character) return null;

    const poseId = resolvePoseId(character, el.poseId || character.startPoseId);
    const hidden = poseHiddenLayerIds(character, poseId);
    const layers = layerOrderForPose(character, poseId).filter(layer => !hidden.has(layer.id));

    const wanted = matchingExpression(project, el, character)?.id ?? (el.expressionId || forPlayer ? firstExpressionId(character) : null);
    const expression = expressionForPose(character, wanted, poseId);

    const picksWith = (expr: VNCharacterExpression | undefined): Picks => {
        const picks: Picks = {};
        for (const layer of layers) {
            const variableId = variableFor(layer), value = variableId ? String(values[variableId] || '') : '';
            if (variableId && (value || !options.onCanvas)) picks[layer.id] = value || null;
            else if (expr && Object.prototype.hasOwnProperty.call(expr.layerConfiguration ?? {}, layer.id)) picks[layer.id] = expr.layerConfiguration[layer.id] ?? null;
            else picks[layer.id] = unmentionedPick(layer);
        }
        return picks;
    };
    const variableFor = (layer: VNCharacterLayer): VNID | undefined => {
        const tied = el.layerVariableMap?.[layer.id] ?? layer.outfitVariableId;
        if (tied || !forPlayer || layer.outfitVariableId === null) return tied || undefined;
        return Object.values(project.variables).filter(v => v.type === 'string' && String(values[v.id] || '') in layer.assets).pop()?.id;
    };

    const picks = picksWith(expression);
    const fallback = expression && poseFallbackExpression(character, poseId, expression, picks, picksWith);
    return { character, poseId, layers, picks: fallback?.picks ?? picks };
}
