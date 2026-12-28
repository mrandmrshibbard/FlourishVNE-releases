import React, { useRef } from 'react';
import type { BoxRect } from '../../features/ui/dialogueBubble';

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number) => Math.round(n * 10) / 10;

export const BoxPlacementPicker: React.FC<{
    mode: 'speaker' | 'custom';
    rect: BoxRect;
    usual: BoxRect;
    onChange: (rect: BoxRect) => void;
    label: string;
}> = ({ mode, rect, usual, onChange, label }) => {
    const frame = useRef<HTMLDivElement>(null);
    const shown = mode === 'speaker' ? { ...rect, x: (100 - rect.w) / 2 } : rect;

    const drag = (e: React.PointerEvent, kind: 'move' | 'size') => {
        e.preventDefault();
        e.stopPropagation();
        const box = frame.current?.getBoundingClientRect();
        if (!box) return;
        const start = { px: e.clientX, py: e.clientY, ...rect };
        const onMove = (ev: PointerEvent) => {
            const dx = ((ev.clientX - start.px) / box.width) * 100;
            const dy = ((ev.clientY - start.py) / box.height) * 100;
            if (kind === 'move') {
                onChange({
                    ...rect,
                    x: mode === 'custom' ? round(clamp(start.x + dx, 0, 100 - start.w)) : start.x,
                    y: round(clamp(start.y + dy, 0, 100 - start.h)),
                    w: start.w, h: start.h,
                });
            } else {
                const w = round(clamp(start.w + (mode === 'speaker' ? dx * 2 : dx), 10, mode === 'custom' ? 100 - start.x : 100));
                const h = round(clamp(start.h + dy, 5, 100 - start.y));
                onChange({ ...rect, x: start.x, y: start.y, w, h });
            }
        };
        const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    return (
        <div ref={frame} className="relative w-full rounded-lg overflow-hidden select-none" aria-label={label} role="group"
            style={{ aspectRatio: '16 / 9', background: 'linear-gradient(#2b2347, #171228)', border: '1px solid var(--border-default)', touchAction: 'none' }}>
            <div aria-hidden className="absolute rounded" style={{ left: `${usual.x}%`, top: `${usual.y}%`, width: `${usual.w}%`, height: `${usual.h}%`, border: '1px dashed rgba(255,255,255,0.25)' }} />
            {mode === 'speaker' && (
                <div aria-hidden className="absolute bottom-0 rounded-t-full" style={{ left: '50%', width: '9%', height: '62%', transform: 'translateX(-50%)', background: 'rgba(126,184,255,0.35)' }} />
            )}
            <div
                onPointerDown={e => drag(e, 'move')}
                className="absolute rounded-md cursor-move"
                style={{ left: `${shown.x}%`, top: `${shown.y}%`, width: `${shown.w}%`, height: `${shown.h}%`, background: 'color-mix(in srgb, var(--accent-lavender) 35%, rgba(15,10,25,0.85))', border: '1.5px solid var(--accent-lavender)' }}
            >
                <div
                    onPointerDown={e => drag(e, 'size')}
                    className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-sm cursor-nwse-resize"
                    style={{ background: 'var(--accent-lavender)', border: '1px solid rgba(0,0,0,0.5)' }}
                />
            </div>
        </div>
    );
};

export default BoxPlacementPicker;
