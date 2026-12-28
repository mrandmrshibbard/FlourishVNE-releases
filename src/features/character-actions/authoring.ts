import type { TFunction } from 'i18next';
import type { VNProject } from '../../types/project';
import { UIActionType, type ShowCharacterAction, type HideCharacterAction, type VNUIAction } from '../../types/shared';
import { characterEffectLabel } from '../dialogue-effects/groups';
import { characterActionIssue, characterEncounterIssue } from './validation';
import { characterSites, characterSiteKey } from './sites';
import { validIdentity } from '../player-controls/runtimeIdentity';
import { CHARACTER_ACTION_AUTHORING_ENABLED } from './availability';
import i18n from 'i18next';

export const isCharacterAction = (a: Pick<VNUIAction, 'type'>) => a.type === UIActionType.ShowCharacter || a.type === UIActionType.HideCharacter;
export const needsOwnedOrder = (a: Pick<VNUIAction, 'type'>) => isCharacterAction(a) || a.type === UIActionType.DisplayDialogue;
export function newCharacterAction(type: UIActionType.ShowCharacter | UIActionType.HideCharacter, project: VNProject): ShowCharacterAction | HideCharacterAction {
    const character = Object.values(project.characters)[0];
    const base = { type, id: crypto.randomUUID(), version: 1 as const, destination: 'scene' as const, characterId: character?.id ?? '', transition: 'instant' as const, duration: .3, waitForTransition: true };
    return type === UIActionType.ShowCharacter ? { ...base, type, expressionId: Object.keys(character?.expressions ?? {})[0] ?? '', position: 'center' } : { ...base, type };
}
export function characterActionSummary(a: any, project: VNProject, t: TFunction = i18n.getFixedT(null, 'ui')) {
    const text = [a.characterSource === 'player' ? t('dialogueAction.player') : characterEffectLabel(project.characters[a.characterId]) || t('characterAction.chooseCharacter')];
    const chance = a.encounter?.chance;
    if (chance && typeof chance.percent === 'number') text.push(t(chance.frequency === 'visit' ? 'characterAction.visitSummary' : 'characterAction.activationSummary', { percent: chance.percent }));
    const actions = a.encounter?.interaction?.actions;
    const first = actions?.[0]?.type === UIActionType.RunActionList ? actions[0].actions?.[0] : actions?.[0];
    if (first) text.push(first.type === UIActionType.CallCommonEvent && project.commonEvents?.[first.commonEventId]
        ? t('characterAction.clickSummary', { name: project.commonEvents[first.commonEventId].name }) : t('characterAction.clickActions'));
    return text.join(' · ');
}
export function characterAuthoringReadiness(project: VNProject, enabled = CHARACTER_ACTION_AUTHORING_ENABLED) {
    const sites = characterSites(project), counts = new Map<string, number>();
    for (const site of sites) counts.set(characterSiteKey(site), (counts.get(characterSiteKey(site)) ?? 0) + 1);
    return sites.flatMap(site => {
        const a = site.content, keys: string[] = [];
        if (!enabled) keys.push('pending');
        if (!validIdentity(site.id) || counts.get(characterSiteKey(site))! > 1 || (site.kind === 'action' ? characterActionIssue(a) : characterEncounterIssue(a.encounter))) keys.push('invalid');
        if (site.kind === 'action' && !site.ordered) keys.push('needsOrder');
        if (site.closing) keys.push('closing');
        if (a.characterSource !== 'player' && !project.characters[a.characterId]) keys.push('chooseCharacter');
        const clicks = actionSitesInClick(a.encounter?.interaction?.actions);
        if (a.encounter?.interaction && !clicks.length) keys.push('chooseClick');
        for (const call of clicks.filter(c => c.type === UIActionType.CallCommonEvent)) {
            const event = project.commonEvents?.[(call as any).commonEventId];
            if (!event || event.enabled === false || !event.commands.length) keys.push('eventUnavailable');
        }
        const notices: Array<{ severity: 'error' | 'warning'; message: string; location: string; referencePath: typeof site.path }> = [...new Set(keys)].map(key => ({ severity: 'error', message: i18n.t('ui:characterAction.' + key),
            location: characterActionSummary(a, project), referencePath: site.path }));
        for (const key of [null,
            site.path[0] === 'uiScreens' && project.uiScreens[String(site.path[1])]?.saveLoadPolicy === 'restart' ? 'screenRestart' : null].filter(Boolean))
            notices.push({ severity: 'warning', message: i18n.t('ui:characterAction.' + key), location: characterActionSummary(a, project), referencePath: site.path });
        return notices;
    });
}
function actionSitesInClick(actions: unknown): VNUIAction[] {
    if (!Array.isArray(actions)) return [];
    const result: VNUIAction[] = [], seen = new Set<object>();
    const walk = (list: any[], depth: number) => { if (depth > 64 || seen.has(list) || result.length > 16384) return; seen.add(list);
        for (const a of list) { if (result.length >= 16384) break; if (!a || typeof a !== 'object') continue; if (a.type === UIActionType.RunActionList && Array.isArray(a.actions)) walk(a.actions, depth + 1); else if (a.type !== UIActionType.None) result.push(a); }
    }; walk(actions, 0); return result;
}
