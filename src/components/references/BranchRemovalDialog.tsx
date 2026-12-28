import React from 'react';
import type {BranchRemoval} from '../../utils/branchRemoval';
import {useReferenceModal} from './useReferenceModal';
import {commandDescription,referenceLocation} from '../../utils/referencePresentation';
export default function BranchRemovalDialog({review,stale,onCancel,onApply,t=(_key:string,text:string)=>text}:{review:BranchRemoval;stale:boolean;onCancel:()=>void;onApply:(remove:boolean)=>void;t?:(key:string,text:string)=>string}){
 const root=useReferenceModal(onCancel);
 const payload:any='payload' in review.keep?review.keep.payload:{},location=payload.sceneId?['scenes',payload.sceneId]:['commonEvents',payload.commonEventId];
 const list=(commands:typeof review.beforeCommands)=><ol className="list-decimal pl-5 max-h-52 overflow-auto space-y-1 text-sm">{commands.map(c=><li key={c.id}>{commandDescription(review.before,c,t)}</li>)}</ol>;
 const count=review.beforeCommands.filter(c=>!review.removeCommands?.some(next=>next.id===c.id)).length;
 return <div ref={root} role="dialog" aria-modal="true" aria-labelledby="branch-removal-title" className="fixed inset-0 z-[100001] bg-black/70 flex items-center justify-center p-4">
  <section className="bg-[var(--bg-secondary)] text-[var(--text-primary)] border rounded-xl p-5 w-full max-w-3xl max-h-[90vh] flex flex-col">
   <h2 id="branch-removal-title" className="text-lg font-semibold shrink-0">{t('ui:clarity.branch.title','What should happen to the commands in this branch?')}</h2>
   <div className="min-h-0 overflow-auto my-3 space-y-3 pr-2"><p className="font-medium">{referenceLocation(review.before,location,t)}</p>
    <p>{t('ui:clarity.branch.intro','Nothing has changed yet. Compare the two options before choosing. Commands outside the part being removed keep their order.')}</p>
    <details><summary>{t('ui:clarity.branch.before','Current command order')}</summary>{list(review.beforeCommands)}</details>
    <section className="border rounded p-3"><h3 className="font-semibold">{t('ui:clarity.branch.keep','Remove the divider, keep its commands')}</h3><p className="text-sm my-2">{t('ui:clarity.branch.keepEffect','Commands that used to be either/or may now run one after the other. Check the order below so your story doesn’t play both by mistake.')}</p><details><summary>{t('ui:clarity.branch.keepPreview','Command order after keeping them')}</summary>{list(review.keepCommands)}</details></section>
    {review.removeCommands&&<section className="border rounded p-3"><h3 className="font-semibold">{t('ui:clarity.branch.delete','Delete this part and its commands')}</h3><p className="text-sm my-2">{t('ui:clarity.branch.deleteEffect','This removes the selected part of the branch and the commands inside it. Entries removed, including branch dividers:')} {count}.</p><details><summary>{t('ui:clarity.branch.removed','What will be removed')}</summary>{list(review.beforeCommands.filter(c=>!review.removeCommands!.some(next=>next.id===c.id)))}</details><details className="mt-2"><summary>{t('ui:clarity.branch.after','Command order after deleting them')}</summary>{list(review.removeCommands)}</details></section>}
    {stale&&<p role="alert">{t('ui:clarity.branch.stale','Your project changed while this review was open. Cancel and try again to review the latest commands.')}</p>}
   </div>
   <div className="flex flex-wrap gap-3 shrink-0"><button autoFocus className="border rounded px-3 py-2" onClick={onCancel}>{t('ui:clarity.branch.cancel','Cancel')}</button><button disabled={stale} className="border rounded px-3 py-2 disabled:opacity-50" onClick={()=>onApply(false)}>{t('ui:clarity.branch.keepButton','Keep commands, remove divider')}</button>{review.remove&&<button disabled={stale} className="border rounded px-3 py-2 text-red-300 disabled:opacity-50" onClick={()=>onApply(true)}>{t('ui:clarity.branch.deleteButton','Delete this part and its commands')}</button>}</div>
  </section>
 </div>;
}
