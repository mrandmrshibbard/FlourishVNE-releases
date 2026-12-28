import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { VNProject } from '../../types/project';
import { VNID } from '../../types';
import {
    buildVariableUsageIndex, countUsages, UsageLocation, VariableUsage, VariableUsageIndex,
} from '../../utils/variableUsage';
import HelpTip from '../ui/HelpTip';

const KIND_META: Record<string, { icon: string; colour: string }> = {
    set: { icon: '✎', colour: 'var(--accent-peach)' },
    ask: { icon: '⌨', colour: 'var(--accent-peach)' },
    check: { icon: '?', colour: 'var(--accent-lavender)' },
    show: { icon: '👁', colour: 'var(--accent-cyan)' },
    reference: { icon: '↗', colour: 'var(--text-secondary)' },
};

const useIndex = (project: VNProject, index?: VariableUsageIndex) =>
    useMemo(() => index ?? buildVariableUsageIndex(project), [project, index]);

export const VariableLookCallout: React.FC<{
    project: VNProject;
    variableId: VNID;
    index?: VariableUsageIndex;
}> = ({ project, variableId, index }) => {
    const { t } = useTranslation('variables');
    const health = useIndex(project, index).health.get(variableId);
    const line = health?.orphan ? t('xray.lookOrphan', 'Flourish didn’t find anything that uses this yet.')
        : health?.neverChanged ? t('xray.lookNeverChanged', 'Flourish didn’t find anything that changes this, so it may stay at its starting value.')
        : health?.neverUsed ? t('xray.lookNeverUsed', 'Flourish didn’t find anything that checks or shows this, so changing it may not affect what the player sees.')
        : null;
    const impossible = health?.impossible ?? [];
    if (!line && impossible.length === 0) return null;
    const tone = impossible.length > 0 ? 'var(--accent-coral)' : 'var(--accent-yellow)';
    return (
        <div
            role="status"
            className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl text-sm text-[var(--text-primary)]"
            style={{
                background: `color-mix(in srgb, ${tone} 10%, transparent)`,
                border: `1px solid color-mix(in srgb, ${tone} 35%, transparent)`,
            }}
        >
            <span aria-hidden="true" className="leading-5">⚠️</span>
            <div className="flex-grow min-w-0 space-y-1">
                {line && <p className="leading-5">{line}</p>}
                {impossible.map(p => <p key={p} className="leading-5" style={{ color: 'var(--accent-coral)' }}>{p}</p>)}
            </div>
            <span className="flex-shrink-0 mt-0.5">
                <HelpTip topic={t('xray.lookCaveatTopic', 'What Flourish can check')}>
                    <p>{t('xray.lookCaveat', 'Flourish looks through your scenes, screens, characters and settings. It can’t see inside custom scripts or extensions, so check those before you delete anything.')}</p>
                </HelpTip>
            </span>
        </div>
    );
};

export const VariableXray: React.FC<{
    project: VNProject;
    variableId: VNID;
    onJump?: (location: UsageLocation) => void;
    index?: VariableUsageIndex;
}> = ({ project, variableId, onJump, index: given }) => {
    const { t } = useTranslation('variables');
    const index = useIndex(project, given);
    const usages = index.byVariable.get(variableId) ?? [];
    const counts = countUsages(usages);
    const variableName = project.variables?.[variableId]?.name ?? '';

    const groups = useMemo(() => {
        const m = new Map<string, VariableUsage[]>();
        for (const u of usages) {
            const key = u.where.split(' → ')[0];
            if (!m.has(key)) m.set(key, []);
            m.get(key)!.push(u);
        }
        return [...m.entries()];
    }, [usages]);

    const otherChanges = Math.max(0, counts.set - counts.up - counts.down);

    return (
        <div>
            <div className="flex items-baseline justify-between gap-3 mb-3">
                <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]">
                    {t('xray.title', 'Where this is used')}
                </h2>
                <span className="text-xs text-[var(--text-muted)]">
                    {counts.total === 0 ? t('xray.foundNowhere', 'Not found anywhere yet') : t('xray.foundIn', { count: counts.total })}
                </span>
            </div>

            {counts.total === 0 ? (
                <p className="text-sm text-[var(--text-tertiary)]">
                    {t('xray.emptyHint', 'To change it, use a Set Variable command. To show it in dialogue, type {{token}}.', { token: `{${variableName}}` })}
                </p>
            ) : (
                <>
                    <div className="flex flex-wrap gap-2 mb-3 text-xs">
                        {counts.up > 0 && <Pill colour="var(--accent-mint)">{t('xray.pillAdded', 'Added to in {{n}}', { n: counts.up })}</Pill>}
                        {counts.down > 0 && <Pill colour="var(--accent-coral)">{t('xray.pillSubtracted', 'Subtracted from in {{n}}', { n: counts.down })}</Pill>}
                        {otherChanges > 0 && <Pill colour="var(--accent-peach)">{t('xray.pillChanged', 'Changed in {{n}}', { n: otherChanges })}</Pill>}
                        {counts.check > 0 && <Pill colour="var(--accent-lavender)">{t('xray.pillChecked', 'Checked in {{n}}', { n: counts.check })}</Pill>}
                        {counts.show > 0 && <Pill colour="var(--accent-cyan)">{t('xray.pillShown', 'Shown in {{n}}', { n: counts.show })}</Pill>}
                        {counts.reference > 0 && <Pill colour="var(--text-secondary)">{t('xray.pillFeatures', 'Used by features in {{n}}', { n: counts.reference })}</Pill>}
                    </div>

                    <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                        {groups.map(([place, list]) => (
                            <div key={place}>
                                <p className="text-[11px] font-semibold text-[var(--text-secondary)] mb-0.5 px-2">{place}</p>
                                <div className="space-y-0.5">
                                    {list.map((u, i) => {
                                        const meta = KIND_META[u.kind] ?? KIND_META.show;
                                        const clickable = u.canJump && !!onJump;
                                        return (
                                            <button
                                                key={i}
                                                disabled={!clickable}
                                                onClick={() => clickable && onJump!(u.location)}
                                                title={clickable ? t('xray.jump', 'Take me there') : t('xray.noJump', 'This one can’t be opened directly')}
                                                className={`w-full text-left flex items-start gap-2 px-2 py-1.5 rounded-lg text-[13px] transition-colors ${clickable ? 'hover:bg-[var(--bg-tertiary)] cursor-pointer' : 'cursor-default opacity-70'}`}
                                            >
                                                <span className="flex-shrink-0 w-4 text-center" style={{ color: meta.colour }}>{meta.icon}</span>
                                                <span className="flex-grow min-w-0">
                                                    <span className="block text-[var(--text-primary)] truncate">{u.what}</span>
                                                    {u.where.includes(' → ') && (
                                                        <span className="block text-[11px] text-[var(--text-muted)] truncate">
                                                            {u.where.split(' → ').slice(1).join(' → ')}
                                                        </span>
                                                    )}
                                                </span>
                                                {clickable && <span className="text-[var(--text-muted)] flex-shrink-0">›</span>}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            <button
                className="mt-3 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline"
                onClick={() => window.dispatchEvent(new CustomEvent('flourish:references', { detail: { query: variableId } }))}
            >
                {t('ui:f03.reviewExactFields', 'Review exact fields and repair links')}
            </button>
        </div>
    );
};

const Pill: React.FC<{ colour: string; children: React.ReactNode }> = ({ colour, children }) => (
    <span
        className="px-2.5 py-0.5 rounded-full whitespace-nowrap font-semibold"
        style={{
            background: `color-mix(in srgb, ${colour} 16%, transparent)`,
            color: colour,
        }}
    >
        {children}
    </span>
);

export default VariableXray;
