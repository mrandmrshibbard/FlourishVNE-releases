import { characterEffectLabel } from '../dialogue-effects/groups';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { UIActionType, type DisplayDialogueAction, type VNUIAction } from '../../types/shared';
import { CommandType, type DialogueCommand } from '../scene/types';
import { DialogueTextField } from './DialogueTextField';
import { DialogueEffectsEditor, DialogueTextPreview, EffectDialog } from '../dialogue-effects/TextEffectEditor';
import { dialogueActionIssue } from './content';
import { FormField, Select } from '../../components/ui/Form';
import SearchableSelect from '../../components/ui/SearchableSelect';
import { NumberField } from '../../components/ui/NumberField';
import { TypingBlipFields } from '../../components/ui/TypingBlipFields';
import { replaceOwnedActionDraft } from './authoringDraft';
import type { OwnedDialogueList } from './OwnedActionList';
import { assetValues } from '../../utils/assetFolders';
export type { OwnedDialogueList } from './OwnedActionList';

const button='rounded border border-[var(--border-default)] bg-[var(--bg-tertiary)] px-3 py-2 text-sm';
const commandOf=(action:DisplayDialogueAction):DialogueCommand=>({...action,type:CommandType.Dialogue});

export function DialogueActionContentFields({ action, project, onChange }: { action:DisplayDialogueAction; project:VNProject; onChange:(action:DisplayDialogueAction)=>void }) {
    const {t}=useTranslation('ui'), [preview,setPreview]=useState(false);
    const patch=(value:Partial<DisplayDialogueAction>)=>onChange({...action,...value});
    const section=(key:string, children:React.ReactNode)=><details className="rounded border border-[var(--border-default)] p-3"><summary className="cursor-pointer font-semibold">{t('dialogueAction.'+key)}</summary><div className="mt-3 space-y-3">{children}</div></details>;
    return <div className="space-y-3" data-dialogue-action-fields>
        
        <FormField label={t('dialogueAction.speaker')}><SearchableSelect value={action.characterSource==='player'?'__player__':action.characterId||''}
            options={[{value:'',label:t('dialogueAction.narrator')},{value:'__player__',label:t('dialogueAction.player')},...Object.values(project.characters).map(c=>({value:c.id,label:characterEffectLabel(c)}))]}
            onChange={value=>patch(value==='__player__'?{characterSource:'player'}:{characterSource:'fixed',characterId:value||null})}/></FormField>
        <DialogueTextField value={typeof action.text==='string'?action.text:''} onChange={text=>patch({text})} allowCreateVariable={false} effects={{project,source:commandOf(action),onChange:patch}}/>
        <button type="button" className={button} onClick={()=>setPreview(true)}>{t('textEffects.preview')}</button>
        {section('voice',<FormField label={t('properties:dialogue.voiceClip')}><SearchableSelect value={action.voiceDisabled?'__silent__':action.voiceAudioId||''} options={[{value:'',label:t('properties:f06.dialogue.inheritVoice')},{value:'__silent__',label:t('properties:f06.dialogue.silentVoice')},...assetValues(project.audio).map(a=>({value:a.id,label:a.name}))]} onChange={value=>patch(value==='__silent__'?{voiceDisabled:true}:{voiceDisabled:undefined,voiceAudioId:value||null})}/></FormField>)}
        {section('effects',<DialogueEffectsEditor command={commandOf(action)} project={project} onChange={patch}/>)}
        {section('style',<FormField label={t('properties:dialogue.textboxTheme')}><SearchableSelect value={action.textboxThemeId||''} options={[{value:'',label:t('properties:dialogue.speakerDefault')},...Object.values(project.textboxThemes||{}).map(theme=>({value:theme.id,label:theme.name}))]} onChange={value=>patch({textboxThemeId:value||null})}/></FormField>)}
        {section('typing',<>
            <NumberField label={t('properties:dialogue.textSpeed')} mode="optional" min={1} max={100} value={action.textSpeed} placeholderText={t('properties:dialogue.textSpeedGlobal')} onChange={textSpeed=>patch({textSpeed})}/>
            <label className="flex gap-2"><input type="checkbox" checked={!!action.noPunctuationPauses} onChange={e=>patch({noPunctuationPauses:e.target.checked||undefined})}/>{t('properties:dialogue.noPunctuationPauses')}</label>
            <FormField label={t('properties:dialogue.typingSound')}><Select value={action.typingBlip==='silent'?'silent':action.typingBlip?'custom':'default'} onChange={e=>patch({typingBlip:e.target.value==='silent'?'silent':e.target.value==='custom'?{audioId:null}:undefined})}>
                <option value="default">{t('properties:dialogue.typingSoundDefault')}</option><option value="silent">{t('properties:dialogue.typingSoundSilent')}</option><option value="custom">{t('properties:dialogue.typingSoundCustom')}</option></Select></FormField>
            {action.typingBlip&&action.typingBlip!=='silent'&&<TypingBlipFields project={project} value={action.typingBlip} onChange={typingBlip=>patch({typingBlip})}/>}</>)}
        {section('continue',<>
            <NumberField label={t('properties:dialogue.timeLimit')} unit="s" mode="optional" min={0} step={.5} value={action.timeLimit} placeholderText={t('properties:dialogue.timeLimitNone')} onChange={timeLimit=>patch({timeLimit})}/>
            <p className="text-sm">{t('dialogueAction.afterTyping')}</p>
            {!!action.timeLimit&&<><label className="flex gap-2"><input type="checkbox" checked={!action.timeLimitLocked} onChange={e=>patch({timeLimitLocked:e.target.checked?undefined:true})}/>{t('properties:dialogue.timeLimitClickAhead')}</label><label className="flex gap-2"><input type="checkbox" checked={!!action.showTimer} onChange={e=>patch({showTimer:e.target.checked||undefined})}/>{t('properties:dialogue.timeLimitShowBar')}</label></>}
            <label className="flex gap-2"><input type="checkbox" checked={action.showInHistory!==false} onChange={e=>patch({showInHistory:e.target.checked?undefined:false})}/>{t('dialogueAction.history')}</label></>)}
        {preview&&<DialogueTextPreview project={project} command={commandOf(action)} onClose={()=>setPreview(false)}/>}
    </div>;
}

export function DialogueActionDraft({ action, project, list, onApply, onClose }: { action:DisplayDialogueAction; project:VNProject; list?:OwnedDialogueList; onApply?:(action:DisplayDialogueAction)=>void; onClose:()=>void }) {
    const {t}=useTranslation('ui'), [draft,setDraft]=useState(()=>structuredClone(action)), [initial]=useState(()=>JSON.stringify(list?.actions??action)), [review,setReview]=useState(false);
    const [groupId]=useState(()=>crypto.randomUUID());
    const [projectId]=useState(project.id);
    const stale=project.id!==projectId||initial!==JSON.stringify(list?.actions??action), issue=dialogueActionIssue(draft);
    let prepared: ReturnType<typeof replaceOwnedActionDraft> | undefined, needsReview=false, invalidList=false;
    if(list&&!stale)try {
        const options={orderedParent:list.ordered,newId:()=>groupId};
        needsReview=replaceOwnedActionDraft(list.actions,draft,list.index,options).status==='review-order';
        prepared=replaceOwnedActionDraft(list.actions,draft,list.index,{...options,convertLegacy:review});
    } catch { invalidList=true; }
    return <EffectDialog title={t('actions.displayDialogue')} onClose={onClose} footer={<>
        <button type="button" className={button} onClick={onClose}>{t('textEffects.cancel')}</button>
        <button type="button" className={button} disabled={!!issue||stale||invalidList||prepared?.status==='review-order'} onClick={()=>{if(list&&prepared?.status==='ready')list.onChange(prepared.actions);else if(!list)onApply?.(draft);onClose();}}>{t('textEffects.apply')}</button></>}>
        <DialogueActionContentFields action={draft} project={project} onChange={setDraft}/>
        {needsReview&&<label className="flex gap-2 rounded border border-amber-500 p-3 text-sm"><input type="checkbox" checked={review} onChange={e=>setReview(e.target.checked)}/>{t('dialogueAction.orderReview')}</label>}
        {stale&&<p role="alert">{t('dialogueAction.stale')}</p>}{(issue||invalidList)&&<p role="alert">{t('dialogueAction.invalid')}</p>}
    </EffectDialog>;
}
