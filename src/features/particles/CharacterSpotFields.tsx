import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CHARACTER_SPOTS, spotName, type CharacterSpot, type CharacterSpotName } from './characterSpot';

export function CharacterSpotFields({ value, onChange, fallbackY = 25, inputClass, labelClass }: {
    value: CharacterSpot; onChange: (patch: Partial<CharacterSpot>) => void;
    fallbackY?: number; inputClass: string; labelClass: string; key?: string | number;
}) {
    const { t } = useTranslation('properties'), tp = (k: string, d: string) => t('particles.' + k, d);
    const [custom, setCustom] = useState(() => spotName(value, fallbackY) === 'custom');
    const shown: CharacterSpotName = custom ? 'custom' : spotName(value, fallbackY);
    const num = (v: string, min: number, max: number) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined; };
    return <div className="space-y-1.5" data-testid="character-spot">
        <label className={labelClass}>{tp('spot', 'Where on them')}
            <select value={shown} className={`${inputClass} w-full mt-0.5`} onChange={e => {
                const name = e.target.value as CharacterSpotName;
                setCustom(name === 'custom');
                if (name !== 'custom') onChange({ ...CHARACTER_SPOTS[name] });
            }}>
                <option value="head">{tp('spotHead', 'Head')}</option>
                <option value="middle">{tp('spotMiddle', 'Middle')}</option>
                <option value="feet">{tp('spotFeet', 'Feet')}</option>
                <option value="custom">{tp('spotCustom', 'Custom')}</option>
            </select>
        </label>
        {shown === 'custom' && <div className="grid grid-cols-2 gap-1.5">
            <label className={labelClass} title={tp('spotHint', '0 = left / top, 100 = right / bottom.')}>{tp('spotAcross', 'Across (%)')}
                <input type="number" min="0" max="100" value={value.x ?? 50} onChange={e => onChange({ x: num(e.target.value, -100, 200) ?? 50 })} className={`${inputClass} w-full mt-0.5`} />
            </label>
            <label className={labelClass} title={tp('spotHint', '0 = left / top, 100 = right / bottom.')}>{tp('spotDown', 'Down (%)')}
                <input type="number" min="0" max="100" value={value.y ?? fallbackY} onChange={e => onChange({ y: num(e.target.value, -100, 200) ?? fallbackY })} className={`${inputClass} w-full mt-0.5`} />
            </label>
        </div>}
        <div className="grid grid-cols-2 gap-1.5">
            <label className={labelClass}>{tp('spreadX', 'Spread across (%)')}
                <input type="number" min="0" max="200" value={value.spreadX ?? 0} onChange={e => { const n = num(e.target.value, 0, 200); onChange({ spreadX: n ? n : undefined }); }} className={`${inputClass} w-full mt-0.5`} />
            </label>
            <label className={labelClass}>{tp('spreadY', 'Spread up and down (%)')}
                <input type="number" min="0" max="200" value={value.spreadY ?? 0} onChange={e => { const n = num(e.target.value, 0, 200); onChange({ spreadY: n ? n : undefined }); }} className={`${inputClass} w-full mt-0.5`} />
            </label>
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">{tp('spreadHint', 'Spread 0 = all from one point. Sizes vary between the effect\'s minimum and maximum size.')}</p>
    </div>;
}
