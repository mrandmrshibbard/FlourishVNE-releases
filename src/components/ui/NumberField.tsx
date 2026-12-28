import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormField, TextInput, RangeInput } from './Form';
import SearchableSelect from './SearchableSelect';

export type UnitId = 'pct' | 'px' | 's' | 'ms' | 'x' | 'deg' | 'none';

const UNIT_CHIP: Record<UnitId, string> = {
    pct: '%', px: 'px', s: 'sec', ms: 'ms', x: '×', deg: '°', none: '',
};

const CONVERSIONS: Record<string, number> = {
    'ms->s': 1 / 1000,
    's->ms': 1000,
    'none->pct': 100,
    'x->pct': 100,
    'pct->none': 1 / 100,
    'pct->x': 1 / 100,
};
const convFactor = (storedIn: UnitId | undefined, unit: UnitId | undefined): number => {
    if (!storedIn || !unit || storedIn === unit) return 1;
    const f = CONVERSIONS[`${storedIn}->${unit}`];
    return f === undefined ? 1 : f;
};
const tidy = (n: number): number => Number(n.toPrecision(12));

export const numberRangeText = (min?: number, max?: number, unit?: UnitId): string => {
    if (min === undefined || max === undefined) return '';
    const suffix = unit ? UNIT_CHIP[unit] : '';
    return `${min}–${max}${suffix === 'sec' ? ' sec' : suffix}`;
};

export interface NumberFieldProps {
    label?: string;
    value: number | undefined;
    onChange: (n: number | undefined) => void;
    mode: 'required' | 'optional';
    default?: number;
    defaultSource?: 'engine' | 'inherited';
    unit?: UnitId;
    storedIn?: UnitId;
    min?: number;
    max?: number;
    step?: number;
    clamp?: 'blur' | 'never';
    slider?: boolean | { min: number; max: number; step?: number };
    hint?: string;
    disabled?: boolean;
    className?: string;
    style?: React.CSSProperties;
    placeholderText?: string;
    varFollow?: { value?: string | null; onChange: (id: string | null) => void; mode: 'live' | 'run'; project: any };
}

export const NumberField: React.FC<NumberFieldProps> = ({
    label, value, onChange, mode, default: defaultValue, defaultSource,
    unit, storedIn, min, max, step, clamp = 'blur', slider, hint, disabled, className, style,
    placeholderText, varFollow,
}) => {
    const { t } = useTranslation('ui');
    const factor = convFactor(storedIn, unit);
    const toDisplay = (n: number): number => tidy(n * factor);
    const toStored = (n: number): number => tidy(n / factor);

    const [draft, setDraft] = useState<string | null>(null);
    const shown = draft ?? (value !== undefined ? String(toDisplay(value)) : '');
    const placeholder = placeholderText ?? (defaultValue !== undefined ? String(toDisplay(defaultValue)) : undefined);

    const commitKeystroke = (raw: string) => {
        setDraft(raw);
        if (raw.trim() === '') {
            if (mode === 'optional') onChange(undefined);
            return;
        }
        const n = Number(raw);
        if (!Number.isFinite(n)) return;
        onChange(toStored(n));
    };
    const commitBlur = () => {
        const raw = draft;
        setDraft(null);
        if (raw === null) return;
        if (raw.trim() === '') return;
        const n = Number(raw);
        if (!Number.isFinite(n)) return;
        let display = n;
        if (clamp === 'blur') {
            if (min !== undefined && display < min) display = min;
            if (max !== undefined && display > max) display = max;
        }
        const stored = toStored(display);
        if (stored !== value) onChange(stored);
    };

    const changed = value !== undefined && value !== defaultValue;
    const modified = changed && defaultValue !== undefined;
    const reset = () => {
        setDraft(null);
        if (mode === 'optional') onChange(undefined);
        else if (defaultValue !== undefined) onChange(defaultValue);
    };
    const showReset = changed && (mode === 'optional' || defaultValue !== undefined);

    const draftNum = draft !== null && draft.trim() !== '' ? Number(draft) : NaN;
    const outOfRange = Number.isFinite(draftNum)
        && ((min !== undefined && draftNum < min) || (max !== undefined && draftNum > max));

    const detailsId = React.useId();
    const usingDefault = value === undefined && defaultValue !== undefined;
    const chip = unit ? UNIT_CHIP[unit] : '';
    const resetLabel = defaultSource === 'inherited' ? t('numberField.resetInherited', 'Put back the inherited value') : t('numberField.reset', 'Put back the usual value');
    const sliderCfg = slider === true ? { min: min ?? 0, max: max ?? 100, step } : slider || null;
    const defaultSentence = usingDefault ? t('f09.number.default', { defaultValue: 'Using {{value}} {{unit}} until you enter a value.', value: String(toDisplay(defaultValue!)), unit: chip }) : '';

    const inputCluster = (
        <div className={`flex items-center gap-1.5 ${className || ''}`} style={style}>
            {sliderCfg && (
                <RangeInput
                    aria-describedby={detailsId}
                    min={sliderCfg.min} max={sliderCfg.max} step={sliderCfg.step ?? step ?? 1}
                    value={value !== undefined ? toDisplay(value) : (defaultValue !== undefined ? toDisplay(defaultValue) : sliderCfg.min)}
                    onChange={(e: any) => commitKeystroke(e.target.value)}
                    disabled={disabled}
                    className="flex-1 min-w-0 accent-[var(--accent-lavender)] cursor-pointer"
                />
            )}
            <div className={`relative ${sliderCfg ? 'w-24 flex-shrink-0' : 'flex-1 min-w-0'}`}>
                <TextInput
                    type="number"
                    value={shown}
                    placeholder={placeholder}
                    onChange={e => commitKeystroke(e.target.value)}
                    onBlur={commitBlur}
                    min={min} max={max} step={step}
                    disabled={disabled}
                    className={`vn-no-spin ${chip ? 'pr-7' : ''} ${outOfRange ? '!border-[var(--accent-coral)]' : ''}`}
                    title={outOfRange ? t('numberField.outOfRange', { defaultValue: 'Between {{range}} works here — this snaps into range when you click away.', range: numberRangeText(min, max, unit) })
                        : usingDefault ? defaultSentence : undefined}
                />
                {usingDefault && (
                    <span className="vn-default-box absolute inset-0 pointer-events-none select-none" aria-hidden="true">
                        <span className={`vn-default-tag absolute ${chip ? 'right-8' : 'right-3'} top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-wide text-[var(--text-muted)]`}>
                            {t('numberField.defaultTag', 'default')}
                        </span>
                    </span>
                )}
                {chip && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-xs text-[var(--text-secondary)] select-none">
                        {chip}
                    </span>
                )}
            </div>
            {modified && (
                <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--accent-lavender)] flex-shrink-0"
                    title={defaultValue !== undefined
                        ? t('numberField.modified', { defaultValue: 'You changed this — the usual value is {{value}}.', value: String(toDisplay(defaultValue)) })
                        : t('numberField.modifiedNoDefault', 'You set this yourself.')}
                />
            )}
            {showReset && (
                <button
                    type="button"
                    onClick={reset}
                    disabled={disabled}
                    className="min-w-8 min-h-8 px-2 py-1 rounded text-[13px] leading-none text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] flex-shrink-0"
                    title={defaultSource === 'inherited'
                        ? t('numberField.resetInherited', 'Put back the inherited value')
                        : t('numberField.reset', 'Put back the usual value')}
                >↺</button>
            )}
        </div>
    );

    const body = (
        <>
            {inputCluster}
            <span id={detailsId} className={outOfRange ? 'block text-xs text-[var(--text-secondary)] mt-1' : 'sr-only'}>
                {value !== undefined && chip && <span>{chip} </span>}
                {usingDefault && defaultSentence}
                {modified && t('numberField.modifiedNoDefault', 'You set this yourself.')}
                {outOfRange && t('numberField.outOfRange', { defaultValue: 'Between {{range}} works here — this snaps into range when you click away.', range: numberRangeText(min, max, unit) })}
            </span>
            {varFollow && (
                <VarFollowSelect
                    value={varFollow.value}
                    onChange={varFollow.onChange}
                    project={varFollow.project}
                    mode={varFollow.mode}
                    min={min} max={max} unit={unit}
                />
            )}
        </>
    );

    return label ? <FormField label={label} hint={hint}>{body}</FormField> : body;
};

export const NumberPairField: React.FC<{
    label: string;
    a: Omit<NumberFieldProps, 'label' | 'hint'> & { chipLabel?: string };
    b: Omit<NumberFieldProps, 'label' | 'hint'> & { chipLabel?: string };
    hint?: string;
}> = ({ label, a, b, hint }) => (
    <FormField label={label} hint={hint}>
        <div className="grid grid-cols-2 gap-1.5">
            <NumberField {...a} />
            <NumberField {...b} />
        </div>
    </FormField>
);

export const DurationField: React.FC<Omit<NumberFieldProps, 'unit' | 'storedIn'> & {
    storedIn?: 's' | 'ms';
}> = ({ storedIn = 's', ...props }) => (
    <NumberField {...props} unit="s" storedIn={storedIn} />
);

export const PercentField: React.FC<Omit<NumberFieldProps, 'unit' | 'storedIn'> & {
    storedIn?: 'pct' | 'x' | 'none';
}> = ({ storedIn = 'pct', ...props }) => (
    <NumberField {...props} unit="pct" storedIn={storedIn}
        min={props.min ?? 0} max={props.max ?? 100} />
);

export const AnchorField: React.FC<{
    label: string;
    anchorX: number | undefined;
    anchorY: number | undefined;
    defaultX: number;
    defaultY: number;
    onChange: (patch: { anchorX?: number; anchorY?: number }) => void;
    fineTuneLabelX?: string;
    fineTuneLabelY?: string;
}> = ({ label, anchorX, anchorY, defaultX, defaultY, onChange, fineTuneLabelX, fineTuneLabelY }) => {
    const { t } = useTranslation('ui');
    const ax = anchorX ?? defaultX;
    const ay = anchorY ?? defaultY;
    const onGrid = [0, 0.5, 1].includes(ax) && [0, 0.5, 1].includes(ay);
    const [fineTune, setFineTune] = useState(!onGrid);
    const cellName = (v: number, names: [string, string, string]) => v === 0 ? names[0] : v === 1 ? names[2] : names[1];
    return (
        <FormField label={label}>
            <div className="flex items-center gap-3">
                <div className="inline-grid grid-cols-3 gap-0.5 p-0.5 rounded bg-[var(--bg-primary)] border border-[var(--border-default)]">
                    {[0, 0.5, 1].map(gy => [0, 0.5, 1].map(gx => {
                        const active = Math.abs(ax - gx) < 0.01 && Math.abs(ay - gy) < 0.01;
                        return (
                            <button key={`${gx}-${gy}`} type="button"
                                onClick={() => onChange({ anchorX: gx, anchorY: gy })}
                                title={`${cellName(gx, [t('anchor.left', 'left'), t('anchor.center', 'center'), t('anchor.right', 'right')])} · ${cellName(gy, [t('anchor.top', 'top'), t('anchor.middle', 'middle'), t('anchor.bottom', 'bottom')])}`}
                                className={`w-5 h-5 rounded-sm flex items-center justify-center ${active ? 'bg-[var(--accent-purple)]' : 'hover:bg-[var(--bg-tertiary)]'}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : 'bg-slate-500'}`} />
                            </button>
                        );
                    }))}
                </div>
                <button type="button" onClick={() => setFineTune(f => !f)}
                    className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] underline decoration-dotted">
                    {t('anchor.fineTune', 'Fine-tune…')}
                </button>
            </div>
            {fineTune && (
                <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                    <NumberField label={fineTuneLabelX ?? t('anchor.x', 'Anchor X (0–1)')} mode="optional"
                        value={anchorX} default={defaultX} min={0} max={1} step={0.1}
                        onChange={n => onChange({ anchorX: n })} />
                    <NumberField label={fineTuneLabelY ?? t('anchor.y', 'Anchor Y (0–1)')} mode="optional"
                        value={anchorY} default={defaultY} min={0} max={1} step={0.1}
                        onChange={n => onChange({ anchorY: n })} />
                </div>
            )}
        </FormField>
    );
};

export const VarFollowSelect: React.FC<{
    value?: string | null;
    onChange: (id: string | null) => void;
    project: any;
    mode: 'live' | 'run';
    min?: number;
    max?: number;
    unit?: UnitId;
    rangeNote?: string;
}> = ({ value, onChange, project, mode, min, max, unit, rangeNote }) => {
    const { t } = useTranslation('ui');
    const numberVars = (Object.values(project.variables || {}) as any[]).filter(v => v.type === 'number');
    const bound = value ? (project.variables || {})[value] : null;
    const [open, setOpen] = useState(false);
    if (!value && !open) {
        return (
            <button type="button" onClick={() => setOpen(true)} title={t('varFollow.tip', 'Let a number variable control this value')}
                className="mt-0.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] underline decoration-dotted">
                ⚡ {t('varFollow.use', 'Use a variable…')}
            </button>
        );
    }
    const range = [numberRangeText(min, max, unit), rangeNote].filter(Boolean).join(' ');
    if (numberVars.length === 0 && !value) {
        return (
            <p className="text-[10px] text-[var(--text-muted)] mt-1" title={t('varFollow.tip', 'Let a number variable control this value')}>
                ⚡ {t('varFollow.noVars', 'Want a variable to control this? Add a number variable in the Variables tab, then pick it here.')}
            </p>
        );
    }
    return (
        <div className="mt-1">
            <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0" title={t('varFollow.tip', 'Let a number variable control this value')}>⚡</span>
                <div className="flex-1 min-w-0">
                    <SearchableSelect
                        options={[{ value: '', label: t('varFollow.none', '— manual value —') }, ...numberVars.map(v => ({ value: v.id, label: v.name }))]}
                        value={value || ''}
                        onChange={(v: any) => onChange(v || null)}
                        placeholder={t('varFollow.placeholder', 'Follow a number variable (optional)')}
                    />
                </div>
            </div>
            {value && (
                <p className="text-[10px] text-[var(--text-muted)] mt-0.5 ml-5">
                    {mode === 'live'
                        ? t('varFollow.liveHintRange', { defaultValue: range ? 'Follows "{{name}}" live while the effect is on screen (expected {{range}}).' : 'Follows "{{name}}" live while the effect is on screen.', name: bound?.name || '?', range })
                        : t('varFollow.runHintRange', { defaultValue: range ? 'Reads "{{name}}" when the command runs (expected {{range}}).' : 'Reads "{{name}}" when the command runs.', name: bound?.name || '?', range })}
                </p>
            )}
        </div>
    );
};

export default NumberField;
