import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNBoxFrame } from '../../features/ui/types';
import { FormField, ColorInput, Select } from '../ui/Form';
import { NumberField } from '../ui/NumberField';

export interface BoxFrameFieldsProps {
    value: VNBoxFrame | undefined;
    onChange: (frame: VNBoxFrame | undefined) => void;
    showRadius?: boolean;
    showGradient?: boolean;
    builtInDefault?: VNBoxFrame;
    offLabel?: string;
}

const isEmpty = (f: VNBoxFrame) => f.radius == null && !(f.borderWidth && f.borderWidth > 0) && !f.shadow && !f.gradient;

export default function BoxFrameFields({ value, onChange, showRadius, showGradient, builtInDefault, offLabel }: BoxFrameFieldsProps) {
    const { t } = useTranslation('ui');
    const frame: VNBoxFrame = value ?? {};
    const patch = (next: Partial<VNBoxFrame>) => {
        const merged: VNBoxFrame = { ...frame, ...next };
        (Object.keys(merged) as (keyof VNBoxFrame)[]).forEach(k => merged[k] === undefined && delete merged[k]);
        onChange(!builtInDefault && isEmpty(merged) ? undefined : merged);
    };
    const shadow = frame.shadow;

    if (builtInDefault && !value) {
        return (
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input type="checkbox" checked={false} onChange={() => onChange({ ...builtInDefault })} />
                {t('boxFrame.custom', 'Custom border & shadow')}
                <span className="text-[10px] text-[var(--text-muted)]">{offLabel ?? t('boxFrame.customOff', '(off = the built-in look)')}</span>
            </label>
        );
    }

    return (
        <div className="space-y-2" data-box-frame-fields>
            {builtInDefault && (
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                    <input type="checkbox" checked onChange={() => onChange(undefined)} />
                    {t('boxFrame.custom', 'Custom border & shadow')}
                </label>
            )}
            {showRadius && (
                <FormField label={t('boxFrame.corners', 'Corners (px)')}>
                    <NumberField mode="optional" value={frame.radius} default={0} min={0} max={200} step={1} onChange={n => patch({ radius: n === undefined ? undefined : Math.max(0, n) })} />
                </FormField>
            )}
            <div className="grid grid-cols-2 gap-2">
                <FormField label={t('boxFrame.borderWidth', 'Border (px)')}>
                    <NumberField mode="optional" value={frame.borderWidth} default={0} min={0} max={40} step={1} onChange={n => patch({ borderWidth: n === undefined ? undefined : Math.max(0, n) })} />
                </FormField>
                <FormField label={t('boxFrame.borderStyle', 'Border style')}>
                    <Select value={frame.borderStyle || 'solid'} onChange={e => patch({ borderStyle: e.target.value === 'solid' ? undefined : e.target.value as VNBoxFrame['borderStyle'] })}>
                        <option value="solid">{t('boxFrame.solid', 'Solid')}</option>
                        <option value="dashed">{t('boxFrame.dashed', 'Dashed')}</option>
                        <option value="dotted">{t('boxFrame.dotted', 'Dotted')}</option>
                        <option value="double">{t('boxFrame.double', 'Double line')}</option>
                    </Select>
                </FormField>
            </div>
            {(frame.borderWidth ?? 0) > 0 && (
                <FormField label={t('boxFrame.borderColor', 'Border color')}>
                    <ColorInput allowAlpha value={frame.borderColor || '#ffffff'} onChange={v => patch({ borderColor: v })} />
                </FormField>
            )}
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input type="checkbox" checked={!!shadow} onChange={e => patch({ shadow: e.target.checked ? { x: 0, y: 6, blur: 16, color: 'rgba(0, 0, 0, 0.45)' } : undefined })} />
                {t('boxFrame.shadow', 'Shadow')}
            </label>
            {shadow && (
                <>
                    <div className="grid grid-cols-3 gap-2">
                        <FormField label={t('boxFrame.shadowX', 'Right (px)')}>
                            <NumberField mode="required" value={shadow.x} default={0} min={-100} max={100} step={1} onChange={n => n !== undefined && patch({ shadow: { ...shadow, x: n } })} />
                        </FormField>
                        <FormField label={t('boxFrame.shadowY', 'Down (px)')}>
                            <NumberField mode="required" value={shadow.y} default={6} min={-100} max={100} step={1} onChange={n => n !== undefined && patch({ shadow: { ...shadow, y: n } })} />
                        </FormField>
                        <FormField label={t('boxFrame.blur', 'Blur (px)')}>
                            <NumberField mode="required" value={shadow.blur} default={16} min={0} max={200} step={1} onChange={n => n !== undefined && patch({ shadow: { ...shadow, blur: Math.max(0, n) } })} />
                        </FormField>
                    </div>
                    <FormField label={t('boxFrame.shadowColor', 'Shadow color')}>
                        <ColorInput allowAlpha value={shadow.color} onChange={v => patch({ shadow: { ...shadow, color: v } })} />
                    </FormField>
                </>
            )}
            {showGradient && (
                <>
                    <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                        <input type="checkbox" checked={!!frame.gradient} onChange={e => patch({ gradient: e.target.checked ? { to: '#000000', angle: 180 } : undefined })} />
                        {t('boxFrame.gradient', 'Blend to a second color')}
                    </label>
                    {frame.gradient && (
                        <div className="grid grid-cols-2 gap-2">
                            <FormField label={t('boxFrame.gradientTo', 'Second color')}>
                                <ColorInput allowAlpha value={frame.gradient.to} onChange={v => patch({ gradient: { ...frame.gradient!, to: v } })} />
                            </FormField>
                            <FormField label={t('boxFrame.gradientAngle', 'Direction (°)')}>
                                <NumberField mode="required" value={frame.gradient.angle} default={180} min={0} max={360} step={15} onChange={n => n !== undefined && patch({ gradient: { ...frame.gradient!, angle: n } })} />
                            </FormField>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
