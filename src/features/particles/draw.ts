import { particlePulse } from './simulation';
import { pictureSmoothing } from '../pixel-art/pixelArt';
import { drawShape } from '../../components/live-preview/ParticleSystem';
import type { VNParticleConfig } from '../scene/types';
import type { CosmeticParticle, ParticleEmitter } from './simulation';
import type { ParticleImageCache } from './images';

export function clearOf(color: string): string {
    const hex = /^#([0-9a-f]{3,8})$/i.exec(color.trim());
    if (hex) {
        const h = hex[1].length <= 4 ? hex[1].split('').map(c => c + c).join('') : hex[1];
        return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},0)`;
    }
    const fn = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(color.trim());
    return fn ? `rgba(${fn[1]},${fn[2]},${fn[3]},0)` : 'rgba(0,0,0,0)';
}
export const particleHalo = (config: Pick<VNParticleConfig, 'halo' | 'pulse' | 'lightCharacters'>) => config.halo !== false && !!(config.pulse || config.lightCharacters);

export function drawParticles(ctx: CanvasRenderingContext2D, emitter: ParticleEmitter, config: VNParticleConfig, cache: ParticleImageCache, url: string, diagnostic?: (code: string) => void, opts?: { only?: (p: CosmeticParticle) => boolean; sizeScale?: number; alphaScale?: number }) {
    const image = config.shape === 'custom' && url ? cache.get(url) : undefined;
    const available = config.shape !== 'custom' || !!image || cache.entries.get(url)?.status !== 'loading' && config.missingImage === 'circle';
    ctx.globalCompositeOperation = config.blendMode ?? 'source-over';
    const sizeScale = opts?.sizeScale ?? 1, alphaScale = opts?.alphaScale ?? 1;
    const halo = particleHalo(config) && typeof ctx.createRadialGradient === 'function';
    for (const p of emitter.particles) {
        if (opts?.only && !opts.only(p)) continue;
        const ratio = p.life / p.maxLife, opacity = p.opacity * emitter.fade * (config.fadeOut ? ratio : 1) * alphaScale * particlePulse(p, config), size = p.size * (config.shrink ? ratio : 1) * sizeScale;
        if (opacity <= .01 || size <= .1) continue;
        if (halo && (config.shape !== 'custom' || image || available && config.missingImage === 'circle')) {
            const radius = size * 2.5 + 14 * sizeScale, glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
            glow.addColorStop(0, p.color); glow.addColorStop(1, clearOf(p.color));
            ctx.save(); ctx.globalAlpha = Math.min(1, opacity * .5); ctx.fillStyle = glow;
            ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        const age = p.send ? performance.now() : (p.maxLife - p.life) * 1000;
        const art = image ? cache.get(url, config.tintImage ? p.color : undefined, age) : undefined;
        if (image && config.tintImage && !art) diagnostic?.('limit');
        if (art) {
            const longest = Math.max(art.width, art.height), w = size * art.width / longest, h = size * art.height / longest;
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rotation * Math.PI / 180); ctx.globalAlpha = opacity;
            pictureSmoothing(ctx);
            ctx.drawImage(art.source, -w / 2, -h / 2, w, h); ctx.restore();
        } else if (config.shape !== 'custom' || available && config.missingImage === 'circle') drawShape(ctx, config.shape, p.x, p.y, size, p.rotation, p.color, opacity);
    }
    ctx.globalCompositeOperation = 'source-over';
}
