import { UIActionType, type DisplayDialogueAction } from '../../types/shared';
import { validIdentity } from '../player-controls/runtimeIdentity';
import { textEffectStackIssue } from '../dialogue-effects/model';
import { groupedTextIssue } from '../dialogue-effects/groups';
import { actionSites } from './actionWalk';
import { DIALOGUE_ACTION_AUTHORING_ENABLED } from './availability';
import type { VNProject } from '../../types/project';
import i18n from 'i18next';
import { TEXT_EFFECT_TYPES } from '../scene/textEffects';
import { validActionDialogueContent } from './controller';

export function dialogueActionIssue(a: DisplayDialogueAction): 'identity'|'text'|'number'|'effects'|'unsupported'|undefined {
    if (!validIdentity(a.id)) return 'identity';
    if (typeof a.text !== 'string') return 'text';
    if (a.characterSource !== undefined && !['fixed','player'].includes(a.characterSource)) return 'unsupported';
    if (a.textSpeed !== undefined && (!Number.isFinite(a.textSpeed)||a.textSpeed<0||a.textSpeed>100)
        || a.timeLimit !== undefined && (!Number.isFinite(a.timeLimit)||a.timeLimit<0)) return 'number';
    if (a.textEffects !== undefined && textEffectStackIssue(a.textEffects)) return 'effects';
    if (groupedTextIssue(a.text,a.textEffectGroups)) return 'effects';
    for (const key of ['characterId','voiceAudioId','textboxThemeId'] as const) if (a[key] != null && !validIdentity(a[key])) return 'unsupported';
    if (a.textEffect !== undefined && (!a.textEffect || !['none',...TEXT_EFFECT_TYPES].includes(a.textEffect.type)
        || ['speed','intensity'].some(k => (a.textEffect as any)[k] !== undefined && (!Number.isFinite((a.textEffect as any)[k]) || (a.textEffect as any)[k] < 0)))) return 'effects';
    const blip = a.typingBlip;
    if (blip !== undefined && blip !== 'silent') {
        if (!blip || typeof blip !== 'object' || Array.isArray(blip) || blip.audioId != null && !validIdentity(blip.audioId)
            || blip.mode !== undefined && !['letter','word'].includes(blip.mode)
            || blip.skipPunctuation !== undefined && typeof blip.skipPunctuation !== 'boolean') return 'unsupported';
        for (const [key,min,max] of [['everyN',1,6],['volume',0,1],['pitchWobble',0,.5]] as const) {
            const value = blip[key]; if (value !== undefined && (!Number.isFinite(value) || value < min || value > max)) return 'number';
        }
    }
    for (const key of ['voiceDisabled','textEffectDisabled','timeLimitLocked','showTimer','showInHistory','noPunctuationPauses']) if ((a as any)[key]!==undefined&&typeof (a as any)[key]!=='boolean') return 'unsupported';
    if (['append','appendPause','keepOpenDuringChoices','choices'].some(k=>(a as any)[k]!==undefined)) return 'unsupported';
    if (!validActionDialogueContent(a)) return 'unsupported';
}
export function dialogueActionReadiness(project: VNProject) {
    const sites = actionSites(project).filter(s=>s.action.type===UIActionType.DisplayDialogue), counts=new Map<string,number>();
    for(const s of sites){const id=(s.action as DisplayDialogueAction).id;counts.set(id,(counts.get(id)??0)+1);}
    return sites.flatMap(site=>{
        const a=site.action as DisplayDialogueAction, messages:string[]=[];
        if(!DIALOGUE_ACTION_AUTHORING_ENABLED) messages.push('pending');
        if(!site.ordered)messages.push('needsOrder');
        if(site.closing)messages.push('closing');
        if(dialogueActionIssue(a)||(counts.get(a.id)??0)>1)messages.push('invalid');
        return messages.map(key=>({severity:'error' as const,message:i18n.t('ui:dialogueAction.'+key),location:i18n.t('ui:actions.displayDialogue'),referencePath:site.path}));
    });
}
