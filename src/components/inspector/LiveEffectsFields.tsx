import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNLiveEffect } from '../../types/shared';
import { NumberField } from '../ui/NumberField';
import { ColorInput } from '../ui/Form';

const TYPES: Array<{ type: VNLiveEffect['type']; key: string; fallback: string }> = [
    { type: 'shake', key: 'footer.liveEffectShake', fallback: 'Give it a quick shake' },
    { type: 'pop', key: 'footer.liveEffectPop', fallback: 'Pop in' },
    { type: 'bounce', key: 'footer.liveEffectBounce', fallback: 'Bounce in' },
    { type: 'wobble', key: 'footer.liveEffectWobble', fallback: 'Wobble for a moment' },
    { type: 'spin', key: 'footer.liveEffectSpin', fallback: 'Spin in' },
    { type: 'glitch', key: 'footer.liveEffectGlitch', fallback: 'Glitch in' },
    { type: 'flicker', key: 'footer.liveEffectFlicker', fallback: 'Flicker in (like a faulty lamp)' },
    { type: 'glow', key: 'footer.liveEffectGlow', fallback: 'Glow for a moment' },
];

const DEFAULT_DUR: Record<VNLiveEffect['type'], number> = {
    shake: 0.5, pop: 0.4, bounce: 0.4, wobble: 0.8, spin: 0.6, glitch: 0.5, flicker: 0.7, glow: 0.9,
};

export const LiveEffectsFields: React.FC<{
    effects: VNLiveEffect[] | undefined;
    onChange: (effects: VNLiveEffect[] | undefined) => void;
}> = ({ effects, onChange }) => {
    const { t } = useTranslation('properties');
    const list = effects || [];
    const find = (type: VNLiveEffect['type']) => list.find(e => e.type === type);
    const setEffect = (type: VNLiveEffect['type'], on: boolean) => {
        const next = on
            ? [...list.filter(e => e.type !== type), { type }]
            : list.filter(e => e.type !== type);
        onChange(next.length ? next : undefined);
    };
    const patchEffect = (type: VNLiveEffect['type'], patch: Partial<VNLiveEffect>) => {
        onChange(list.map(e => e.type === type ? { ...e, ...patch } : e));
    };

    return (
        <div className="mt-1">
            <p className="text-xs text-[var(--text-secondary)] mb-1">{t('footer.liveEffectsLabel', 'Extra flourish when it appears')}</p>
            {TYPES.map(({ type, key, fallback }) => {
                const active = find(type);
                return (
                    <div key={type} className="mb-1">
                        <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                            <input type="checkbox" checked={!!active} onChange={e => setEffect(type, e.target.checked)} className="w-3.5 h-3.5" />
                            {t(key, fallback)}
                        </label>
                        {active && (
                            <div className="pl-5 mt-1 flex flex-col gap-1.5">
                                <NumberField mode="optional" unit="s" min={0.1} max={5} step={0.1}
                                    value={active.duration} default={DEFAULT_DUR[type]}
                                    label={t('footer.liveEffectTime', 'How long (seconds)')}
                                    onChange={n => patchEffect(type, { duration: n })} />
                                {type === 'shake' && (
                                    <NumberField mode="optional" unit="px" min={1} max={60} step={1}
                                        value={active.intensity} default={6}
                                        label={t('footer.liveEffectShakeAmount', 'How hard (pixels)')}
                                        onChange={n => patchEffect(type, { intensity: n })} />
                                )}
                                {type === 'glow' && (
                                    <div className="flex items-center gap-2">
                                        <span className="text-[11px] text-[var(--text-secondary)] flex-shrink-0">{t('footer.liveEffectGlowColor', 'Glow color')}</span>
                                        <ColorInput value={active.color || '#ffd24d'} onChange={v => patchEffect(type, { color: v })} />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

export default LiveEffectsFields;
