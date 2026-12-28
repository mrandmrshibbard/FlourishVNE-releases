import React, { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { createCommonEventParameter, type CommonEventParameter } from '../../types/commonEvents';
import type { VNVariable } from '../../features/variables/types';
export const EventParametersContext = createContext<CommonEventParameter[]>([]);
export function useEventParameterDefinitions(): Record<string, VNVariable> {
    return Object.fromEntries(useContext(EventParametersContext).map(p => [p.id, { ...p, scope: 'local' as const }]));
}
export default function EventParametersEditor({ parameters, onChange }: { parameters: CommonEventParameter[]; onChange: (p: CommonEventParameter[]) => void }) {
    const { t } = useTranslation('commonEvents');
    const update = (index: number, patch: Partial<CommonEventParameter>) => onChange(parameters.map((p, i) => i === index ? { ...p, ...patch } : p));
    return <section className="space-y-2 text-sm">
        <h4>{t('inputs.title', 'Event inputs')}</h4>
        <p>{t("clarity.inputs.help", "Inputs are values you hand this event each time it runs. For example, a Give Coins event with an Amount input: 50 for one reward, 100 for another. Changing an input never changes the variable it came from.")}</p>
        {parameters.map((p, i) => <div key={p.id} className="border rounded p-2 space-y-2">
            <input aria-label={t('inputs.name', 'Input name')} className="w-full bg-[var(--bg-primary)] border p-2" value={p.name} onChange={e => update(i, { name: e.target.value })} />
            <select aria-label={t('inputs.type', 'Input type')} className="w-full bg-[var(--bg-primary)] border p-2" value={p.type} onChange={e => update(i, { type: e.target.value as CommonEventParameter['type'] })}>
                <option value="string">{t('inputs.text', 'Text')}</option><option value="number">{t('inputs.number', 'Number')}</option><option value="boolean">{t('inputs.boolean', 'Yes / No')}</option>
            </select>
            <label>{t('inputs.default', 'Default value')}
                {p.type === 'boolean' ? <select className="w-full bg-[var(--bg-primary)] border p-2" value={String(p.defaultValue)} onChange={e => update(i, { defaultValue: e.target.value === 'true' })}>
                    <option value="true">{t('inputs.yes', 'Yes')}</option><option value="false">{t('inputs.no', 'No')}</option>
                </select> : <input className="w-full bg-[var(--bg-primary)] border p-2" value={String(p.defaultValue)} onChange={e => update(i, { defaultValue: p.type === 'number' && e.target.value.trim() && Number.isFinite(Number(e.target.value)) ? Number(e.target.value) : e.target.value })} />}
            </label>
            <button className="text-red-300" onClick={() => onChange(parameters.filter((_, index) => index !== i))}>{t('inputs.remove', 'Remove input')}</button>
        </div>)}
        <button className="text-sky-300 underline" onClick={() => onChange([...parameters, createCommonEventParameter(t('inputs.newName', 'New input'))])}>{t('inputs.add', 'Add input')}</button>
    </section>;
}
