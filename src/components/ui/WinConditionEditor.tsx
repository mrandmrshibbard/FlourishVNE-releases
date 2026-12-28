import React from 'react';
import HelpTip from './HelpTip';
import { useTranslation } from 'react-i18next';
import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { VNHotZoneWinCondition } from '../../features/ui/types';
import { VNConditionOperator } from '../../types/shared';
import { VNVariable } from '../../features/variables/types';
import { resolveBoolLabels } from '../../features/variables/booleanLabels';
import { describeBand, sortedBands } from '../../features/variables/bands';
import { fieldValue } from '../../utils/runtimeRules';
import VariablePicker from '../variables/VariablePicker';
import { winPolicy } from '../live-preview/runtime/screenWins';
import { isBandOp, operatorsFor, OP_LABEL_KEY, startingComparison } from './ConditionsEditor';
import UIActionsListEditor, { ActionTargetableElement } from './UIActionsListEditor';

interface WinConditionEditorProps {
    winCondition: VNHotZoneWinCondition | undefined;
    project: VNProject;
    targetableElements?: ActionTargetableElement[];
    onChange: (next: VNHotZoneWinCondition | undefined) => void;
}

const WinConditionEditor: React.FC<WinConditionEditorProps> = ({
    winCondition,
    project,
    targetableElements,
    onChange,
}) => {
    const { t } = useTranslation('ui');
    const update = (patch: Partial<VNHotZoneWinCondition>) => {
        const current = winCondition ? { ...winCondition, repeat: winCondition.repeat ?? (winPolicy(winCondition) === 'opening' ? 'opening' as const : undefined) }
            : { type: 'allPlaced' as const, repeat: 'opening' as const, actions: [] };
        onChange({ ...current, ...patch });
    };
    const variable = project.variables[winCondition?.variableId || ''] as VNVariable | undefined;
    const operator: VNConditionOperator = winCondition?.operator || '==';
    const operators = operatorsFor(variable);
    if (!operators.includes(operator)) operators.push(operator);
    const { yes, no } = resolveBoolLabels(variable, t('conditions.true'), t('conditions.false'));
    const field = 'w-full bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-1 py-0.5 text-white text-xs';
    const chooseOperator = (next: VNConditionOperator) => {
        const value = isBandOp(next) !== isBandOp(operator) ? (isBandOp(next) ? sortedBands(variable)[0]?.id ?? '' : '')
            : variable?.type === 'boolean' ? (operator === 'is false' ? false : operator === 'is true' ? true : fieldValue(winCondition?.value, 'boolean') ?? true)
            : winCondition?.value;
        update({ operator: next, value });
    };

    return (
        <div>
            <h4 className="text-xs font-bold text-amber-300 mb-1">{t('winCondition.title')}</h4>
            <select
                value={winCondition?.type || ''}
                onChange={e => {
                    if (!e.target.value) { onChange(undefined); return; }
                    update({ type: e.target.value as 'allPlaced' | 'variable', ...(e.target.value === 'variable' && !winCondition?.operator ? { operator: '==' as const } : {}) });
                }}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-1 py-0.5 text-white text-xs"
            >
                <option value="">{t('winCondition.none')}</option>
                <option value="allPlaced">{t('winCondition.allPlaced')}</option>
                <option value="variable">{t('winCondition.variableCheck')}</option>
            </select>
            {winCondition?.type === 'variable' && (
                <div className="mt-1 space-y-1">
                    <VariablePicker value={winCondition.variableId || ''} className="text-xs"
                        onChange={(id, picked) => {
                            const next = picked ?? project.variables[id] as VNVariable | undefined;
                            update({ variableId: id as VNID, ...(next?.type === variable?.type && operatorsFor(next).includes(operator) && !isBandOp(operator) ? {} : startingComparison(next)) });
                        }} />
                    <select value={operator} aria-label={t('conditions.operator')} onChange={e => chooseOperator(e.target.value as VNConditionOperator)} className={field}>
                        {operators.map(op => <option key={op} value={op}>{t(`conditions.op.${OP_LABEL_KEY[op]}`, { value: op === 'is true' ? yes : op === 'is false' ? no : '' })}</option>)}
                    </select>
                    {operator !== 'is true' && operator !== 'is false' && (isBandOp(operator) ? (
                        <select value={String(winCondition.value ?? '')} aria-label={t('conditions.step', 'Step')} onChange={e => update({ value: e.target.value })} className={field}>
                            {sortedBands(variable).map(b => <option key={b.id} value={b.id}>{describeBand(variable, b, t('bands.andUpShort', 'and up'))}</option>)}
                        </select>
                    ) : variable?.type === 'boolean' ? (
                        <select value={String(fieldValue(winCondition.value, 'boolean') ?? true)} aria-label={t('conditions.value')} onChange={e => update({ value: e.target.value === 'true' })} className={field}>
                            <option value="true">{yes}</option>
                            <option value="false">{no}</option>
                        </select>
                    ) : (
                        <input
                            type={variable?.type === 'number' ? 'number' : 'text'}
                            value={String(winCondition.value ?? '')}
                            aria-label={t('conditions.value')}
                            placeholder={t('winCondition.value')}
                            onChange={e => update({ value: e.target.value })}
                            className={field}
                        />
                    ))}
                </div>
            )}
            {winCondition && (
                <div className="mt-2">
                    <label className="block text-sm mb-2">{t('winCondition.repeatTitle', 'When to run win actions')}
                        <select className="w-full bg-[var(--bg-primary)] p-2 border rounded" value={winPolicy(winCondition)} onChange={e => update({ repeat: e.target.value as VNHotZoneWinCondition['repeat'] })}>
                            <option value="legacy">{t('winCondition.repeatLegacy', 'Original: may repeat when anything changes')}</option>
                            <option value="opening">{t('winCondition.repeatOpening', 'Once each time this screen opens')}</option>
                            <option value="edge">{t('winCondition.repeatEdge', 'Each time false becomes true')}</option>
                            <option value="game">{t('winCondition.repeatGame', 'Once per playthrough')}</option>
                        </select>
                    </label>
                    <div className="text-sm text-[var(--text-secondary)] mb-3 flex items-start gap-1.5"><span>{t('winCondition.repeatShort', 'How often the win actions can run.')}</span><HelpTip topic={t('winCondition.repeatTitle', 'When to run win actions')}><p>{t('winCondition.repeatHelp', '“Once each time this screen opens” and “Each time false becomes true” run right away if the condition is already true when the screen opens. Closing the screen resets them; covering it with another screen doesn’t. “Once per playthrough” is remembered through closing and saving, and resets on New Game. “Original” may run the rewards again whenever anything changes. Older saves start with no win history.')}</p></HelpTip></div>
                    <UIActionsListEditor
                        actions={winCondition.actions}
                        project={project}
                        targetableElements={targetableElements}
                        onChange={actions => update({ actions })}
                        label={t('winCondition.winActions')}
                    />
                </div>
            )}
        </div>
    );
};

export default WinConditionEditor;
