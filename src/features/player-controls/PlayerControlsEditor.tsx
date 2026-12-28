import MovementEditor from './MovementEditor';
import WatchersEditor from './WatchersEditor';
import { dialogueTranslationCopy } from '../dialogue-actions/copying';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { PlayerControls, PlayerKeyBinding } from './types';
import { orderedActions } from './model';
import { reservedKey } from './inputDispatcher';
import { bindingWarnings, duplicateBinding, displayControlKey } from './bindingDiagnostics';
import ActionOrderButtons from '../../components/ui/ActionOrderButtons';
import { useRememberedState } from '../../hooks/useRememberedState';
import type { ProjectMutationAction } from '../../state/actions';
import ConditionsEditor from '../../components/ui/ConditionsEditor';
import UIActionsListEditor from '../../components/ui/UIActionsListEditor';

const field = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-2 text-sm';
const button = 'rounded border border-[var(--border-default)] bg-[var(--bg-primary)] px-3 py-2 text-sm hover:bg-[var(--bg-hover)]';
export default function PlayerControlsEditor({ owner, hideTitle = false }: { owner: { kind: 'global' | 'scene' | 'screen'; id?: string };  hideTitle?: boolean }) {
    const { project, dispatch } = useProject();
    const { t } = useTranslation('ui'); const tr = (key: string, values?: Record<string, unknown>) => t('playerControls.' + key, values);
    const [search, setSearch] = useState(''); const [listening, setListening] = useState<string | null>(null);
    const [selected, setSelected] = useRememberedState<string | null>(project.id, 'controls.' + (owner.kind === 'global' ? 'global' : owner.kind + ':' + owner.id) + '.selection', value => value ?? null);
    const controls = owner.kind === 'global' ? project.playerControls : owner.kind === 'scene' ? project.scenes[owner.id!]?.playerControls : project.uiScreens[owner.id!]?.playerControls;
    const bindings = controls?.bindings ?? [];
    const save = (next: PlayerControls, separate = false, translationPatch?: Partial<typeof project>) => {
        const action: ProjectMutationAction = owner.kind === 'global' ? { type: 'UPDATE_PROJECT', payload: { playerControls: next } }
            : owner.kind === 'scene' ? { type: 'UPDATE_SCENE_CONFIG', payload: { sceneId: owner.id!, updates: { playerControls: next } } }
            : { type: 'UPDATE_UI_SCREEN', payload: { screenId: owner.id!, updates: { playerControls: next } } };
        dispatch(separate ? { type: 'APPLY_PROJECT_TRANSACTION', payload: { label: tr('title'), actions: [action, ...(translationPatch?.localization ? [{ type: 'UPDATE_PROJECT' as const, payload: translationPatch }] : [])] } } : action);
    };
    const setBindings = (next: PlayerKeyBinding[], separate = false) => save({ ...controls, bindings: next }, separate);
    const update = (binding: PlayerKeyBinding, patch: Partial<PlayerKeyBinding>) => setBindings(bindings.map(b => b.id === binding.id ? { ...b, ...patch } : b));
    return <section className="p-3 space-y-3 text-[var(--text-primary)]" aria-label={tr('title')}>
        {!hideTitle && <h3 className="font-semibold">{tr('title')}</h3>}
        {!hideTitle && <p className="text-sm text-[var(--text-secondary)]">{tr('intro')}</p>}
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={!!controls?.showHint} onChange={e => save({ ...controls, showHint: e.target.checked })} />{tr('showHint')}</label>
        <input className={field} aria-label={tr('search')} placeholder={tr('search')} value={search} onChange={e => setSearch(e.target.value)} />
        <button type="button" className={button} onClick={() => { const id = crypto.randomUUID(); setBindings([...bindings, { id, name: tr('newBinding'), key: { mode: 'key', value: '' }, trigger: 'press', actions: orderedActions([]) }], true); setSelected(id); }}>{tr('add')}</button>
        {!bindings.length && <p className="text-sm">{tr('empty')}</p>}
        {bindings.filter(b => b.name.toLowerCase().includes(search.toLowerCase())).map(b => <div key={b.id} className="border border-[var(--border-default)] rounded p-2 space-y-2">
            <div className="flex gap-2 items-center"><input aria-label={tr('enabled')} type="checkbox" checked={b.enabled !== false} onChange={e => update(b, { enabled: e.target.checked })} /><button type="button" className="text-left flex-1" aria-expanded={selected === b.id} onClick={() => setSelected(selected === b.id ? null : b.id)}>{b.name || tr('newBinding')} · {displayControlKey(b.key, tr('space')) || tr('setKey')}</button><ActionOrderButtons<PlayerKeyBinding> values={bindings} index={bindings.indexOf(b)} onChange={next => setBindings(next, true)} /></div>
            {selected === b.id && <>
                <label className="block text-sm">{tr('name')}<input className={field} value={b.name} onChange={e => update(b, { name: e.target.value })} /></label>
                <label className="block text-sm">{tr('keyMode')}<select className={field} value={b.key.mode} onChange={e => update(b, { key: { mode: e.target.value as 'key' | 'code', value: '' } })}><option value="key">{tr('typed')}</option><option value="code">{tr('physical')}</option></select></label>
                {b.key.mode === 'code' && <p className="text-sm">{tr('physicalHint')}</p>}
                <button className={button} type="button" onClick={() => setListening(b.id)} onBlur={() => setListening(null)} onKeyDown={e => {
                    if (listening !== b.id) return;
                    if (e.key === 'Tab') { setListening(null); return; }
                    e.preventDefault(); e.stopPropagation();
                    if (e.key === 'Escape') { setListening(null); return; }
                    if (e.nativeEvent.isComposing || e.repeat || e.ctrlKey || e.altKey || e.metaKey || reservedKey(e.key)) return;
                    update(b, { key: { ...b.key, value: b.key.mode === 'code' ? e.code : e.key } }); setListening(null);
                }}>{listening === b.id ? tr('pressKey') : tr('setKey')}</button>
                <label className="block text-sm">{tr('when')}<select className={field} value={b.trigger} onChange={e => update(b, { trigger: e.target.value as 'press' | 'release' })}><option value="press">{tr('press')}</option><option value="release">{tr('release')}</option></select></label>
                <ConditionsEditor project={project} conditions={b.conditions} onChange={conditions => update(b, { conditions })} collapsible />
                <UIActionsListEditor project={project} actions={b.actions} onChange={actions => update(b, { actions })} orderedParent targetableElements={owner.kind === 'screen' ? Object.values(project.uiScreens[owner.id!].elements).map((e: import('../ui/types').VNUIElement) => ({ id: e.id, name: e.name })) : undefined} />
                {bindingWarnings(project, owner.kind === 'global' ? 'global' : owner.kind + ':' + owner.id, b, controls).map((w, i) => <p key={i} className="text-sm text-amber-300" role="status">{tr(w.key, { name: w.name })}</p>)}
                <div className="flex gap-2"><button type="button" className={button} onClick={() => { const copy = duplicateBinding(b, tr('copyName', { name: b.name })); save({...controls,bindings:[...bindings,copy]}, true, dialogueTranslationCopy(project,{bindings:[b]},{bindings:[copy]})); setSelected(copy.id); }}>{tr('duplicate')}</button><button type="button" className={button} onClick={() => { setBindings(bindings.filter(v => v.id !== b.id), true); setSelected(null); }}>{tr('remove')}</button></div>
            </>}
        </div>)}
        <p className="text-sm text-[var(--text-secondary)]">{tr('testHint')}</p>
        {owner.kind !== 'global' && <MovementEditor owner={owner} />}
        <WatchersEditor owner={owner} />
    </section>;
}
