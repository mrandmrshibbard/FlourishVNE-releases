import type { VNProject } from '../../types/project';
import type { MovementControl, PlayerControls } from './types';

type Owner = { playerControls?: PlayerControls };

const movesGoneCharacter = (m: MovementControl | undefined, gone: (characterId: string) => boolean) =>
    !!m && m.target?.kind === 'character' && m.target.characterSource !== 'player' && !!m.target.characterId && gone(m.target.characterId);

function withoutMovements<T extends Owner | undefined>(owner: T, gone: (characterId: string) => boolean): T {
    const movements = owner?.playerControls?.movements;
    if (!Array.isArray(movements) || !movements.some(m => movesGoneCharacter(m, gone))) return owner;
    return { ...owner, playerControls: { ...owner!.playerControls, movements: movements.filter(m => !movesGoneCharacter(m, gone)) } } as T;
}

export function withoutCharacterMovements(project: VNProject, gone: (characterId: string) => boolean): VNProject {
    let next = project;
    const top = withoutMovements(project as Owner, gone);
    if (top !== (project as Owner)) next = { ...next, playerControls: top.playerControls };
    for (const field of ['scenes', 'uiScreens'] as const) {
        const records = project[field] as Record<string, Owner | undefined> | undefined;
        if (!records || typeof records !== 'object') continue;
        let copy: Record<string, Owner | undefined> | null = null;
        for (const [id, record] of Object.entries(records)) {
            const cleaned = withoutMovements(record, gone);
            if (cleaned !== record) (copy ??= { ...records })[id] = cleaned;
        }
        if (copy) next = { ...next, [field]: copy };
    }
    return next;
}

export function removeMovementLeftovers(project: VNProject): VNProject {
    const characters = project.characters ?? {};
    return withoutCharacterMovements(project, id => !characters[id]);
}
