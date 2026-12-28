import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { PlayerControls } from './types';
import type { PlayerWatcher } from './watchers';
import { orderedActions } from './model';
import ActionOrderButtons from '../../components/ui/ActionOrderButtons';
import ConditionsEditor from '../../components/ui/ConditionsEditor';
import UIActionsListEditor from '../../components/ui/UIActionsListEditor';
import { useRememberedState } from '../../hooks/useRememberedState';
import type { ProjectMutationAction } from '../../state/actions';

const field = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-2 text-sm';
const button = 'rounded border border-[var(--border-default)] bg-[var(--bg-primary)] px-3 py-2 text-sm hover:bg-[var(--bg-hover)]';

export default function WatchersEditor({ owner }: { owner: { kind: 'global' | 'scene' | 'screen'; id?: string } }) {
    const { project, dispatch } = useProject(), { t } = useTranslation('ui');
    const tr = (key: string) => t('watchers.' + key);
    const [selected, setSelected] = useRememberedState<string | null>(project.id, 'controls.' + (owner.kind === 'global' ? 'global' : owner.kind + ':' + owner.id) + '.watcherSelection', v => v ?? null);
    const controls: PlayerControls | undefined = owner.kind === 'global' ? project.playerControls : owner.kind === 'scene' ? project.scenes[owner.id!]?.playerControls : project.uiScreens[owner.id!]?.playerControls;
    const watchers = controls?.watchers ?? [];
    const save = (next: PlayerWatcher[], separate = false) => {
        const value: PlayerControls = { ...controls, watchers: next };
        const action: ProjectMutationAction = owner.kind === 'global' ? { type: 'UPDATE_PROJECT', payload: { playerControls: value } }
            : owner.kind === 'scene' ? { type: 'UPDATE_SCENE_CONFIG', payload: { sceneId: owner.id!, updates: { playerControls: value } } }
            : { type: 'UPDATE_UI_SCREEN', payload: { screenId: owner.id!, updates: { playerControls: value } } };
        dispatch(separate ? { type: 'APPLY_PROJECT_TRANSACTION', payload: { label: tr('title'), actions: [action] } } as any : action);
    };
    const update = (w: PlayerWatcher, patch: Partial<PlayerWatcher>) => save(watchers.map(v => v.id === w.id ? { ...v, ...patch } : v));
    const add = () => { const id = crypto.randomUUID(); save([...watchers, { id, name: tr('newName'), conditions: [], actions: orderedActions([]) }], true); setSelected(id); };
    return <section className="space-y-3 pt-3 border-t border-[var(--border-default)]" aria-label={tr('title')} data-testid="watchers-editor">
        <h3 className="font-semibold">{tr('title')}</h3>
        <p className="text-sm text-[var(--text-secondary)]">{tr('intro')}</p>
        <button type="button" className={button} onClick={add}>{tr('add')}</button>
        {!watchers.length && <p className="text-sm">{tr('empty')}</p>}
        {watchers.map(w => <div key={w.id} className="space-y-2 border border-[var(--border-default)] rounded p-1.5">
            <div className="flex items-center gap-2">
                <input type="checkbox" aria-label={tr('enabled')} checked={w.enabled !== false} onChange={e => update(w, { enabled: e.target.checked ? undefined : false })} />
                <button type="button" className="flex-1 text-left" aria-expanded={selected === w.id} onClick={() => setSelected(selected === w.id ? null : w.id)}>{w.name || tr('newName')}</button>
                <ActionOrderButtons<PlayerWatcher> values={watchers} index={watchers.indexOf(w)} onChange={next => save(next, true)} />
            </div>
            {selected === w.id && <>
                <label className="block text-sm">{tr('name')}<input className={field} value={w.name} onChange={e => update(w, { name: e.target.value })} /></label>
                <p className="text-sm font-medium">{tr('when')}</p>
                <ConditionsEditor project={project} conditions={w.conditions} onChange={conditions => update(w, { conditions })} />
                {!w.conditions?.length && <p role="status" className="text-xs text-amber-300">{tr('noConditions')}</p>}
                <label className="block text-sm">{tr('repeat')}<select className={field} value={w.repeat ?? 'once'} onChange={e => update(w, { repeat: e.target.value === 'every' ? 'every' : undefined })}>
                    <option value="once">{tr('once')}</option><option value="every">{tr('every')}</option></select></label>
                <p className="text-sm font-medium">{tr('then')}</p>
                <UIActionsListEditor project={project} actions={w.actions} onChange={actions => update(w, { actions })} orderedParent />
                <p className="text-xs text-[var(--text-secondary)]">{tr('hint')}</p>
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={button} onClick={() => { const copy = { ...structuredClone(w), id: crypto.randomUUID(), name: t('playerControls.copyName', { name: w.name }) }; save([...watchers, copy], true); setSelected(copy.id); }}>{t('playerControls.duplicate')}</button>
                    <button type="button" className={button} onClick={() => save(watchers.filter(v => v.id !== w.id), true)}>{t('playerControls.remove')}</button>
                </div>
            </>}
        </div>)}
    </section>;
}
