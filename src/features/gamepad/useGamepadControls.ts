import { useEffect, useRef } from 'react';
import { PadReader, firstInReadingOrder, leftStick, nextInDirection, rightStick, type PadDirection, type PadEvent, type Rect } from './gamepadModel';
import { PadPointer, setSlider } from './padPointer';
import { dropButtonFocus } from '../player-controls/buttonFocus';

export type PadMode = 'highlight' | 'arrows' | 'walk' | 'pointer';
export interface PadKey { key: string; code: string }

export interface GamepadHost {
    root: () => HTMLElement | null;
    wantsHighlight: () => boolean;
    directions: () => PadMode;
    walkKeys?: () => Partial<Record<PadDirection, PadKey>>;
    back?: () => boolean;
    skipButton?: () => HTMLElement | null;
    toggleAuto: () => void;
    hideTextBox: () => void;
    openKeyboard?: (target: HTMLInputElement | HTMLTextAreaElement) => void;
    keyboardRoot?: () => HTMLElement | null;
    closeKeyboard?: () => void;
}

const FOCUSABLE = 'button:not([disabled]), [role="button"]:not([aria-disabled="true"]), a[href], input[type="range"], input[type="checkbox"], input[type="text"], input:not([type]), textarea, select, [data-vn-hotspot-command], [data-vn-focusable]';
const PRESS_NOW = '[data-vn-pad-now]';
const PRESS = '[data-vn-pad-press],[data-vn-pad-now]';
const CODES: Record<string, string> = { ' ': 'Space', Escape: 'Escape', h: 'KeyH', Control: 'ControlLeft', PageUp: 'PageUp', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight' };
const ARROW: Record<PadDirection, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

export function sendKey(type: 'keydown' | 'keyup', key: string, code = CODES[key] ?? key) {
    document.body.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
}
const tapKey = (key: string) => { dropButtonFocus(); sendKey('keydown', key); sendKey('keyup', key); };

export function highlightable(root: HTMLElement): { el: HTMLElement; rect: Rect }[] {
    const box = root.getBoundingClientRect();
    const out: { el: HTMLElement; rect: Rect }[] = [];
    for (const el of Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))) {
        if (el.closest('[aria-hidden="true"],[inert],[data-vn-pad-skip]')) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 3 || r.height < 3 || r.right < box.left || r.left > box.right || r.bottom < box.top || r.top > box.bottom) continue;
        const style = getComputedStyle(el);
        if (style.visibility === 'hidden' || style.display === 'none' || style.opacity !== '' && Number(style.opacity) === 0 && !el.matches('input')) continue;
        const cx = Math.min(Math.max(r.left + r.width / 2, box.left + 1), box.right - 1), cy = Math.min(Math.max(r.top + r.height / 2, box.top + 1), box.bottom - 1);
        const hit = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(cx, cy) : el;
        if (hit && hit !== el && !el.contains(hit) && !(hit.closest('label')?.contains(el))) continue;
        out.push({ el, rect: { left: r.left, top: r.top, width: r.width, height: r.height } });
    }
    return out;
}

const startItem = (items: { el: HTMLElement; rect: Rect }[]) => firstInReadingOrder(items.filter(i => i.el.matches('[data-vn-pad-first]'))) ?? firstInReadingOrder(items);
const fillsGame = ({ el, rect }: { el: HTMLElement; rect: Rect }, root: HTMLElement) => {
    const box = root.getBoundingClientRect();
    return el.matches('[data-vn-pad-first]') && rect.left <= box.left + 1 && rect.top <= box.top + 1
        && rect.left + rect.width >= box.right - 1 && rect.top + rect.height >= box.bottom - 1;
};
const isTextBox = (el: Element) => el.matches('input[type="text"], input:not([type]), textarea');

function activate(el: HTMLElement, host: GamepadHost) {
    if (el.matches('input[type="range"]')) return;
    if (isTextBox(el)) {
        if (host.openKeyboard) host.openKeyboard(el as HTMLInputElement | HTMLTextAreaElement); else el.focus();
        return;
    }
    if (el.matches('select')) { el.focus(); return; }
    el.click();
}

function nudgeSlider(el: HTMLInputElement, dir: 1 | -1) {
    setSlider(el, Number(el.value) + dir * (Number(el.step) > 0 ? Number(el.step) : 1));
}

const POINTER_SECONDS_ACROSS = 1.6;
const POINTER_IDLE_MS = 5000;

const listeners: symbol[] = [];

export function useGamepadControls(host: GamepadHost) {
    const hostRef = useRef(host); hostRef.current = host;
    useEffect(() => {
        if (typeof window === 'undefined' || typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
        const me = Symbol('game'); listeners.push(me);
        const reader = new PadReader();
        const pointer = new PadPointer();
        let focused: HTMLElement | null = null, active = false, frame = 0, lastScan = 0, lastFrame = 0, pointerUsed = 0, wasPointing = false;
        const heldKeys = new Map<PadDirection | 'confirm', PadKey>();
        const ring = document.createElement('div');
        ring.setAttribute('data-vn-pad-ring', '');
        Object.assign(ring.style, { position: 'fixed', pointerEvents: 'none', zIndex: '2147483647', border: '3px solid #fff', borderRadius: '10px',
            boxShadow: '0 0 0 3px rgba(167,139,250,0.9), 0 0 18px rgba(167,139,250,0.8)', display: 'none', transition: 'left 90ms, top 90ms, width 90ms, height 90ms' });
        document.body.appendChild(ring);
        const dot = document.createElement('div');
        dot.setAttribute('data-vn-pad-pointer', '');
        Object.assign(dot.style, { position: 'fixed', pointerEvents: 'none', zIndex: '2147483647', width: '26px', height: '26px', margin: '-13px 0 0 -13px', borderRadius: '50%', boxSizing: 'border-box',
            border: '3px solid #fff', background: 'radial-gradient(circle, #fff 0 3px, rgba(167,139,250,0.35) 4px)', boxShadow: '0 0 0 2px rgba(76,29,149,0.9), 0 0 12px rgba(0,0,0,0.6)', display: 'none', transition: 'transform 90ms' });
        document.body.appendChild(dot);

        const setFocus = (el: HTMLElement | null) => {
            if (focused) focused.removeAttribute('data-vn-pad-focus');
            focused = el;
            if (el) el.setAttribute('data-vn-pad-focus', '');
        };
        const scopeOf = (root: HTMLElement) => hostRef.current.keyboardRoot?.() ?? root;
        const stillThere = (root: HTMLElement) => { const scope = scopeOf(root); return !!focused && scope.contains(focused) && highlightable(scope).some(i => i.el === focused); };
        const mode = (): PadMode => hostRef.current.keyboardRoot?.() ? 'highlight' : hostRef.current.directions();
        const hold = (by: PadDirection | 'confirm', key: PadKey) => { dropButtonFocus(); heldKeys.set(by, key); sendKey('keydown', key.key, key.code); };
        const letGo = (by: PadDirection | 'confirm') => { const k = heldKeys.get(by); heldKeys.delete(by); if (k) sendKey('keyup', k.key, k.code); };
        const letKeysGo = () => { for (const by of [...heldKeys.keys()]) letGo(by); };
        const pressNow = (root: HTMLElement) => hostRef.current.keyboardRoot?.() ? undefined
            : firstInReadingOrder(highlightable(root).filter(i => i.el.matches(PRESS_NOW)))?.el;
        const drawRing = () => {
            dot.style.display = active && pointer.shown ? 'block' : 'none';
            if (pointer.shown) Object.assign(dot.style, { left: `${pointer.x}px`, top: `${pointer.y}px`, transform: pointer.holding ? 'scale(0.75)' : 'none' });
            if (!active || !focused || !document.contains(focused)) { ring.style.display = 'none'; return; }
            const r = focused.getBoundingClientRect();
            Object.assign(ring.style, { display: 'block', left: `${r.left - 5}px`, top: `${r.top - 5}px`, width: `${r.width + 10}px`, height: `${r.height + 10}px` });
        };
        const handle = (ev: PadEvent, root: HTMLElement) => {
            const h = hostRef.current;
            active = true;
            if (ev.kind === 'release') { letGo(ev.direction); return; }
            if (ev.kind === 'lift') { if (ev.button === 'confirm') { pointer.release(); letGo('confirm'); } return; }
            if (ev.kind === 'move') {
                const now = mode();
                if (now === 'pointer') return;
                if (now === 'arrows' || now === 'walk') {
                    if (ev.repeat) return;
                    pointer.hide(); setFocus(null);
                    const key = now === 'arrows' ? { key: ARROW[ev.direction], code: ARROW[ev.direction] } : h.walkKeys?.()[ev.direction];
                    if (key) hold(ev.direction, key);
                    return;
                }
                pointer.hide();
                const items = highlightable(scopeOf(root));
                if (focused && stillThere(root) && focused.matches('input[type="range"]') && (ev.direction === 'left' || ev.direction === 'right')) { nudgeSlider(focused as HTMLInputElement, ev.direction === 'right' ? 1 : -1); return; }
                const from = focused && stillThere(root) ? focused.getBoundingClientRect() : null;
                const next = from ? nextInDirection(from, items, ev.direction) : startItem(items);
                if (next) setFocus(next.el);
                return;
            }
            switch (ev.button) {
                case 'confirm': {
                    if (pointer.shown && !h.keyboardRoot?.()) {
                        pointerUsed = performance.now();
                        const el = pointer.press();
                        if (el && isTextBox(el)) { pointer.cancel(); pointer.hide(); activate(el as HTMLElement, h); }
                        return;
                    }
                    const now = pressNow(root);
                    if (now) { pointer.press(now); return; }
                    if (focused && stillThere(root)) { if (focused.matches(PRESS)) pointer.press(focused); else activate(focused, h); }
                    else if (h.wantsHighlight() || h.keyboardRoot?.()) {
                        const first = startItem(highlightable(scopeOf(root)));
                        if (first && fillsGame(first, root)) activate(first.el, h); else if (first) setFocus(first.el); else tapKey(' ');
                    }
                    else { setFocus(null); if (mode() === 'arrows') hold('confirm', { key: ' ', code: CODES[' '] }); else tapKey(' '); }
                    return;
                }
                case 'back':
                    if (h.keyboardRoot?.()) { h.closeKeyboard?.(); setFocus(null); return; }
                    if (pointer.shown && mode() !== 'pointer') { pointer.hide(); return; }
                    if (h.back?.()) { setFocus(null); return; }
                    if (focused && !h.wantsHighlight()) { setFocus(null); return; }
                    tapKey('Escape'); return;
                case 'menu':
                    if (h.keyboardRoot?.()) { h.closeKeyboard?.(); setFocus(null); return; }
                    tapKey('Escape'); return;
                case 'log': tapKey('h'); return;
                case 'rewind': tapKey('PageUp'); return;
                case 'skip': { const own = h.skipButton?.(); if (own) { pointer.hide(); setFocus(own); } else tapKey('Control'); return; }
                case 'auto': h.toggleAuto(); return;
                case 'hide': h.hideTextBox(); return;
            }
        };
        const loop = () => {
            frame = 0;
            const root = hostRef.current.root();
            const pads = Array.from(navigator.getGamepads?.() ?? []);
            const pad = pads.find(p => p && p.connected) ?? null;
            if (root && listeners[listeners.length - 1] === me) {
                for (const ev of reader.read(pad, performance.now())) handle(ev, root);
                const now = performance.now();
                const pointing = mode() === 'pointer', typing = !!hostRef.current.keyboardRoot?.();
                const push = typing ? { x: 0, y: 0 } : rightStick(pad);
                if (pointing && !push.x && !push.y) {
                    const left = leftStick(pad), held = reader.heldDirections();
                    push.x = left.x || Number(held.includes('right')) * 0.6 - Number(held.includes('left')) * 0.6;
                    push.y = left.y || Number(held.includes('down')) * 0.6 - Number(held.includes('up')) * 0.6;
                }
                if (push.x || push.y) {
                    active = true; pointerUsed = now;
                    setFocus(null);
                    const box = root.getBoundingClientRect(), far = Math.min(50, now - lastFrame) / 1000 * Math.max(200, box.width) / POINTER_SECONDS_ACROSS;
                    pointer.show(box); pointer.move(push.x * far, push.y * far, box);
                } else if (active && pointing && !pointer.shown && !focused) pointer.show(root.getBoundingClientRect());
                else if (pointer.shown && !pointing && !pointer.holding && (wasPointing || now - pointerUsed > POINTER_IDLE_MS)) pointer.hide();
                if (!pad) { pointer.cancel(); letKeysGo(); }
                lastFrame = now; wasPointing = pointing;
                if (active && now - lastScan > 300) {
                    lastScan = now;
                    if (focused && !stillThere(root)) setFocus(null);
                    if (!focused && !pointer.shown && (hostRef.current.wantsHighlight() || hostRef.current.keyboardRoot?.())) { const first = startItem(highlightable(scopeOf(root))); if (first) setFocus(first.el); }
                }
            } else letKeysGo();
            drawRing();
            if (pads.some(p => p && p.connected)) frame = requestAnimationFrame(loop);
        };
        const start = () => { if (!frame) frame = requestAnimationFrame(loop); };
        const mouse = (e: MouseEvent) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2 && active) { active = false; setFocus(null); pointer.hide(); drawRing(); } };
        const away = () => letGo('confirm');
        window.addEventListener('gamepadconnected', start);
        window.addEventListener('mousemove', mouse);
        window.addEventListener('blur', away); document.addEventListener('visibilitychange', away);
        start();
        return () => {
            listeners.splice(listeners.indexOf(me), 1);
            window.removeEventListener('gamepadconnected', start);
            window.removeEventListener('mousemove', mouse);
            window.removeEventListener('blur', away); document.removeEventListener('visibilitychange', away);
            if (frame) cancelAnimationFrame(frame);
            letKeysGo(); pointer.hide(); setFocus(null); ring.remove(); dot.remove();
        };
    }, []);
}
