import React, {useCallback,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {useTranslation} from 'react-i18next';
import {createPortal} from 'react-dom';
import type {VNProject} from '../types/project';
import type {ProjectAction} from '../state/actions';
import {projectTransaction} from '../state/projectTransaction';
import {rootReducer} from '../state/rootReducer';
import {studioDrafts} from '../utils/studioDraftRegistry';
import {readDraftRecords,writeDraftRecord,parseDraft,type RecoveryRecord} from '../utils/draftRecovery';

export default function StudioRecoveryPanel({project,dispatch}:{project?:VNProject;dispatch?:(action:ProjectAction)=>unknown}) {
    const {t,i18n}=useTranslation('ui');
    const version=useSyncExternalStore(studioDrafts.subscribe,studioDrafts.snapshot,studioDrafts.snapshot);
    const [open,setOpen]=useState(false),[records,setRecords]=useState<RecoveryRecord[]>([]),[error,setError]=useState('');
    const [storageIssue,setStorageIssue]=useState<{kind:'partial'|'unavailable';detail?:string}|null>(null),[loaded,setLoaded]=useState(false);
    const storageError=storageIssue?.kind==='partial'
        ?t('localization.recovery.storagePartial','Some backup copies couldn’t be read or saved. Nothing was deleted. Check that you have free disk space, then try again.')
        :storageIssue?t('localization.recovery.storageUnavailable','Recovery storage is unavailable: {{error}}',{error:storageIssue.detail??''}):'';
    const [remote,setRemote]=useState<any[]>([]),[owner,setOwner]=useState<number>();
    const [confirm,setConfirm]=useState<string>(),[busy,setBusy]=useState(false);
    const loadSequence=useRef(0),dialogRef=useRef<HTMLDivElement>(null);
    const refresh=useCallback(async()=>{
        const sequence=++loadSequence.current;
        try {
            const result:any=await readDraftRecords();if(sequence!==loadSequence.current)return;
            setRecords(result.records);setRemote(result.active||[]);setOwner(result.owner);
            setStorageIssue(result.errors.length?{kind:'partial'}:null);
        } catch(err){if(sequence===loadSequence.current)setStorageIssue({kind:'unavailable',detail:String(err)});}
        finally {if(sequence===loadSequence.current)setLoaded(true);}
    },[]);
    useEffect(()=>{void refresh();},[refresh,version]);
    const review=useCallback(()=>{for(const entry of studioDrafts.active()){entry.prepare?.();entry.refresh?.();}setOpen(true);void refresh();},[refresh]);
    useEffect(()=>{const openPanel=()=>review();window.addEventListener('flourish:studio-recovery',openPanel);return()=>window.removeEventListener('flourish:studio-recovery',openPanel);},[review]);
    useEffect(()=>{
        window.addEventListener('flourish-review-drafts',review);
        const api=(window as any).electronAPI;
        const stopReview=api?.onReviewStudioDrafts?.(review),stopChanged=api?.onStudioDraftsChanged?.(()=>void refresh());
        return()=>{window.removeEventListener('flourish-review-drafts',review);stopReview?.();stopChanged?.();};
    },[refresh,review]);
    useEffect(()=>{if(open)dialogRef.current?.focus();},[open]);
    const byId=new Map<string,RecoveryRecord>(records.map(r=>[r.id,r] as const));
    for(const entry of studioDrafts.active())byId.set(entry.id,entry);
    const rows=[...byId.values()];
    let unreadable=false;
    const currentIds=new Set(rows.filter(record=>{try{return parseDraft(record).projectId===project?.id;}catch{unreadable=true;return false;}}).map(record=>record.id));
    for(const entry of remote)if(entry.active&&entry.projectId===project?.id)currentIds.add(entry.id);
    const attention=error||storageError||unreadable||studioDrafts.active().some(entry=>entry.error);
    const buttonLabel=attention?t('clarity.recovery.needsAttention','Recovery needs attention'):currentIds.size?t('clarity.recovery.pending','Unapplied work')+` (${currentIds.size})`:rows.length?t('clarity.recovery.copies','Recovery copies')+` (${rows.length})`:t('clarity.recovery.neutral','Recovery');
    const saveFile=(name:string,content:string,type='application/json')=>{
        const url=URL.createObjectURL(new Blob([content],{type}));const link=document.createElement('a');
        link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    const act=async(work:()=>Promise<void>)=>{setBusy(true);setError('');try{await work();await refresh();}catch(err){setError(String(err));}finally{setBusy(false);}};
    const apply=async(record:RecoveryRecord)=>{
        const current=studioDrafts.entries.get(record.id);
        if(current?.active&&current.revision!==record.revision)throw Error(t("localization.StudioRecoveryPanel.the_draft_changed_review_its_latest_revision_before_applying", "The draft changed. Review its latest revision before applying."));
        const value=parseDraft(record);
        if(!project||!dispatch||project.id!==value.projectId)throw Error(t("localization.StudioRecoveryPanel.open_the_matching_project_before_applying_this_draft", "Open the matching project before applying this draft."));
        const allowed=new Set(['UPDATE_SCRIPT','UPDATE_UI_ELEMENT','APPLY_CHARACTER_LAYOUT','ADD_ASSET','UPDATE_CHARACTER_ANIMATION']);
        if(value.kind==='project-operation'&&value.guard.path.length===0&&value.actions.every(a=>a.type==='RESTORE_PROJECT_SNAPSHOT'&&a.payload.id===value.projectId))allowed.add('RESTORE_PROJECT_SNAPSHOT');
        if(!value.actions.length||value.actions.some(a=>!allowed.has(a.type)))throw Error(t("localization.StudioRecoveryPanel.this_recovery_format_needs_a_compatible_editor_export_a", "This recovery format needs a compatible editor. Export a copy to retain it."));
        for(const action of value.actions)if(action.type==='ADD_ASSET'&&(project[action.payload.assetType] as any)?.[action.payload.asset.id])throw Error(t("localization.StudioRecoveryPanel.this_recovered_asset_already_exists_keep_it_or_discard", "This recovered asset already exists. Keep it or discard the redundant recovery copy."));
        const accepted=projectTransaction(dispatch as React.Dispatch<ProjectAction>,'Apply recovered '+value.label,send=>{value.actions.forEach(send);return true;},value.guard);
        if(!accepted)throw Error(t("localization.StudioRecoveryPanel.the_original_target_changed_or_is_missing_your_recovery", "The item this backup was for has changed or is gone. Your backup copy is still here — export it, or go back to the original studio to review it."));
        const local=studioDrafts.entries.get(record.id);
        if(local?.active){await studioDrafts.finish(record.id,'applied');local.close();}
        else await writeDraftRecord({id:record.id,revision:record.revision+1,data:'',discarded:true});
    };
    const exportProjectCopy=async(record:RecoveryRecord)=>{
        const value=parseDraft(record);
        if(!value.baseProject||value.baseProject.id!==value.projectId)throw Error(t("localization.StudioRecoveryPanel.this_older_recovery_copy_has_no_original_project_snapshot", "This older recovery copy has no original project snapshot. Keep its exported recovery file."));
        const copy=rootReducer(structuredClone(value.baseProject),{type:'APPLY_PROJECT_TRANSACTION',payload:{label:'Recover into a separate project copy',guard:value.guard,actions:value.actions}});
        const {exportProject}=await import('../utils/projectPackager');
        const result=await exportProject(copy);
        if(!result.saved)throw Error(t("localization.StudioRecoveryPanel.no_project_copy_was_saved_the_recovery_draft_is", "No project copy was saved. The recovery draft is unchanged."));
    };
    const discard=async(record:RecoveryRecord)=>{
        const local=studioDrafts.entries.get(record.id);
        if(local?.active&&local.revision!==record.revision)throw Error(t("localization.StudioRecoveryPanel.the_draft_changed_review_its_latest_revision_before_discarding", "The draft changed. Review its latest revision before discarding."));
        if(local?.active){await studioDrafts.finish(record.id,'discard');local.close();}
        else await writeDraftRecord({id:record.id,revision:record.revision+1,data:'',discarded:true});
        setConfirm(undefined);
    };
    return <>
        {!(project&&!attention&&!currentIds.size&&!rows.length&&!open)&&<button type="button" onClick={review} className="fixed bottom-3 right-3 z-[9999] rounded-lg border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)] px-3 py-2 text-sm shadow-lg">{buttonLabel}</button>}
        {open&&createPortal(<div className="fixed inset-0 z-[200000] bg-black/80 flex items-center justify-center p-4" onMouseDown={e=>e.stopPropagation()}>
            <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('clarity.recovery.title','Studio drafts and recovery')} data-studio-recovery className="w-full max-w-3xl max-h-[90vh] overflow-auto rounded-xl bg-[var(--bg-primary)] text-[var(--text-primary)] p-5 border border-[var(--border-default)] [&_button]:rounded-md [&_button]:border [&_button]:border-[var(--border-default)] [&_button]:px-3 [&_button]:py-2 [&_button:disabled]:opacity-50 [&_button]:hover:bg-[var(--bg-tertiary)] [&_button]:focus-visible:outline [&_button]:focus-visible:outline-2" onKeyDown={e=>{
                e.stopPropagation();
                if(e.key==='Escape'&&!busy)setOpen(false);
                if(e.key==='Tab'){
                    const controls=[...dialogRef.current!.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea, summary')].filter(e=>e.getClientRects().length>0);const index=controls.indexOf(document.activeElement as HTMLElement);
                    if((e.shiftKey&&index<=0)||(!e.shiftKey&&(index<0||index===controls.length-1))){e.preventDefault();(e.shiftKey?controls.at(-1):controls[0])?.focus();}
                }
            }}>
                <div className="flex justify-between gap-3"><h2 className="text-lg font-semibold">{t('clarity.recovery.title','Studio drafts and recovery')}</h2><button disabled={busy} onClick={()=>setOpen(false)}>{t("localization.StudioRecoveryPanel.close_recovery", "Close recovery")}</button></div>
                {!loaded&&<p className="my-4">{t('clarity.recovery.checking','Checking for recovery copies…')}</p>}
                {loaded&&!currentIds.size&&!attention&&<p className="my-4">{t('clarity.recovery.noPending','No unapplied studio work for this project. Nothing needs applying here.')}</p>}
                {(rows.length>0||currentIds.size>0)&&<p className="text-sm my-3">{t('clarity.recovery.draftHelp','Studio drafts are separate from saving your project — saving doesn’t apply a draft. Review a draft, then apply it, keep it for later or discard it.')}</p>}
                {loaded&&!rows.length&&!attention&&!currentIds.size&&<p className="text-sm my-3">{t('clarity.recovery.empty','No studio recovery copies are stored here. You can import an exported recovery copy below if you need one.')}</p>}
                {currentIds.size>0&&!rows.length&&<p>{t('clarity.recovery.otherWindow','Pending studio work is open in another window. Review it in that window while its recovery copy is being prepared.')}</p>}
                {(error||storageError)&&<div role="alert" className="text-amber-400 mb-3"><p>{t('clarity.recovery.error','This recovery step couldn’t finish. Keep this window open. If your disk is full, free some space and try again, or save the backup copy somewhere else.')}</p><details><summary>{t('clarity.details','Technical details')}</summary><p className="break-all">{error||storageError}</p></details>{storageError&&<button disabled={busy} onClick={()=>void refresh()}>{t('clarity.recovery.retry','Check recovery again')}</button>}</div>}
                {rows.map(record=>{
                    let value;try{value=parseDraft(record);}catch{return <div key={record.id} className="border p-3 my-2">{t("localization.StudioRecoveryPanel.unreadable_recovery_copy", "Unreadable recovery copy")}<button onClick={()=>saveFile(record.id+'.flourishdraft',JSON.stringify(record))}>{t("localization.StudioRecoveryPanel.export_original_copy", "Export original copy")}</button></div>;}
                    const local=studioDrafts.entries.get(record.id),other=remote.find(e=>e.id===record.id&&e.owner!==owner);
                    return <section key={record.id} className="border border-[var(--border-default)] rounded-lg p-3 my-3">
                        <h3 className="font-semibold">{value.label}</h3><p className="text-sm">{value.projectTitle} · {record.savedAt?`${t('clarity.recovery.savedAt','Backup saved:')} ${new Date(record.savedAt).toLocaleString(i18n?.resolvedLanguage || i18n?.language)}`:t('clarity.recovery.notBackedUp','Not yet backed up on this computer')}</p>
                        {local?.error&&<div className="text-amber-400 text-sm"><p>{t('clarity.recovery.localError','This studio has work that needs attention before it can close safely.')}</p><details><summary>{t('clarity.details','Technical details')}</summary><p className="break-all">{local.error}</p></details></div>}
                        {value.preview?.text!==undefined&&<textarea aria-label={t("localization.StudioRecoveryPanel.recovered_script_text", "Recovered script text")} readOnly value={value.preview.text} className="w-full h-36 my-2 bg-black/30 font-mono text-sm"/>}
                        {value.preview?.image?.startsWith('data:image/')&&<img src={value.preview.image} alt={t("localization.StudioRecoveryPanel.recovered_drawing", "Recovered drawing")} className="max-h-56 my-2 object-contain"/>}
                        {value.baseProject&&value.actions.length>0&&<p className="text-sm my-2">{t('clarity.recovery.separateHelp','If the item you edited has changed or been deleted, “Save draft as separate project” lets you look at the recovered work in a copy of its original project. That copy includes this draft but may not have your newer edits. Use a new file name so your current project stays safe.')}</p>}
                        {project?.id!==value.projectId&&<p className="text-sm my-2">{t('clarity.recovery.wrongProject','To apply this draft, first open its project:')} {value.projectTitle}.</p>}
                        <details className="my-3 text-sm"><summary>{t('clarity.recovery.choices','Which option should I use?')}</summary><dl className="space-y-2 mt-2"><div><dt className="font-medium">{t('clarity.recovery.applyLabel','Apply draft to project')}</dt><dd>{t('clarity.recovery.applyHelp','Adds these edits to the open project after checking that the original item has not changed. Save the project file afterwards.')}</dd></div><div><dt className="font-medium">{t('clarity.recovery.exportLabel','Export recovery copy')}</dt><dd>{t('clarity.recovery.exportHelp','Saves a file containing this draft for safekeeping. It does not apply the draft or save a playable project. Bring it back with Import a recovery copy.')}</dd></div><div><dt className="font-medium">{t('clarity.recovery.closeLabel','Keep recovery copy and close studio')}</dt><dd>{t('clarity.recovery.closeHelp','Closes the studio without adding its edits to the project. The recovery copy stays available for later.')}</dd></div><div><dt className="font-medium">{t('clarity.recovery.discardLabel','Discard this draft')}</dt><dd>{t('clarity.recovery.discardHelp','Removes this saved draft and its pending studio edits after you confirm. It does not undo work already applied to the project.')}</dd></div></dl></details>
                        <div className="flex flex-wrap gap-2 mt-2 text-sm">
                            {other?<button disabled={busy} onClick={()=>(window as any).electronAPI?.reviewStudioDraft(record.id)}>{t("localization.StudioRecoveryPanel.review_in_its_window", "Review in its window")}</button>:<>
                                {local?.active&&!local.detached&&value.kind!=='project-operation'&&<button disabled={busy} onClick={()=>{local.review();setOpen(false);}}>{t("localization.StudioRecoveryPanel.return_to_studio", "Return to studio")}</button>}
                                {local?.retiring?<button disabled={busy} onClick={()=>void act(()=>studioDrafts.finish(record.id,'discard'))}>{t("localization.StudioRecoveryPanel.retry_recovery_cleanup", "Retry recovery cleanup")}</button>:<>
                                <button disabled={busy||project?.id!==value.projectId||local?.unrecoverable} onClick={()=>void act(()=>apply(record))}>{t("clarity.recovery.applyLabel", "Apply draft to project")}</button>
                                {local?.active&&<button disabled={busy||local.unrecoverable} onClick={()=>void act(()=>studioDrafts.finish(record.id,'retain'))}>{t("clarity.recovery.closeLabel", "Keep recovery copy and close studio")}</button>}
                                </>}
                                <button disabled={busy} onClick={()=>setConfirm(record.id)}>{t("clarity.recovery.discardLabel", "Discard this draft")}</button>
                            </>}
                            <button disabled={busy} onClick={()=>saveFile(record.id+'.flourishdraft',JSON.stringify(record))}>{t("clarity.recovery.exportLabel", "Export recovery copy")}</button>
                            {value.baseProject&&value.actions.length>0&&<button disabled={busy} onClick={()=>void act(()=>exportProjectCopy(record))}>{t("localization.StudioRecoveryPanel.save_draft_as_separate_project", "Save draft as separate project")}</button>}
                            {value.preview?.image?.startsWith('data:image/png;base64,')&&<button onClick={()=>{const link=document.createElement('a');link.href=value.preview!.image!;link.download='recovered-drawing.png';link.click();}}>{t("localization.StudioRecoveryPanel.export_drawing_png", "Export drawing PNG")}</button>}
                            {value.preview?.text!==undefined&&<button onClick={()=>saveFile('recovered-script.txt',value.preview!.text!,'text/plain')}>{t("localization.StudioRecoveryPanel.export_script_text", "Export script text")}</button>}
                        </div>
                        {confirm===record.id&&<div className="mt-3 text-sm"><p>{t('clarity.recovery.confirm','Permanently discard this recovery copy and its pending edits?')} <strong>{value.label}</strong></p><button disabled={busy} onClick={()=>setConfirm(undefined)}>{t("localization.StudioRecoveryPanel.keep_it", "Keep it")}</button><button disabled={busy} className="ml-4 text-red-400" onClick={()=>void act(()=>discard(record))}>{t("localization.StudioRecoveryPanel.discard_permanently", "Discard permanently")}</button></div>}
                    </section>;
                })}
                <label className="block text-sm mt-4">{t("localization.StudioRecoveryPanel.import_a_recovery_copy", "Import a recovery copy")}<input type="file" accept=".flourishdraft" disabled={busy} onChange={e=>{
                    const file=e.target.files?.[0];e.target.value='';if(!file)return;
                    void act(async()=>{const imported=JSON.parse(await file.text());parseDraft(imported);await writeDraftRecord({id:'draft-'+crypto.randomUUID(),revision:1,data:imported.data});});
                }}/></label>
            </div>
        </div>,document.body)}
    </>;
}
