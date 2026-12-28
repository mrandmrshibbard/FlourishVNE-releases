import { characterEffectLabel } from '../dialogue-effects/groups';
import type { VNProject } from '../../types/project';
import type { VNID } from '../../types';

export const PLAYER_CHARACTER_OPTION = '__playerCharacter__';
export const PLAYER_CHARACTER_LABEL = "⟨ Player's Character ⟩";

export const withPlayerCharacterOption = (opts: { value: string; label: string }[]) =>
    [{ value: PLAYER_CHARACTER_OPTION, label: PLAYER_CHARACTER_LABEL }, ...opts];

export const characterSelectValue = (cmd: { characterId?: string | null; characterSource?: 'fixed' | 'player' }) =>
    cmd.characterSource === 'player' ? PLAYER_CHARACTER_OPTION : (cmd.characterId || '');

export const CHARACTER_ID_PREFIX = 'char-';

export const looksLikeCharacterId = (value: unknown): boolean =>
    typeof value === 'string' && value.startsWith(CHARACTER_ID_PREFIX);

export const characterOptions = (project: VNProject): { value: string; label: string }[] =>
    (Object.values(project.characters || {}) as { id: VNID; name: string }[])
        .map(c => ({ value: c.id, label: characterEffectLabel(c) || c.id }))
        .sort((a, b) => a.label.localeCompare(b.label));

export const onPickVariableUpdates = (
    project: VNProject,
    characterId: VNID | null | undefined,
): Record<VNID, string | number | boolean> => {
    const out: Record<VNID, string | number | boolean> = {};
    if (!characterId) return out;
    const links = (project.characters?.[characterId] as { variables?: { variableId: VNID; onPickValue?: string | number | boolean }[] } | undefined)?.variables;
    for (const link of links || []) {
        if (!link?.variableId || link.onPickValue === undefined) continue;
        if (!project.variables?.[link.variableId]) continue;
        out[link.variableId] = link.onPickValue;
    }
    return out;
};
