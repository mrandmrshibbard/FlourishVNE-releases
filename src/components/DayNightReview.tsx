import React,{useState} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProject,VNDayNightCycle} from '../types/project';
import {NumberField} from './ui/NumberField';
import HelpTip from './ui/HelpTip';
import {computeGrade,gradeToBackgroundStyle} from './live-preview/systems/dayNightGrade';
import {unusedSystemVariableName} from '../features/systems/systemNames';

export default function DayNightReview({project,cycle,onUpdate}:{project:VNProject;cycle:VNDayNightCycle;onUpdate:(patch:Partial<VNProject>)=>void}){
    const {t}=useTranslation('settings'),[hour,setHour]=useState(8),[repair,setRepair]=useState('');
    const clock=project.variables[cycle.timeVariableId??''],grade=computeGrade(hour,cycle.phases??[]);
    const bg=grade?gradeToBackgroundStyle(grade.background):null,sp=grade?gradeToBackgroundStyle(grade.sprites):null;
    const duplicates=new Set<number>();
    const seen=new Set<number>();for(const p of cycle.phases??[]){const h=((p.atHour%24)+24)%24;if(seen.has(h))duplicates.add(h);seen.add(h);}
    return <section className="border rounded border-slate-600 p-3 space-y-3 mb-4 text-sm">
        {clock?.type==='number'?<label className="block">{t('f08.clock.start','Starting time (hours, 0–24)')}<NumberField mode="required" min={0} max={24} value={typeof clock.defaultValue==='number'?clock.defaultValue:8} onChange={value=>{if(value!==undefined)onUpdate({variables:{...project.variables,[clock.id]:{...clock,defaultValue:value}}});}}/><span>{t('f08.clock.binding','Clock value: {{name}}',{name:clock.name})}</span></label>:<div role="alert"><p>{t('f08.clock.missing','The clock needs a number variable. Pick one, or create a new clock.')}</p><select className="bg-slate-800 p-2" value={repair} onChange={e=>setRepair(e.target.value)}><option value="">{t('f08.clock.new','Create a new clock')}</option>{Object.values(project.variables).filter(v=>v.type==='number').map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select><button className="underline ml-3" onClick={()=>{const id=repair||crypto.randomUUID();onUpdate({dayNightCycle:{...cycle,timeVariableId:id},...(!repair?{variables:{...project.variables,[id]:{id,name:unusedSystemVariableName(project,'Time of Day'),type:'number',defaultValue:8,min:0,max:24,scope:'global',isInternal:true}}}:{})});}}>{t('f08.clock.repair','Apply clock link')}</button></div>}
        <div className="flex items-center gap-1.5"><label className="block"><input type="checkbox" checked={cycle.autoAdvance?.clockMode==='foreground-v1'} onChange={e=>onUpdate({dayNightCycle:{...cycle,autoAdvance:{...cycle.autoAdvance,enabled:cycle.autoAdvance?.enabled??false,secondsPerHour:cycle.autoAdvance?.secondsPerHour??60,clockMode:e.target.checked?'foreground-v1':undefined}}})}/>{t('f08.clock.accurate','Use accurate timing')}</label><HelpTip topic={t('f08.clock.accurate','Use accurate timing')}><p>{t('f08.clock.policy','When this is on, the clock keeps fractions of an hour and pauses while a pausing screen is open or a scene has a fixed time. It also won’t jump ahead after the game was hidden or the device froze. Dialogue doesn’t stop the clock.')}</p><p>{t('f08.clock.policyOff','When it’s off, the clock works the way it always has.')}</p></HelpTip></div>
                <p>{t('f08.clock.phases','Colors blend smoothly between the phase hours. 0 and 24 are both midnight.')}</p>
        {duplicates.size>0&&<p role="alert">{t('f08.clock.duplicate','Two phases use the same hour (0 and 24 count as the same midnight). Give each phase its own hour.')}</p>}
        {!cycle.phases?.length&&<p role="alert">{t('f08.clock.empty','Add a phase to see day/night colors.')}</p>}
        <label className="block">{t('f08.clock.preview','Preview at {{hour}} hours — sample only',{hour:hour.toFixed(2)})}<input className="w-full" type="range" min={0} max={24} step={.01} value={hour} onChange={e=>setHour(Number(e.target.value))}/></label>
        <div className="relative overflow-hidden rounded h-24" style={{background:'#aaa'}}><div className="absolute inset-0" style={{background:'linear-gradient(90deg,#174f75,#e9c375)',filter:bg?.filter}}/><div className="absolute inset-0" style={{background:bg?.overlayColor}}/><div className="absolute left-1/2 bottom-0 w-12 h-20 rounded-t-full" style={{background:'#c98c79',filter:sp?.filter}}><div className="absolute inset-0 rounded-t-full" style={{background:sp?.overlayColor}}/></div></div>
        <p>{t('f08.clock.sample','This sample shows how backgrounds and characters are tinted. Use Play to check your real scenes.')}</p>
    </section>;
}
