import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VNAnimationEffect } from '../../features/character/types';
import { UIActionType, type SetVariableAction } from '../../types/shared';
import { modernParticles } from '../../features/particles/model';
import { assetValues } from '../../utils/assetFolders';
import { CharacterSpotFields } from '../../features/particles/CharacterSpotFields';
import { VariablePicker } from '../variables/VariablePicker';
import { resolveBoolLabels } from '../../features/variables/booleanLabels';

const inputCls = 'bg-[var(--bg-primary)] text-white p-1 rounded-md border border-[var(--border-default)] text-xs min-w-0';

export const newAnimationEffect = (kind: VNAnimationEffect['kind']): VNAnimationEffect => kind === 'particles'
    ? { id: crypto.randomUUID(), kind, when: 'start', count: 1, x: 50, y: 5 }
    : kind === 'variable' ? { id: crypto.randomUUID(), kind, when: 'end', action: { type: UIActionType.SetVariable, variableId: '', operator: 'add', value: 1 } }
    : { id: crypto.randomUUID(), kind, when: 'start', volume: 1 };

export function effectsSummary(effects: VNAnimationEffect[] | undefined, t: (k: string, d: string, o?: any) => unknown): string {
    const count = (kind: VNAnimationEffect['kind']) => (effects ?? []).filter(e => e.kind === kind).length;
    const particles = count('particles'), sounds = count('sound'), variables = count('variable');
    if (!particles && !sounds && !variables) return String(t('anim.effectsNone', 'None. Hearts, sparkles or sounds as it plays.'));
    if (variables) return String(t('anim.effectsCountVars', 'Particles: {{p}} · Sounds: {{s}} · Variables: {{v}}', { p: particles, s: sounds, v: variables }));
    return String(t('anim.effectsCount', 'Particles: {{p}} · Sounds: {{s}}', { p: particles, s: sounds }));
}

const actionOf = (effect: VNAnimationEffect): SetVariableAction => effect.action ?? { type: UIActionType.SetVariable, variableId: '', operator: 'add', value: 1 };

export function variableEffectPatch(effect: VNAnimationEffect, variableId: string, type: string | undefined): Partial<VNAnimationEffect> {
    const a = actionOf(effect);
    if (type === 'boolean') return { action: { type: UIActionType.SetVariable, variableId, operator: 'set', value: a.value === false ? false : true } };
    const operator = a.operator === 'subtract' || a.operator === 'set' ? a.operator : 'add';
    return { action: { type: UIActionType.SetVariable, variableId, operator, value: typeof a.value === 'number' && Number.isFinite(a.value) ? a.value : 1 } };
}

export function AnimationEffectsFields({ effects, project, onChange }: { effects: VNAnimationEffect[]; project: VNProject; onChange: (next: VNAnimationEffect[]) => void }) {
    const { t } = useTranslation('characters');
    const recipes = Object.values(project.particleEffects ?? {}).filter(r => modernParticles(r.config));
    const sounds = assetValues(project.audio);
    const patch = (id: string, p: Partial<VNAnimationEffect>) => onChange(effects.map(e => e.id === id ? { ...e, ...p } : e));
    const num = (v: string, min: number, max: number, fallback: number) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; };
    const label = 'block text-xs text-[var(--text-secondary)]';
    return <div className="space-y-2">
        {!effects.length && <p className="text-xs text-[var(--text-muted)]">{t('anim.effectsEmpty', 'No effects yet. Add particles, a sound or a variable change below.')}</p>}
        {effects.map((e, i) => (
            <div key={e.id} data-anim-effect={e.kind} className="border border-[var(--border-default)] rounded-lg p-2 space-y-1.5">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">{e.kind === 'particles' ? t('anim.effectParticles', 'Particles') : e.kind === 'variable' ? t('ui:actionEditor.variable', 'Variable') : t('anim.effectSound', 'Sound')} {i + 1}</span>
                    <button onClick={() => onChange(effects.filter(x => x.id !== e.id))} className="text-xs text-red-400 hover:text-red-300">{t('anim.effectRemove', 'Remove')}</button>
                </div>
                {e.kind === 'variable' ? <VariableEffectFields effect={e} project={project} onChange={p => patch(e.id, p)} labelClass={label} /> : <>
                <label className={label}>{t('anim.effectWhen', 'When')}
                    <select value={e.when} onChange={ev => patch(e.id, { when: ev.target.value as VNAnimationEffect['when'] })} className={`${inputCls} w-full mt-0.5`}>
                        <option value="start">{t('anim.whenStart', 'Each time it starts')}</option>
                        <option value="end">{t('anim.whenEnd', 'Each time it ends')}</option>
                        <option value="both">{t('anim.whenBoth', 'Both')}</option>
                        {e.kind === 'sound' && <option value="loop">{t('anim.whenLoop', 'Loop while it plays')}</option>}
                        <option value="begin">{t('anim.whenBegin', 'Once, when it begins')}</option>
                    </select>
                </label>
                {e.when === 'begin' && <p className="text-[11px] text-[var(--text-muted)]" data-testid="effect-begin-note">{t('anim.whenBeginNote', 'When this animation takes over from another one. Not on its repeats.')}</p>}
                {e.kind === 'particles' ? <>
                    <label className={label}>{t('anim.effectParticle', 'Effect')}
                        <select value={e.particleEffectId ?? ''} onChange={ev => patch(e.id, { particleEffectId: ev.target.value || undefined })} className={`${inputCls} w-full mt-0.5`}>
                            <option value="">{t('anim.effectChoose', 'Choose an effect…')}</option>
                            {e.particleEffectId && !recipes.some(r => r.id === e.particleEffectId) && <option value={e.particleEffectId}>{t('anim.effectMissing', '(missing effect)')}</option>}
                            {recipes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                    </label>
                    {!recipes.length && <p className="text-[11px] text-amber-400">{t('anim.effectNoLibrary', 'Make an effect first in Systems → Particle effects.')}</p>}
                    <label className={label}>{t('anim.effectCount', 'How many')}
                        <input type="number" min="1" max="50" value={e.count ?? 1} onChange={ev => patch(e.id, { count: num(ev.target.value, 1, 50, 1) })} className={`${inputCls} w-full mt-0.5`} />
                    </label>
                    <CharacterSpotFields value={e} onChange={p => patch(e.id, p)} inputClass={inputCls} labelClass={label} />
                </> : <>
                    <label className={label}>{t('anim.effectSoundPick', 'Sound')}
                        <select value={e.audioId ?? ''} onChange={ev => patch(e.id, { audioId: ev.target.value || undefined })} className={`${inputCls} w-full mt-0.5`}>
                            <option value="">{t('anim.effectChooseSound', 'Choose a sound…')}</option>
                            {sounds.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                        </select>
                    </label>
                    <label className={label}>{t('anim.effectVolume', 'Volume (%)')}
                        <input type="number" min="0" max="100" step="5" value={Math.round((e.volume ?? 1) * 100)} onChange={ev => patch(e.id, { volume: num(ev.target.value, 0, 100, 100) / 100 })} className={`${inputCls} w-full mt-0.5`} />
                    </label>
                </>}
                </>}
            </div>
        ))}
        <div className="flex gap-2">
            <button onClick={() => onChange([...effects, newAnimationEffect('particles')])} className="text-xs px-2 py-1 rounded bg-fuchsia-600/30 hover:bg-fuchsia-600/50 text-white">+ {t('anim.addParticles', 'Particles')}</button>
            <button onClick={() => onChange([...effects, newAnimationEffect('sound')])} className="text-xs px-2 py-1 rounded bg-sky-600/30 hover:bg-sky-600/50 text-white">+ {t('anim.addSound', 'Sound')}</button>
            <button onClick={() => onChange([...effects, newAnimationEffect('variable')])} className="text-xs px-2 py-1 rounded bg-emerald-600/30 hover:bg-emerald-600/50 text-white">+ {t('ui:actionEditor.variable', 'Variable')}</button>
        </div>
    </div>;
}

const VARIABLE_EFFECT_TYPES: Array<'number' | 'boolean'> = ['number', 'boolean'];

function VariableEffectFields({ effect, project, onChange, labelClass }: { effect: VNAnimationEffect; project: VNProject; onChange: (p: Partial<VNAnimationEffect>) => void; labelClass: string }) {
    const { t } = useTranslation('characters');
    const action = actionOf(effect), set = (p: Partial<SetVariableAction>) => onChange({ action: { ...action, ...p } });
    const variable = action.variableId ? project.variables?.[action.variableId] : undefined;
    const yesNo = variable?.type === 'boolean';
    const operator = action.operator === 'subtract' || action.operator === 'set' ? action.operator : 'add';
    const bool = yesNo ? resolveBoolLabels(variable, String(t('ui:actionsList.true', 'Yes')), String(t('ui:actionsList.false', 'No'))) : null;
    return <>
        <p className="text-[11px] text-[var(--text-muted)]" data-testid="variable-effect-when">{t('anim.effectVariableWhen', 'Each time the animation finishes. Every repeat of a repeating animation counts; one that is cut short doesn’t.')}</p>
        <div className={labelClass}>
            {t('ui:actionEditor.variable', 'Variable')}
            <div className="mt-0.5">
                <VariablePicker value={action.variableId ?? ''} allowedTypes={VARIABLE_EFFECT_TYPES} className="text-xs"
                    onChange={(id, picked) => onChange(variableEffectPatch(effect, id, (picked ?? project.variables?.[id])?.type))} />
            </div>
        </div>
        {action.variableId && !variable && <p className="text-[11px] text-amber-400" role="status">{t('anim.effectVariableMissing', 'This variable is gone. Choose another one.')}</p>}
        <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))' }}>
            <label className={labelClass}>{t('anim.effectVariableHow', 'What happens')}
                <select value={yesNo ? 'set' : operator} disabled={yesNo} onChange={ev => set({ operator: ev.target.value as SetVariableAction['operator'] })} className={`${inputCls} w-full mt-0.5`}>
                    {!yesNo && <option value="add">{t('ui:actionsList.addOp', 'Add')}</option>}
                    {!yesNo && <option value="subtract">{t('ui:actionsList.subtract', 'Subtract')}</option>}
                    <option value="set">{t('ui:actionsList.setTo', 'Set to')}</option>
                </select>
            </label>
            {yesNo
                ? <label className={labelClass}>{t('ui:actionEditor.value', 'Value')}
                    <select value={action.value === false ? 'false' : 'true'} onChange={ev => set({ value: ev.target.value === 'true' })} className={`${inputCls} w-full mt-0.5`}>
                        <option value="true">{bool!.yes}</option>
                        <option value="false">{bool!.no}</option>
                    </select>
                </label>
                : <label className={labelClass}>{operator === 'set' ? t('ui:actionEditor.value', 'Value') : t('anim.effectVariableAmount', 'Amount')}
                    <input type="number" step="any" value={typeof action.value === 'number' && Number.isFinite(action.value) ? action.value : 1}
                        onChange={ev => { const n = parseFloat(ev.target.value); if (Number.isFinite(n)) set({ value: n }); }} className={`${inputCls} w-full mt-0.5`} />
                </label>}
        </div>
    </>;
}
