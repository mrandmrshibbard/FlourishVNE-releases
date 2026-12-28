import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VNVariable, VNVariableScope } from '../../features/variables/types';
import { resolveBoolLabels } from '../../features/variables/booleanLabels';
import { sortedBands } from '../../features/variables/bands';
import { useRememberedState } from '../../hooks/useRememberedState';
import BooleanLabelEditor from '../BooleanLabelEditor';
import BandEditor from './BandEditor';
import { VariableXray, VariableLookCallout } from './VariableXray';
import { VariableNameField, VariableOwnershipNotice } from './VariableIdentityFields';
import EmojiPicker from '../ui/EmojiPicker';
import HelpTip from '../ui/HelpTip';
import { NumberField } from '../ui/NumberField';
import { Select } from '../ui/Form';
import { variableOwners, statVariableOwner } from '../../utils/referenceChange';
import type { UsageLocation, VariableUsageIndex } from '../../utils/variableUsage';
import { KindBadge, SCOPE_COLOUR, startValueText } from './variableDisplay';

const CARD = 'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-[18px]';
const CARD_TITLE = 'text-[13px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]';
const FACT = 'inline-flex items-center gap-1.5 text-xs rounded-full px-2.5 py-0.5 bg-[var(--bg-tertiary)] text-[var(--text-tertiary)]';
const SCOPES: VNVariableScope[] = ['local', 'global', 'persistent'];

interface VariableInspectorProps {
    variableId: string;
    project: VNProject;
    onUpdate: (updates: Partial<VNVariable>) => void;
    onJumpToUsage?: (location: UsageLocation) => void;
    usageIndex?: VariableUsageIndex;
}

export const VariableInspector: React.FC<VariableInspectorProps> = ({ variableId, project, onUpdate, onJumpToUsage, usageIndex }) => {
    const { t } = useTranslation('variables');
    const [moreOpen, setMoreOpen] = useRememberedState<boolean>(project.id, 'variables.moreSettings', r => r ?? false);
    const variable = project.variables?.[variableId];

    if (!variable) {
        return (
            <div className="flex-1 flex items-center justify-center text-[var(--text-secondary)]">
                <p>{t('notFound')}</p>
            </div>
        );
    }

    const owned = variableOwners(project, variable.id).length > 0;
    const statOwned = !!statVariableOwner(project, variable.id);
    const scope: VNVariableScope = variable.scope || 'global';
    const folders = Object.values(project.variableFolders ?? {}) as { id: string; name: string }[];
    const folderName = variable.folderId ? project.variableFolders?.[variable.folderId]?.name : undefined;
    const kindName = t(`types.${variable.type}`);
    const boolLbls = resolveBoolLabels(variable, t('boolean.true'), t('boolean.false'));

    return (
        <div className="flex-1 overflow-y-auto px-6 pt-7 pb-16">
            <div className="max-w-[680px] mx-auto space-y-4">
                <section className={CARD}>
                    <div className="flex items-center gap-4">
                        <EmojiPicker
                            size="large"
                            value={variable.icon}
                            onChange={icon => onUpdate({ icon })}
                            tint={variable.color}
                            emptyContent={<KindBadge type={variable.type} size={36} />}
                            title={t('meaning.iconTitle', 'An emoji, so you can spot this variable at a glance')}
                        />
                        <div className="flex-grow min-w-0">
                            <VariableNameField
                                value={variable.name}
                                disabled={owned}
                                onCommit={name => onUpdate({ name })}
                                ariaLabel={t('f10.name', 'Name')}
                                className="font-heading w-full bg-transparent p-0 text-2xl text-[var(--text-primary)] border-0 border-b border-dashed border-transparent hover:border-[var(--border-default)] focus:border-[var(--accent-lavender)] outline-none disabled:hover:border-transparent"
                            />
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                <span className={FACT}><KindBadge type={variable.type} size={16} />{kindName}</span>
                                <span className={FACT}><Dot colour={SCOPE_COLOUR[scope]} />{t(`scopes.${scope}`)}</span>
                                {folderName && <span className={FACT}>📁 {folderName}</span>}
                                <ColourChip
                                    value={variable.color}
                                    onChange={color => onUpdate({ color })}
                                    label={t('identity.colour', 'Colour')}
                                    title={t('meaning.colorTitle', 'A colour, used wherever this variable appears')}
                                />
                            </div>
                        </div>
                    </div>
                    <input
                        type="text"
                        value={variable.description ?? ''}
                        onChange={e => onUpdate({ description: e.target.value || undefined })}
                        placeholder={t('meaning.descPlaceholder', 'What this means in your story — e.g. “How much Yuki likes you”')}
                        aria-label={t('identity.meaning', 'What it means')}
                        className="mt-3.5 w-full bg-[var(--bg-primary)] text-[var(--text-primary)] px-3 py-2 rounded-lg border border-[var(--border-default)] text-sm placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-lavender)]"
                    />
                </section>

                <VariableOwnershipNotice project={project} variableId={variable.id} />

                <VariableLookCallout project={project} variableId={variable.id} index={usageIndex} />

                <section className={CARD}>
                    <h2 className={`${CARD_TITLE} mb-3`}>{t('card.startsAs', 'Starts as')}</h2>
                    {variable.type === 'number' ? (
                        <NumberStart variable={variable} disabled={statOwned} onUpdate={onUpdate} />
                    ) : variable.type === 'boolean' ? (
                        <BooleanStart variable={variable} yes={boolLbls.yes} no={boolLbls.no} disabled={statOwned} onUpdate={onUpdate} />
                    ) : (
                        <TextStart variable={variable} project={project} disabled={statOwned} onUpdate={onUpdate} />
                    )}
                </section>

                <section className={CARD}>
                    <VariableXray project={project} variableId={variable.id} onJump={onJumpToUsage} index={usageIndex} />
                </section>

                <details
                    className={`${CARD} group`}
                    open={moreOpen}
                    onToggle={e => setMoreOpen((e.currentTarget as HTMLDetailsElement).open)}
                >
                    <summary className="flex items-center gap-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                        <h2 className={CARD_TITLE}>{t('card.moreSettings', 'More settings')}</h2>
                        <span className="ml-auto text-xs text-[var(--text-muted)] text-right truncate">
                            {[t(`lasts.${scope}`), kindName, folderName].filter(Boolean).join(' · ')}
                        </span>
                        <span className="text-[var(--text-muted)] transition-transform group-open:rotate-90" aria-hidden="true">›</span>
                    </summary>

                    <div className="mt-4">
                        <p className="text-sm text-[var(--text-tertiary)] mb-2">{t('lasts.label', 'How long it lasts')}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label={t('lasts.label', 'How long it lasts')}>
                            {SCOPES.map(s => (
                                <button
                                    key={s}
                                    type="button"
                                    role="radio"
                                    aria-checked={scope === s}
                                    onClick={() => onUpdate({ scope: s })}
                                    className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${scope === s
                                        ? 'border-[var(--accent-lavender)] bg-[var(--bg-tertiary)]'
                                        : 'border-[var(--border-default)] bg-[var(--bg-primary)] hover:border-[var(--border-strong)]'}`}
                                >
                                    <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]"><Dot colour={SCOPE_COLOUR[s]} />{t(`lasts.${s}`)}</span>
                                    <span className="block text-xs text-[var(--text-tertiary)] mt-0.5">{t(`lasts.${s}Desc`)}</span>
                                </button>
                            ))}
                        </div>

                        <div className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-3 items-center mt-4">
                            <label htmlFor={`var-kind-${variable.id}`} className="text-sm text-[var(--text-tertiary)]">{t('typeLabel', 'Type')}</label>
                            <Select id={`var-kind-${variable.id}`} value={variable.type} disabled={owned} onChange={e => onUpdate({ type: e.target.value as VNVariable['type'] })}>
                                <option value="number">{t('types.number')}</option>
                                <option value="string">{t('types.string')}</option>
                                <option value="boolean">{t('types.boolean')}</option>
                            </Select>
                            <label htmlFor={`var-folder-${variable.id}`} className="text-sm text-[var(--text-tertiary)]">{t('f10.folder', 'Folder')}</label>
                            <Select id={`var-folder-${variable.id}`} value={variable.folderId ?? ''} onChange={e => onUpdate({ folderId: e.target.value || undefined })}>
                                <option value="">{t('f10.noFolder', 'No folder')}</option>
                                {folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
                            </Select>
                        </div>

                        <details className="mt-4 text-sm select-text">
                            <summary className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]">{t('f10.technical', 'Technical details')}</summary>
                            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                                <span><span className="text-[var(--text-secondary)]">{t('idLabel')}</span><span className="text-[var(--text-primary)] ml-2 font-mono text-xs">{variable.id}</span></span>
                                <span><span className="text-[var(--text-secondary)]">{t('typeColon')}</span><span className="text-[var(--text-primary)] ml-2">{kindName}</span></span>
                            </div>
                        </details>
                    </div>
                </details>
            </div>
        </div>
    );
};

const Dot: React.FC<{ colour: string }> = ({ colour }) => (
    <span aria-hidden="true" className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: colour }} />
);

const ColourChip: React.FC<{ value?: string; onChange: (colour: string) => void; label: string; title: string }> = ({ value, onChange, label, title }) => {
    const [local, setLocal] = useState(value);
    const timer = useRef<number | null>(null);
    useEffect(() => setLocal(value), [value]);
    useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
    return (
        <label title={title} className={`${FACT} relative cursor-pointer hover:text-[var(--text-primary)]`}>
            <span
                aria-hidden="true"
                className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${local ? '' : 'border border-dashed border-[var(--text-muted)]'}`}
                style={local ? { background: local } : undefined}
            />
            {label}
            <input
                type="color"
                aria-label={title}
                value={local ?? '#7dd3fc'}
                onChange={e => {
                    const colour = e.target.value;
                    setLocal(colour);
                    if (timer.current !== null) window.clearTimeout(timer.current);
                    timer.current = window.setTimeout(() => { timer.current = null; onChange(colour); }, 120);
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
        </label>
    );
};

const StepButton: React.FC<{ onClick: () => void; disabled?: boolean; label: string; children: React.ReactNode }> = ({ onClick, disabled, label, children }) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className="w-9 h-9 rounded-lg bg-[var(--bg-tertiary)] text-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 disabled:hover:bg-[var(--bg-tertiary)] transition-colors"
    >
        {children}
    </button>
);

const NumberStart: React.FC<{ variable: VNVariable; disabled: boolean; onUpdate: (u: Partial<VNVariable>) => void }> = ({ variable, disabled, onUpdate }) => {
    const { t } = useTranslation('variables');
    const value = Number(variable.defaultValue);
    const current = Number.isFinite(value) ? value : 0;
    const clampTo = (n: number) => Math.min(variable.max ?? Infinity, Math.max(variable.min ?? -Infinity, n));
    return (
        <>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex items-center gap-1.5">
                    <StepButton label={t('start.less', 'Less')} disabled={disabled || (variable.min !== undefined && current <= variable.min)} onClick={() => onUpdate({ defaultValue: clampTo(current - 1) })}>−</StepButton>
                    <NumberField mode="required" value={value} default={value} disabled={disabled} onChange={v => { if (v !== undefined) onUpdate({ defaultValue: v }); }} style={{ width: 96 }} />
                    <StepButton label={t('start.more', 'More')} disabled={disabled || (variable.max !== undefined && current >= variable.max)} onClick={() => onUpdate({ defaultValue: clampTo(current + 1) })}>+</StepButton>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-tertiary)]">
                    <span>{t('start.keepBetween', 'Keep it between')}</span>
                    <NumberField mode="optional" value={variable.min} disabled={disabled} onChange={v => onUpdate({ min: v })} placeholderText={t('start.noLimit', 'no limit')} style={{ width: 84 }} />
                    <span aria-hidden="true">–</span>
                    <NumberField mode="optional" value={variable.max} disabled={disabled} onChange={v => onUpdate({ max: v })} placeholderText={t('start.noLimit', 'no limit')} style={{ width: 84 }} />
                    <HelpTip topic={t('start.keepBetween', 'Keep it between')}>
                        <p>{t('valueBoundsHint', 'Every change (from commands, buttons or choices) is kept within this range, so the value never goes past it — for example, keep affection between 0 and 100.')}</p>
                    </HelpTip>
                </div>
            </div>
            <NamedRanges variable={variable} onUpdate={onUpdate} />
        </>
    );
};

const NamedRanges: React.FC<{ variable: VNVariable; onUpdate: (u: Partial<VNVariable>) => void }> = ({ variable, onUpdate }) => {
    const { t } = useTranslation('variables');
    const [editing, setEditing] = useState(false);
    const bands = sortedBands(variable);

    if (bands.length === 0) {
        return (
            <div className="mt-4">
                <button type="button" onClick={() => setEditing(e => !e)} aria-expanded={editing} className="text-sm text-[var(--accent-cyan)] hover:underline">
                    {editing ? t('start.closeRanges', 'Done') : t('start.nameRanges', '+ Name the ranges (like Stranger, Friend, Crush)')}
                </button>
                {editing && (
                    <div className="mt-3">
                        <p className="text-sm text-[var(--text-tertiary)] mb-2">{t('bands.hint', 'Name the ranges once — then you can write “when Yuki is a Friend” instead of “when Affection is 41 or more”.')}</p>
                        <BandEditor variable={variable} onChange={onUpdate} embedded />
                    </div>
                )}
            </div>
        );
    }

    const lo = variable.min ?? bands[0].min;
    const last = bands[bands.length - 1].min;
    const hi = variable.max ?? last + Math.max(1, (last - lo) / Math.max(1, bands.length - 1));
    const span = Math.max(1, hi - lo);
    return (
        <div className="mt-4">
            <p className="text-sm text-[var(--text-tertiary)] mb-2">{t('bands.hint', 'Name the ranges once — then you can write “when Yuki is a Friend” instead of “when Affection is 41 or more”.')}</p>
            <div className="flex h-9 rounded-xl overflow-hidden border border-[var(--border-default)]">
                {bands.map((b, i) => {
                    const end = i + 1 < bands.length ? bands[i + 1].min : hi;
                    const share = Math.max(span * 0.08, end - b.min);
                    return (
                        <span
                            key={b.id}
                            className="flex items-center justify-center gap-1 px-1 text-xs font-semibold whitespace-nowrap overflow-hidden text-[var(--bg-primary)]"
                            style={{ flex: share, background: b.color ?? 'var(--accent-lavender)' }}
                            title={b.name}
                        >
                            {b.icon && <span>{b.icon}</span>}<span className="truncate">{b.name}</span>
                        </span>
                    );
                })}
            </div>
            <div className="flex justify-between text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
                <span>{lo}</span>
                <span>{variable.max ?? t('bands.andUp', '{{from}} and up', { from: last })}</span>
            </div>
            <button type="button" onClick={() => setEditing(e => !e)} aria-expanded={editing} className="mt-2 text-sm text-[var(--accent-cyan)] hover:underline">
                {editing ? t('start.closeRanges', 'Done') : t('start.editRanges', 'Edit named ranges')}
            </button>
            {editing && <div className="mt-3"><BandEditor variable={variable} onChange={onUpdate} embedded /></div>}
        </div>
    );
};

const BooleanStart: React.FC<{ variable: VNVariable; yes: string; no: string; disabled: boolean; onUpdate: (u: Partial<VNVariable>) => void }> = ({ variable, yes, no, disabled, onUpdate }) => {
    const { t } = useTranslation('variables');
    const [editLabels, setEditLabels] = useState(false);
    const on = !!variable.defaultValue;
    return (
        <>
            <div className="flex flex-wrap items-center gap-4">
                <div role="group" aria-label={t('card.startsAs', 'Starts as')} className="inline-flex rounded-xl border border-[var(--border-default)] overflow-hidden">
                    {[false, true].map(b => (
                        <button
                            key={String(b)}
                            type="button"
                            aria-pressed={on === b}
                            disabled={disabled}
                            onClick={() => onUpdate({ defaultValue: b })}
                            className={`px-5 py-2 text-sm transition-colors ${on === b ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-tertiary)] hover:text-[var(--text-primary)]'}`}
                            style={on === b ? { background: 'color-mix(in srgb, var(--accent-mint) 20%, transparent)' } : undefined}
                        >
                            {b ? yes : no}
                        </button>
                    ))}
                </div>
                <button type="button" onClick={() => setEditLabels(e => !e)} aria-expanded={editLabels} className="text-sm text-[var(--accent-cyan)] hover:underline">
                    {editLabels ? t('start.closeRanges', 'Done') : t('start.renameLabels', 'Rename “{{yes}}” / “{{no}}”', { yes, no })}
                </button>
            </div>
            {editLabels && (
                <div className="mt-3">
                    <BooleanLabelEditor trueLabel={variable.trueLabel} falseLabel={variable.falseLabel} onChange={updates => onUpdate(updates)} />
                </div>
            )}
        </>
    );
};

const TextStart: React.FC<{ variable: VNVariable; project: VNProject; disabled: boolean; onUpdate: (u: Partial<VNVariable>) => void }> = ({ variable, project, disabled, onUpdate }) => {
    const { t } = useTranslation('variables');
    const raw = String(variable.defaultValue ?? '');
    const readable = startValueText(variable, project, '', '');
    return (
        <>
            <input
                type="text"
                value={raw}
                disabled={disabled}
                onChange={e => onUpdate({ defaultValue: e.target.value })}
                placeholder={t('start.textPlaceholder', 'Leave empty to start blank')}
                aria-label={t('card.startsAs', 'Starts as')}
                className="w-full max-w-sm bg-[var(--bg-primary)] text-[var(--text-primary)] px-3 py-2 rounded-lg border border-[var(--border-default)] text-sm placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-lavender)]"
            />
            {readable !== raw && <p className="text-xs text-[var(--text-muted)] mt-1.5">{t('start.picture', 'This is the picture “{{name}}”.', { name: readable })}</p>}
        </>
    );
};

export default VariableInspector;
