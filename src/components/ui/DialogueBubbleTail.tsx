import React from 'react';
import type { BubbleTail, DialogueBoxShape } from '../../features/ui/dialogueBubble';

export const DialogueBubbleTail: React.FC<{
    shape: DialogueBoxShape;
    tail: BubbleTail | null;
    color: string;
    blurPx?: number;
    px?: (n: number) => string;
    zIndex?: number;
}> = ({ shape, tail, color, blurPx = 0, px = n => `${n}px`, zIndex = 20 }) => {
    if (!tail || shape === 'box') return null;
    const up = tail.side === 'top';
    const glass: React.CSSProperties = blurPx ? { backdropFilter: `blur(${blurPx}px)`, WebkitBackdropFilter: `blur(${blurPx}px)` } : {};
    if (shape === 'speech') {
        return (
            <div aria-hidden data-vn-bubble-tail="speech" style={{
                position: 'absolute', zIndex, pointerEvents: 'none',
                left: `${tail.xPct}%`, top: `${tail.yPct}%`,
                width: px(44), height: px(24),
                transform: up ? `translate(-50%, calc(-100% + 2px))` : 'translate(-50%, -2px)',
                background: color,
                clipPath: up ? 'polygon(16% 100%, 84% 100%, 50% 0%)' : 'polygon(16% 0%, 84% 0%, 50% 100%)',
                ...glass,
            }} />
        );
    }
    const dots = [{ size: 18, gap: 6, drift: 0 }, { size: 12, gap: 26, drift: 7 }, { size: 7, gap: 42, drift: 12 }];
    return <>{dots.map((d, i) => (
        <div key={i} aria-hidden data-vn-bubble-tail="thought" style={{
            position: 'absolute', zIndex, pointerEvents: 'none',
            left: `${tail.xPct}%`, top: `${tail.yPct}%`,
            width: px(d.size), height: px(d.size), borderRadius: '50%',
            transform: up
                ? `translate(calc(-50% + ${px(d.drift)}), calc(-100% - ${px(d.gap)}))`
                : `translate(calc(-50% + ${px(d.drift)}), ${px(d.gap)})`,
            background: color,
            ...glass,
        }} />
    ))}</>;
};

export default DialogueBubbleTail;
