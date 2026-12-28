import React from 'react';
import { LightProbes } from './CharacterGroundShadow';

export function CharacterRimLight({ id, urls, layerStyle, skip }: {
    id: string;
    urls: string[];
    layerStyle: (index: number) => React.CSSProperties;
    skip?: (index: number) => boolean;
}) {
    const filterId = 'vn-rim-' + id.replace(/[^A-Za-z0-9_-]/g, '_');
    return <>
        <div aria-hidden data-vn-rim-glow={filterId} style={{ position: 'absolute', left: '-40%', top: '-20%', width: '180%', height: '140%', zIndex: -1, pointerEvents: 'none', mixBlendMode: 'screen' }}><LightProbes /></div>
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
            <defs>
                <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
                    <feComponentTransfer in="SourceAlpha" result="shape"><feFuncA type="linear" slope="60" /></feComponentTransfer>
                    <feGaussianBlur in="shape" stdDeviation="6" data-scale="0.8" result="blurred" />
                    <feComponentTransfer in="blurred" result="depth"><feFuncA type="linear" slope="2" intercept="-1" /></feComponentTransfer>
                    <feComponentTransfer in="SourceGraphic" result="light"><feFuncA type="linear" slope="1.031" intercept="-0.031" /></feComponentTransfer>
                    <feComposite in="light" in2="depth" operator="out" />
                </filter>
            </defs>
        </svg>
        <div aria-hidden data-vn-char-rim={filterId} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 9000, mixBlendMode: 'screen', isolation: 'isolate' }}>
            {urls.map((url, index) => skip?.(index) ? null : <div key={index} data-vn-rim-layer="" style={{
                position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                WebkitMaskImage: `url("${url}")`, maskImage: `url("${url}")`, WebkitMaskSize: 'contain', maskSize: 'contain',
                WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center',
                ...layerStyle(index),
            }}><LightProbes /></div>)}
            <LightProbes />
        </div>
    </>;
}
