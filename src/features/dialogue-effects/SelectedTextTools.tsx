import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EffectDraft } from './TextEffectEditor';
import { Select } from '../../components/ui/Form';
import { draftTextEffects, effectFingerprint } from './authoring';
import { prepareEffectSample } from './sample';
import { groupTextView, groupSelectionIssue, groupBudgetIssue, writeGroupText, MAX_TEXT_EFFECT_GROUPS, type TextEffectGroups, type TextEffectGroup, type GroupRange } from './groups';
import { resolvedTextEffectFields, type TextEffectSource, type TextEffectStack } from './model';
import type { VNProject } from '../../types/project';
import type { VNCharacter } from '../character/types';

export interface SelectedTextPatch { text:string; textEffectGroups?:TextEffectGroups; }
const button='rounded border border-[var(--border-default)] bg-[var(--bg-tertiary)] px-2 py-1 text-sm disabled:opacity-50';
export function SelectedTextTools({value,groups,source,inherited,project,character,name=false,targetRef,onChange,identity,codes,onCodes,className='mt-2'}: {
    value:string;groups?:TextEffectGroups;source:TextEffectSource;inherited?:TextEffectSource;project:VNProject;character?:VNCharacter;name?:boolean;className?:string;
    targetRef:React.RefObject<HTMLInputElement|HTMLTextAreaElement|null>;onChange:(patch:SelectedTextPatch)=>void;identity:string;codes:boolean;onCodes:(value:boolean)=>void;
}) {
    const {t}=useTranslation('ui'),view=groupTextView(value,groups),base=draftTextEffects(source,inherited);
    const [selection,setSelection]=useState<{range:GroupRange;group:TextEffectGroup;fingerprint:string}|null>(null),[message,setMessage]=useState('');
    const fingerprint=identity+':'+value+':'+JSON.stringify(groups)+':'+effectFingerprint(source,inherited);
    const start=(range?:GroupRange)=>{
        setMessage('');
        if(view.issue){setMessage('invalid');return;}
        if(!range){
            const field=targetRef.current,start=field?.selectionStart??0,end=field?.selectionEnd??0;
            const issue=codes?'codesSelection':groupSelectionIssue(view.text,start,end,view.ranges);
            if(issue){setMessage(issue);return;}
            if((groups?.groups.length??0)>=MAX_TEXT_EFFECT_GROUPS){setMessage('limit');return;}
            range={id:crypto.randomUUID(),start,end};
        }
        setSelection({range,group:structuredClone(groups?.groups.find(g=>g.id===range!.id)??{id:range.id,mode:'add',stack:{version:1,effects:[]}}),fingerprint});
    };
    const remove=(id:string)=>{onChange({text:writeGroupText(view.text,view.ranges.filter(r=>r.id!==id)),textEffectGroups:{...groups!,groups:groups!.groups.filter(g=>g.id!==id)}});};
    const prepare=(stack:TextEffectStack):SelectedTextPatch=>{
        const selected=selection!,group={...selected.group,stack};
        const next={...(groups??{version:1 as const}),groups:[...(groups?.groups??[]).filter(g=>g.id!==group.id),group]};
        return {text:writeGroupText(view.text,[...view.ranges.filter(r=>r.id!==group.id),selected.range]),textEffectGroups:next};
    };
    return <div className={className+' space-y-2'} data-selected-text-tools>
        <div className="flex flex-wrap gap-2"><button type="button" className={button} onMouseDown={e=>e.preventDefault()} onClick={()=>start()}>{t('selectedEffects.button')}</button>
        {groups!==undefined&&<label className="text-sm flex items-center gap-1"><input type="checkbox" checked={codes} onChange={e=>onCodes(e.target.checked)}/>{t('selectedEffects.codes')}</label>}</div>
        {(message||view.issue)&&<p role="alert" className="text-sm text-amber-400">{t('selectedEffects.'+(view.issue?'invalid':message))}</p>}
        {!view.issue&&view.ranges.map(r=><div key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="max-w-full truncate">{view.text.slice(r.start,r.end)}</span>
            <button type="button" className={button} onClick={()=>start(r)}>{t('textEffects.edit')}</button>
            <button type="button" className={button} onClick={()=>remove(r.id)}>{t('textEffects.remove')}</button>
        </div>)}
        {selection&&<EffectDraft source={{textEffects:selection.group.stack}} sample={prepareEffectSample(project,character,view.text,name)}
            label={t('selectedEffects.button')} fingerprint={fingerprint===selection.fingerprint?'current':'stale'}
            previewSource={resolvedTextEffectFields(source,inherited)}
            options={<label className="block text-sm">{t('selectedEffects.combine')}<Select className="mt-1" value={selection.group.mode} onChange={e=>setSelection({...selection,group:{...selection.group,mode:e.target.value as 'add'|'replace'}})}>
                <option value="add">{t('selectedEffects.add')}</option><option value="replace">{t('selectedEffects.replace')}</option></Select></label>}
            validateDraft={stack=>groupBudgetIssue({...selection.group,stack},base)}
            sampleForDraft={stack=>{const draft=prepare(stack);return prepareEffectSample(project,character,draft.text,name,draft.textEffectGroups);}}
            onClose={()=>{setSelection(null);requestAnimationFrame(()=>targetRef.current?.focus());}}
            onApply={stack=>{onChange(prepare(stack));setSelection(null);requestAnimationFrame(()=>targetRef.current?.focus());}}/>}
    </div>;
}
