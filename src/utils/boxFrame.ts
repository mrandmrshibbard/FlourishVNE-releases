import type React from 'react';
import type { VNBoxFrame } from '../features/ui/types';

export type PxScale = (n: number) => string;
export const scaledPx: PxScale = n => `calc(var(--font-scale,1) * ${n}px)`;

const borderPx = (n: number, scale: PxScale) => `max(1px, ${scale(n)})`;

export function frameBorder(frame: VNBoxFrame | undefined, scale: PxScale = scaledPx): string | undefined {
    if (!frame) return undefined;
    const w = frame.borderWidth ?? 0;
    return w > 0 ? `${borderPx(w, scale)} ${frame.borderStyle || 'solid'} ${frame.borderColor || '#ffffff'}` : 'none';
}

export function frameBoxShadow(frame: VNBoxFrame | undefined, scale: PxScale = scaledPx): string | undefined {
    if (!frame) return undefined;
    const s = frame.shadow;
    return s ? `${scale(s.x)} ${scale(s.y)} ${scale(s.blur)} ${s.color}` : 'none';
}

export function frameDropShadow(frame: VNBoxFrame | undefined, scale: PxScale = scaledPx): string | undefined {
    const s = frame?.shadow;
    return s ? `drop-shadow(${scale(s.x)} ${scale(s.y)} ${scale(s.blur)} ${s.color})` : undefined;
}

export function withFilter(existing: string | undefined, extra: string | undefined): string | undefined {
    return [existing, extra].filter(Boolean).join(' ') || undefined;
}

export function frameFillStyle(frame: VNBoxFrame | undefined, opts: { fillColor?: string; scale?: PxScale; radius?: boolean } = {}): React.CSSProperties {
    if (!frame) return {};
    const scale = opts.scale ?? scaledPx;
    const style: React.CSSProperties = { boxSizing: 'border-box' };
    if (opts.radius !== false && frame.radius != null) style.borderRadius = scale(frame.radius);
    const border = frameBorder(frame, scale);
    if (border && border !== 'none') style.border = border;
    if (frame.gradient && opts.fillColor) style.backgroundImage = `linear-gradient(${frame.gradient.angle}deg, ${opts.fillColor}, ${frame.gradient.to})`;
    return style;
}

export function chromeEdgeOverride(frame: VNBoxFrame | undefined, scale: PxScale = scaledPx, paletteBorder?: string, pictureEdge = false): React.CSSProperties {
    if (!frame) return {};
    if (pictureEdge) return { boxShadow: frameBoxShadow(frame, scale) };
    return { border: paletteBorder ? `2px solid ${paletteBorder}` : frameBorder(frame, scale), boxShadow: frameBoxShadow(frame, scale) };
}

export const isPictureEdge = (style: React.CSSProperties | undefined | null): boolean => !!style?.borderImageSource;

export const DEFAULT_DIALOGUE_FRAME: VNBoxFrame = { borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.25)', borderStyle: 'solid', shadow: { x: 0, y: 4, blur: 24, color: 'rgba(0, 0, 0, 0.4)' } };
export const DEFAULT_NAMEBOX_FRAME: VNBoxFrame = { borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.35)', borderStyle: 'solid' };
export const DEFAULT_INPUT_FRAME: VNBoxFrame = { borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.3)', borderStyle: 'solid', shadow: { x: 0, y: 4, blur: 24, color: 'rgba(0, 0, 0, 0.4)' } };
export const DEFAULT_CHOICE_FRAME: VNBoxFrame = { borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.3)', borderStyle: 'solid', shadow: { x: 0, y: 2, blur: 12, color: 'rgba(0, 0, 0, 0.3)' } };

export const PANEL_FRAME: VNBoxFrame = { radius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.15)', borderStyle: 'solid', shadow: { x: 0, y: 8, blur: 24, color: 'rgba(0, 0, 0, 0.45)' } };
export const PANEL_FILL = 'rgba(15, 23, 42, 0.85)';
