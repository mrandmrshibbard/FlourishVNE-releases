import React from 'react';
import { QuickMenuButtonConfig, VNFontSettings } from '../../features/ui/types';
import { hexToRgba, scalePx } from '../choice/choiceButtonStyle';
import { fontSettingsToStyle } from '../../utils/styleUtils';
import { chromeEdgeOverride } from '../../utils/boxFrame';

export type QuickMenuPillState = 'normal' | 'disabled' | 'active-auto' | 'active-skip';

export interface QuickMenuPillOpts {
    cfg?: QuickMenuButtonConfig | null;
    state?: QuickMenuPillState;
    reactive?: { color?: string; opacity?: number; ms?: number };
}

const DEF_BORDER = '1px solid rgba(148,163,184,0.2)';

export function faintColor(color: string, alpha: number): string {
    const c = color.trim();
    const round = (v: number) => Math.round(v * 1000) / 1000;
    const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(c);
    if (hex) {
        const h = hex[1].length <= 4 ? hex[1].replace(/./g, ch => ch + ch) : hex[1];
        const own = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
        return `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${round(own * alpha)})`;
    }
    const rgb = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*(?:[,/]\s*(\d*\.?\d+)(%?)\s*)?\)$/i.exec(c);
    if (rgb) {
        const own = rgb[4] === undefined ? 1 : Math.min(1, Number(rgb[4]) / (rgb[5] ? 100 : 1));
        return `rgba(${Number(rgb[1])}, ${Number(rgb[2])}, ${Number(rgb[3])}, ${round(own * alpha)})`;
    }
    return `color-mix(in srgb, ${c} ${round(alpha * 100)}%, transparent)`;
}

export function resolveQuickMenuPill(ui: any, opts: QuickMenuPillOpts = {}): React.CSSProperties {
    const cfg: any = opts.cfg || {};
    const state = opts.state || 'normal';
    const font: VNFontSettings | undefined = ui.quickMenuFont;

    const baseColor = cfg.backgroundColor ?? opts.reactive?.color ?? ui.quickMenuColor ?? '#0f172a';
    const baseOpacity = cfg.opacity ?? opts.reactive?.opacity ?? ui.quickMenuOpacity ?? 75;
    const radius = cfg.borderRadius ?? ui.quickMenuBorderRadius ?? 4;
    const fontSize = cfg.fontSize ?? font?.size ?? 12;
    const textColor = cfg.textColor ?? font?.color;

    const style: React.CSSProperties = {
        ...(font ? fontSettingsToStyle(font) : {}),
        borderRadius: scalePx(radius),
        padding: `${scalePx(4)} ${scalePx(10)}`,
        fontSize: scalePx(fontSize),
        backdropFilter: `blur(${ui.quickMenuBlur ?? 4}px)`,
        ...(opts.reactive?.ms ? { transition: `background ${opts.reactive.ms}ms ease, background-color ${opts.reactive.ms}ms ease, border-color ${opts.reactive.ms}ms ease` } : {}),
    };

    if (state === 'active-auto' || state === 'active-skip') {
        const customActive = state === 'active-auto' ? ui.quickMenuAutoActiveColor : ui.quickMenuSkipActiveColor;
        const defFill = state === 'active-auto' ? 'rgba(14,165,233,0.3)' : 'rgba(239,68,68,0.3)';
        const defBorder = state === 'active-auto' ? 'rgba(14,165,233,0.5)' : 'rgba(239,68,68,0.5)';
        const defText = state === 'active-auto' ? 'rgba(125,211,252,0.95)' : 'rgba(252,165,165,0.95)';
        return {
            ...style,
            background: customActive || defFill,
            border: `1px solid ${customActive || defBorder}`,
            color: textColor ?? defText,
        };
    }
    if (state === 'disabled') {
        return {
            ...style,
            background: hexToRgba(baseColor, Math.max(10, baseOpacity - 35)),
            border: DEF_BORDER,
            ...chromeEdgeOverride(ui.quickMenuFrame, scalePx),
            color: textColor ? faintColor(textColor, 0.3) : 'rgba(255,255,255,0.3)',
        };
    }
    return {
        ...style,
        background: hexToRgba(baseColor, baseOpacity),
        border: DEF_BORDER,
        ...chromeEdgeOverride(ui.quickMenuFrame, scalePx),
        color: textColor ?? 'rgba(255,255,255,0.8)',
    };
}

export function quickMenuLabel(cfg: QuickMenuButtonConfig | undefined | null, fallback: string): string {
    return ((cfg as any)?.label || '').trim() || fallback;
}
