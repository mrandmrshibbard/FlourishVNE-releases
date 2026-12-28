import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { countStartTimers, timerNameKey } from '../../utils/actionMeta';

export default function TimerSharedNote({ project, timerId, className = '' }: { project: VNProject; timerId?: string | null; className?: string }) {
    const { t } = useTranslation('ui');
    if ((countStartTimers(project).get(timerNameKey(timerId)) ?? 0) < 2) return null;
    const blank = !(timerId || '').trim();
    return blank
        ? <p role="status" data-testid="timer-shared-note" className={`rounded border border-amber-400/40 bg-amber-400/10 p-2 text-xs text-[var(--text-primary)] ${className}`}>
            {t('actionEditor.timerSharedBlank', 'Another timer has no name either, so the two count as one timer: one can restart or hold up the other. Give each its own name.')}
        </p>
        : <p data-testid="timer-shared-note" className={`text-[10px] text-[var(--text-muted)] ${className}`}>
            {t('actionEditor.timerSharedName', 'Another timer has this name, so the two count as one timer. Starting one restarts the other.')}
        </p>;
}
