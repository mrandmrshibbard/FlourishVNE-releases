import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { PointerFeedback, PointerEffectUse } from '../player-controls/types';
import { ParticleFields, particleFieldClass as field, particleButtonClass as button } from '../particles/ParticleFields';
import ParticleLibrary, { ParticleDialog } from '../particles/ParticleLibrary';
import { modernParticles } from '../particles/model';
import { feedbackConfig, type ClickFeedbackPolicy } from './model';
import { assetValues } from '../../utils/assetFolders';

export function ClickFeedbackFields({ value, onPatch }: { value: ClickFeedbackPolicy; onPatch: (patch: ClickFeedbackPolicy) => void }) {
    const { t } = useTranslation('ui');
    return <div className="space-y-2 text-sm">
        <label className="block"><input type="checkbox" checked={value.useGlobalClickFeedback !== false} onChange={e => onPatch({ useGlobalClickFeedback: e.target.checked })} /> {t('pointerFeedback.useGlobal')}</label>
        {value.useGlobalClickFeedback !== false && value.clickSoundId && <label className="block"><input type="checkbox" checked={value.alsoPlayGlobalSound === true} onChange={e => onPatch({ alsoPlayGlobalSound: e.target.checked })} /> {t('pointerFeedback.alsoGlobal')}</label>}
    </div>;
}
export default function PointerFeedbackEditor({ project, onChange }: { project: VNProject; onChange: (value: PointerFeedback | undefined) => void }) {
    const { t } = useTranslation('ui'), tr = (key: string) => t('pointerFeedback.' + key), [library, setLibrary] = useState(false), value = project.ui.pointerFeedback ?? {};
    const patch = (next: Partial<PointerFeedback>) => { const result = { ...value, ...next }; for (const key of Object.keys(result)) if (result[key] === undefined) delete result[key]; onChange(Object.keys(result).length ? result : undefined); };
    const recipes = Object.values(project.particleEffects ?? {}).filter(recipe => modernParticles(recipe.config));
    const number = (label: string, n: number, min: number, max: number, change: (value: number) => void) => <label className="block">{tr(label)}<input className={field} type="number" min={min} max={max} value={n} onChange={e => { const v = e.currentTarget.valueAsNumber; if (Number.isFinite(v)) change(Math.min(max, Math.max(min, v))); }} /></label>;
    const channel = (key: 'trail' | 'burst') => {
        const use = value[key], config = feedbackConfig(project.particleEffects, use);
        const change = (update: Partial<PointerEffectUse> & Record<string, unknown>) => patch({ [key]: { ...use, ...update } });
        return <fieldset className="border rounded p-3 space-y-2"><legend>{tr(key)}</legend>
            <label className="block">{tr('effect')}<select className={field} value={use?.particleEffectId ?? ''} onChange={e => patch({ [key]: e.target.value ? { ...(key === 'trail' ? { mode: 'distance', rate: 30, spacing: 12 } : { count: 12 }), ...use, particleEffectId: e.target.value } : undefined })}>
                <option value="">{tr('off')}</option>{use?.particleEffectId && !recipes.some(r => r.id === use.particleEffectId) && <option value={use.particleEffectId}>{tr('unavailable')}</option>}{recipes.map(recipe => <option key={recipe.id} value={recipe.id}>{recipe.name}</option>)}
            </select></label>
            {use && <>{key === 'trail' && value.trail ? <><label className="block">{tr('emitBy')}<select className={field} value={value.trail.mode} onChange={e => change({ mode: e.target.value })}><option value="distance">{tr('distance')}</option><option value="time">{tr('time')}</option></select></label>
                {value.trail.mode === 'time' ? number('rate', value.trail.rate, 0, 120, rate => change({ rate })) : number('spacing', value.trail.spacing, 1, 4096, spacing => change({ spacing }))}</> : number('count', value.burst?.count ?? 12, 0, 256, count => change({ count }))}
                <div className="grid grid-cols-2 gap-2">{number('offsetX', use.offsetX ?? 0, -4096, 4096, offsetX => change({ offsetX }))}{number('offsetY', use.offsetY ?? 0, -4096, 4096, offsetY => change({ offsetY }))}</div>
                {config ? <details><summary>{tr('customize')}</summary><p className="my-2">{tr('overrideHint')}</p><button className={button} type="button" disabled={!use.overrides} onClick={() => change({ overrides: undefined })}>{tr('reset')}</button><ParticleFields pointer project={project} value={config} onPatch={overrides => change({ overrides: { ...use.overrides, ...overrides } })} /></details> : <p>{tr('unavailable')}</p>}
            </>}
        </fieldset>;
    };
    return <section className="space-y-3 text-sm" data-pointer-feedback-editor>
        <h4 className="font-semibold">{tr('title')}</h4><p>{tr('hint')}</p>
        <button type="button" className={button} onClick={() => setLibrary(true)}>{tr('library')}</button>
        {channel('trail')}{channel('burst')}
        <label className="block">{tr('sound')}<select className={field} value={value.clickSoundId ?? ''} onChange={e => patch({ clickSoundId: e.target.value || undefined })}><option value="">{tr('off')}</option>{assetValues(project.audio).map(audio => <option key={audio.id} value={audio.id}>{audio.name}</option>)}</select></label>
        <label className="block">{tr('scope')}<select className={field} value={value.scope ?? 'controls'} onChange={e => patch({ scope: e.target.value as PointerFeedback['scope'] })}><option value="controls">{tr('controls')}</option><option value="area">{tr('area')}</option></select></label>
        <label className="block">{tr('placement')}<select className={field} value={value.placement ?? 'above'} onChange={e => patch({ placement: e.target.value as PointerFeedback['placement'] })}><option value="above">{tr('above')}</option><option value="below">{tr('below')}</option></select></label>
        <label className="block"><input type="checkbox" checked={value.menus === true} onChange={e => patch({ menus: e.target.checked })} /> {tr('menus')}</label>
        <p>{tr('limits')}</p><p>{tr('playerSettings')}</p>
        {library && <ParticleDialog onClose={() => setLibrary(false)}><ParticleLibrary onNavigate={() => setLibrary(false)} /></ParticleDialog>}
    </section>;
}
