import React, { useContext, useEffect, useRef } from 'react';
import type { VNProject } from '../../types/project';
import { ParticleContext } from '../particles/ParticleSurface';
import { ParticleEmitter } from '../particles/simulation';
import { drawParticles } from '../particles/draw';
import { feedbackConfig, pointConfig, clamp } from '../pointer-feedback/model';
import type { VNParticleConfig } from '../scene/types';
import { spotArea } from '../particles/characterSpot';

export interface AnimationBurst {
    characterId: string;
    particleEffectId: string;
    count: number;
    x: number;
    y: number;
    spreadX?: number;
    spreadY?: number;
}

export class AnimationBurstBus {
    private listeners = new Set<(burst: AnimationBurst) => void>();
    emit(burst: AnimationBurst) { this.listeners.forEach(fn => fn(burst)); }
    listen(fn: (burst: AnimationBurst) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
}

export const STAGE_TARGET = 'data-vn-character';
export const PREVIEW_TARGET = 'data-vn-preview-character';

export function characterPoint(root: Element, characterId: string, x: number, y: number, size: { x: number; y: number }, target: string = STAGE_TARGET): { x: number; y: number } | null {
    const el = root.querySelector(`[${target}="${CSS.escape(characterId)}"]`);
    const r = root.getBoundingClientRect(), c = el?.getBoundingClientRect();
    if (!c || !r.width || !r.height) return null;
    const px = c.left + c.width * clamp(x, -100, 200, 50) / 100, py = c.top + c.height * clamp(y, -100, 200, 25) / 100;
    return { x: (px - r.left) / r.width * size.x, y: (py - r.top) / r.height * size.y };
}

export function characterSpread(root: Element, characterId: string, spreadX = 0, spreadY = 0, target: string = STAGE_TARGET): { emitterWidth: number; emitterHeight: number } | null {
    const el = root.querySelector(`[${target}="${CSS.escape(characterId)}"]`);
    const r = root.getBoundingClientRect(), c = el?.getBoundingClientRect();
    if (!c || !r.width || !r.height) return null;
    const { emitterWidth, emitterHeight } = spotArea(c, r, { spreadX, spreadY });
    return { emitterWidth, emitterHeight };
}

export function AnimationEffectsSurface({ bus, project, z, active, target = STAGE_TARGET }: { bus: AnimationBurstBus; project: VNProject; z: number; active: boolean; target?: string }) {
    const env = useContext(ParticleContext) as import('../particles/ParticleSurface').Environment | null;
    const canvas = useRef<HTMLCanvasElement>(null);
    const latest = useRef({ active }); latest.current = { active };
    useEffect(() => {
        const el = canvas.current, root = el?.parentElement, ctx = el?.getContext('2d');
        if (!env || !el || !root || !ctx) return;
        const size = { x: env.resolution.width, y: env.resolution.height };
        const configs = new Map<string, VNParticleConfig | null>(), emitters = new Map<string, ParticleEmitter>(), urls = new Map<string, string>(), release: Array<() => void> = [];
        const configOf = (id: string) => {
            if (!configs.has(id)) {
                const config = feedbackConfig(project.particleEffects, { particleEffectId: id } as any);
                configs.set(id, config);
                const url = config?.shape === 'custom' ? env.resolve(config.customImageId ?? null, 'image') ?? '' : '';
                urls.set(id, url);
                if (url) release.push(env.cache.acquire(url));
            }
            return configs.get(id) ?? null;
        };
        let frame = 0, last = performance.now(), alive = true;
        const draw = (now: number) => {
            frame = 0; const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
            ctx.clearRect(0, 0, size.x, size.y); let count = 0;
            for (const [id, emitter] of emitters) {
                const config = configs.get(id); if (!config) continue;
                if (env.motionScale === 0) emitter.dispose(); else emitter.step(dt, config, size.x, size.y);
                drawParticles(ctx, emitter, config, env.cache, urls.get(id) ?? ''); count += emitter.particles.length;
            }
            el.dataset.animationParticles = String(count);
            if (count && alive) frame = requestAnimationFrame(draw);
        };
        const wake = () => { if (!frame && alive) { last = performance.now(); frame = requestAnimationFrame(draw); } };
        const resize = () => { const r = root.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2, 4096 / Math.max(1, r.width), 4096 / Math.max(1, r.height)); el.width = Math.max(1, Math.floor(r.width * dpr)); el.height = Math.max(1, Math.floor(r.height * dpr)); ctx.setTransform(el.width / size.x, 0, 0, el.height / size.y, 0, 0); wake(); };
        const observer = new ResizeObserver(resize); observer.observe(root); resize();
        const imageWake = env.cache.subscribe(wake);
        const stop = bus.listen(burst => {
            if (!latest.current.active || env.motionScale === 0) return;
            const config = configOf(burst.particleEffectId); if (!config) return;
            const url = urls.get(burst.particleEffectId) ?? '';
            if (config.shape === 'custom' && !env.cache.get(url) && (env.cache.entries.get(url)?.status === 'loading' || config.missingImage !== 'circle')) return;
            const at = characterPoint(root, burst.characterId, burst.x, burst.y, size, target); if (!at) return;
            let emitter = emitters.get(burst.particleEffectId);
            if (!emitter) { emitter = new ParticleEmitter(env.budget); emitters.set(burst.particleEffectId, emitter); }
            const count = Math.max(1, Math.ceil(clamp(burst.count, 1, 256, 1) * Math.min(1, env.motionScale)));
            const area = burst.spreadX || burst.spreadY ? characterSpread(root, burst.characterId, burst.spreadX, burst.spreadY, target) : null;
            emitter.emit(count, { ...pointConfig(config, at, size, {}), ...(area ?? {}) }, size.x, size.y);
            el.dataset.animationBursts = String(Number(el.dataset.animationBursts ?? 0) + 1);
            wake();
        });
        return () => { alive = false; stop(); cancelAnimationFrame(frame); observer.disconnect(); imageWake(); release.forEach(fn => fn()); emitters.forEach(e => e.dispose()); };
    }, [env?.cache, env?.budget, env?.resolution.width, env?.resolution.height, env?.motionScale, project.particleEffects, bus, target]);
    if (!env) return null;
    return <canvas ref={canvas} data-animation-effects aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: z, visibility: active ? 'visible' : 'hidden' }} />;
}
