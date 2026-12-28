import i18n from 'i18next';
import type {VNProject} from '../../types/project';
import {collectTranslatableText} from '../localization/walkTranslatable';
import {compareTokens} from '../localization/tokenGuard';
import {groupedTextIssue,groupBudgetIssue,MAX_TEXT_EFFECT_GROUPS} from './groups';
import {resolveTextEffects,type TextEffectStack} from './model';

export function selectedTextReadiness(project:VNProject) {
    return collectTranslatableText(project).flatMap(site=>{
        if(site.textEffectGroups===undefined)return [];
        const record:any=site.path.slice(0,-1).reduce((v:any,k)=>v?.[k],project);
        const name=site.path.at(-1)==='name',source=name?{textEffects:record.nameTextEffects,textEffect:record.nameTextEffect}:record;
        const resolved=resolveTextEffects(source,name?undefined:project.characters[record.characterId]);
        const base:TextEffectStack=resolved.kind==='stack'?resolved.stack:{version:1,effects:resolved.kind==='legacy'&&resolved.effect&&resolved.effect.type!=='none'?[{...resolved.effect,type:resolved.effect.type,id:'base'}]:[]};
        const malformed=groupedTextIssue(site.value,site.textEffectGroups);
        const key=malformed?'invalid':site.textEffectGroups.groups.length>MAX_TEXT_EFFECT_GROUPS?'limit':site.textEffectGroups.groups.some(g=>groupBudgetIssue(g,base))?'budget':undefined;
        const issues=key?[{severity:'error' as const,message:i18n.t('ui:selectedEffects.'+key),location:site.where,referencePath:site.path}]:[];
        for(const [language,translation]of Object.entries(project.localization?.strings?.[site.key]??{}) as [string,any][])
            if(translation?.text&&!compareTokens(site.value,translation.text,site.textEffectGroups).ok)
                issues.push({severity:'error',message:i18n.t('ui:selectedEffects.invalid'),location:site.where+' · '+language,referencePath:site.path});
        return issues;
    });
}
