import { VNProject } from '../types/project';
import { VNID } from '../types';

type VarStore = Record<string, string | number | boolean>;

export function resolvePlayerCharacterId(project: VNProject, variables: VarStore): VNID | null {
    const varId = project.ui?.playerCharacterVarId;
    if (!varId) return null;
    const raw = variables?.[varId];
    const id = raw == null ? '' : String(raw);
    return id && project.characters[id] ? id : null;
}

export function resolvePlayerCharacterName(project: VNProject, variables: VarStore): string | null {
    const varId = project.ui?.playerCharacterNameVarId;
    if (!varId) return null;
    const raw = variables?.[varId];
    const name = raw == null ? '' : String(raw);
    return name.trim() ? name : null;
}

export function resolveCommandCharacterId(
    command: { characterId: VNID | null; characterSource?: 'fixed' | 'player' },
    project: VNProject,
    variables: VarStore,
): VNID | null {
    if (command.characterSource === 'player') {
        return resolvePlayerCharacterId(project, variables);
    }
    return command.characterId ?? null;
}
