import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import HelpTip from './HelpTip';
import { PLAYER_CHARACTER_OPTION, withPlayerCharacterOption, characterSelectValue } from '../../features/character/characterOptions';
import { characterEffectLabel } from '../../features/dialogue-effects/groups';

export interface MovementSpeedValue {
    characterId?: string; characterSource?: 'fixed' | 'player';
    how?: 'faster' | 'slower' | 'set' | 'normal'; amount?: number; seconds?: number; walkKeepsPace?: boolean;
    animationId?: string;
}

const box = 'w-full rounded p-1 text-sm bg-[var(--bg-primary)] border border-[var(--border-default)]';

const MovementSpeedFields: React.FC<{ value: MovementSpeedValue; onChange: (patch: Partial<MovementSpeedValue>) => void; project: VNProject; kind?: 'movement' | 'animation' }> = ({ value, onChange, project, kind = 'movement' }) => {
    const { t } = useTranslation('properties');
    const animation = kind === 'animation';
    const how = value.how ?? 'faster';
    const characters = withPlayerCharacterOption(Object.values(project.characters ?? {}).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })));
    const amount = Number.isFinite(value.amount) ? value.amount! : how === 'set' ? 100 : 50;
    return <div className="space-y-2">
        <label className="block text-xs text-[var(--text-secondary)]">{t('movementSpeed.character', 'Character')}
            <select className={box} aria-label={t('movementSpeed.character', 'Character')} value={characterSelectValue(value)}
                onChange={e => { const anim = animation && value.animationId ? { animationId: undefined } : {};
                    e.target.value === PLAYER_CHARACTER_OPTION ? onChange({ characterSource: 'player', ...anim }) : onChange({ characterSource: undefined, characterId: e.target.value, ...anim }); }}>
                <option value="">{t('movementSpeed.pick', 'Choose…')}</option>
                {characters.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
        </label>
        {animation && value.characterSource !== 'player' && (() => {
            const anims = Object.values((project.characters?.[value.characterId ?? ''] as any)?.animations ?? {}) as Array<{ id: string; name: string }>;
            return <label className="block text-xs text-[var(--text-secondary)]">{t('animationSpeed.which', 'Which animations')}
                <select className={box} aria-label={t('animationSpeed.which', 'Which animations')} value={value.animationId ?? ''} onChange={e => onChange({ animationId: e.target.value || undefined })}>
                    <option value="">{t('animationSpeed.all', 'All of them')}</option>
                    {value.animationId && !anims.some(a => a.id === value.animationId) && <option value={value.animationId}>{'\u00A0\u00A0\u00A0' + t('animationSpeed.missing', '(missing animation)')}</option>}
                    {anims.map(a => <option key={a.id} value={a.id}>{'\u00A0\u00A0\u00A0' + a.name}</option>)}
                </select>
            </label>;
        })()}
        <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-[var(--text-secondary)]">{t('movementSpeed.how', 'Change')}
                <select className={box} aria-label={t('movementSpeed.how', 'Change')} value={how} onChange={e => onChange({ how: e.target.value as MovementSpeedValue['how'] })}>
                    <option value="faster">{t('movementSpeed.faster', 'Faster by')}</option>
                    <option value="slower">{t('movementSpeed.slower', 'Slower by')}</option>
                    <option value="set">{t('movementSpeed.set', 'Set to')}</option>
                    <option value="normal">{t('movementSpeed.normal', 'Back to normal')}</option>
                </select>
            </label>
            {how !== 'normal' && <label className="text-xs text-[var(--text-secondary)]">{t('movementSpeed.amount', 'Amount (%)')}
                <input type="number" className={box} aria-label={t('movementSpeed.amount', 'Amount (%)')} min={0} max={1000} step={10} value={amount}
                    onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n)) onChange({ amount: Math.max(0, Math.min(1000, n)) }); }} />
            </label>}
        </div>
        {how !== 'normal' && <>
            <p className="text-[10px] text-[var(--text-muted)] -mt-1">{t('movementSpeed.amountHint', '% of its normal speed. Faster by 50 = one and a half times as fast; Set to 200 = twice as fast.')}</p>
            <label className="block text-xs text-[var(--text-secondary)]">{t('movementSpeed.seconds', 'For (seconds)')}
                <input type="number" className={box} aria-label={t('movementSpeed.seconds', 'For (seconds)')} min={0} step={0.5} placeholder={t('movementSpeed.untilChanged', 'Until changed')} value={value.seconds ?? ''}
                    onChange={e => { const n = Number(e.target.value); onChange({ seconds: e.target.value !== '' && Number.isFinite(n) && n > 0 ? n : undefined }); }} />
            </label>
        </>}
        {!animation && <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <input type="checkbox" checked={value.walkKeepsPace !== false} onChange={e => onChange({ walkKeepsPace: e.target.checked ? undefined : false })} />
            {t('movementSpeed.keepPace', 'Walk animation keeps pace')}
        </label>}
        {animation ? <div className="text-[11px] text-[var(--text-muted)] flex items-start gap-1.5"><span>{t('animationSpeed.short', 'Every animation it plays: walking, standing, blinking and the rest.')}</span>
            <HelpTip topic={t('animationSpeed.title', 'Change Animation Speed')}><p>{t('animationSpeed.help', 'It works on top of each animation\'s own Speed. Faster and Slower add up. “For (seconds)” lasts that long, then it goes back. Back to normal returns to its usual speed (Speed of all animations, in its Animations). Saved games remember it; showing the character again sets it back to normal.')}</p>
                <p className="mt-1">{t('animationSpeed.helpOne', 'Pick one animation under Which animations to change just that one. Its speed multiplies with the others, and Back to normal then only resets that one.')}</p></HelpTip></div>
        : <div className="text-[11px] text-[var(--text-muted)] flex items-start gap-1.5"><span>{t('movementSpeed.short', 'However it moves: keys, wandering, following or chasing.')}</span>
            <HelpTip topic={t('movementSpeed.title', 'Change Movement Speed')}><p>{t('movementSpeed.help', 'Faster and Slower add up, so each power-up can add a bit more. “For (seconds)” lasts that long, then it goes back to its usual speed. Back to normal undoes everything. For running with a key, use “Hold a key to run” in Player controls. Saved games remember the speed; showing the character again sets it back to normal.')}</p></HelpTip></div>}
    </div>;
};

export default MovementSpeedFields;
