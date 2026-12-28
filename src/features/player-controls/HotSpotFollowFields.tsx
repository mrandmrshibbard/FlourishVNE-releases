import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VisualTarget } from './types';
import { movementTargets } from './movementTargets';
import { arrivalOwner } from './ArrivalFields';
import { targetKey } from './model';

const field = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-2 text-sm';

export function HotSpotFollowFields({ project, commandId, value, onPatch }: {
    project: VNProject; commandId: string;
    value: { trigger?: string; follow?: VisualTarget; followSize?: number };
    onPatch: (patch: { follow?: VisualTarget; followSize?: number }) => void;
}) {
    const { t } = useTranslation('ui');
    if (value.trigger === 'drag-drop') return value.follow ? <p className="text-xs" data-testid="hotspot-follow">{t('hotspotFollow.dropZone')}</p> : null;
    const scene = arrivalOwner(project, commandId) ?? (Object.keys(project.scenes)[0] ? { kind: 'scene' as const, id: Object.keys(project.scenes)[0] } : undefined);
    const rows = scene ? movementTargets(project, scene).filter(r => r.target.kind === 'character' || r.target.kind === 'command') : [];
    const current = value.follow ? targetKey(value.follow) : '';
    const name = (r: typeof rows[number]) => ['playerCharacter', 'missingTarget'].includes(r.name) ? t('movement.' + r.name) : r.name;
    return <div className="space-y-1" data-testid="hotspot-follow">
        <label className="block text-sm">{t('hotspotFollow.label')}
            <select className={field} value={current} onChange={e => {
                const row = rows.find(r => targetKey(r.target) === e.target.value);
                onPatch(row ? { follow: row.target } : { follow: undefined, followSize: undefined });
            }}>
                <option value="">{t('hotspotFollow.none')}</option>
                {value.follow && !rows.some(r => targetKey(r.target) === current) && <option value={current}>{t('movement.missingTarget')}</option>}
                {rows.map(r => <option key={targetKey(r.target)} value={targetKey(r.target)}>{name(r)}</option>)}
            </select></label>
        {value.follow && <>
            <label className="block text-sm">{t('hotspotFollow.size')}
                <input className={field} type="number" min={20} max={300} step={5} value={value.followSize ?? 100}
                    onChange={e => { if (e.target.value === '') return; const n = Math.max(20, Math.min(300, Number(e.target.value) || 100)); onPatch({ followSize: n === 100 ? undefined : n }); }} /></label>
            <p className="text-xs">{t('hotspotFollow.hint')}</p>
        </>}
    </div>;
}
