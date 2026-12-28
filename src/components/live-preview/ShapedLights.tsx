import React, { useEffect, useRef } from 'react';
import { runFireworksSim } from './fireworksSim';
import { rgbOf, noteFirework, SHAPED_LIGHT_DEFAULTS } from '../../features/lighting/characterLighting';
import type { VNScreenLight } from '../../types/screen-effects';

export const SHAPED_LIGHT_TYPES = ['sunbeam', 'shimmer', 'fireworks'] as const;
export const isShapedLight = (l: { type: string }) => (SHAPED_LIGHT_TYPES as readonly string[]).includes(l.type);
export const SHAPED_DEFAULTS = SHAPED_LIGHT_DEFAULTS;
const num = (v: unknown, lo: number, hi: number, d: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
const rgba = ([r, g, b]: [number, number, number], a: number) => `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const seeded = (key: string) => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };

const KEYFRAMES = `
@keyframes vnfx-beam-sway { 0%, 100% { transform: rotate(-1.6deg); opacity: .82 } 50% { transform: rotate(1.6deg); opacity: 1 } }
@keyframes vnfx-beam-rays { from { background-position: 0 0 } to { background-position: var(--vn-ray) 0 } }
@keyframes vnfx-shimmer-flow { from { background-position: 0 0 } to { background-position: var(--vn-wave) 0 } }
@keyframes vnfx-shimmer-wave { 0%, 100% { transform: skewX(-6deg) scaleY(1) } 50% { transform: skewX(6deg) scaleY(1.06) } }
@keyframes vnfx-shimmer-breathe { 0%, 100% { opacity: .7 } 50% { opacity: 1 } }
@keyframes vnfx-spark { 0% { transform: translateY(0) scale(.4); opacity: 0 } 25% { opacity: 1 } 60% { transform: translateY(-40%) scale(1); opacity: .9 } 100% { transform: translateY(-90%) scale(.3); opacity: 0 } }
`;
export const ShapedLightStyles = () => <style>{KEYFRAMES}</style>;

export const ShapedLight: React.FC<{ light: VNScreenLight; stageW: number; stageH: number }> = ({ light: l, stageW, stageH }) => {
    const bright = num(l.brightness, 0, 1, 1), spd = l.twinkleSpeed && l.twinkleSpeed > 0 ? l.twinkleSpeed : 1;
    if (l.type === 'sunbeam') {
        const d = SHAPED_DEFAULTS.sunbeam, c = rgbOf(l.color || d.color);
        const w = Math.max(4, stageW * num(l.width, 2, 100, d.width) / 100), len = Math.max(8, stageH * num(l.length, 5, 150, d.length) / 100);
        const ray = Math.max(6, w * 0.36);
        return <div data-vnlight="sunbeam" className="absolute pointer-events-none" style={{
            left: `${l.x}%`, top: `${l.y}%`, width: w, height: len, transformOrigin: '50% 0',
            transform: `translate(-50%, 0) rotate(${-num(l.angle, -89, 89, d.angle)}deg)`, mixBlendMode: 'screen', filter: `blur(${Math.max(1, w * 0.035).toFixed(1)}px)`,
        }}>
            <div style={{ position: 'absolute', inset: 0, transformOrigin: '50% 0', animation: `vnfx-beam-sway ${(9 / spd).toFixed(2)}s ease-in-out infinite`,
                clipPath: 'polygon(38% 0, 62% 0, 100% 100%, 0 100%)',
                background: `linear-gradient(to bottom, ${rgba(c, 0.62 * bright)} 0%, ${rgba(c, 0.3 * bright)} 45%, ${rgba(c, 0)} 100%)` }}>
                <div style={{ position: 'absolute', inset: 0, ['--vn-ray' as any]: `${ray.toFixed(1)}px`,
                    background: `repeating-linear-gradient(90deg, ${rgba(c, 0)} 0px, ${rgba([255, 255, 255], 0.22 * bright)} ${(ray * 0.18).toFixed(1)}px, ${rgba(c, 0)} ${(ray * 0.4).toFixed(1)}px, ${rgba(c, 0)} ${ray.toFixed(1)}px)`,
                    animation: `vnfx-beam-rays ${(7 / spd).toFixed(2)}s linear infinite`,
                    WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 35%, transparent 100%)', maskImage: 'linear-gradient(to bottom, #000 0%, #000 35%, transparent 100%)' }} />
            </div>
        </div>;
    }
    if (l.type === 'shimmer') {
        const d = SHAPED_DEFAULTS.shimmer, c = rgbOf(l.color || d.color);
        const w = Math.max(4, stageW * num(l.width, 2, 100, d.width) / 100), h = Math.max(4, stageH * num(l.height, 2, 100, d.height) / 100);
        const wave = Math.max(10, w * 0.5), rand = seeded(l.id), sparkles = l.sparkles !== false;
        const count = sparkles ? Math.max(9, Math.min(36, Math.round((w * h) / 6500))) : 0;
        const mask = 'radial-gradient(ellipse at center, #000 30%, transparent 72%)';
        return <div data-vnlight="shimmer" className="absolute pointer-events-none" style={{
            left: `${l.x}%`, top: `${l.y}%`, width: w, height: h, transform: 'translate(-50%, -50%)', mixBlendMode: 'screen',
            WebkitMaskImage: mask, maskImage: mask,
        }}>
            <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at center, ${rgba(c, 0.32 * bright)} 0%, ${rgba(c, 0.1 * bright)} 55%, ${rgba(c, 0)} 75%)`,
                animation: `vnfx-shimmer-breathe ${(3.4 / spd).toFixed(2)}s ease-in-out infinite` }} />
            <div style={{ position: 'absolute', inset: '-10% -20%', ['--vn-wave' as any]: `${wave.toFixed(1)}px`, filter: `blur(${Math.max(1, w * 0.012).toFixed(1)}px)`,
                background: `repeating-linear-gradient(100deg, ${rgba(c, 0)} 0px, ${rgba(c, 0.34 * bright)} ${(wave * 0.12).toFixed(1)}px, ${rgba([255, 255, 255], 0.2 * bright)} ${(wave * 0.18).toFixed(1)}px, ${rgba(c, 0)} ${(wave * 0.34).toFixed(1)}px, ${rgba(c, 0)} ${wave.toFixed(1)}px)`,
                animation: `vnfx-shimmer-flow ${(5 / spd).toFixed(2)}s linear infinite, vnfx-shimmer-wave ${(4.2 / spd).toFixed(2)}s ease-in-out infinite` }} />
            {Array.from({ length: count }, (_, i) => {
                const size = 3 + rand() * 4.5;
                return <div key={i} style={{ position: 'absolute', left: `${(8 + rand() * 84).toFixed(1)}%`, top: `${(35 + rand() * 60).toFixed(1)}%`, width: size, height: size, borderRadius: '50%',
                    background: `radial-gradient(circle, ${rgba([255, 255, 255], 0.95 * bright)} 0%, ${rgba(c, 0.7 * bright)} 45%, ${rgba(c, 0)} 100%)`,
                    animation: `vnfx-spark ${((2.4 + rand() * 2.2) / spd).toFixed(2)}s ease-in-out ${(-rand() * 4).toFixed(2)}s infinite` }} />;
            })}
        </div>;
    }
    if (l.type === 'fireworks') return <FireworksLight light={l} stageW={stageW} stageH={stageH} />;
    return null;
};

const FireworksLight: React.FC<{ light: VNScreenLight; stageW: number; stageH: number }> = ({ light: l, stageW, stageH }) => {
    const ref = useRef<HTMLCanvasElement | null>(null);
    const d = SHAPED_DEFAULTS.fireworks, bright = num(l.brightness, 0, 1, 1), spd = l.twinkleSpeed && l.twinkleSpeed > 0 ? l.twinkleSpeed : 1;
    const spread = num(l.spread, 2, 100, d.spread), every = num(l.every, 0.2, 10, d.every);
    useEffect(() => {
        const canvas = ref.current; if (!canvas || !stageW || !stageH) return;
        return runFireworksSim(canvas, stageW, stageH, {
            colors: l.color ? [l.color] : [], intensity: bright, speedMul: spd, continuous: true,
            area: { cx: stageW * l.x / 100, cy: stageH * l.y / 100, spread: stageW * spread / 100 }, gapMs: every * 1000,
            onBurst: (x, y, rgb) => noteFirework(l.id, x / stageW * 100, y / stageH * 100, rgb),
        });
    }, [l.id, l.x, l.y, l.color, bright, spd, spread, every, stageW, stageH]);
    return <canvas ref={ref} data-vnlight="fireworks" className="absolute inset-0 pointer-events-none" style={{ width: '100%', height: '100%' }} aria-hidden />;
};
