import React from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../../types/project';
import type {VNUIAction} from '../../types/shared';
import UIActionsListEditor from './UIActionsListEditor';
import {NumberField} from './NumberField';

export default function ItemOutcomeFields({project,value,onChange,trade=false}:{project:VNProject;value:{quantity?:number;onSuccess?:VNUIAction[];onFailure?:VNUIAction[]};onChange:(patch:any)=>void;trade?:boolean}){
 const {t}=useTranslation('ui'),enabled=true;
 return <div className="space-y-2 mt-3 text-sm">
 {!enabled&&<p>{t('f07.outcomes.enable','These options only work with updated item and shop behavior, which you can turn on in Systems. Your settings here are kept either way.')}</p>}
 {trade&&<NumberField mode="optional" label={t('f07.outcomes.quantity','Quantity (whole items)')} value={value.quantity} default={1} min={1} step={1} disabled={!enabled} onChange={n=>onChange({quantity:n===undefined?undefined:Math.max(1,Math.floor(n))})}/>}
 <details><summary>{t('f07.outcomes.title','After using or trading this item')}</summary><fieldset disabled={!enabled} className="space-y-3 mt-2">
 <UIActionsListEditor project={project} label={t('f07.outcomes.success','When it succeeds')} actions={value.onSuccess??[]} onChange={onSuccess=>onChange({onSuccess})}/>
 <UIActionsListEditor project={project} label={t('f07.outcomes.failure','When it cannot happen')} actions={value.onFailure??[]} onChange={onFailure=>onChange({onFailure})}/>
 </fieldset></details></div>;
}
