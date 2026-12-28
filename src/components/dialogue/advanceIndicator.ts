import React from 'react';
import { scalePx } from '../choice/choiceButtonStyle';

export interface ResolvedAdvanceIndicator {
    hidden: boolean;
    imgUrl: string | null;
    glyph: string;
    style: React.CSSProperties;
}

export function resolveAdvanceIndicator(projectUI: any, resolveImg?: (asset?: { id: string } | null) => string | null): ResolvedAdvanceIndicator {
    const ui = projectUI || {};
    const mode: 'glyph' | 'image' | 'none' = ui.advanceIndicatorStyle || 'glyph';
    if (mode === 'none') return { hidden: true, imgUrl: null, glyph: '', style: {} };

    const imgUrl = mode === 'image' && resolveImg ? resolveImg(ui.advanceIndicatorImage) : null;
    const size = ui.advanceIndicatorSize ?? 12;
    const offX = ui.advanceIndicatorOffsetX ?? 0;
    const offY = ui.advanceIndicatorOffsetY ?? 0;
    const pos: 'bottom-right' | 'bottom-center' | 'bottom-left' = ui.advanceIndicatorPosition || 'bottom-right';

    const posStyle: React.CSSProperties =
        pos === 'bottom-center' ? { left: '50%', transform: `translateX(calc(-50% + ${scalePx(offX)}))`, bottom: scalePx(8 + offY) }
        : pos === 'bottom-left' ? { left: scalePx(12 + offX), bottom: scalePx(8 + offY) }
        : { right: scalePx(12 - offX), bottom: scalePx(8 + offY) };

    return {
        hidden: false,
        imgUrl,
        glyph: ui.advanceIndicatorGlyph || '▼',
        style: {
            position: 'absolute',
            ...posStyle,
            ...(ui.advanceIndicatorAnimate === false ? {} : { animation: 'vnAdvanceBounce 1.2s ease-in-out infinite' }),
            opacity: 0.6,
            fontSize: scalePx(size),
            color: ui.advanceIndicatorColor || '#94a3b8',
            lineHeight: 1,
        },
    };
}

export interface ResolvedTypingCaret {
    hidden: boolean;
    style: React.CSSProperties;
}

export function resolveTypingCaret(projectUI: any, fallbackColor: string): ResolvedTypingCaret {
    const ui = projectUI || {};
    if (ui.caretVisible === false) return { hidden: true, style: {} };
    const kind: 'block' | 'line' | 'underscore' = ui.caretStyle || 'block';
    const dims: React.CSSProperties =
        kind === 'line' ? { width: '2px', height: '1em' }
        : kind === 'underscore' ? { width: '0.5em', height: '2px', verticalAlign: 'baseline' }
        : { width: '0.5em', height: '1em' };
    return {
        hidden: false,
        style: {
            display: 'inline-block',
            verticalAlign: 'text-bottom',
            marginLeft: '2px',
            ...dims,
            backgroundColor: ui.caretColor || fallbackColor,
            animation: `vnCursorBlink ${ui.caretBlinkSeconds ?? 0.8}s step-end infinite`,
            opacity: 0.85,
        },
    };
}
