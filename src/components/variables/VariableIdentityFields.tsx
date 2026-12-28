import {useTranslation} from 'react-i18next';
import React,{useEffect,useState,useRef} from 'react';
import {TextInput} from '../ui/Form';
import type {VNProject} from '../../types/project';
import {variableOwners,statVariableOwner} from '../../utils/referenceChange';

export function VariableNameField({value,onCommit,disabled=false,className,ariaLabel}:{value:string;onCommit:(name:string)=>void;disabled?:boolean;className?:string;ariaLabel?:string}){
 const [draft,setDraft]=useState(value),cancel=useRef(false);useEffect(()=>setDraft(value),[value]);
 const props={value:draft,disabled,'aria-label':ariaLabel,onChange:(e:React.ChangeEvent<HTMLInputElement>)=>setDraft(e.target.value),onBlur:()=>{if(!cancel.current&&draft!==value)onCommit(draft);cancel.current=false;},onKeyDown:(e:React.KeyboardEvent<HTMLInputElement>)=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape'){cancel.current=true;setDraft(value);e.currentTarget.blur();}}};
 return className?<input type="text" {...props} className={className}/>:<TextInput {...props}/>;
}
export function VariableOwnershipNotice({project,variableId}:{project:VNProject;variableId:string}){
 const {t}=useTranslation('ui');
 const owners=variableOwners(project,variableId);if(!owners.length)return null;
 return <p className="text-xs p-2 mb-3 rounded border border-[var(--border-default)]">{t("ui:clarity.f03.text_cde98f7b", "This variable is used by")}{' '}{owners.join('; ')}{t("ui:clarity.f03.text_d664dd87", ". Use the button below to change the feature that manages it.")}{statVariableOwner(project,variableId)?t("clarity.f03.statValuesAtOwner", " You can change this stat’s minimum, maximum and starting value there."):''}{' '}{t("ui:clarity.f03.text_12254930", "Your game will keep using the same variable.")}{' '}<button className="underline" onClick={()=>{const stat=statVariableOwner(project,variableId),item=Object.values(project.items??{}).find(i=>i.countVariableId===variableId),collection=Object.values(project.itemCollections??{}).find(c=>Object.values(c.entries??{}).some(e=>e.countVariableId===variableId));const path=stat?['stats',stat.id]:item?['items',item.id]:collection?['itemCollections',collection.id]:project.dayNightCycle?.timeVariableId===variableId?['dayNightCycle']:null;if(path)window.dispatchEvent(new CustomEvent('flourish:reference-location',{detail:path}));}}>{t("ui:clarity.f03.text_2cefcd6e", "Edit this feature")}</button></p>;
}
