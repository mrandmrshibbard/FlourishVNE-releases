import { useContext, useSyncExternalStore } from 'react';
import { MovementContext } from './MovementTarget';
import { movementKeys } from './movementModel';
import { movementTargets } from './movementTargets';
import { targetKey } from './model';
import React, { useMemo } from 'react';
import { getI18n } from 'react-i18next';
import type { TFunction } from 'i18next';
import { inputLabels } from './inputLabels';
import type { VNProject } from '../../types/project';
import type { InputState } from './inputDispatcher';
import { reservedKey } from './inputDispatcher';
import { controlOwners, sameKey, displayControlKey } from './bindingDiagnostics';
import { actionLabel, actionSummaryDetail } from '../../utils/actionMeta';
import { listActions } from './model';
import { rememberValue } from '../../hooks/useRememberedState';
const noop = () => () => {}, zero = () => 0;

export const hasControls = (project: VNProject): boolean => controlOwners(project).some(o => !!o.controls?.bindings?.length || !!o.controls?.movements?.some(m => m.driver !== 'wander'));

function useControlRows(state: InputState, project: VNProject, editor: boolean, language: string) {
    const t = (getI18n()?.getFixedT(null, 'ui') ?? ((key: string) => key)) as TFunction;
    const labels = inputLabels[language] ?? inputLabels[language.split('-')[0]] ?? inputLabels.en;
    const tr = (key: string) => labels[key] ?? (editor ? t('playerControls.' + key) : key);
    const movement = useContext(MovementContext);
    useSyncExternalStore(movement?.subscribe ?? noop, movement?.revision ?? zero);
    const definitions = useMemo(() => controlOwners(project), [project]);
    const claimed: import('./types').PlayerKeyBinding[] = [];
    const rows = state.owners.flatMap(owner => (owner.controls?.bindings ?? []).map(binding => {
        const reason = state.suspended ? 'paused' : state.blocking ? 'busy' : binding.enabled === false ? 'disabled'
            : !binding.key.value || reservedKey(binding.key.value) ? 'reserved' : !state.conditions(binding) ? 'conditionOff'
            : claimed.some(b => sameKey(b, binding)) ? 'overridden' : owner.running?.(binding) ? 'running' : 'active';
        if (reason === 'active' || reason === 'running') claimed.push(binding);
        return { binding, owner: owner.name, hint: owner.controls?.showHint, reason };
    }));
    const moveRows = state.owners.flatMap(owner => (owner.controls?.movements ?? []).filter(control => control.driver !== 'wander').map(control => {
        const target = owner.runtimeOwner && movementTargets(project,{kind:owner.runtimeOwner.kind,id:owner.runtimeOwner.id}).find(r=>targetKey(r.target)===targetKey(control.target));
        const reason = state.suspended ? 'paused' : state.blocking ? 'busy' : control.enabled===false ? 'disabled' : !state.conditions(control) ? 'conditionOff' : owner.runtimeOwner ? movement?.reason(owner.runtimeOwner,control) ?? 'missingTarget' : 'missingTarget';
        return {control,owner:owner.name,hint:owner.controls?.showHint,name:control.name || (target?.name && !['playerCharacter','missingTarget'].includes(target.name) ? target.name : tr('move')),reason};
    }));
    return { t, tr, definitions, rows, moveRows };
}

export default function ControlsOverlay({ state, project, language }: { state: InputState; project: VNProject; language: string }) {
    const { t, tr, rows, moveRows } = useControlRows(state, project, false, language);
    const hint = rows.filter(r => r.hint && r.reason === 'active');
    const moveHints=moveRows.filter(r=>r.hint && (r.reason==='active' || r.reason==='oversized'));
    if (!hint.length && !moveHints.length) return null;
    return <div data-vn-no-advance data-vn-pad-skip data-player-controls-panel style={{ position: 'absolute', left: 12, bottom: 12, zIndex: 100000, maxWidth: 'min(420px, 75vw)', color: '#fff', background: '#172033ee', border: '1px solid #fff8', borderRadius: 8, padding: 8, fontSize: 14 }}>
        {moveHints.map(r=><div key={r.control.id}>{Object.values(movementKeys(r.control)).map(key=>displayControlKey(key,tr('space'))).join(' / ')} — {r.name}{!r.control.driver && r.control.runKey ? ' · ' + t('movement.runWith', { key: displayControlKey(r.control.runKey, tr('space')) }) : ''}</div>)}
        {hint.map(r => <div key={r.binding.id}><kbd>{displayControlKey(r.binding.key, tr('space'))}</kbd> — {r.binding.name} {r.binding.trigger === 'release' ? '(' + tr('release') + ')' : ''}</div>)}
    </div>;
}

export function ControlsCheck({ state, project, onClose, language }: { state: InputState; project: VNProject; onClose: () => void; language: string }) {
    const { t, tr, definitions, rows, moveRows } = useControlRows(state, project, true, language);
    const moveIds=new Set(moveRows.map(r=>r.control.id));
    const inactiveMoves=definitions.flatMap(o=>(o.controls?.movements??[]).filter(m=>m.driver!=='wander'&&!moveIds.has(m.id)).map(control=>({control,owner:o.name,name:control.name || t('movement.move'),hint:false,reason:'notOpen'})));
    const activeIds = new Set(rows.map(r => r.binding.id));
    const inactive = definitions.flatMap(o => (o.controls?.bindings ?? []).filter(b => !activeIds.has(b.id)).map(binding => ({ binding, owner: o.name || tr('gameWide'), hint: false, reason: 'notOpen' })));
    const show = (id: string) => {
        const owner = definitions.find(o => o.controls?.bindings?.some(b => b.id === id) || o.controls?.movements?.some(m=>m.id===id));
        if (!owner) return;
        rememberValue(project.id, 'controls.' + owner.id + (owner.controls?.movements?.some(m=>m.id===id)?'.movementSelection':'.selection'), id);
        const path = owner.id === 'global' ? ['playerControls'] : [owner.id.startsWith('scene:') ? 'scenes' : 'uiScreens', owner.id.slice(owner.id.indexOf(':') + 1), 'playerControls'];
        window.dispatchEvent(new CustomEvent('flourish:reference-location', { detail: path })); onClose();
    };
    return <div data-player-controls-check>
        {[...rows, ...inactive].map(r => <div key={r.binding.id} style={{ marginTop: 8 }}><strong>{r.binding.name}</strong> · {r.owner}<br />{displayControlKey(r.binding.key, tr('space')) || tr('setKey')} · {tr(r.reason)}
            <div>{listActions(r.binding.actions).map((a, i) => <div key={i}>{actionLabel(a.type, t)} {actionSummaryDetail(a, project, t)}</div>)}</div>
            <button type="button" onClick={() => show(r.binding.id)} style={{ textDecoration: 'underline', padding: 4 }}>{t('referenceUx.showEditor')}</button>
        </div>)}
        {[...moveRows,...inactiveMoves].map(r=><div key={r.control.id} style={{marginTop:8}}><strong>{r.name}</strong> · {r.owner}<br/>{Object.values(movementKeys(r.control)).map(key=>displayControlKey(key,tr('space'))).join(' / ')} · {['missingTarget','targetBusy','oversized'].includes(r.reason)?t('movement.'+r.reason):tr(r.reason)}<br/><button type="button" style={{textDecoration:'underline',padding:4}} onClick={()=>show(r.control.id)}>{t('referenceUx.showEditor')}</button></div>)}
    </div>;
}
