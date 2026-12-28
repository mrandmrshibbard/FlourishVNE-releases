import type { PlayerControls, PlayerKeyBinding, MovementControl, RuntimeOwner, ControlKey } from './types';
import { keyDirection, movementKeys, type Direction } from './movementModel';
import { keyMatches, keyPress } from './model';

export type InputLane = 'save' | 'first' | 'escape' | 'dialogue' | 'qte' | 'wait' | 'effect' | 'story';
export interface InputOwner {
    token: string;
    runtimeOwner?: RuntimeOwner;
    name: string;
    canMove?: (control: MovementControl) => boolean;
    controls?: PlayerControls;
    blocksBelow?: boolean;
    running?: (binding: PlayerKeyBinding) => boolean;
    run: (binding: PlayerKeyBinding) => void;
}
export interface InputState {
    token: string;
    owners: InputOwner[];
    suspended?: boolean;
    blocking?: boolean;
    sceneBlocked?: boolean;
    screenWait?: boolean;
    foregroundDialogue?: boolean;
    whileSuspended?: (event: KeyboardEvent) => boolean;
    closeTop?: (event: KeyboardEvent) => boolean;
    conditions: (binding: Pick<PlayerKeyBinding, 'conditions'>) => boolean;
}
export const reservedKey = (value: string) => /^(Escape|Tab|Control(Left|Right)?|Meta(Left|Right)?|Alt(Left|Right)?|Shift(Left|Right)?|CapsLock|F\d+|Dead|Process|Unidentified)$/i.test(value);
export function nativeKeyTarget(event: KeyboardEvent): boolean {
    const target = event.target instanceof Element ? event.target : document.activeElement;
    if (!target) return false;
    if (target.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"],[role="textbox"],[role="slider"],[role="listbox"],[role="combobox"],[role="menu"],[role="tree"],[role="grid"],[role="tablist"],[inert]')) return true;
    if ([' ', 'Enter'].includes(event.key)) return !!target.closest('button,a[href],summary,[role="button"],[role="radio"],[role="checkbox"],[role="switch"]');
    return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) && !!target.closest('[role="radio"]');
}

type HeldInput = { token: string; owner?: string; binding?: PlayerKeyBinding; movement?: string; direction?: Direction; key?: string; code?: string; consumed: boolean };
export class PlayerInputDispatcher {
    private adapters = new Map<InputLane, Set<(event: KeyboardEvent) => void>>();
    private held = new Map<string, HeldInput>();
    private touches = new Map<string, HeldInput>();
    currentState() { const state = this.state(); this.sync(state); return state; }
    private token = '';
    constructor(private state: () => InputState) {}
    register(lane: InputLane, handler: (event: KeyboardEvent) => void): () => void {
        const set = this.adapters.get(lane) ?? new Set(); this.adapters.set(lane, set); set.add(handler);
        return () => { set.delete(handler); };
    }
    keyHeld(key: ControlKey | undefined): boolean {
        if (!key?.value) return false;
        for (const h of this.held.values()) if (h.token && h.token === this.token && keyMatches(key, { key: h.key ?? '', code: h.code ?? '' })) return true;
        return false;
    }
    cancel() { this.touches.clear(); for (const held of this.held.values()) { held.token = ''; held.binding = undefined; held.movement = undefined; } }
    private sync(state: InputState) { if (state.token !== this.token) { this.cancel(); this.token = state.token; } }
    refresh() { this.sync(this.state()); }
    private lane(lane: InputLane, event: KeyboardEvent): boolean {
        for (const fn of this.adapters.get(lane) ?? []) { fn(event); if (event.defaultPrevented) return true; }
        return false;
    }
    keydown = (event: KeyboardEvent): boolean => {
        const saveKey = (event.key === 'F5' || event.key === 'F9') && !event.ctrlKey && !event.altKey && !event.metaKey;
        if (!saveKey && (event.target as Element)?.closest?.('[data-vn-native-keys]')) { this.cancel(); return false; }
        const state = this.state(); this.sync(state);
        const physical = event.code || event.key.toLowerCase();
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229) { this.cancel(); return false; }
        let old = this.held.get(physical);
        if (old && !old.token && !event.repeat) { this.held.delete(physical); old = undefined; }
        if (old || event.repeat) return !!old?.consumed;
        const held: HeldInput = { token: state.token, consumed: false, key: event.key, code: event.code };
        this.held.set(physical, held);
        if (saveKey && this.lane('save', event)) return held.consumed = true;
        if (this.lane('first', event)) return held.consumed = true;
        if (event.key === 'Escape') {
            if (!state.foregroundDialogue && !state.suspended && !nativeKeyTarget(event) && this.lane('qte', event)) return held.consumed = true;
            return held.consumed = this.lane('escape', event);
        }
        if (event.key === 'Control' && !state.foregroundDialogue && !state.suspended && !state.blocking && !state.sceneBlocked && !nativeKeyTarget(event)) return held.consumed = this.lane('story', event);
        if (event.ctrlKey || event.metaKey || event.altKey || event.getModifierState?.('AltGraph') || nativeKeyTarget(event)) return false;
        if (state.suspended) return held.consumed = !!state.whileSuspended?.(event);
        if (state.foregroundDialogue) {
            this.lane('dialogue', event);
            return held.consumed = event.defaultPrevented;
        }
        if (this.lane('qte', event)) return held.consumed = true;
        if (state.closeTop?.(event)) return held.consumed = true;
        if (state.blocking) return false;
        if ((!state.sceneBlocked || state.screenWait) && this.lane('wait', event)) return held.consumed = true;
        if (!reservedKey(event.key) && !reservedKey(event.code)) {
            for (const owner of state.owners) {
                const binding = owner.controls?.bindings?.find(b => b.enabled !== false && keyMatches(b.key, event) && state.conditions(b));
                if (binding) {
                    held.owner = owner.token; held.binding = binding; held.consumed = true;
                    if (binding.trigger === 'press') owner.run(binding);
                    return true;
                }
                const movement = owner.controls?.movements?.find(m => m.enabled !== false && keyDirection(m, event) && state.conditions(m) && owner.canMove?.(m) !== false);
                if (movement) { held.owner = owner.token; held.movement = movement.id; held.direction = keyDirection(movement, event); return held.consumed = true; }
                if (owner.blocksBelow) return false;
            }
        }
        if (state.sceneBlocked) return false;
        return held.consumed = this.lane('effect', event) || this.lane('story', event);
    };
    movementDirection(ownerToken: string, control: MovementControl): { x: number; y: number } {
        const state = this.currentState();
        if (state.foregroundDialogue || state.suspended || state.blocking || control.enabled === false || !state.conditions(control)) return { x: 0, y: 0 };
        const owner = state.owners.find(o => o.token === ownerToken);
        if (!owner || owner.canMove?.(control) === false) return { x: 0, y: 0 };
        const accepted = new Set<Direction>();
        for (const held of [...this.held.values(), ...this.touches.values()]) {
            if (held.token !== state.token || held.owner !== ownerToken || held.movement !== control.id || !held.direction) continue;
            if (held.key !== undefined) {
                const event = { key: held.key, code: held.code ?? '' }; let winner: string | undefined;
                for (const candidate of state.owners) {
                    if (candidate.controls?.bindings?.some(b => b.enabled !== false && keyMatches(b.key, event) && state.conditions(b))) break;
                    const m = candidate.controls?.movements?.find(m => m.enabled !== false && keyDirection(m, event) && state.conditions(m) && candidate.canMove?.(m) !== false);
                    if (m) { winner = candidate.token + ':' + m.id; break; }
                    if (candidate.blocksBelow) break;
                }
                if (winner !== ownerToken + ':' + control.id) { held.movement = undefined; continue; }
            }
            accepted.add(held.direction);
        }
        return { x: control.axes === 'vertical' ? 0 : Number(accepted.has('right')) - Number(accepted.has('left')), y: control.axes === 'horizontal' ? 0 : Number(accepted.has('down')) - Number(accepted.has('up')) };
    }
    beginTouch(pointer: string, ownerToken: string, controlId: string, direction?: Direction): boolean {
        const state = this.currentState(); if (state.foregroundDialogue || state.suspended || state.blocking) return false;
        const owner = state.owners.find(o => o.token === ownerToken); if (!owner) return false;
        const candidate=direction?owner.controls?.movements?.find(m=>m.id===controlId):owner.controls?.bindings?.find(b=>b.id===controlId);
        if(!candidate || candidate.enabled===false || !state.conditions(candidate) || direction && owner.canMove?.(candidate as MovementControl)===false)return false;
        const key = direction ? (() => { const m=owner.controls?.movements?.find(m=>m.id===controlId); return m?movementKeys(m)[direction]:undefined; })() : owner.controls?.bindings?.find(b=>b.id===controlId)?.key;
        if(key && (!state.sceneBlocked || state.screenWait)) {
            const event = new KeyboardEvent('keydown',{...keyPress(key),cancelable:true});
            if(this.lane('wait',event))return true;
        }
        if (direction) {
            const control = owner.controls?.movements?.find(m => m.id === controlId && m.enabled !== false && state.conditions(m));
            if (!control || owner.canMove?.(control) === false) return false;
            this.touches.set(pointer, { token: state.token, owner: ownerToken, movement: controlId, direction, consumed: true });
        } else {
            const binding = owner.controls?.bindings?.find(b => b.id === controlId && b.enabled !== false && state.conditions(b));
            if (!binding || [...this.touches.values()].some(t => t.owner === ownerToken && t.binding?.id === binding.id)) return false;
            this.touches.set(pointer, { token: state.token, owner: ownerToken, binding, consumed: true });
            if (binding.trigger === 'press') owner.run(binding);
        }
        return true;
    }
    endTouch(pointer: string, cancelled = false): void {
        const held = this.touches.get(pointer); this.touches.delete(pointer); if (!held || cancelled) return;
        const state = this.currentState();
        if (held.token !== state.token || state.foregroundDialogue || state.suspended || state.blocking || held.binding?.trigger !== 'release' || !state.conditions(held.binding)) return;
        const owner = state.owners.find(o => o.token === held.owner);
        if (owner?.controls?.bindings?.some(b => b.id === held.binding!.id && b.enabled !== false)) owner.run(held.binding);
    }
    keyup = (event: KeyboardEvent): boolean => {
        const physical = event.code || event.key.toLowerCase();
        const held = this.held.get(physical); this.held.delete(physical);
        const state = this.state(); this.sync(state);
        if (!held) return false;
        if (held.token !== state.token || state.foregroundDialogue || state.suspended || state.blocking || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || nativeKeyTarget(event)) return held.consumed;
        const binding = held.binding;
        if (binding?.trigger === 'release' && state.conditions(binding)) {
            for (const owner of state.owners) {
                const winner = owner.controls?.bindings?.find(b => b.enabled !== false && keyMatches(b.key, event) && state.conditions(b));
                if (winner) { if (owner.token === held.owner && winner.id === binding.id) owner.run(winner); break; }
                if (owner.blocksBelow) break;
            }
        }
        return held.consumed;
    };
}
