import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';

export function AchievementPicker({ project, value, onChange, selectClassName }: { project: VNProject; value?: string; onChange: (id: string) => void; selectClassName?: string }) {
    const { t } = useTranslation('properties');
    const list = Object.values(project.achievements || {});
    if (!list.length) return <p className="text-xs text-[var(--text-secondary)]" data-testid="achievement-none">{t('achievement.none', 'Make your achievements first, in Settings → Achievements.')}</p>;
    const known = !!value && !!project.achievements?.[value];
    return <>
        <select className={selectClassName ?? 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-2 text-sm'} value={known ? value : ''}
            onChange={e => onChange(e.target.value)} aria-label={t('achievement.pick', 'Achievement')} data-testid="achievement-pick">
            {!known && <option value="">{value ? t('achievement.missing', '(missing achievement)') : t('achievement.choose', 'Choose an achievement…')}</option>}
            {list.map(a => <option key={a.id} value={a.id}>{a.name}{a.steamName ? ` (${a.steamName})` : ''}</option>)}
        </select>
        <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('achievement.hint', 'Remembered on the player’s computer. On Steam builds, Steam unlocks it too.')}</p>
    </>;
}
