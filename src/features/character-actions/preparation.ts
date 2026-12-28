import type { VNProject } from '../../types/project';
import type { StageCharacterState } from '../../components/live-preview/types/gameState';
import type { RuntimeOwner } from '../player-controls/types';
import type { CharacterShowContent } from './contracts';
import type { EncounterSource, SpawnChance } from './chance';
import { EncounterChanceLedger } from './chance';
import { validOpenOwner, openOwnerKey } from '../player-controls/runtimeIdentity';
import { resolveCommandCharacterId } from '../../utils/playerCharacter';
import { prepareResolvedCharacterLook } from './prepareLook';
import { expressionToShow } from '../character/playerExpression';
import { characterEncounterIssue, characterPlacementIssue } from './validation';

type Variables = Record<string, string | number | boolean>;
type Target = Pick<CharacterShowContent, 'characterId' | 'characterSource'>;
export function resolveCharacterTarget(project: VNProject, target: Target, variables: Variables, previewFallback = false) {
    const resolved = resolveCommandCharacterId(target, project, variables);
    const characterId = resolved || (previewFallback ? target.characterId : null);
    if (!characterId || !Object.hasOwn(project.characters, characterId)) return undefined;
    return { characterId, previewFallback: !resolved };
}

export function preflightCharacterShow(input: {
    project: VNProject; content: CharacterShowContent; variables: Variables;
    scene?: RuntimeOwner; caller?: RuntimeOwner; conditionsMet: boolean;
    shown: Readonly<Record<string, unknown>>;
}): { ready: false; reason: 'conditions' | 'scene' | 'caller' | 'content' | 'character' | 'already-shown' | 'art' }
    | { ready: true; owner: RuntimeOwner & { kind: 'scene' }; characterId: string;
        prepared: Extract<ReturnType<typeof prepareCharacterShow>, { ok: true }> } {
    const { project, content, variables, scene, caller } = input;
    if (!input.conditionsMet) return { ready: false, reason: 'conditions' };
    if (!validOpenOwner(scene) || scene.kind !== 'scene') return { ready: false, reason: 'scene' };
    if (!validOpenOwner(caller) || caller.kind === 'scene' && openOwnerKey(caller) !== openOwnerKey(scene)) return { ready: false, reason: 'caller' };
    if (characterPlacementIssue(content) || content.encounter !== undefined && characterEncounterIssue(content.encounter)) return { ready: false, reason: 'content' };
    const target = resolveCharacterTarget(project, content, variables);
    if (!target) return { ready: false, reason: 'character' };
    if (content.encounter?.keepIfShown && Object.hasOwn(input.shown, target.characterId)) return { ready: false, reason: 'already-shown' };
    const prepared = prepareCharacterShow(project, content, variables, input.shown[target.characterId] as StageCharacterState | undefined);
    if (!prepared.ok) return { ready: false, reason: prepared.issue === 'art' ? 'art' : 'content' };
    return { ready: true, owner: { ...scene, kind: 'scene' }, characterId: target.characterId, prepared };
}

export function prepareCharacterShow(project: VNProject, content: CharacterShowContent, variables: Variables,
    existing?: Pick<StageCharacterState, 'layerVariableBindings' | 'layerSelections'>,
    options: { previewFallback?: boolean; resolveUrl?: (url: string) => string } = {}) {
    if (characterPlacementIssue(content) || content.encounter !== undefined && characterEncounterIssue(content.encounter)) return { ok: false as const, issue: 'content' as const };
    const target = resolveCharacterTarget(project, content, variables, options.previewFallback);
    if (!target) return { ok: false as const, issue: 'character' as const };
    const character = project.characters[target.characterId];
    const notices: Array<'preview-fallback' | 'expression-fallback' | 'pose-fallback'> = [];
    if (target.previewFallback) notices.push('preview-fallback');
    const expression = expressionToShow(project, content, character);
    if (content.expressionId && !character.expressions[content.expressionId]) notices.push('expression-fallback');
    if (content.poseId && content.poseId !== 'default' && !character.poses?.[content.poseId]) notices.push('pose-fallback');
    for (const [layerId, assetId] of Object.entries(content.layerOverrides || {})) {
        if (!Object.hasOwn(character.layers, layerId) || assetId !== null && !Object.hasOwn(character.layers[layerId].assets, assetId)) {
            return { ok: false as const, issue: 'layer' as const };
        }
    }
    const look = prepareResolvedCharacterLook(character, expression || { id: '', name: '', layerConfiguration: {} },
        project, variables, content, existing, options.resolveUrl);
    if (!look.imageUrls.length && !look.videoUrls.length) return { ok: false as const, issue: 'art' as const };
    return { ok: true as const, characterId: target.characterId, expressionId: look.fallbackExpressionId ?? expression?.id, look, notices };
}

export type CharacterChanceDecision = { status: 'place' | 'resume' | 'miss' | 'consumed'; attemptId?: string };
export function acceptCharacterChance(ledger: EncounterChanceLedger, owner: RuntimeOwner, source: EncounterSource,
    activationId: string, chance?: SpawnChance): CharacterChanceDecision {
    const result = ledger.attempt(owner, source, activationId, chance);
    if (!result.attemptId) return { status: 'place' };
    const receipt = ledger.receipt(result.attemptId)!;
    if (!result.fresh && (receipt.settled || receipt.activationId !== activationId)) return { status: 'consumed', attemptId: receipt.id };
    if (!result.succeeded) { ledger.settle(receipt.id); return { status: 'miss', attemptId: receipt.id }; }
    return { status: result.fresh ? 'place' : 'resume', attemptId: receipt.id };
}
