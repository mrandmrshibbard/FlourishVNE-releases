import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { useEventParameterDefinitions } from './EventParametersEditor';
import type { RuntimeValues } from '../../utils/runtimeRules';
export default function EventArgumentsEditor({ project, call, onChange }: { project: VNProject; call: { commonEventId: string; arguments?: RuntimeValues; argumentVariables?: Record<string, string> }; onChange: (patch: Partial<typeof call>) => void }) {
    const { t } = useTranslation('commonEvents');
    const locals = useEventParameterDefinitions();
    const event = project.commonEvents?.[call.commonEventId];
    return <div className="space-y-2 text-sm">{!!event?.parameters?.length&&<p>{t('clarity.eventValues','Choose the values to give this event each time this command runs. For example, send an Amount of 50 to a Give Coins event. Choosing a variable uses its value at that moment.')}</p>}{(event?.parameters ?? []).map(p => {
        const mode = call.argumentVariables?.[p.id] !== undefined ? 'variable' : call.arguments?.[p.id] !== undefined ? 'value' : 'default';
        return <label className="block" key={p.id}>{p.name}
            <select className="w-full bg-[var(--bg-primary)] border p-2" value={mode} onChange={e => {
                const args = { ...call.arguments }, vars = { ...call.argumentVariables }; delete args[p.id]; delete vars[p.id];
                if (e.target.value === 'value') args[p.id] = p.defaultValue;
                if (e.target.value === 'variable') vars[p.id] = '';
                onChange({ arguments: args, argumentVariables: vars });
            }}>
                <option value="default">{t('arguments.default', 'Use default: {{value}}', { value: String(p.defaultValue) })}</option>
                <option value="value">{t('arguments.value', 'A value I enter')}</option>
                <option value="variable">{t('arguments.variable', 'A variable’s current value')}</option>
            </select>
            {mode === 'variable' ? <select className="w-full bg-[var(--bg-primary)] border p-2" value={call.argumentVariables?.[p.id] ?? ''} onChange={e => onChange({ argumentVariables: { ...call.argumentVariables, [p.id]: e.target.value } })}>
                <option value="">{t('arguments.choose', 'Choose a variable')}</option>
                {Object.values({ ...project.variables, ...locals }).filter(v => v.type === p.type).map(v => <option value={v.id} key={v.id}>{v.name}</option>)}
            </select> : mode === 'value' && (p.type === 'boolean' ? <select className="w-full bg-[var(--bg-primary)] border p-2" value={String(call.arguments?.[p.id])} onChange={e => onChange({ arguments: { ...call.arguments, [p.id]: e.target.value === 'true' } })}>
                <option value="true">{t('inputs.yes', 'Yes')}</option><option value="false">{t('inputs.no', 'No')}</option>
            </select> : <input className="w-full bg-[var(--bg-primary)] border p-2" value={String(call.arguments?.[p.id] ?? '')} onChange={e => onChange({ arguments: { ...call.arguments, [p.id]: e.target.value } })} />)}
        </label>;
    })}</div>;
}
