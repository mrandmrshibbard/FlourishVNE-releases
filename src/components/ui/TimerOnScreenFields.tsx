import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormField, Select, TextInput, ColorInput } from './Form';
import { NumberField, AnchorField } from './NumberField';
import { TIMER_DISPLAY_DEFAULTS, type TimerDisplayFields } from '../../features/timers/timerDisplay';

export default function TimerOnScreenFields({ value, onChange, countdown }: {
    value: TimerDisplayFields; onChange: (patch: Partial<TimerDisplayFields>) => void; countdown: boolean;
}) {
    const { t } = useTranslation('properties');
    return <>
    <label className="flex items-center gap-1 mt-1">
        <input type="checkbox" checked={!!value.showOnScreen} onChange={e => onChange({ showOnScreen: e.target.checked || undefined })} className="h-4 w-4 rounded bg-[var(--bg-secondary)] border-[var(--border-default)]" />
        <span className="text-sm">{t('timer.onScreen', 'Show it on screen')}</span>
    </label>
    {value.showOnScreen && <div className="mt-1 mb-2 pl-5 space-y-1" data-testid="timer-on-screen-options">
        <FormField label={t('timer.label', 'Words before the time (optional)')}>
            <TextInput value={value.displayLabel || ''} onChange={e => onChange({ displayLabel: e.target.value || undefined })} placeholder={t('timer.labelPlaceholder', 'Time left')} />
        </FormField>
        <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))' }}>
            <FormField label={t('timer.format', 'Show as')}>
                <Select value={value.displayFormat === 'seconds' ? 'seconds' : 'clock'} onChange={e => onChange({ displayFormat: e.target.value === 'seconds' ? 'seconds' : undefined })}>
                    <option value="clock">{t('timer.formatClock', '1:30 (minutes)')}</option>
                    <option value="seconds">{t('timer.formatSeconds', '90 (seconds)')}</option>
                </Select>
            </FormField>
            <FormField label={t('timer.size', 'Size')}>
                <Select value={value.displaySize || 'medium'} onChange={e => onChange({ displaySize: e.target.value === 'medium' ? undefined : e.target.value })}>
                    <option value="small">{t('timer.sizeSmall', 'Small')}</option>
                    <option value="medium">{t('timer.sizeMedium', 'Medium')}</option>
                    <option value="large">{t('timer.sizeLarge', 'Large')}</option>
                </Select>
            </FormField>
        </div>
        <AnchorField label={t('timer.where', 'Where on screen')} anchorX={value.displayX} anchorY={value.displayY} defaultX={1} defaultY={0}
            onChange={p => onChange({ ...(p.anchorX !== undefined ? { displayX: p.anchorX } : {}), ...(p.anchorY !== undefined ? { displayY: p.anchorY } : {}) })} />
        <div className="space-y-1">
            <FormField label={t('timer.color', 'Text color')}><ColorInput value={value.displayColor || '#ffffff'} onChange={v => onChange({ displayColor: v })} /></FormField>
            <FormField label={t('timer.background', 'Box color')}><ColorInput allowAlpha value={value.displayBackground || TIMER_DISPLAY_DEFAULTS.background} onChange={v => onChange({ displayBackground: v })} /></FormField>
        </div>
        {countdown && <div className="space-y-1">
            <FormField label={t('timer.warnBelow', 'Warn at (seconds; 0 = off)')}><NumberField mode="required" value={value.displayWarnBelow} default={0} min={0} step={1} onChange={n => { if (n === undefined) return; onChange({ displayWarnBelow: n || undefined }); }} /></FormField>
            <FormField label={t('timer.warnColor', 'Warning color')}><ColorInput value={value.displayWarnColor || '#f87171'} onChange={v => onChange({ displayWarnColor: v })} /></FormField>
        </div>}
    </div>}
    </>;
}
