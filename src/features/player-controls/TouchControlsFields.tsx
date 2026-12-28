import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { UIPlayerControlsElement } from '../ui/types';
import { movementTargets } from './movementTargets';
import { targetKey } from './model';
export default function TouchControlsFields({ element, onChange }: { element: UIPlayerControlsElement; onChange: (patch: Partial<UIPlayerControlsElement>) => void }) {
    const { project } = useProject(), { t } = useTranslation('ui'), tr = (key: string) => t('movement.' + key);
    const owners = [{ key: 'global', value: { kind: 'global' as const }, name: t('playerControls.gameWide'), controls: project.playerControls }, ...Object.values(project.scenes).map((s: any) => ({ key: 'scene:' + s.id, value: { kind: 'scene' as const, sceneId: s.id }, name: s.name, controls: s.playerControls })), ...Object.values(project.uiScreens).map((s: any) => ({ key: 'screen:' + s.id, value: { kind: 'screen' as const, screenId: s.id }, name: s.name, controls: s.playerControls }))];
    const options = owners.flatMap(o => (element.controlStyle === 'action' ? o.controls?.bindings ?? [] : (o.controls?.movements ?? []).filter(m => m.driver !== 'wander')).map(c => ({ key: o.key + '/' + c.id, owner: o.value, id: c.id, name: o.name + ' · ' + (c.name || ('target' in c ? movementTargets(project, { kind: o.value.kind, id: 'sceneId' in o.value ? o.value.sceneId : 'screenId' in o.value ? o.value.screenId : undefined }).find(r => targetKey(r.target) === targetKey(c.target))?.name : '') || tr('missingTarget')) })));
    const selected = options.find(o => o.id === element.controlId)?.key ?? '';
    const field = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-2 text-sm';
    return <section className="p-3 space-y-2 border rounded"><h3>{tr('touchElement')}</h3>
        <label>{tr('form')}<select className={field} value={element.controlStyle ?? 'pad'} onChange={e => onChange({ controlStyle: e.target.value as 'pad' | 'action', controlId: undefined })}><option value="pad">{tr('pad')}</option><option value="action">{tr('action')}</option></select></label>
        <label>{tr('linkedControl')}<select className={field} value={selected} onChange={e => { const o = options.find(o => o.key === e.target.value); if (o) onChange({ controlOwner: o.owner, controlId: o.id }); }}><option value="">{tr('chooseControl')}</option>{options.map(o => <option key={o.key} value={o.key}>{o.name}</option>)}</select></label>
        <label>{tr('label')}<input className={field} value={element.label ?? ''} onChange={e => onChange({ label: e.target.value })} /></label><p className="text-xs">{tr('touchSize')}</p>
    </section>;
}
