import React from 'react';
import {useTranslation} from 'react-i18next';
import type {RecoveryOrigin} from '../utils/recoveryOrigin';

export default function ProjectRecoveryStatus({health,lastSaved,retry,origin,isDirty=false}:{health?:'idle'|'saving'|'healthy'|'failed';lastSaved:number|null;retry:()=>void;origin?:RecoveryOrigin;isDirty?:boolean}){
    const {t,i18n}=useTranslation('ui');
    const [collapsed,setCollapsed]=React.useState(()=>{try{return localStorage.getItem('flourish:recoveryStatusCollapsed')!=='0';}catch{return true;}});
    const detailsId=React.useId();
    const toggle=()=>{const next=!collapsed;setCollapsed(next);try{localStorage.setItem('flourish:recoveryStatusCollapsed',next?'1':'0');}catch{}};
    if(!origin&&(!health||health==='idle'))return null;
    return <div role="status" className={`px-4 py-2 text-sm border-b text-[var(--text-primary)] ${health==='failed'?'border-yellow-500/40 bg-yellow-950/30':'border-[var(--border-default)] bg-[var(--bg-secondary)]'}`}>
        <button type="button" aria-expanded={!collapsed} aria-controls={detailsId} onClick={toggle} className="float-right ml-3 underline rounded px-1 focus-visible:outline">
            {collapsed?t('clarity.recoveryStatus.showDetails','Show recovery details'):t('clarity.recoveryStatus.hideDetails','Collapse recovery details')}
        </button>
        {collapsed&&<p>
            {health==='failed'?t('clarity.recoveryStatus.failedShort','Automatic recovery is unavailable.'):
                health==='saving'?t('clarity.recoveryStatus.savingShort','Updating recovery copy…'):
                origin?t('clarity.recoveryStatus.openedShort','Recovery copy opened.'):
                t('clarity.recoveryStatus.readyShort','Automatic recovery copy updated.')}
            {isDirty&&<> {t('clarity.recoveryStatus.unsavedShort','Unsaved project changes.')}</>}
            {health==='failed'&&<button type="button" className="underline px-2 focus-visible:outline" onClick={retry}>{t('clarity.recoveryStatus.retry','Retry recovery')}</button>}
        </p>}
        <div id={detailsId} hidden={collapsed}>
        {origin&&<p>{t('localization.recoveryStatus.opened', '{{label}} opened from {{time}}. Other recovery copies were retained. Your first Save asks for a file location.', {label:origin.label,time:new Date(origin.savedAt).toLocaleString(i18n?.resolvedLanguage || i18n?.language)})}</p>}
        {health==='healthy'&&lastSaved&&<p>{t('clarity.recoveryStatus.backup','Automatic recovery copy updated:')} {new Date(lastSaved).toLocaleTimeString(i18n?.resolvedLanguage || i18n?.language)}.</p>}
        {isDirty&&<p>{t('clarity.recoveryStatus.unsaved','Your project has unsaved changes. Save the project file to include them.')}</p>}
        {health==='saving'&&<p>{t("localization.ProjectRecoveryStatus.updating_the_automatic_recovery_copy", "Updating the automatic recovery copy…")}</p>}
        {health==='failed'&&<p>{t('clarity.recoveryStatus.failed','Automatic recovery is unavailable. This does not change the result of your last project file save.')} {lastSaved?t('localization.recoveryStatus.lastCopy','Last successful copy: {{time}}.',{time:new Date(lastSaved).toLocaleString(i18n?.resolvedLanguage || i18n?.language)}):t('localization.recoveryStatus.noCopy','No recovery copy has been confirmed in this window.')} <button className="underline px-2 focus-visible:outline" onClick={retry}>{t("clarity.recoveryStatus.retry", "Retry recovery")}</button></p>}
        </div>
        <div className="clear-both" />
    </div>;
}
