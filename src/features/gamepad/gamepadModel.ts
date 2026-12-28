export type PadButton = 'confirm' | 'back' | 'hide' | 'log' | 'rewind' | 'skip' | 'auto' | 'menu';
export type PadDirection = 'up' | 'down' | 'left' | 'right';
export type PadEvent = { kind: 'press'; button: PadButton } | { kind: 'lift'; button: PadButton } | { kind: 'move'; direction: PadDirection; repeat: boolean } | { kind: 'release'; direction: PadDirection };

export const PAD_BUTTONS: Record<PadButton, number> = { confirm: 0, back: 1, hide: 2, log: 3, rewind: 4, skip: 5, auto: 8, menu: 9 };
const DPAD: Record<PadDirection, number> = { up: 12, down: 13, left: 14, right: 15 };
export const STICK_THRESHOLD = 0.5;
export const REPEAT_DELAY_MS = 400, REPEAT_EVERY_MS = 130;

export interface PadLike { connected?: boolean; mapping?: string; buttons: ReadonlyArray<{ pressed: boolean } | undefined>; axes: ReadonlyArray<number> }

export const POINTER_DEADZONE = 0.2;
export function stickPush(x: number | undefined, y: number | undefined): { x: number; y: number } {
    const px = Number.isFinite(x) ? x! : 0, py = Number.isFinite(y) ? y! : 0, far = Math.min(1, Math.hypot(px, py));
    if (far <= POINTER_DEADZONE) return { x: 0, y: 0 };
    const strength = Math.pow((far - POINTER_DEADZONE) / (1 - POINTER_DEADZONE), 1.6);
    return { x: px / Math.hypot(px, py) * strength, y: py / Math.hypot(px, py) * strength };
}
export const rightStick = (pad: PadLike | null | undefined) => pad?.mapping === 'standard' ? stickPush(pad.axes[2], pad.axes[3]) : { x: 0, y: 0 };
export const leftStick = (pad: PadLike | null | undefined) => stickPush(pad?.axes[0], pad?.axes[1]);
export const anyButtonDown = (pad: PadLike | null | undefined) => !!pad && pad.connected !== false && pad.buttons.some(b => !!b?.pressed);

export class PadReader {
    private down = new Set<PadButton>();
    private held = new Map<PadDirection, { since: number; last: number }>();
    read(pad: PadLike | null | undefined, now: number): PadEvent[] {
        const out: PadEvent[] = [];
        if (!pad || pad.connected === false) {
            for (const d of this.held.keys()) out.push({ kind: 'release', direction: d });
            this.down.clear(); this.held.clear(); return out;
        }
        const pressed = (i: number) => !!pad.buttons[i]?.pressed;
        for (const [name, index] of Object.entries(PAD_BUTTONS) as [PadButton, number][]) {
            if (pressed(index)) { if (!this.down.has(name)) { this.down.add(name); out.push({ kind: 'press', button: name }); } }
            else if (this.down.delete(name)) out.push({ kind: 'lift', button: name });
        }
        const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
        const now_: Record<PadDirection, boolean> = {
            up: pressed(DPAD.up) || y < -STICK_THRESHOLD, down: pressed(DPAD.down) || y > STICK_THRESHOLD,
            left: pressed(DPAD.left) || x < -STICK_THRESHOLD, right: pressed(DPAD.right) || x > STICK_THRESHOLD,
        };
        for (const d of Object.keys(now_) as PadDirection[]) {
            const h = this.held.get(d);
            if (now_[d]) {
                if (!h) { this.held.set(d, { since: now, last: now }); out.push({ kind: 'move', direction: d, repeat: false }); }
                else if (now - h.since >= REPEAT_DELAY_MS && now - h.last >= REPEAT_EVERY_MS) { h.last = now; out.push({ kind: 'move', direction: d, repeat: true }); }
            } else if (h) { this.held.delete(d); out.push({ kind: 'release', direction: d }); }
        }
        return out;
    }
    heldDirections(): PadDirection[] { return [...this.held.keys()]; }
}

export interface Rect { left: number; top: number; width: number; height: number }
const centre = (r: Rect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

export function firstInReadingOrder<T extends { rect: Rect }>(items: T[]): T | undefined {
    return [...items].sort((a, b) => {
        const ca = centre(a.rect), cb = centre(b.rect);
        const row = Math.max(8, Math.min(a.rect.height, b.rect.height) / 2);
        return Math.abs(ca.y - cb.y) > row ? ca.y - cb.y : ca.x - cb.x;
    })[0];
}

export function nextInDirection<T extends { rect: Rect }>(from: Rect, items: T[], direction: PadDirection): T | undefined {
    const c = centre(from);
    let best: T | undefined, bestScore = Infinity;
    for (const item of items) {
        const r = item.rect, d = centre(r);
        if (r.left === from.left && r.top === from.top && r.width === from.width && r.height === from.height) continue;
        const ahead = direction === 'right' ? d.x - c.x : direction === 'left' ? c.x - d.x : direction === 'down' ? d.y - c.y : c.y - d.y;
        const side = direction === 'left' || direction === 'right' ? Math.abs(d.y - c.y) : Math.abs(d.x - c.x);
        if (ahead <= 1) continue;
        const score = ahead + side * 2;
        if (score < bestScore) { bestScore = score; best = item; }
    }
    return best;
}
