import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNCharacter, VNCharacterExpression } from './types';

export interface ExpressionChoice {
    characterId?: VNID | null;
    characterSource?: 'fixed' | 'player';
    expressionId?: VNID | null;
    playerExpressionIds?: Record<VNID, VNID | null>;
}

const key = (name: string | undefined) => (name ?? '').trim().toLowerCase();

export function chosenExpression(project: Pick<VNProject, 'characters'>, choice: ExpressionChoice): VNCharacterExpression | undefined {
    if (!choice.expressionId) return undefined;
    return project.characters[choice.characterId ?? '']?.expressions?.[choice.expressionId]
        ?? Object.values(project.characters).find(c => c.expressions?.[choice.expressionId!])?.expressions[choice.expressionId];
}

export function matchingExpression(project: Pick<VNProject, 'characters'>, choice: ExpressionChoice, character: VNCharacter): VNCharacterExpression | undefined {
    const own = character.expressions ?? {};
    const player = choice.characterSource === 'player';
    const theirs = player ? choice.playerExpressionIds?.[character.id] : undefined;
    if (theirs && own[theirs]) return own[theirs];
    if (choice.expressionId && own[choice.expressionId]) return own[choice.expressionId];
    const name = player ? key(chosenExpression(project, choice)?.name) : '';
    return name ? Object.values(own).find(e => key(e.name) === name) : undefined;
}

export const expressionToShow = (project: Pick<VNProject, 'characters'>, choice: ExpressionChoice, character: VNCharacter): VNCharacterExpression | undefined =>
    matchingExpression(project, choice, character) ?? Object.values(character.expressions ?? {})[0];

export function playerExpressionNames(project: Pick<VNProject, 'characters'>, characterId?: VNID | null): Array<{ name: string; characterId: VNID; expressionId: VNID }> {
    const first = project.characters[characterId ?? ''], seen = new Set<string>();
    return [...(first ? [first] : []), ...Object.values(project.characters).filter(c => c !== first)]
        .flatMap(c => Object.values(c.expressions ?? {}).map(e => ({ name: e.name, characterId: c.id, expressionId: e.id })))
        .filter(e => !seen.has(key(e.name)) && !!seen.add(key(e.name)));
}
