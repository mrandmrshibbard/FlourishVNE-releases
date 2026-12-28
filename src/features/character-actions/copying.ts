import type { VNProject } from '../../types/project';
import { characterSites, characterSiteKey, type CharacterSite } from './sites';
import { translationKey } from '../localization/translationKeys';
import { setIn } from '../localization/walkTranslatable';
import { validIdentity } from '../player-controls/runtimeIdentity';

const counts = (sites: CharacterSite[]) => {
    const result = new Map<string, CharacterSite[]>();
    for (const s of sites) { const key = characterSiteKey(s); result.set(key, [...(result.get(key) ?? []), s]); } return result;
};
const labelKey = (site: CharacterSite) => translationKey.characterEncounter(site.kind, site.id);
export function characterTranslationCopy(project: VNProject, original: unknown, copy: unknown): Partial<VNProject> {
    if (!project.localization) return {};
    const from = characterSites(original), to = characterSites(copy);
    if (from.length !== to.length) throw Error('Character copy shape changed.');
    const localCounts = counts(from), projectCounts = counts(characterSites(project));
    const strings = { ...project.localization.strings }; let changed = false;
    from.forEach((site, i) => {
        const target = to[i], entry = strings[labelKey(site)];
        if (!entry || !validIdentity(site.id) || !validIdentity(target.id) || site.kind !== target.kind || site.id === target.id
            || localCounts.get(characterSiteKey(site))?.length !== 1 || (projectCounts.get(characterSiteKey(site))?.length ?? 0) > 1) return;
        strings[labelKey(target)] = structuredClone(entry); changed = true;
    });
    return changed ? { localization: { ...project.localization, strings } } : {};
}
function anchor(project: VNProject, site: CharacterSite) {
    let node: any = project;
    return JSON.stringify(site.path.map(key => { node = node?.[key]; return typeof key === 'number' && node?.id ? ['id', node.id] : key; }));
}
export function completePastedCharacters(before: VNProject, after: VNProject): VNProject {
    const old = characterSites(before), next = characterSites(after);
    if (next.length <= old.length) return after;
    const oldCounts = counts(old), nextCounts = counts(next), used = new Set(next.map(s => s.id));
    let result = after;
    for (const site of old.filter(s => s.kind === 'action')) {
        if (!validIdentity(site.id) || oldCounts.get(characterSiteKey(site))?.length !== 1) continue;
        const matches = nextCounts.get(characterSiteKey(site)) ?? [], existing = matches.find(s => anchor(after, s) === anchor(before, site));
        if (!existing) continue;
        for (const copied of matches) if (copied !== existing) {
            let id: string; do { id = crypto.randomUUID(); } while (used.has(id)); used.add(id);
            result = setIn(result, [...copied.path, 'id'], id);
            const entry = result.localization?.strings?.[labelKey(site)];
            if (entry) result = { ...result, localization: { ...result.localization!, strings: { ...result.localization!.strings,
                [translationKey.characterEncounter('action', id)]: structuredClone(entry) } } };
        }
    }
    const signature = (s: CharacterSite) => JSON.stringify({ ...s.content, id: undefined });
    for (const copied of next.filter(s => s.kind === 'command' && !oldCounts.has(characterSiteKey(s)))) {
        const matches = old.filter(s => s.kind === 'command' && signature(s) === signature(copied)
            && next.some(n => characterSiteKey(n) === characterSiteKey(s) && anchor(after, n) === anchor(before, s)));
        if (matches.length !== 1) continue;
        const entry = result.localization?.strings?.[labelKey(matches[0])];
        if (entry) result = { ...result, localization: { ...result.localization!, strings: { ...result.localization!.strings, [labelKey(copied)]: structuredClone(entry) } } };
    }
    return result;
}
