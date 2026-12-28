import {acceptClickFeedback,acceptKeyboardFeedback} from '../pointer-feedback/activation';
import type {ClickFeedbackPolicy} from '../pointer-feedback/model';
import React, { useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import { MovementContext } from './MovementTarget';
import { PlayerInputContext } from './InputContext';
import { directions, type Direction } from './movementModel';
import { inputLabels } from './inputLabels';
import { capturePointer } from '../../utils/capturePointer';
import type { InputOwner } from './inputDispatcher';
import type { UIPlayerControlsElement } from '../ui/types';
const arrows: Record<Direction, string> = { up: '↑', down: '↓', left: '←', right: '→' };
const noop = () => () => {}, zero = () => 0;

export function TouchPad({ owner, controlId, directionPad, label, language = 'en', preview = false, feedbackPolicy = {} }: { feedbackPolicy?:ClickFeedbackPolicy; owner?: InputOwner; controlId: string; directionPad: boolean; label?: string; language?: string; preview?: boolean }) {
    const acceptedTap=useRef(false);
    const input = useContext(PlayerInputContext), pointers = useRef(new Set<string>()), unique = useRef(crypto.randomUUID()).current;
    const movementRuntime = useContext(MovementContext);
    useSyncExternalStore(movementRuntime?.subscribe ?? noop, movementRuntime?.revision ?? zero);
    const labels = inputLabels[language] ?? inputLabels[language.split('-')[0]] ?? inputLabels.en;
    const clear = () => { pointers.current.forEach(id => input?.endTouch(id, true)); pointers.current.clear(); };
    useEffect(() => { window.addEventListener('blur', clear); window.addEventListener('orientationchange', clear); return () => { clear(); window.removeEventListener('blur', clear); window.removeEventListener('orientationchange', clear); }; }, [input]);
    const state = input?.currentState(), movement = owner?.controls?.movements?.find(m => m.id === controlId), binding = owner?.controls?.bindings?.find(b => b.id === controlId);
    const control = directionPad ? movement : binding;
    const disabled = !preview && (!state || state.suspended || state.blocking || !owner || !control || control.enabled === false || !state.conditions(control) || directionPad && movement && owner.canMove?.(movement) === false);
    useEffect(() => { if (disabled) clear(); }, [disabled, owner?.token]);
    const button = (direction?: Direction) => {
        const text = direction ? labels[direction] ?? direction : label || binding?.name || labels.action;
        return <button key={direction ?? 'action'} type="button" disabled={!!disabled} aria-label={text} data-player-direction={direction} data-player-action={direction ? undefined : controlId}
            style={{ minWidth: 44, minHeight: 44, width: '100%', height: '100%', border: '2px solid #dbeafe', borderRadius: 8, background: '#172033ed', color: '#fff', fontSize: direction ? 24 : 16, fontWeight: 600, touchAction: 'none', userSelect: 'none', opacity: disabled ? .5 : 1, ...(direction ? { gridColumn: direction === 'left' ? 1 : direction === 'right' ? 3 : 2, gridRow: direction === 'up' ? 1 : direction === 'down' ? 3 : 2 } : {}) }}
            onPointerDown={e => { e.stopPropagation(); acceptedTap.current=false; if (preview || disabled || e.button !== 0 || !owner) return; const id = unique + ':' + e.pointerId; if (input?.beginTouch(id, owner.token, controlId, direction)) { pointers.current.add(id); acceptedTap.current=!direction; capturePointer(e.currentTarget, e.pointerId); } }}
            onPointerUp={e => { const id = unique + ':' + e.pointerId; input?.endTouch(id); pointers.current.delete(id); e.stopPropagation(); }}
            onPointerCancel={e => { const id = unique + ':' + e.pointerId; acceptedTap.current=false; input?.endTouch(id, true); pointers.current.delete(id); }}
            onLostPointerCapture={e => { const id = unique + ':' + e.pointerId; input?.endTouch(id, true); pointers.current.delete(id); }}
            onKeyDown={e => { if (![' ', 'Enter'].includes(e.key) || e.repeat || !owner || preview) return; e.preventDefault(); const id = unique + ':key'; if (input?.beginTouch(id, owner.token, controlId, direction)) pointers.current.add(id); }}
            onKeyUp={e => { if (![' ', 'Enter'].includes(e.key)) return; e.preventDefault(); if(!direction && pointers.current.has(unique+':key'))acceptKeyboardFeedback(e,feedbackPolicy); input?.endTouch(unique + ':key'); pointers.current.delete(unique + ':key'); }} onBlur={clear}
            onClick={e => {
                e.stopPropagation();
                if(direction||preview||disabled||!owner){e.preventDefault();return;}
                if(e.detail===0){
                    if(input?.beginTouch(unique+':activate',owner.token,controlId)){acceptClickFeedback(e,feedbackPolicy);input.endTouch(unique+':activate');}
                    else e.preventDefault();
                }else if(acceptedTap.current)acceptClickFeedback(e,feedbackPolicy);
                else e.preventDefault();
                acceptedTap.current=false;
            }}>
            {direction ? <span aria-hidden="true">{arrows[direction]}</span> : text}
        </button>;
    };
    return <div data-vn-no-advance data-vn-pad-skip data-room-interactive data-player-touch={controlId} role="group" aria-label={label || labels.move} style={{ display: 'grid', width: '100%', height: '100%', gap: 4, ...(directionPad ? { gridTemplateColumns: 'repeat(3,minmax(44px,1fr))', gridTemplateRows: 'repeat(3,minmax(44px,1fr))' } : {}) }}>
        {directionPad ? directions.filter(d => movement?.axes !== 'horizontal' || d === 'left' || d === 'right').filter(d => movement?.axes !== 'vertical' || d === 'up' || d === 'down').map(d => button(d)) : button()}
    </div>;
}
export function TouchControlsElement({ element, screenId, style, language, preview = false }: { element: UIPlayerControlsElement; screenId?: string; style?: React.CSSProperties; language?: string; preview?: boolean }) {
    const input = useContext(PlayerInputContext), state = input?.currentState();
    const owner = state?.owners.find(o => (element.controlOwner?.kind === 'global' ? o.token.startsWith('global:') : element.controlOwner?.kind === 'scene' ? o.runtimeOwner?.kind === 'scene' && o.runtimeOwner.id === element.controlOwner.sceneId && !o.token.startsWith('global:') : o.runtimeOwner?.kind === 'screen' && o.runtimeOwner.id === (element.controlOwner?.screenId ?? screenId)));
    return <div style={style}><TouchPad feedbackPolicy={element} owner={owner} controlId={element.controlId ?? ''} directionPad={element.controlStyle !== 'action'} label={element.label} language={language} preview={preview} /></div>;
}
export function AutomaticTouchControls({ language }: { language: string }) {
    const input = useContext(PlayerInputContext), state = input?.currentState();
    if (!state || state.suspended || state.blocking) return null;
    const rows = state.owners.flatMap(owner => (owner.controls?.movements ?? []).filter(m => m.touch && m.driver !== 'wander' && m.enabled !== false && state.conditions(m)).map(m => ({ owner, m })));
    return <div data-vn-no-advance style={{ position: 'absolute', bottom: 16, right: 16, zIndex: 100001, display: 'flex', flexWrap: 'wrap', gap: 12, maxWidth: '90%' }}>{rows.map(({ owner, m }) => <div key={owner.token + m.id} style={{ width: 144, height: 144 }}><TouchPad owner={owner} controlId={m.id} directionPad label={m.name} language={language} /></div>)}</div>;
}
