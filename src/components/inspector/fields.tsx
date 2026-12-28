import React from 'react';
import HelpTip from '../ui/HelpTip';
import { useTranslation } from 'react-i18next';
import { VNTransition, VNPosition, VNPositionPreset } from '../../types';
import { FormField, Select, RangeInput, ColorInput } from '../ui/Form';
import { NumberField, DurationField } from '../ui/NumberField';
import TransitionPreview from '../ui/TransitionPreview';

export { VarFollowSelect } from '../ui/NumberField';

export const OrientationFields: React.FC<{
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    flipXLabel?: string;
    rotationLabel?: string;
    onChange: (patch: { rotation?: number; flipX?: boolean; flipY?: boolean }) => void;
}> = ({ rotation, flipX, flipY, flipXLabel, rotationLabel, onChange }) => {
    const { t } = useTranslation('properties');
    return (
    <div className="space-y-1 pt-1 border-t border-[var(--border-subtle)] mt-2">
        <FormField label={rotationLabel ? `${rotationLabel}: ${rotation ?? 0}` : `Rotation: ${rotation ?? 0}°`}>
            <div className="flex items-center gap-2">
                <RangeInput min={-180} max={180} step={1} value={rotation ?? 0}
                    onChange={e => onChange({ rotation: parseInt(e.target.value, 10) })}
                    className="w-full cursor-pointer"
                />
                <button
                    type="button"
                    onClick={() => onChange({ rotation: 0 })}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
                    title={t('properties:hc.resetRotationTo0', 'Reset rotation to 0°')}
                >0°</button>
            </div>
        </FormField>
        <div className="flex gap-4 pb-1">
            <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input type="checkbox" checked={!!flipX} onChange={e => onChange({ flipX: e.target.checked })} className="cursor-pointer" />
                {flipXLabel ?? t('properties:hc.flipHorizontal', 'Flip Horizontal')}
            </label>
            <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input type="checkbox" checked={!!flipY} onChange={e => onChange({ flipY: e.target.checked })} className="cursor-pointer" />
                {t('properties:hc.flipVertical', 'Flip Vertical')}
            </label>
        </div>
    </div>
    );
};

export const TransitionFields: React.FC<{
    transition: VNTransition;
    duration: number;
    onUpdate: (updates: { transition?: VNTransition; duration?: number }) => void;
}> = ({ transition, duration, onUpdate }) => {
    const { t } = useTranslation('properties');
    return (
        <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1">
                <FormField label={t('shared.transition')}>
                    <Select value={transition} onChange={e => onUpdate({ transition: e.target.value as VNTransition })}>
                        <option value="fade">{t('transitions.fade')}</option>
                        <option value="dissolve">{t('transitions.dissolve')}</option>
                        <option value="slide">{t('transitions.slide')}</option>
                        <option value="iris-in">{t('transitions.iris')}</option>
                        <option value="wipe-right">{t('transitions.wipe')}</option>
                        <option value="instant">{t('transitions.instant')}</option>
                    </Select>
                </FormField>
                <DurationField label={t('shared.durationSec')} mode="required"
                    value={duration} min={0} step={0.1}
                    onChange={n => { if (n !== undefined) onUpdate({ duration: n }); }} />
            </div>
            <TransitionPreview transition={transition} duration={duration} />
            <div className="text-xs text-[var(--text-secondary)] flex items-start gap-1.5"><span>{t('f06.command.visualTimingShort', 'How long the animation takes.')}</span><HelpTip topic={t('f06.command.durationTopic', 'Animation timing')}><p>{t('f06.command.visualTiming', 'Instant means no animation. Show and Hide commands usually pause 0.1 s before the next command, and backgrounds may wait for their file to load. Layer and pose changes animate while the story continues.')}</p></HelpTip></div>
        </div>
    );
};

export const PositionInputs: React.FC<{
    label: string;
    position: VNPosition | undefined;
    onChange: (position: VNPosition) => void;
    disabled?: boolean;
    customPosition?: { x: number; y: number };
    automatic?: { label: string; onPick: () => void };
}> = ({ label, position, onChange, disabled, customPosition, automatic }) => {
    const { t } = useTranslation('properties');
    const isCustom = typeof position === 'object';
    const coords = isCustom ? position : customPosition ?? { x: ({ left: 25, center: 50, right: 75, 'off-left': -25, 'off-right': 125 } as Record<string, number>)[position] ?? 50, y: 10 };
    const showCustom = isCustom;
    return (
        <div className={`space-y-2 ${disabled ? 'opacity-50' : ''}`}>
            <FormField label={label}>
                <div className="space-y-2">
                    <Select
                        value={showCustom ? 'custom' : position ?? (automatic ? 'automatic' : undefined)}
                        onChange={e => {
                            if (e.target.value === 'automatic') automatic?.onPick();
                            else if (e.target.value === 'custom') onChange({ ...coords });
                            else onChange(e.target.value as VNPositionPreset);
                        }}
                        disabled={disabled}
                    >
                        {automatic && <option value="automatic">{automatic.label}</option>}
                        <option value="left">{t('positions.left')}</option>
                        <option value="center">{t('positions.center')}</option>
                        <option value="right">{t('positions.right')}</option>
                        <option value="off-left">{t('f06.position.offLeft', 'Off-screen left')}</option>
                        <option value="off-right">{t('f06.position.offRight', 'Off-screen right')}</option>
                        <option value="custom">{t('positions.custom')}</option>
                    </Select>
                    {showCustom && (
                        <div className="grid grid-cols-2 gap-1">
                            <NumberField label={t('shared.xPercent')} mode="required" unit="pct"
                                value={coords.x} disabled={disabled}
                                onChange={n => { if (n !== undefined) onChange({ ...coords, x: n }); }} />
                            <NumberField label={t('shared.yPercent')} mode="required" unit="pct"
                                value={coords.y} disabled={disabled}
                                onChange={n => { if (n !== undefined) onChange({ ...coords, y: n }); }} />
                        </div>
                    )}
                </div>
            </FormField>
        </div>
    );
};

export const CharacterVisualEffectsEditor: React.FC<{
    cmd: any;
    updateCommand: (updates: any) => void;
}> = ({ cmd, updateCommand }) => {
    const { t } = useTranslation('properties');
    const effects: any[] = cmd.visualEffects && cmd.visualEffects.length > 0
        ? cmd.visualEffects
        : (cmd.visualEffect && cmd.visualEffect.type !== 'none' ? [cmd.visualEffect] : []);
    const updateEffects = (ne: any[]) => updateCommand({ visualEffects: ne.length > 0 ? ne : undefined, visualEffect: undefined });
    const addEffect = () => updateEffects([...effects, { type: 'breathing', speed: 1, intensity: 1 }]);
    const removeEffect = (idx: number) => updateEffects(effects.filter((_, i) => i !== idx));
    const updateEffect = (idx: number, patch: any) => updateEffects(effects.map((e, i) => i === idx ? { ...e, ...patch } : e));
    return <>
        {effects.length === 0 && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('character.noEffects')}</p>}
        {effects.map((eff: any, idx: number) => (
            <div key={idx} className="mb-3 p-2 rounded-lg" style={{ border: '1px solid var(--border-default)', background: 'var(--bg-primary)' }}>
                <div className="flex items-center gap-1 mb-2">
                    <Select className="flex-1" value={eff.type || 'none'} onChange={e => { const type = e.target.value as any; if (type === 'none') removeEffect(idx); else updateEffect(idx, { type }); }}>
                        <option value="none">{t('character.remove')}</option>
                        <option value="shake">{t('character.effects.shake')}</option>
                        <option value="bounce">{t('character.effects.bounce')}</option>
                        <option value="float">{t('character.effects.float')}</option>
                        <option value="pulse">{t('character.effects.pulse')}</option>
                        <option value="glow">{t('character.effects.glow')}</option>
                        <option value="tint">{t('character.effects.tint')}</option>
                        <option value="silhouette">{t('character.effects.silhouette')}</option>
                        <option value="breathing">{t('character.effects.breathing')}</option>
                        <option value="flicker">{t('character.effects.flicker')}</option>
                        <option value="glitch">{t('character.effects.glitch', 'Glitch (corruption)')}</option>
                        <option value="wobble">{t('character.effects.wobble', 'Wobble (jelly)')}</option>
                    </Select>
                    <button onClick={() => removeEffect(idx)} className="p-1 rounded hover:bg-[var(--bg-tertiary)]" title={t('character.removeEffect')}>
                        <svg className="w-3.5 h-3.5" style={{ color: 'var(--accent-coral)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
                <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-secondary)' }}>{t('character.speed')}</span>
                    <RangeInput min="0.1" max="5" step="0.1" value={eff.speed ?? 1} onChange={e => updateEffect(idx, { speed: parseFloat(e.target.value) })} className="flex-1" />
                    <span className="text-xs w-8 text-right" style={{ color: 'var(--text-secondary)' }}>{(eff.speed ?? 1).toFixed(1)}x</span>
                </div>
                <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-secondary)' }}>{t('character.power')}</span>
                    <RangeInput min="0.1" max="3" step="0.1" value={eff.intensity ?? 1} onChange={e => updateEffect(idx, { intensity: parseFloat(e.target.value) })} className="flex-1" />
                    <span className="text-xs w-8 text-right" style={{ color: 'var(--text-secondary)' }}>{(eff.intensity ?? 1).toFixed(1)}x</span>
                </div>
                {(eff.type === 'glow' || eff.type === 'tint' || eff.type === 'silhouette') && (
                    <div className="flex items-center gap-2">
                        <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-secondary)' }}>{t('character.color')}</span>
                        <ColorInput value={eff.color || '#FFFFFF'} onChange={v => updateEffect(idx, { color: v })} />
                    </div>
                )}
                {eff.type === 'wobble' && (
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-secondary)' }}>{t('character.wobbleSize', 'Wave size')}</span>
                        <RangeInput min="0.3" max="3" step="0.1" value={eff.wobbleSize ?? 1} onChange={e => updateEffect(idx, { wobbleSize: parseFloat(e.target.value) })} className="flex-1" />
                        <span className="text-xs w-8 text-right" style={{ color: 'var(--text-secondary)' }}>{(eff.wobbleSize ?? 1).toFixed(1)}x</span>
                    </div>
                )}
                {eff.type === 'glitch' && (
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs w-12 shrink-0" style={{ color: 'var(--text-secondary)' }}>{t('character.rimSize', 'Line size')}</span>
                        <RangeInput min="0.2" max="3" step="0.1" value={eff.rimSize ?? 1} onChange={e => updateEffect(idx, { rimSize: parseFloat(e.target.value) })} className="flex-1" />
                        <span className="text-xs w-8 text-right" style={{ color: 'var(--text-secondary)' }}>{(eff.rimSize ?? 1).toFixed(1)}x</span>
                    </div>
                )}
                {eff.type === 'glitch' && (() => {
                    const colors: string[] = eff.colors?.length ? eff.colors : [eff.color || '#33FF66'];
                    const setColors = (next: string[]) => updateEffect(idx, { colors: next, color: next[0] });
                    return (
                        <div className="flex items-start gap-2">
                            <span className="text-xs w-12 shrink-0 mt-1.5" style={{ color: 'var(--text-secondary)' }}>{t('character.colors', 'Colours')}</span>
                            <div className="flex flex-wrap gap-1.5 items-center">
                                {colors.map((c, ci) => (
                                    <div key={ci} className="relative">
                                        <ColorInput value={c} onChange={v => setColors(colors.map((x, i) => i === ci ? v : x))} />
                                        {colors.length > 1 && (
                                            <button onClick={() => setColors(colors.filter((_, i) => i !== ci))} className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-4 h-4 text-[10px] leading-none flex items-center justify-center" title={t('character.removeColor', 'Remove colour')}>×</button>
                                        )}
                                    </div>
                                ))}
                                <button onClick={() => setColors([...colors, '#ff4d9d'])} className="text-xs px-2 py-1 rounded-md border border-dashed" style={{ borderColor: 'var(--accent-lavender)', color: 'var(--accent-lavender)' }}>{t('character.addColor', '+ Colour')}</button>
                            </div>
                        </div>
                    );
                })()}
            </div>
        ))}
        <button onClick={addEffect} className="w-full text-xs py-1.5 rounded-lg border border-dashed hover:border-solid transition-colors"
            style={{ borderColor: 'var(--accent-lavender)', color: 'var(--accent-lavender)', background: 'transparent' }}>
            {t('character.addEffect')}
        </button>
    </>;
};
