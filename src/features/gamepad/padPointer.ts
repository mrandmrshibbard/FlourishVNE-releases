const POINTER_ID = 7001;
const CLICK_SLACK = 12;

export function setSlider(el: HTMLInputElement, value: number) {
    const min = Number(el.min || 0), max = Number(el.max || 100), step = Number(el.step) > 0 ? Number(el.step) : 1;
    const next = Math.min(max, Math.max(min, min + Math.round((value - min) / step) * step));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(Number(next.toFixed(6))));
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
}

export class PadPointer {
    x = 0; y = 0; shown = false;
    private over: Element | null = null;
    private pressed: { el: Element; x: number; y: number; slider?: HTMLInputElement; taken?: boolean } | null = null;
    get holding() { return !!this.pressed; }

    private fire(el: Element, type: string, extra: Record<string, unknown> = {}) {
        const pointer = type.startsWith('pointer');
        const init = { bubbles: true, cancelable: true, composed: true, clientX: this.x, clientY: this.y, button: 0, buttons: this.pressed ? 1 : 0, detail: pointer ? 0 : 1, ...extra };
        const event = pointer && typeof PointerEvent === 'function'
            ? new PointerEvent(type, { ...init, pointerId: POINTER_ID, pointerType: 'touch', isPrimary: true })
            : new MouseEvent(type, init);
        if (pointer && !(event as PointerEvent).pointerType) Object.defineProperties(event, { pointerId: { value: POINTER_ID }, pointerType: { value: 'touch' } });
        return el.dispatchEvent(event);
    }
    private under(): Element | null { return document.elementFromPoint?.(this.x, this.y) ?? null; }
    private hover(next: Element | null) {
        if (next === this.over) return;
        const old = this.over; this.over = next;
        if (old && document.contains(old)) { this.fire(old, 'pointerout', { relatedTarget: next }); this.fire(old, 'mouseout', { relatedTarget: next }); }
        if (next) { this.fire(next, 'pointerover', { relatedTarget: old }); this.fire(next, 'mouseover', { relatedTarget: old }); }
    }
    show(box: { left: number; top: number; right: number; bottom: number }) {
        if (this.shown) return;
        this.shown = true;
        const inside = this.x > box.left && this.x < box.right && this.y > box.top && this.y < box.bottom;
        if (!inside) { this.x = (box.left + box.right) / 2; this.y = (box.top + box.bottom) / 2; }
    }
    hide() { if (!this.shown) return; this.cancel(); this.hover(null); this.shown = false; }
    move(dx: number, dy: number, box: { left: number; top: number; right: number; bottom: number }) {
        const x = Math.min(box.right - 1, Math.max(box.left + 1, this.x + dx)), y = Math.min(box.bottom - 1, Math.max(box.top + 1, this.y + dy));
        if (x === this.x && y === this.y) return;
        this.x = x; this.y = y;
        if (this.pressed) {
            if (this.pressed.slider) this.slide(this.pressed.slider);
            this.fire(document.contains(this.pressed.el) ? this.pressed.el : document.body, 'pointermove');
            return;
        }
        const el = this.under();
        this.hover(el);
        if (el) { this.fire(el, 'pointermove'); this.fire(el, 'mousemove'); }
    }
    private slide(el: HTMLInputElement) {
        const r = el.getBoundingClientRect(), min = Number(el.min || 0), max = Number(el.max || 100);
        if (r.width > 0) setSlider(el, min + (this.x - r.left) / r.width * (max - min));
    }
    press(target?: Element): Element | null {
        if (this.pressed) return null;
        if (target) { const r = target.getBoundingClientRect(); this.x = r.left + r.width / 2; this.y = r.top + r.height / 2; }
        const el = target ?? this.under();
        if (!el) return null;
        const slider = el.matches('input[type="range"]') ? el as HTMLInputElement : undefined;
        this.pressed = { el, x: this.x, y: this.y, slider };
        this.pressed.taken = !this.fire(el, 'pointerdown');
        if (slider) this.slide(slider);
        return el;
    }
    release() {
        const p = this.pressed; if (!p) return;
        this.pressed = null;
        this.fire(document.contains(p.el) ? p.el : document.body, 'pointerup');
        if (Math.hypot(this.x - p.x, this.y - p.y) > CLICK_SLACK || !document.contains(p.el) || p.slider) return;
        if (!p.taken) { this.fire(p.el, 'mousedown', { buttons: 1 }); this.fire(p.el, 'mouseup'); }
        this.fire(p.el, 'click');
    }
    cancel() { const p = this.pressed; if (!p) return; this.pressed = null; this.fire(document.contains(p.el) ? p.el : document.body, 'pointercancel'); }
}
