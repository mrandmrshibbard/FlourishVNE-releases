import React from 'react';
import type { GroundShadow } from './characterLighting';

const probe = (left: string, top: string): React.CSSProperties => ({ position: 'absolute', left, top, width: 0, height: 0, pointerEvents: 'none' });
export function LightProbes() {
    return <>
        <i aria-hidden data-vn-light-probe="" style={probe('0', '0')} />
        <i aria-hidden data-vn-light-probe="" style={probe('100%', '0')} />
        <i aria-hidden data-vn-light-probe="" style={probe('0', '100%')} />
    </>;
}

export function CharacterGroundShadow({ shadow, urls, layerStyle, scale = 1, lifted }: {
    shadow: GroundShadow;
    urls: string[];
    layerStyle?: (index: number) => React.CSSProperties;
    scale?: number;
    lifted?: number;
}) {
    const blur = shadow.softness * scale;
    const bottom = `${shadow.lift}%`;
    const initialLean = shadow.direction === 'left' ? -shadow.lean : shadow.lean;
    const up = Math.max(0, lifted ?? 0), air = Math.min(1, up / 40);
    const wrapper: React.CSSProperties = {
        position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none', ['--vn-lean' as any]: `${initialLean}deg`,
        ...(lifted !== undefined ? {
            transformOrigin: `50% calc(100% - ${bottom})`,
            transform: up > 0 ? `translateY(${up.toFixed(2)}%) scale(${(1 - 0.3 * air).toFixed(3)})` : undefined,
            opacity: up > 0 ? +(1 - 0.4 * air).toFixed(3) : undefined,
            transition: 'transform 40ms linear, opacity 40ms linear',
        } : {}),
    };
    if (shadow.style === 'oval' || !urls.length) {
        return <div aria-hidden data-vn-ground-shadow={shadow.direction} data-vn-lean-amount={shadow.lean} style={wrapper}>
            <div style={{
                position: 'absolute', left: '50%', bottom, width: `${shadow.size}%`, aspectRatio: '4 / 1', transform: 'translate(-50%, 50%)', borderRadius: '50%',
                background: `radial-gradient(ellipse at center, rgba(0,0,0,${shadow.darkness}) 0%, rgba(0,0,0,${(shadow.darkness * 0.6).toFixed(3)}) 40%, rgba(0,0,0,0) 72%)`,
                filter: blur > 0 ? `blur(${blur.toFixed(1)}px)` : undefined,
            }} />
            <LightProbes />
        </div>;
    }
    return <div aria-hidden data-vn-ground-shadow={shadow.direction} data-vn-lean-amount={shadow.lean} style={wrapper}>
        <div style={{
            position: 'absolute', inset: 0, opacity: `calc(${shadow.darkness} * var(--vn-shadow-dark, 1))` as any,
            filter: blur > 0 ? `blur(calc(${blur.toFixed(1)}px * var(--vn-shadow-soft, 1)))` : undefined,
            transformOrigin: `50% calc(100% - ${bottom})`, transform: `skewX(calc(var(--vn-lean) * -1)) scaleY(calc(${(shadow.size / 200).toFixed(3)} * var(--vn-shadow-length, 1)))`,
        }}>
            {urls.map((url, index) => <div key={index} style={{
                position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: '#000',
                WebkitMaskImage: `url("${url}")`, maskImage: `url("${url}")`, WebkitMaskSize: 'contain', maskSize: 'contain',
                WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center',
                ...layerStyle?.(index),
            }} />)}
        </div>
        <LightProbes />
    </div>;
}
