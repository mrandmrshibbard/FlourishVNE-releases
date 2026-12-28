import { useEffect, useRef, useState } from 'react';
import { FINGER_SLACK } from '../../utils/capturePointer';

export const PICK_UP_MS = 350;
const EDGE_PX = 28;

export function useBagTouch({ enabled, onMove }: { enabled: boolean; onMove: (from: number, to: number) => void }) {
    const bagRef = useRef<HTMLDivElement | null>(null);
    const [lifted, setLifted] = useState<number | null>(null);
    const [over, setOver] = useState<number | null>(null);
    const press = useRef<{ id: number; slot: number; x: number; y: number; timer: number; lifted: boolean } | null>(null);
    const onMoveRef = useRef(onMove); onMoveRef.current = onMove;

    const slotAt = (x: number, y: number): number | null => {
        const el = document.elementFromPoint?.(x, y)?.closest?.('[data-vn-slot]');
        return el && bagRef.current?.contains(el) ? Number(el.getAttribute('data-vn-slot')) : null;
    };
    const end = () => { if (press.current) window.clearTimeout(press.current.timer); press.current = null; setLifted(null); setOver(null); };

    useEffect(() => {
        if (!enabled) return;
        const move = (e: PointerEvent) => {
            const p = press.current; if (!p || e.pointerId !== p.id) return;
            if (!p.lifted) { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > FINGER_SLACK) end(); return; }
            setOver(slotAt(e.clientX, e.clientY));
            const bag = bagRef.current, box = bag?.getBoundingClientRect();
            if (bag && box) { if (e.clientY < box.top + EDGE_PX) bag.scrollTop -= 8; else if (e.clientY > box.bottom - EDGE_PX) bag.scrollTop += 8; }
        };
        const up = (e: PointerEvent) => {
            const p = press.current; if (!p || e.pointerId !== p.id) return;
            const to = p.lifted ? slotAt(e.clientX, e.clientY) : null;
            end();
            if (to !== null && to !== p.slot) onMoveRef.current(p.slot, to);
        };
        const cancel = (e: PointerEvent) => { if (press.current?.id === e.pointerId) end(); };
        const hold = (e: TouchEvent) => { if (press.current?.lifted && e.cancelable) e.preventDefault(); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel);
        window.addEventListener('touchmove', hold, { passive: false }); window.addEventListener('blur', end);
        return () => {
            end();
            window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel);
            window.removeEventListener('touchmove', hold); window.removeEventListener('blur', end);
        };
    }, [enabled]);

    const start = (e: { pointerId: number; clientX: number; clientY: number }, slot: number) => {
        if (!enabled) return;
        if (press.current) { end(); return; }
        const timer = window.setTimeout(() => {
            if (!press.current) return;
            press.current.lifted = true; setLifted(slot);
            try { navigator.vibrate?.(15); } catch {  }
        }, PICK_UP_MS);
        press.current = { id: e.pointerId, slot, x: e.clientX, y: e.clientY, timer, lifted: false };
    };
    return { bagRef, start, lifted, over: lifted === null || over === lifted ? null : over };
}
