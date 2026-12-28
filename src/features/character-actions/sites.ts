import { actionSites, type ActionPath } from '../dialogue-actions/actionWalk';
import { UIActionType } from '../../types/shared';

export interface CharacterSite {
    kind: 'command' | 'action'; id: string; content: any; path: ActionPath; ordered: boolean; closing: boolean;
}
export function characterSites(project: any): CharacterSite[] {
    const sites: CharacterSite[] = actionSites(project).filter(s => s.action.type === UIActionType.ShowCharacter || s.action.type === UIActionType.HideCharacter)
        .map(s => ({ ...s, kind: 'action', content: s.action, id: (s.action as any).id }));
    const commands = (owner: any, prefix: ActionPath) => {
        (Array.isArray(owner?.commands) ? owner.commands : []).forEach((content: any, index: number) => {
            if (content?.type === 'ShowCharacter' && content.encounter !== undefined) sites.push({ kind: 'command', id: content.id, content,
                path: [...prefix, 'commands', index], ordered: true, closing: false });
        });
    };
    commands(project, []);
    for (const root of ['scenes', 'commonEvents']) for (const [id, owner] of Object.entries<any>(project?.[root] ?? {})) commands(owner, [root, id]);
    return sites;
}
export const characterSiteKey = (s: Pick<CharacterSite, 'kind' | 'id'>) => JSON.stringify([s.kind, s.id]);
