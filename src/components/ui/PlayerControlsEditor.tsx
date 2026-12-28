import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProjectUI } from '../../features/ui/types';
import { FormField, TextInput, ColorInput } from './Form';
import { NumberField } from './NumberField';
import {FontFamilySelect} from './FontFamilySelect';

export const PLAYER_CONTROL_DEFAULTS = {
    savePageLabel:'Page', historyCountLabel:'entries', inputConfirmLabel:'Confirm',
    galleryCloseLabel:'Close', galleryPreviousLabel:'Previous picture', galleryNextLabel:'Next picture',
    galleryCloseHint:'Click anywhere (or ✕) to close', timerPrefix:'⏱',
    quickSavedLabel:'Saved', quickSaveFailedLabel:'Couldn’t save', quickLoadEmptyLabel:'No quick save yet', saveBlockedLabel:'You can’t save right now', keyboardDoneLabel:'Done',
};
export default function PlayerControlsEditor({ui,onUpdate}:{ui:VNProjectUI;onUpdate:(patch:Partial<VNProjectUI>)=>void}) {
    const {t}=useTranslation('ui');const values=ui.playerControls ?? {};
    const patch=(key:string,value:unknown)=>{const next={...values,[key]:value};if(value===undefined)delete next[key];onUpdate({playerControls:Object.keys(next).length?next:undefined});};
    return <details className="text-sm space-y-2"><summary>{t('f10.playerControls','Player labels and built-in controls')}</summary>
        <p>{t('f10.playerControlsHelp','Saved with this game. Leave a label empty to hide it; Reset brings back the built-in text. Gallery elements can set their own close hint. Translate your labels in Translation review.')}</p>
        <p>{t('f10.controlUnits','Sizes and insets here use screen pixels. They do not scale with the game resolution.')}</p>
        {Object.entries(PLAYER_CONTROL_DEFAULTS).map(([key,fallback])=><FormField key={key} label={t('f10.control.'+key,key.replace(/([a-z])([A-Z])/g,'$1 $2'))} hint={t('f10.builtIn','Built-in: {{value}}',{value:fallback})}>
            <TextInput value={values[key] ?? fallback} onChange={e=>patch(key,e.target.value)}/><button type="button" className="underline" disabled={values[key]===undefined} onClick={()=>patch(key,undefined)}>{t('common:reset','Reset')}</button>
        </FormField>)}
        {([['galleryControlInset',64],['galleryControlSize',40],['timerFontSize',14]] as const).map(([key,fallback])=><FormField key={key} label={t('f10.control.'+key,key)}>
            <NumberField mode="optional" value={values[key]} default={fallback} min={0} unit="px" onChange={value=>patch(key,value)}/>
        </FormField>)}
        {['galleryControlColor','galleryControlBackground','timerColor'].map(key=><FormField key={key} label={t('f10.control.'+key,key)}><ColorInput value={values[key] ?? (key==='galleryControlBackground'?'#000000':'#ffffff')} onChange={value=>patch(key,value)} allowAlpha/><button className="underline" onClick={()=>patch(key,undefined)}>{t('common:reset','Reset')}</button></FormField>)}
        <FormField label={t('f10.timerFont','Timer font')}><FontFamilySelect value={values.timerFontFamily} onChange={value=>patch('timerFontFamily',value)} optionalLabel={t('f10.inheritFont','Use the current screen font')}/></FormField>
    </details>;
}
