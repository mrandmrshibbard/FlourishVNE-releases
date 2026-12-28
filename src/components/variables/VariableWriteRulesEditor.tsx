import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { calculationTrace, type VariableWriteSpec } from '../../utils/variableWrite';
export default function VariableWriteRulesEditor({ project, spec, onChange }: { project: VNProject; spec: VariableWriteSpec; onChange: (patch: Partial<VariableWriteSpec>) => void }) {
    const { t } = useTranslation('ui');
    const def = project.variables[spec.variableId];
    const random = ['random', 'addRandom', 'subtractRandom'].includes(spec.operator) && spec.randomMode !== 'dice';
    const values = Object.fromEntries(Object.values(project.variables).map(v => [v.id, v.defaultValue]));
    return <div className="space-y-2 text-sm my-2">
        {random && <>
            <label>{t('writeRules.random', 'Kind of random number')}
                <select className="w-full bg-[var(--bg-primary)] border rounded p-2" value={spec.randomMode ?? ''} onChange={e => onChange({ randomMode: e.target.value as VariableWriteSpec['randomMode'] || undefined })}>
                    <option value="">{t('writeRules.inherit', 'Use project rules')}</option>
                    <option value="integer">{t('writeRules.integer', 'Whole numbers (min and max can both come up)')}</option>
                    <option value="continuous">{t('writeRules.continuous', 'Decimals (from min up to, but not including, max)')}</option>
                </select>
            </label>
            <p>{t('writeRules.range', 'Random numbers fall between {{min}} and {{max}}. The variable’s own limits are applied afterwards.', { min: spec.randomMin ?? (spec.operator === 'random' ? def?.min ?? 0 : 0), max: spec.randomMax ?? (spec.operator === 'random' ? def?.max ?? 100 : 100) })}</p>
        </>}
        {(spec.valueSource === 'calc' || spec.valueSource === 'variable') && <>
            <label>{t('writeRules.failure', 'If a calculation or input is invalid')}
                <select className="w-full bg-[var(--bg-primary)] border rounded p-2" value={spec.calculationFallback ?? ''} onChange={e => onChange({ calculationFallback: e.target.value as VariableWriteSpec['calculationFallback'] || undefined })}>
                    <option value="">{t('writeRules.inherit', 'Use project rules')}</option>
                    <option value="retain">{t('writeRules.retain', 'Keep the variable’s previous value')}</option>
                    <option value="value">{t("clarity.writeRules.fallback", "Use the replacement value below")}</option>
                </select>
            </label>
            {spec.calculationFallback === 'value' && <input className="bg-[var(--bg-primary)] border p-2 w-full" aria-label={t("clarity.writeRules.fallbackValue", "Replacement value")} value={String(spec.value ?? '')} onChange={e => onChange({ value: e.target.value })} />}
            <p>{t("clarity.writeRules.legacy", "If a calculation can’t make a valid number, the old value is kept unless you set a replacement. Nearest rounding turns −1.5 into −1.")}</p>
            {spec.valueSource === 'calc' && <details><summary>{t('writeRules.trace', 'Show the calculation using project defaults')}</summary>
                {calculationTrace(spec.calc, values).steps.map((line, i) => <p key={i}>{line}</p>)}
            </details>}
        </>}
    </div>;
}
