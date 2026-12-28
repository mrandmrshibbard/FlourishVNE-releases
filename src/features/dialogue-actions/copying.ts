import type { VNProject } from '../../types/project';
import { UIActionType, type DisplayDialogueAction } from '../../types/shared';
import { actionSites, type ActionSite } from './actionWalk';
import { translationKey } from '../localization/translationKeys';
import { setIn } from '../localization/walkTranslatable';
import { validIdentity } from '../player-controls/runtimeIdentity';
import { characterTranslationCopy } from '../character-actions/copying';

const dialogues = (content: unknown) => actionSites(content).filter(s => s.action.type === UIActionType.DisplayDialogue);
const byId = (sites: ActionSite[]) => {
    const result = new Map<string, ActionSite[]>();
    for (const site of sites) { const id = (site.action as DisplayDialogueAction).id; const group = result.get(id) ?? []; group.push(site); result.set(id, group); }
    return result;
};
export function dialogueTranslationCopy(project: VNProject, original: unknown, copy: unknown): Partial<VNProject> {
    if (!project.localization) return {};
    const characterPatch = characterTranslationCopy(project, original, copy);
    project = { ...project, ...characterPatch };
    const source = dialogues(original), target = dialogues(copy);
    if (source.length !== target.length) throw Error('Dialogue copy shape changed.');
    const counts = byId(source), projectCounts = byId(dialogues(project));
    const strings = { ...project.localization.strings }; let changed = false;
    source.forEach((site, i) => {
        const from = site.action as DisplayDialogueAction, to = target[i].action as DisplayDialogueAction;
        const translations = strings[translationKey.action(from.id)];
        if (!validIdentity(from.id) || !validIdentity(to.id) || from.id === to.id || !translations) return;
        if (counts.get(from.id)?.length !== 1 || (projectCounts.get(from.id)?.length ?? 0) > 1) return;
        strings[translationKey.action(to.id)] = structuredClone(translations); changed = true;
        if (from.text !== to.text) for (const entry of Object.values(strings[translationKey.action(to.id)])) entry.needsReview = true;
    });
    return changed ? { localization: { ...project.localization, strings } } : characterPatch;
}

function ownerPath(content: any, site: ActionSite) {
    let node = content;
    return JSON.stringify(site.path.map(key => { node = node?.[key]; return typeof key === 'number' && node?.id ? ['id', node.id] : key; }));
}
export function completePastedDialogue(before: VNProject, after: VNProject): VNProject {
    const oldSites = dialogues(before), newSites = dialogues(after);
    if (newSites.length <= oldSites.length) return after;
    const oldById = byId(oldSites), newById = byId(newSites);
    let result = after;
    const used = new Set(newSites.map(s => (s.action as DisplayDialogueAction).id));
    for (const old of oldSites) {
        const id = (old.action as DisplayDialogueAction).id;
        if (!validIdentity(id) || oldById.get(id)?.length !== 1) continue;
        const matches = newById.get(id) ?? [];
        if (matches.length < 2) continue;
        const anchor = ownerPath(before, old);
        const original = matches.find(s => ownerPath(after, s) === anchor);
        if (!original) continue;
        for (const site of matches) if (site !== original) {
            let next: string; do { next = crypto.randomUUID(); } while (used.has(next)); used.add(next);
            const copy = { ...site.action, id: next } as DisplayDialogueAction;
            result = setIn(result, site.path, copy);
            result = { ...result, ...dialogueTranslationCopy({ ...before, localization: result.localization }, { actions: [old.action] }, { actions: [copy] }) };
        }
    }
    return result;
}
