import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormField, ColorInput, RangeInput } from '../ui/Form';
import { SHAPED_DEFAULTS } from '../live-preview/ShapedLights';
import type { VNScreenLight } from '../../types/screen-effects';

export function ShapedLightFields({ light: l, onChange }: { light: VNScreenLight; onChange: (patch: Partial<VNScreenLight>) => void }) {
    const { t } = useTranslation('properties');
    const slider = (label: string, value: number, min: number, max: number, step: number, set: (n: number) => void) =>
        <FormField label={label}><RangeInput min={min} max={max} step={step} value={value} onChange={e => set(parseFloat(e.target.value))} className="w-full accent-[var(--accent-lavender)]" /></FormField>;
    if (l.type === 'sunbeam') {
        const d = SHAPED_DEFAULTS.sunbeam, angle = l.angle ?? d.angle, length = l.length ?? d.length, width = l.width ?? d.width;
        return <div data-testid="sunbeam-fields">
            <FormField label={t('lights.color', 'Color')}><ColorInput value={l.color || d.color} onChange={v => onChange({ color: v })} /></FormField>
            {slider(t('lights.beamAngle', 'Angle: {{value}}°', { value: Math.round(angle) }), angle, -80, 80, 1, angle => onChange({ angle }))}
            {slider(t('lights.beamLength', 'Length: {{value}}% of the screen', { value: Math.round(length) }), length, 10, 150, 1, length => onChange({ length }))}
            {slider(t('lights.beamWidth', 'Width: {{value}}%', { value: Math.round(width) }), width, 4, 80, 1, width => onChange({ width }))}
            <p className="text-[10px] text-[var(--text-muted)]">{t('lights.beamHint', 'The beam starts at the light’s spot. On the scene preview, drag its far end to aim it.')}</p>
        </div>;
    }
    if (l.type === 'shimmer') {
        const d = SHAPED_DEFAULTS.shimmer, width = l.width ?? d.width, height = l.height ?? d.height;
        return <div data-testid="shimmer-fields">
            <FormField label={t('lights.color', 'Color')}><ColorInput value={l.color || d.color} onChange={v => onChange({ color: v })} /></FormField>
            {slider(t('lights.areaWidth', 'Width: {{value}}%', { value: Math.round(width) }), width, 4, 100, 1, width => onChange({ width }))}
            {slider(t('lights.areaHeight', 'Height: {{value}}%', { value: Math.round(height) }), height, 4, 100, 1, height => onChange({ height }))}
            <label className="flex items-center gap-2 my-1 text-xs text-[var(--text-primary)]"><input type="checkbox" checked={l.sparkles !== false} onChange={e => onChange({ sparkles: e.target.checked ? undefined : false })} />{t('lights.sparkles', 'Sparkles rising through it')}</label>
        </div>;
    }
    if (l.type === 'fireworks') {
        const d = SHAPED_DEFAULTS.fireworks, spread = l.spread ?? d.spread, every = l.every ?? d.every;
        return <div data-testid="fireworks-fields">
            <label className="flex items-center gap-2 my-1 text-xs text-[var(--text-primary)]"><input type="checkbox" checked={!!l.color} onChange={e => onChange({ color: e.target.checked ? '#ffd23b' : undefined })} />{t('lights.oneColor', 'One color (off = festive mix)')}</label>
            {!!l.color && <FormField label={t('lights.color', 'Color')}><ColorInput value={l.color} onChange={v => onChange({ color: v })} /></FormField>}
            {slider(t('lights.burstSpread', 'Spread: {{value}}% of the screen', { value: Math.round(spread) }), spread, 5, 100, 1, spread => onChange({ spread }))}
            {slider(t('lights.burstEvery', 'A rocket every {{value}} s', { value: every.toFixed(1) }), every, 0.3, 6, 0.1, every => onChange({ every }))}
        </div>;
    }
    return null;
}
