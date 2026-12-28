import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormField, TextArea } from '../../components/ui/Form';
import { VariableTokenButton } from '../../components/variables/VariableTokenButton';
import { SelectedTextTools, type SelectedTextPatch } from '../dialogue-effects/SelectedTextTools';
import { groupTextView, editGroupText } from '../dialogue-effects/groups';
import { effectSampleCharacter } from '../dialogue-effects/sample';
import type { DialogueCommand } from '../scene/types';
import type { VNProject } from '../../types/project';

export const SPLIT_DIALOGUE_EVENT = 'flourish:split-dialogue-lines';

export function DialogueTextField({ value, onChange, allowCreateVariable = true, effects, splitLines }: { value: string; onChange: (text: string) => void; allowCreateVariable?: boolean; effects?:{project:VNProject;source:DialogueCommand;onChange:(patch:SelectedTextPatch)=>void}; splitLines?: string }) {
    const { t } = useTranslation('properties'), ref = useRef<HTMLTextAreaElement>(null);
    const [pasted,setPasted]=useState<{block:string;count:number;from:number;to:number}|null>(null);
    const [codes,setCodes]=useState(false),groups=effects?.source.textEffectGroups,view=groupTextView(value,groups);
    const shown=codes||view.issue?value:view.text;
    const change=(text:string)=>effects&&groups&&!codes&&!view.issue?effects.onChange(editGroupText(value,groups,text)):onChange(text);
    const insert = (open: string, close = '', placeholder = '') => {
        const element = ref.current, from = element?.selectionStart ?? shown.length, to = element?.selectionEnd ?? from;
        const added = open + (close ? shown.slice(from,to)||placeholder : '') + close;
        change(shown.slice(0,from)+added+shown.slice(to));
        requestAnimationFrame(()=>{element?.focus();element?.setSelectionRange(from+added.length,from+added.length);});
    };
    const button='rounded border border-[var(--border-default)] bg-[var(--bg-tertiary)] px-2 py-1 text-sm';
    const onPaste=(e:React.ClipboardEvent<HTMLTextAreaElement>)=>{
        if(!splitLines)return;
        const block=e.clipboardData.getData('text/plain'),count=block.split(/\r?\n/).filter(l=>l.trim()).length;
        if(count<2)return;
        e.preventDefault();
        setPasted({block,count,from:e.currentTarget.selectionStart??shown.length,to:e.currentTarget.selectionEnd??shown.length});
    };
    const keepAsOne=()=>{if(!pasted)return;change(shown.slice(0,pasted.from)+pasted.block+shown.slice(pasted.to));setPasted(null);};
    const separate=()=>{if(!pasted)return;window.dispatchEvent(new CustomEvent(SPLIT_DIALOGUE_EVENT,{detail:{block:pasted.block,commandId:splitLines}}));setPasted(null);};
    return <FormField label={t('dialogue.text')}><TextArea ref={ref} value={shown} onChange={e=>change(e.target.value)} onPaste={onPaste} />
        {pasted&&<div role="status" className="mt-1 flex flex-wrap items-center gap-2 rounded border border-[var(--accent-cyan)]/40 bg-[var(--bg-tertiary)] p-2 text-xs" data-testid="dialogue-split">
            <span>{t('dialogue.splitAsk', { count: pasted.count, defaultValue: 'That’s {{count}} lines. Make them separate lines?' })}</span>
            <button type="button" className={button} onClick={separate} data-testid="dialogue-split-yes">{t('dialogue.splitYes', { count: pasted.count, defaultValue: 'Make {{count}} lines' })}</button>
            <button type="button" className={button} onClick={keepAsOne} data-testid="dialogue-split-no">{t('dialogue.splitNo', 'Keep as one')}</button>
        </div>}
        {effects&&<SelectedTextTools value={value} groups={groups} source={effects.source} inherited={effectSampleCharacter(effects.project,effects.source)} project={effects.project} character={effectSampleCharacter(effects.project,effects.source)} targetRef={ref} onChange={effects.onChange} identity={effects.project.id+':'+effects.source.id} codes={codes} onCodes={setCodes}/>}
        <div className="flex flex-wrap gap-2 mt-2"><VariableTokenButton targetRef={ref} value={shown} onChange={change} allowCreate={allowCreateVariable}/>
            <button type="button" className={button} onClick={()=>insert('[pause 0.5]')}>{t('dialogue.insertPause')}</button>
            <button type="button" className={button} onClick={()=>insert('[br]')}>{t('dialogue.insertBreak')}</button>
            <button type="button" className={button} onClick={()=>insert('[size 1.5]','[/size]',t('dialogue.effectPlaceholder'))}>{t('dialogue.insertSize')}</button>
        </div>
        <label className="flex flex-wrap items-center gap-2 mt-2 text-sm">{t('dialogue.effectOnPart')}
            <select className={button} value="" title={t('dialogue.effectMenuHint', 'Select some words first, then pick an effect for them.')}
                onChange={e=>{const effect=e.target.value;if(effect)insert(`[${effect}]`,`[/${effect}]`,t('dialogue.effectPlaceholder'));}}>
                <option value="">{t('dialogue.chooseEffect', 'Choose an effect…')}</option>
                {(['shake','wave','rainbow','glitch','pulse','bounce','shrink','grow'] as const).map(effect=><option key={effect} value={effect}>{t('dialogue.effects.'+effect)}</option>)}
            </select>
        </label>
    </FormField>;
}
