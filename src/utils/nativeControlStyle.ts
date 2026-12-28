import type { CSSProperties } from 'react';
import { cssFontFamily, fontSettingsToStyle } from './styleUtils';

export function nativeControlFont(font: any, authored = false): CSSProperties {
    return {
        color: font?.color || '#f1f5f9',
        fontSize: `calc(var(--font-scale, 1) * ${font?.size || 16}px)`,
        fontFamily: cssFontFamily(font?.family) || 'Inter, system-ui, sans-serif',
        fontWeight: font?.weight || 'normal',
        fontStyle: font?.italic ? 'italic' : 'normal',
        ...(authored && font ? fontSettingsToStyle({...font,textGradient:undefined}) : {}),
    };
}
export function nativeFieldStyle(el: any, authored = false): CSSProperties {
    return {
        ...nativeControlFont(el.font, authored),
        backgroundColor: el.backgroundColor || '#1e293b',
        border: `2px solid ${el.borderColor || '#475569'}`,
        borderRadius: `${el.borderRadius ?? 4}px`, padding: '8px 12px',
    };
}
export function sliderStyle(el: any, value: number, min: number, max: number, thumbUrl?: string | null, trackUrl?: string | null): CSSProperties {
    const thumbColor = el.thumbColor || '#8a2be2', trackColor = el.trackColor || '#4D3273';
    const fillPct = ((value - min) / ((max - min) || 1)) * 100;
    return {
        ...(el.trackHeight ? {'--slider-track-height': `${el.trackHeight}px`} : {}),
        ...(el.thumbSize ? {'--slider-thumb-size': `${el.thumbSize}px`} : {}),
        ...(el.fillColor && !trackUrl ? {'--slider-track-bg': `linear-gradient(to right, ${el.fillColor} ${fillPct}%, ${trackColor} ${fillPct}%)`} : {}),
        ...(!thumbUrl ? {'--slider-thumb-color': thumbColor} : {'--slider-thumb-bg': `url(${thumbUrl})`, '--slider-thumb-color': 'transparent', '--slider-thumb-radius': '0'}),
        ...(!trackUrl ? {'--slider-track-color': trackColor} : {'--slider-track-bg': `url(${trackUrl})`}),
    } as CSSProperties;
}
