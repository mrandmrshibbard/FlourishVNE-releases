import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from './ui/Form';
import HelpTip from './ui/HelpTip';

export function TimerScreensNote() {
    const { t } = useTranslation('ui');
    return <p className="text-[10px] text-[var(--text-muted)]" data-testid="timer-screens-note">{t('timer.screensNote', 'Keeps counting while screens are open, unless one is set to pause the game.')}</p>;
}

export default function TimerLifecycleFields({ value, onChange }: { value: any; onChange: (patch: any) => void }) {
    const { t } = useTranslation('ui');
    const clockId = useId(), loadId = useId();
    const duration = Math.max(0, value.mode === 'stopwatch' ? (value.duration ?? 0) - (value.from ?? 0) : (value.duration ?? 0) - (value.countTo ?? 0));
    const step = value.changeBy > 0 ? value.changeBy : 1;
    const seconds = value.clockMode === 'seconds' ? duration : Math.round(Math.ceil(Math.round(duration / step * 1e6) / 1e6) * Math.max(.05, value.interval ?? 1) * 100) / 100;
    return <div className="space-y-2 text-sm">
        <div>
            <div className="flex items-center gap-1"><label htmlFor={clockId}>{t('timer.clockMode', 'How time is counted')}</label><HelpTip topic={t('timer.clockMode', 'How time is counted')}><p>{t('clarity.timerExample','Example: 10 steps, with 2 seconds between steps, takes 20 seconds using original counting. With actual seconds, a duration of 10 takes 10 seconds; the interval only controls how often it updates.')}</p></HelpTip></div>
            <Select id={clockId} className="block w-full mt-1" value={value.clockMode ?? 'legacy'} onChange={e => onChange({ clockMode: e.target.value === 'legacy' ? undefined : 'seconds' })}>
                <option value="legacy">{t("clarity.timer.clockLegacy", "Original counting: one step per interval")}</option>
                <option value="seconds">{t("clarity.timer.clockSeconds", "Count actual seconds")}</option>
            </Select>
        </div>
        <p>{value.mode === 'stopwatch' && !value.duration ? t('timer.noEnd', 'Runs until stopped.') : t('timer.effective', 'Full run: {{seconds}} seconds.', { seconds })}</p>
        <div>
            <div className="flex items-center gap-1"><label htmlFor={loadId}>{t('timer.onLoad', 'When a player loads a save')}</label><HelpTip topic={t('timer.onLoad', 'When a player loads a save')}></HelpTip></div>
            <Select id={loadId} className="block w-full mt-1" value={value.saveLoadPolicy ?? 'restore'} onChange={e => onChange({ saveLoadPolicy: e.target.value })}>
                <option value="restore">{t('timer.restore', 'Restore saved progress')}</option>
                <option value="restart">{t('timer.restart', 'Restart from the beginning')}</option>
            </Select>
        </div>
        {value.blockEngine && <p className="text-xs">{t("clarity.timer.blockingLoop", "When this timer pauses the story, it finishes once and the story continues. It cannot repeat while holding the story here.")}</p>}
    </div>;
}
