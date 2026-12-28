import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VNVariable, VNVariableScope } from '../../features/variables/types';
import type { VariableUsageIndex } from '../../utils/variableUsage';
import { resolveBoolLabels } from '../../features/variables/booleanLabels';
import { PlusIcon } from '../icons';
import { KindBadge, SCOPE_COLOUR, startValueText } from './variableDisplay';

export const VariableOverview: React.FC<{
    project: VNProject;
    variables: VNVariable[];
    usageIndex: VariableUsageIndex;
    problemOf: (id: string) => string | undefined;
    onSelect: (id: string) => void;
    onAdd: () => void;
}> = ({ project, variables, usageIndex, problemOf, onSelect, onAdd }) => {
    const { t } = useTranslation('variables');
    const folderCount = Object.keys(project.variableFolders ?? {}).length;
    const lookCount = variables.filter(v => problemOf(v.id)).length;
    const yesNo = (v: VNVariable) => resolveBoolLabels(v, t('boolean.true'), t('boolean.false'));

    return (
        <div className="flex-1 overflow-y-auto px-6 pt-7 pb-16">
            <div className="max-w-[760px] mx-auto space-y-4">
                <div>
                    <h1 className="text-[26px] text-[var(--text-primary)] mb-1">{t('overview.title', 'Your variables')}</h1>
                    <p className="text-sm text-[var(--text-tertiary)]">
                        {t('overview.intro', 'Variables remember things while the story plays: how much someone likes the player, what they chose, their name.')}
                        {' '}
                        {variables.length > 0 ? t('overview.pick', 'Pick one on the left to change it.') : t('overview.start', 'Make your first one to get started.')}
                    </p>
                </div>

                {variables.length === 0 ? (
                    <button
                        onClick={onAdd}
                        className="px-5 py-2.5 rounded-lg font-bold inline-flex items-center gap-1.5 text-[var(--bg-primary)] hover:brightness-110 transition"
                        style={{ background: 'var(--gradient-primary)' }}
                    >
                        <PlusIcon className="w-4 h-4" />{t('list.newVariable', 'New variable')}
                    </button>
                ) : (
                    <>
                        <div className="grid grid-cols-3 gap-2.5">
                            <Tile n={variables.length} label={t('overview.tileVariables', { count: variables.length })} />
                            <Tile n={folderCount} label={t('overview.tileFolders', { count: folderCount })} />
                            <Tile n={lookCount} label={t('overview.tileLook', { count: lookCount })} warn={lookCount > 0} />
                        </div>

                        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-[18px] overflow-x-auto">
                            <table className="w-full text-[13px] border-collapse">
                                <thead>
                                    <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                                        <th className="font-semibold px-2.5 pb-2 border-b border-[var(--border-default)]">{t('overview.colName', 'Name')}</th>
                                        <th className="font-semibold px-2.5 pb-2 border-b border-[var(--border-default)]">{t('overview.colType', 'Type')}</th>
                                        <th className="font-semibold px-2.5 pb-2 border-b border-[var(--border-default)]">{t('card.startsAs', 'Starts as')}</th>
                                        <th className="font-semibold px-2.5 pb-2 border-b border-[var(--border-default)]">{t('overview.colLasts', 'Lasts')}</th>
                                        <th className="font-semibold px-2.5 pb-2 border-b border-[var(--border-default)]">{t('overview.colUsed', 'Used in')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {variables.map(v => {
                                        const scope: VNVariableScope = v.scope || 'global';
                                        const used = (usageIndex.byVariable.get(v.id as any) ?? []).length;
                                        const problem = problemOf(v.id);
                                        const { yes, no } = yesNo(v);
                                        const start = startValueText(v, project, yes, no);
                                        return (
                                            <tr
                                                key={v.id}
                                                tabIndex={0}
                                                onClick={() => onSelect(v.id)}
                                                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(v.id); } }}
                                                className="cursor-pointer hover:bg-[var(--bg-tertiary)] focus:bg-[var(--bg-tertiary)] outline-none"
                                            >
                                                <td className="px-2.5 py-2 border-b border-[var(--border-subtle)]">
                                                    <span className="flex items-center gap-2 min-w-0" title={problem}>
                                                        <KindBadge type={v.type} size={22} />
                                                        {v.icon && <span>{v.icon}</span>}
                                                        <span className="truncate text-[var(--text-primary)]">{v.name}</span>
                                                        {problem && <span role="img" aria-label={problem} className="w-[7px] h-[7px] rounded-full flex-shrink-0" style={{ background: 'var(--accent-yellow)' }} />}
                                                    </span>
                                                </td>
                                                <td className="px-2.5 py-2 border-b border-[var(--border-subtle)] text-[var(--text-secondary)] whitespace-nowrap">{t(`types.${v.type}`)}</td>
                                                <td className="px-2.5 py-2 border-b border-[var(--border-subtle)] text-[var(--text-secondary)] tabular-nums max-w-[160px] truncate">
                                                    {start || <span className="italic text-[var(--text-muted)]">{t('overview.emptyText', 'empty')}</span>}
                                                </td>
                                                <td className="px-2.5 py-2 border-b border-[var(--border-subtle)] text-[var(--text-secondary)] whitespace-nowrap">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <span aria-hidden="true" className="w-2 h-2 rounded-full" style={{ background: SCOPE_COLOUR[scope] }} />
                                                        {t(`scopes.${scope}`)}
                                                    </span>
                                                </td>
                                                <td className="px-2.5 py-2 border-b border-[var(--border-subtle)] whitespace-nowrap tabular-nums">
                                                    {used > 0
                                                        ? <span className="text-[var(--text-secondary)]">{t('overview.usedIn', { count: used })}</span>
                                                        : <span style={{ color: 'var(--accent-yellow)' }}>{t('xray.nowhere', 'nowhere yet')}</span>}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

const Tile: React.FC<{ n: number; label: string; warn?: boolean }> = ({ n, label, warn }) => (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-3">
        <b className="font-heading block text-2xl tabular-nums" style={{ color: warn ? 'var(--accent-yellow)' : 'var(--text-primary)' }}>{n}</b>
        <span className="text-xs text-[var(--text-tertiary)]">{label}</span>
    </div>
);

export default VariableOverview;
