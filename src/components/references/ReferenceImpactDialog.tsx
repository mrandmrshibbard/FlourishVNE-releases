import React,{useState,useMemo} from 'react';
import {useReferenceModal} from './useReferenceModal';
import type {ReferenceChange,ReferenceDecision} from '../../utils/referenceChange';
import {replacementOwner} from '../../utils/referenceChange';
import {projectDefinitions,targetKey} from '../../utils/projectReferences';
import {definitionLabel,referenceLocation,openReferenceLocation,ReferenceTranslate} from '../../utils/referencePresentation';
import type {VNProject} from '../../types/project';
import {sameProjectValue} from '../../utils/projectHistory';
import {skipDeleteCheck,setSkipDeleteCheck} from '../../utils/editorPreferences';

export default function ReferenceImpactDialog({review,current,onApply,onCancel,t=(_key,text)=>text}:{t?:ReferenceTranslate;review:ReferenceChange;current:VNProject;onApply:(decisions:Record<string,ReferenceDecision>)=>void;onCancel:()=>void}){
 const root=useReferenceModal(onCancel),[decisions,setDecisions]=useState<Record<string,ReferenceDecision>>({}),[queries,setQueries]=useState<Record<string,string>>({});
 const [skip,setSkip]=useState(skipDeleteCheck);
 const definitions=useMemo(()=>projectDefinitions(review.candidate),[review.candidate]);
 const stale=!sameProjectValue(current,review.before),deleting=review.impacts.every(i=>i.reason==='delete');
 const needsChoice=(impact:ReferenceChange['impacts'][number])=>impact.references.length>0||impact.reason!=='delete';
 const apply=()=>{const quick=skip&&deleting;if(quick)setSkipDeleteCheck(true);
  const chosen=(k:string)=>{const d=decisions[k];return d&&!(d.policy==='replace'&&!d.replacementKey)?d:quick?{policy:'keep'} as ReferenceDecision:d;};
  onApply(Object.fromEntries(review.impacts.map(i=>[targetKey(i.target),needsChoice(i)?chosen(targetKey(i.target)):{policy:'keep'}])));};
 return <div ref={root} className="fixed inset-0 z-[10000] bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="reference-impact-title" onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')onCancel();}}>
  <section className="bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--border-default)] rounded-xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden p-6">
   <h2 id="reference-impact-title" className="text-xl font-semibold mb-3 shrink-0">{deleting?t('ui:referenceUx.deleteTitle','Check before deleting'):t('ui:referenceUx.changeTitle','Check what this change affects')}</h2>
   <div className="min-h-0 overflow-y-auto pr-2">
   <p className="text-sm mb-3">{t('ui:referenceUx.deleteIntro','Nothing has changed yet. The items below may be used elsewhere in your game. For each one with uses, choose another item to use instead or leave those uses for you to fix later.')}</p>
   <p className="text-sm mb-4 text-[var(--text-secondary)]">{t('ui:referenceUx.inspectCancels','Show in editor cancels this change so you can inspect the item safely. You can request the change again afterwards.')}</p>
   {stale&&<p role="alert" className="text-amber-300 mb-3">{t('ui:referenceUx.stale','Your project changed while this window was open. Cancel and try again to check the latest version.')}</p>}
   {review.impacts.map(impact=>{
    const key=targetKey(impact.target),choice=decisions[key],query=queries[key]??'';
    const owner=replacementOwner(review,decisions,impact.target);
    const options=definitions.filter(d=>d.category===impact.target.category&&targetKey(d)!==key&&(!owner||d.owner===owner)&&(d.category!=='variables'||d.value.type===impact.target.value.type));
    const matching=options.filter(d=>targetKey(d)===choice?.replacementKey||definitionLabel(review.before,d,t).toLowerCase().includes(query.toLowerCase()));
    return <fieldset key={key} className="border border-[var(--border-default)] rounded p-4 mb-3">
     <legend className="px-2 font-medium">{definitionLabel(review.before,impact.target,t)}</legend>
     <div className="flex justify-between gap-3 text-sm mb-3"><span>{impact.reason==='delete'?t('ui:referenceUx.removing','Will be deleted'):impact.reason==='rename'?t('ui:referenceUx.renaming','Will be renamed'):t('ui:referenceUx.changingType','Its value type will change')}</span><button type="button" className="underline shrink-0" onClick={()=>openReferenceLocation(impact.target.path,onCancel)}>{t('ui:referenceUx.showEditor','Show in editor')}</button></div>
     {impact.reason==='type'&&<p className="text-sm mb-2">{impact.target.value.type}: {JSON.stringify(impact.target.value.defaultValue)} → {impact.after?.value.type}: {JSON.stringify(impact.after?.value.defaultValue)}{t('ui:referenceUx.typeNotice','. Existing player saves are not rewritten. Test a copy of your project before releasing this change.')}</p>}
     {impact.reason==='rename'&&<p className="text-sm mb-2">{impact.target.name} → {impact.after?.name}{t('ui:referenceUx.renameNotice','. Other controls keep using this variable. Choose whether text that contains its old name should use the new name too.')}</p>}
     {!impact.references.length?<p className="text-sm mb-2">{t('ui:referenceUx.noUses','No uses were found elsewhere in the project.')}</p>:<>
      <h3 className="font-medium text-sm">{t('ui:referenceUx.usedHere','Used here')} ({impact.references.length})</h3>
      <ul className="my-2 space-y-2 max-h-48 overflow-auto">{impact.references.map((ref,i)=><li key={i} className="text-sm border-b border-[var(--border-default)] pb-2"><div>{referenceLocation(review.before,ref.beforePath??ref.path,t)}</div><button type="button" className="underline mt-1" onClick={()=>openReferenceLocation(ref.beforePath??ref.path,onCancel)}>{t('ui:referenceUx.showEditor','Show in editor')}</button></li>)}</ul>
     </>}
     {needsChoice(impact)&&<div className="mt-3">
      {options.length>5&&impact.reason!=='type'&&<label className="block text-sm mb-2">{t('ui:referenceUx.findReplacement','Find a replacement by name or command type')}<input className="block w-full bg-[var(--bg-secondary)] border rounded p-2 mt-1" value={query} onChange={e=>setQueries({...queries,[key]:e.target.value})}/></label>}
      <label className="block text-sm">{t('ui:referenceUx.whatNext','What should happen to these uses?')}<select className="block w-full bg-[var(--bg-secondary)] border rounded p-2 mt-1" value={choice?.replacementKey??(choice?.policy==='keep'?'__keep__':'')} onChange={e=>setDecisions({...decisions,[key]:e.target.value==='__keep__'?{policy:'keep'}:{policy:'replace',replacementKey:e.target.value}})}>
       <option value="">{t('ui:referenceUx.choose','Choose an option…')}</option>
       <option value="__keep__">{impact.reason==='delete'?t('ui:referenceUx.keepBroken','Delete it; I will fix these uses later'):t('ui:referenceUx.keepValues','Keep these uses as they are')}</option>
       {impact.after&&impact.target.name!==impact.after.name&&<option value="__renamed__">{t('ui:referenceUx.followRename','Update text to use the new variable name')}</option>}
       {impact.reason!=='type'&&matching.map(d=><option key={targetKey(d)} value={targetKey(d)}>{t('ui:referenceUx.useInstead','Use instead:')}{' '}{definitionLabel(review.before,d,t)}</option>)}
      </select></label>
      {query&&!matching.length&&<p className="text-sm mt-1">{t('ui:referenceUx.noMatches','No matching replacements. Try a different name or command type.')}</p>}
      {choice?.policy==='keep'&&impact.reason==='delete'&&<p className="text-sm text-amber-300 mt-2">{t('ui:referenceUx.brokenNotice','These uses will point to an item that no longer exists. Parts of your game may stop working until you fix them.')}</p>}
     </div>}
     <details className="mt-3 text-sm text-[var(--text-secondary)] select-text"><summary>{t('ui:referenceUx.details','Technical details')}</summary><p className="break-all">{impact.target.id}</p>{impact.references.map((ref,i)=><p className="break-all" key={i}>{ref.label}{ref.token?` (${ref.token})`:''}</p>)}</details>
    </fieldset>;
   })}
   <details className="text-sm text-[var(--text-secondary)]"><summary>{t('ui:referenceUx.checkLimits','What this check can find')}</summary><p className="mt-2">{t('ui:referenceUx.scanNotice','This checks the links set up with the visual editors. Custom scripts or extensions may use these items in ways this check cannot detect.')}</p></details>
   </div>
   <div className="flex justify-end items-center gap-3 mt-4 shrink-0">{deleting&&<label className="mr-auto flex items-center gap-2 text-sm text-[var(--text-secondary)]"><input type="checkbox" checked={skip} onChange={e=>setSkip(e.target.checked)}/>{t('ui:referenceUx.skipCheck','Don’t check before deleting (delete right away; Undo still works)')}</label>}<button autoFocus className="px-4 py-2 rounded border" onClick={onCancel}>{t('ui:referenceUx.cancel','Cancel')}</button><button className="px-4 py-2 rounded bg-indigo-600 disabled:opacity-50" disabled={stale||!(skip&&deleting)&&review.impacts.some(i=>needsChoice(i)&&(!decisions[targetKey(i.target)]||decisions[targetKey(i.target)].policy==='replace'&&!decisions[targetKey(i.target)].replacementKey))} onClick={apply}>{deleting?t('ui:referenceUx.confirmDelete','Confirm deletion'):t('ui:referenceUx.apply','Apply these choices')}</button></div>
  </section>
 </div>;
}
