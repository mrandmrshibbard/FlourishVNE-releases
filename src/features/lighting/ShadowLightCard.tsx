import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNCharacter } from '../character/types';
import { SHADOW_DEFAULTS, type VNGroundShadow } from './characterLighting';

const field = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-1.5 text-xs';

export function ShadowLightCard({ character, onChange }: { character: VNCharacter; onChange: (patch: Partial<VNCharacter>) => void }) {
    const { t } = useTranslation('characters'), tr = (k: string) => t('shadowLight.' + k);
    const s = character.groundShadow;
    const set = (patch: Partial<VNGroundShadow>) => onChange({ groundShadow: { ...(s ?? { style: 'oval' }), ...patch } });
    const pct = (k: 'size' | 'lift', label: string, min: number, max: number) => <label className="block">{label}
        <input className={field} type="number" min={min} max={max} step={5} value={s?.[k] ?? SHADOW_DEFAULTS[k]} onChange={e => { if (e.target.value !== '') set({ [k]: Number(e.target.value) }); }} /></label>;
    return <details className="rounded-lg border p-2 text-xs" style={{ borderColor: 'var(--border-subtle)' }} data-testid="shadow-light-card" open={!!s || !!character.unlit}>
        <summary className="cursor-pointer font-semibold" style={{ color: 'var(--text-secondary)' }}>{tr('title')}</summary>
        <div className="space-y-2 mt-2">
            <label className="block">{tr('shadow')}
                <select className={field} value={s?.style ?? ''} onChange={e => onChange({ groundShadow: e.target.value ? { ...s, style: e.target.value as VNGroundShadow['style'] } : undefined })}>
                    <option value="">{tr('none')}</option><option value="oval">{tr('oval')}</option><option value="cast">{tr('cast')}</option>
                </select></label>
            {s && <>
                <div className="grid grid-cols-2 gap-2">
                    {pct('size', s.style === 'cast' ? tr('length') : tr('size'), 10, 200)}
                    <label className="block">{tr('darkness')}
                        <input className={field} type="number" min={0} max={100} step={5} value={Math.round((s.darkness ?? SHADOW_DEFAULTS.darkness) * 100)} onChange={e => { if (e.target.value !== '') set({ darkness: Number(e.target.value) / 100 }); }} /></label>
                    <label className="block">{tr('softness')}
                        <input className={field} type="number" min={0} max={60} step={1} value={s.softness ?? SHADOW_DEFAULTS.softness} onChange={e => { if (e.target.value !== '') set({ softness: Number(e.target.value) }); }} /></label>
                    {pct('lift', tr('lift'), -20, 60)}
                </div>
                {s.style === 'cast' && <div className="grid grid-cols-2 gap-2">
                    <label className="block">{tr('direction')}
                        <select className={field} value={s.direction ?? 'light'} onChange={e => set({ direction: e.target.value as VNGroundShadow['direction'] })}>
                            <option value="light">{tr('awayFromLight')}</option><option value="left">{tr('left')}</option><option value="right">{tr('right')}</option>
                        </select></label>
                    <label className="block">{tr('lean')}
                        <input className={field} type="number" min={0} max={70} step={5} value={s.lean ?? SHADOW_DEFAULTS.lean} onChange={e => { if (e.target.value !== '') set({ lean: Number(e.target.value) }); }} /></label>
                </div>}
                <p style={{ color: 'var(--text-muted)' }}>{tr(s.style === 'cast' ? 'castHint' : 'ovalHint')}</p>
            </>}
            <label className="flex items-center gap-2"><input type="checkbox" checked={!!character.unlit} onChange={e => onChange({ unlit: e.target.checked || undefined })} />{tr('unlit')}</label>
            <p style={{ color: 'var(--text-muted)' }}>{tr('unlitHint')}</p>
        </div>
    </details>;
}
