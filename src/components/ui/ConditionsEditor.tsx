import { useEventParameterDefinitions } from '../variables/EventParametersEditor';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { VNCondition, VNConditionOperator } from '../../types/shared';
import { VNVariable, VNVariableType } from '../../features/variables/types';
import { resolveBoolLabels } from '../../features/variables/booleanLabels';
import { hasBands, sortedBands, describeBand } from '../../features/variables/bands';
import { describeConditions } from '../../utils/conditionLogic';
import VariablePicker from '../variables/VariablePicker';
import { CollapsibleSection } from './CollapsibleSection';
import { VNProject } from '../../types/project';
import { FormField, Select, TextInput } from './Form';
import { XMarkIcon, PlusIcon } from '../icons';
import { characterOptions, looksLikeCharacterId } from '../../features/character/characterOptions';
import { assetOptionGroups, isAssetId, findAssetById } from '../../features/assets/assetOptions';
import { evaluateTypedConditions, fieldValue } from '../../utils/runtimeRules';

const getOperatorsForType = (type: VNVariableType | undefined): VNConditionOperator[] => {
    switch (type) {
        case 'string': return ['==', '!=', 'contains', 'startsWith'];
        case 'number': return ['==', '!=', '>', '<', '>=', '<='];
        case 'boolean': return ['is true', 'is false', '==', '!='];
        default: return ['==', '!=', '>', '<', '>=', '<=', 'contains', 'startsWith'];
    }
};

const BAND_OPERATORS: VNConditionOperator[] = ['inBand', 'atLeastBand', 'belowBand'];
export const isBandOp = (op: VNConditionOperator) => BAND_OPERATORS.includes(op);

export const operatorsFor = (variable: VNVariable | undefined): VNConditionOperator[] =>
    hasBands(variable)
        ? [...BAND_OPERATORS, ...getOperatorsForType('number')]
        : getOperatorsForType(variable?.type);

export const OP_LABEL_KEY: Record<VNConditionOperator, string> = {
    '==': 'eq', '!=': 'neq', '>': 'gt', '<': 'lt', '>=': 'gte', '<=': 'lte',
    'contains': 'contains', 'startsWith': 'startsWith', 'is true': 'isOn', 'is false': 'isOff',
    'inBand': 'inBand', 'atLeastBand': 'atLeastBand', 'belowBand': 'belowBand',
};

export type ValueMode = 'typed' | 'variable' | 'character' | 'asset';

export const seedValueForMode = (
    mode: ValueMode,
    characters: { value: string }[],
    assetGroups: { options: { value: string }[] }[],
): string => {
    if (mode === 'character') return characters[0]?.value ?? '';
    if (mode === 'asset') return assetGroups[0]?.options[0]?.value ?? '';
    return '';
};

export const startingComparison = (variable: VNVariable | undefined): { operator: VNConditionOperator; value: string } => {
    const operator = operatorsFor(variable)[0];
    return { operator, value: isBandOp(operator) ? (sortedBands(variable)[0]?.id ?? '') : '' };
};

const ConditionsEditor: React.FC<{
    conditions: VNCondition[] | undefined;
    project: VNProject;
    onChange: (newConditions: VNCondition[] | undefined) => void;
    isRequired?: boolean;
    collapsible?: boolean;
    title?: string;
    hint?: string;
}> = ({ conditions, project, onChange, isRequired, collapsible, title, hint }) => {
    const { t } = useTranslation('ui');
    const eventParameters = useEventParameterDefinitions();
    project = { ...project, variables: { ...project.variables, ...eventParameters } };
    const [samples, setSamples] = React.useState<Record<string, string | number | boolean>>({});
    const charOptions = React.useMemo(() => characterOptions(project), [project.characters]);
    const assetNameOf = React.useCallback((id: string) => findAssetById(project, id)?.name, [project]);
    const assetGroups = React.useMemo(() => assetOptionGroups(project), [project.characters, project.backgrounds, project.images, project.videos, project.audio]);

    const handleAddCondition = () => {
        const first = (Object.values(project.variables) as VNVariable[]).find(v => !v.isInternal);
        const newCondition: VNCondition = { variableId: first?.id ?? '', ...startingComparison(first) };
        onChange([...(conditions || []), newCondition]);
    };

    const handleUpdateCondition = (index: number, updates: Partial<VNCondition>, picked?: VNVariable) => {
        const newConditions = [...(conditions || [])];
        const prevOperator = newConditions[index].operator;
        newConditions[index] = { ...newConditions[index], ...updates };

        if (updates.operator) {
            const variable = project.variables[newConditions[index].variableId];
            const allowedOperators = operatorsFor(variable);
            if (!allowedOperators.includes(updates.operator)) {
                newConditions[index].operator = allowedOperators[0];
            }
            const nowBand = isBandOp(newConditions[index].operator);
            if (isBandOp(prevOperator) !== nowBand) {
                newConditions[index].value = nowBand ? (sortedBands(variable)[0]?.id ?? '') : '';
                delete (newConditions[index] as any).compareVariableId;
            }
            const now = newConditions[index];
            if (variable?.type === 'boolean' && now.compareVariableId === undefined && (now.operator === '==' || now.operator === '!=')) {
                now.value = prevOperator === 'is false' ? false : prevOperator === 'is true' ? true : fieldValue(now.value, 'boolean') ?? true;
            }
        }
        if (updates.variableId) {
            Object.assign(newConditions[index], startingComparison(picked ?? project.variables[updates.variableId]));
            delete (newConditions[index] as any).compareVariableId;
        }

        onChange(newConditions);
    };

    const handleRemoveCondition = (index: number) => {
        const newConditions = (conditions || []).filter((_, i) => i !== index);
        if (newConditions.length === 0 && !isRequired) {
            onChange(undefined);
        } else {
            onChange(newConditions);
        }
    };

    if (collapsible) {
        const count = conditions?.length ?? 0;
        return (
            <CollapsibleSection
                title={title || t('conditions.sectionTitle')}
                badge={count ? String(count) : undefined}
                defaultOpen={count > 0}
                hint={hint}
            >
                <ConditionsEditor conditions={conditions} project={project} onChange={onChange} isRequired={isRequired} />
            </CollapsibleSection>
        );
    }

    if (!conditions && !isRequired) {
        return <button onClick={handleAddCondition} className="text-sky-400 hover:text-sky-300 text-xs">{t('conditions.addCondition')}</button>;
    }

    return (
        <div className="space-y-2">
            {(conditions || []).map((condition, index) => {
                if (condition.group) return <div key={index} className="border border-sky-600 rounded p-3 space-y-2">
                    {index > 0 && <Select value={condition.connector ?? 'and'} onChange={e => handleUpdateCondition(index, { connector: e.target.value as 'and' | 'or' })}>
                        <option value="and">{t('conditions.and')}</option><option value="or">{t('conditions.or')}</option>
                    </Select>}
                    <p className="text-sm">{t('conditions.group', 'Grouped conditions')}</p>
                    <ConditionsEditor conditions={condition.group} project={project} isRequired onChange={group => handleUpdateCondition(index, { group: group ?? [] })} />
                    <button className="text-red-300 text-sm" onClick={() => handleRemoveCondition(index)}>{t('conditions.removeGroup', 'Remove group')}</button>
                </div>;
                const variable = project.variables[condition.variableId];
                const operators = operatorsFor(variable);
                const bands = sortedBands(variable);
                const usingBand = isBandOp(condition.operator);
                const displayOperator = condition.operator;
                if (!operators.includes(displayOperator)) operators.push(displayOperator);
                const valueIsHidden = displayOperator === 'is true' || displayOperator === 'is false';
                const valueMode: ValueMode =
                    condition.compareVariableId !== undefined ? 'variable'
                        : looksLikeCharacterId(condition.value) ? 'character'
                        : isAssetId(project, condition.value) ? 'asset'
                        : 'typed';
                const { yes, no } = resolveBoolLabels(variable, t('conditions.true'), t('conditions.false'));
                const opText = (op: VNConditionOperator) => t(`conditions.op.${OP_LABEL_KEY[op]}`, { value: op === 'is true' ? yes : op === 'is false' ? no : '' });

                return (
                    <React.Fragment key={index}>
                    {index > 0 && (
                        <div className="flex justify-center -my-0.5">
                            <Select
                                value={condition.connector ?? 'and'}
                                onChange={e => handleUpdateCondition(index, { connector: e.target.value as 'and' | 'or' })}
                                className="!w-auto !py-0.5 !px-2 text-[11px] font-semibold uppercase tracking-wide"
                            >
                                <option value="and">{t('conditions.and')}</option>
                                <option value="or">{t('conditions.or')}</option>
                            </Select>
                        </div>
                    )}
                    <div className="p-1 border border-[var(--border-subtle)] rounded-md">
                        <div className="flex gap-1 items-start">
                            <div className="flex-grow space-y-1">
                                <FormField label={t('conditions.variable')}>
                                    <VariablePicker
                                        value={condition.variableId}
                                        onChange={(id, picked) => handleUpdateCondition(index, { variableId: id }, picked)}
                                    />
                                </FormField>
                                <div className="grid grid-cols-2 gap-1">
                                    <FormField label={t('conditions.operator')}>
                                        <Select value={displayOperator} onChange={e => handleUpdateCondition(index, { operator: e.target.value as VNConditionOperator })}>
                                            {operators.map(op => <option key={op} value={op}>{opText(op)}</option>)}
                                        </Select>
                                    </FormField>
                                    {!valueIsHidden && (
                                        <FormField label={usingBand ? t('conditions.step', 'Step') : t('conditions.value')}>
                                            {usingBand ? (
                                                <Select value={String(condition.value ?? '')} onChange={e => handleUpdateCondition(index, { value: e.target.value })}>
                                                    {bands.map(b => (
                                                        <option key={b.id} value={b.id}>{describeBand(variable, b, t('bands.andUpShort', 'and up'))}</option>
                                                    ))}
                                                </Select>
                                            ) : variable?.type === 'boolean' && condition.compareVariableId !== undefined ? (
                                                <VariablePicker value={condition.compareVariableId} allowedTypes={['boolean']} onChange={id => handleUpdateCondition(index, {compareVariableId:id})} />
                                            ) : variable?.type === 'boolean' ? (
                                                <Select value={String(fieldValue(condition.value, 'boolean') ?? true)} onChange={e => handleUpdateCondition(index, { value: e.target.value === 'true' })}>
                                                    <option value="true">{yes}</option>
                                                    <option value="false">{no}</option>
                                                </Select>
                                            ) : (
                                                <div className="space-y-1">
                                                    <Select
                                                        value={valueMode}
                                                        onChange={e => {
                                                            const mode = e.target.value as ValueMode;
                                                            handleUpdateCondition(index, mode === 'variable'
                                                                ? { compareVariableId: '' as any }
                                                                : { compareVariableId: undefined, value: seedValueForMode(mode, charOptions, assetGroups) });
                                                        }}
                                                    >
                                                        <option value="typed">{t('conditions.compareTyped', 'a value I type')}</option>
                                                        <option value="variable">{t('conditions.compareVariable', 'another variable')}</option>
                                                        {(variable?.type === 'string' || valueMode === 'character') && charOptions.length > 0 && (
                                                            <option value="character">{t('conditions.compareCharacter', 'a character')}</option>
                                                        )}
                                                        {(variable?.type === 'string' || valueMode === 'asset') && assetGroups.length > 0 && (
                                                            <option value="asset">{t('conditions.compareAsset', 'an asset')}</option>
                                                        )}
                                                    </Select>
                                                    {valueMode === 'variable' ? (
                                                        <VariablePicker
                                                            value={condition.compareVariableId}
                                                            onChange={id => handleUpdateCondition(index, { compareVariableId: id })}
                                                            allowedTypes={variable ? [variable.type] : undefined}
                                                            allowCreate={false}
                                                        />
                                                    ) : valueMode === 'character' ? (
                                                        <Select value={String(condition.value ?? '')} onChange={e => handleUpdateCondition(index, { value: e.target.value })}>
                                                            <option value="">{t('conditions.pickCharacter', 'Pick a character…')}</option>
                                                            {charOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                                        </Select>
                                                    ) : valueMode === 'asset' ? (
                                                        <Select value={String(condition.value ?? '')} onChange={e => handleUpdateCondition(index, { value: e.target.value })}>
                                                            <option value="">{t('conditions.pickAsset', 'Pick an asset…')}</option>
                                                            {assetGroups.map(g => (
                                                                <optgroup key={g.label} label={g.label}>
                                                                    {g.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                                                </optgroup>
                                                            ))}
                                                        </Select>
                                                    ) : (
                                                        <TextInput value={String(condition.value ?? '')} onChange={e => handleUpdateCondition(index, { value: e.target.value })} />
                                                    )}
                                                </div>
                                            )}
                                        </FormField>
                                    )}
                                </div>
                            </div>
                            <button onClick={() => handleRemoveCondition(index)} className="text-red-400 hover:text-red-300 mt-1 p-1"><XMarkIcon className="w-4 h-4" /></button>
                        </div>
                        {variable && (
                            <p className="text-[10px] text-sky-300/70 italic mt-1 px-1">
                                {describeConditions([{ ...condition, operator: displayOperator, connector: undefined }], project.variables, project.characters, assetNameOf)}
                            </p>
                        )}
                    </div>
                    </React.Fragment>
                );
            })}
            {(conditions || []).length > 1 && (
                <p className="text-[10px] text-[var(--text-muted)] italic">{t('conditions.evalHint')}</p>
            )}
            {<div className="space-y-2 text-sm">
                <button className="text-sky-300 underline" onClick={() => onChange([...(conditions ?? []), { variableId: '', operator: '==', group: [] }])}>{t('conditions.addGroup', 'Add a grouped rule')}</button>
                <p>{describeConditions(conditions, project.variables, project.characters, assetNameOf) || t('conditions.always', 'Always (no conditions)')}</p>
                <details><summary>{t('conditions.sampleValues', 'Try sample values (does not change your project)')}</summary>
                    {(Object.values(project.variables) as VNVariable[]).filter(v => JSON.stringify(conditions ?? []).includes(JSON.stringify(v.id))).map(v => <label className="block" key={v.id}>{v.name}
                        {v.type === 'boolean' ? <Select value={String(samples[v.id] ?? v.defaultValue)} onChange={e => setSamples(previous => ({ ...previous, [v.id]: e.target.value === 'true' }))}>
                            <option value="true">{t('conditions.true')}</option><option value="false">{t('conditions.false')}</option>
                        </Select> : <TextInput aria-label={v.name} value={String(samples[v.id] ?? v.defaultValue)} onChange={e => setSamples(previous => ({ ...previous, [v.id]: e.target.value }))} />}
                    </label>)}
                    <button onClick={() => setSamples({})}>{t('conditions.resetSamples', 'Reset samples to project defaults')}</button>
                </details>
                <p>{evaluateTypedConditions(conditions, samples, project.variables) ? t('conditions.sampleTrue', 'With these sample values: passes') : t('conditions.sampleFalse', 'With these sample values: does not pass')}</p>
                <ol className="list-decimal pl-5">{(conditions ?? []).map((condition, index) => <li key={index}>
                    {describeConditions([condition], project.variables, project.characters, assetNameOf)}: {evaluateTypedConditions([condition], samples, project.variables) ? t('conditions.clausePass', 'passes') : t('conditions.clauseFail', 'does not pass')}
                </li>)}</ol>
            </div>}
            <button onClick={handleAddCondition} className="text-sky-400 hover:text-sky-300 text-xs mt-2 flex items-center gap-1"><PlusIcon className="w-4 h-4"/>{t('conditions.addCondition')}</button>
        </div>
    );
};

export default ConditionsEditor;
