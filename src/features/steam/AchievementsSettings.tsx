import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject, VNAchievement } from '../../types/project';
import type { VNID } from '../../types';
import HelpTip from '../../components/ui/HelpTip';

const input = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] px-2 py-1 text-sm text-[var(--text-primary)]';
export const steamNameOf = (text: string) => text.toUpperCase().replace(/[^A-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 64);

export function AchievementsSettings({ project, onUpdate }: { project: VNProject; onUpdate: (patch: Partial<VNProject>) => void }) {
    const { t } = useTranslation('settings');
    const list = Object.values(project.achievements || {});
    const save = (next: VNAchievement[]) => onUpdate({ achievements: next.length ? Object.fromEntries(next.map(a => [a.id, a])) : undefined });
    const patch = (id: VNID, change: Partial<VNAchievement>) => save(list.map(a => a.id === id ? { ...a, ...change } : a));
    const add = () => {
        const n = list.length + 1;
        const id = `ach-${Math.random().toString(36).slice(2, 9)}` as VNID;
        save([...list, { id, name: t('achievements.newName', 'Achievement {{n}}', { n }), steamName: `ACHIEVEMENT_${n}` }]);
    };
    return <div className="p-6 max-w-2xl" data-testid="achievements-settings">
        <h3 className="text-xl font-bold text-white mb-1 flex items-center gap-2">{t('sections.achievements', 'Achievements')}
            <HelpTip topic={t('achievements.helpTopic', 'Achievements and Steam')}>
                <p>{t('achievements.help1', 'An achievement is a reward the player earns, like “Finished chapter 1” or “Best friends”. Unlock one with the Unlock Achievement command, or a button or choice action.')}</p>
                <p>{t('achievements.help2', 'Every game remembers them on the player’s computer. On Steam, players also see Steam’s pop-up and the achievement on their profile.')}</p>
                <p>{t('achievements.help3', 'For Steam: make each achievement on the Steamworks website too (its name, picture and description), and type its API name here as the Steam name. Then tick Add Steam features in Build Game → Desktop.')}</p>
            </HelpTip>
        </h3>
        <p className="text-sm text-[var(--text-secondary)] mb-4">{t('achievements.intro', 'Rewards players earn. Unlock them with the Unlock Achievement command or a button action.')}</p>
        {list.length === 0 && <p className="text-sm text-[var(--text-muted)] mb-3">{t('achievements.empty', 'No achievements yet.')}</p>}
        {list.length > 0 && <div className="grid gap-2 mb-1 text-xs text-[var(--text-secondary)]" style={{ gridTemplateColumns: '1fr 1fr auto' }}>
            <span>{t('achievements.name', 'Name')}</span><span>{t('achievements.steamName', 'Steam name (API name)')}</span><span />
        </div>}
        <div className="space-y-2">
            {list.map(a => <div key={a.id} className="grid gap-2 items-center" style={{ gridTemplateColumns: '1fr 1fr auto' }} data-achievement={a.id}>
                <input className={input} value={a.name} aria-label={t('achievements.name', 'Name')} onChange={e => patch(a.id, { name: e.target.value })} />
                <input className={input + ' font-mono'} value={a.steamName ?? ''} placeholder={steamNameOf(a.name) || 'BEST_FRIENDS'} aria-label={t('achievements.steamName', 'Steam name (API name)')}
                    onChange={e => patch(a.id, { steamName: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 64) || undefined })} />
                <button type="button" className="text-xs px-2 py-1 rounded border border-[var(--border-default)] hover:text-red-300" onClick={() => save(list.filter(x => x.id !== a.id))}
                    aria-label={t('achievements.remove', 'Remove')}>{t('achievements.remove', 'Remove')}</button>
            </div>)}
        </div>
        <button type="button" onClick={add} className="mt-3 px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-sm" data-testid="achievement-add">{t('achievements.add', '+ Add achievement')}</button>
        <p className="text-xs text-[var(--text-muted)] mt-3">{t('achievements.steamHint', 'Leave the Steam name empty for achievements that aren’t on Steam. Steam names use capital letters, numbers and _.')}</p>
    </div>;
}
