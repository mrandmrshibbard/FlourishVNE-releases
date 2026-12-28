import type { TextEffectRow } from './model';
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const loop = (v: number) => ((v % 1) + 1) % 1;
const curve = (points: number[][], p: number) => {
    for (let i = 1; i < points.length; i++) if (p <= points[i][0]) {
        const [a, x] = points[i - 1], [b, y] = points[i]; return x + (y - x) * (p - a) / (b - a);
    }
    return points.at(-1)![1];
};
const shakeX = [[0,0],[.1,-1],[.2,1],[.3,-1],[.4,1],[.5,-1],[.6,1],[.7,0],[.8,-1],[.9,1],[1,0]];
const shakeY = [[0,0],[.1,-1],[.2,0],[.3,1],[.4,-1],[.5,0],[.6,1],[.7,-1],[.8,1],[.9,0],[1,0]];
export const revealEffect = (type: string) => type === 'fade-in' || type === 'typewriter-bounce';
export const revealDuration = (row: TextEffectRow) => (row.type === 'fade-in' ? 400 : 300) / (row.speed ?? 1);

export function sampleTextMotion(rows: readonly TextEffectRow[], index: number, elapsedMs: number, ageMs: number, size = 1) {
    let x = 0, y = 0, scale = 1, skew = 0, opacity = 1;
    for (const row of rows) {
        const speed = row.speed ?? 1, strength = row.intensity ?? 1;
        const t = elapsedMs * speed, offset = (index % 32) * .05;
        switch (row.type) {
            case 'wave': y -= 4 * strength * (1 - Math.cos(2 * Math.PI * loop(t / 800 + offset))) / 2; break;
            case 'shake': { const p = loop(t / 300 + offset); x += strength * curve(shakeX, p); y += strength * curve(shakeY, p); break; }
            case 'pulse': {
                const p = (1 - Math.cos(2 * Math.PI * loop(t / 1000 + offset))) / 2;
                scale *= 1 + .15 * strength * p; opacity *= 1 - .15 * Math.min(1, strength) * p; break;
            }
            case 'bounce': y += strength * curve([[0,0],[.3,-6],[.5,0],[.7,-3],[1,0]], loop(t / 600 + offset)); break;
            case 'glitch': {
                const p = loop(t / 500 + offset);
                x += strength * curve([[0,0],[.07,-2],[.1,2],[.15,-1],[.2,0],[1,0]], p);
                y += strength * curve([[0,0],[.07,-1],[.1,1],[.15,2],[.2,0],[1,0]], p);
                skew += strength * curve([[0,0],[.07,-2],[.1,2],[.15,-1],[.2,0],[1,0]], p);
                opacity *= curve([[0,1],[.07,1],[.1,1-.2*Math.min(1,strength)],[.2,1],[1,1]], p); break;
            }
            case 'fade-in': {
                const p = clamp(ageMs / revealDuration(row), 0, 1);
                opacity *= p; y += 4 * strength * (1 - p); break;
            }
            case 'typewriter-bounce': {
                const p = clamp(ageMs / revealDuration(row), 0, 1);
                scale *= 1 + strength * curve([[0,-.5],[.6,.1],[.8,-.05],[1,0]], p);
                y += strength * curve([[0,8],[.6,-2],[.8,1],[1,0]], p);
                opacity *= Math.min(1, p / .6); break;
            }
        }
    }
    const round = (v: number) => Math.round(v * 1000) / 1000;
    const base = Number.isFinite(size) && size > 0 ? size : 1;
    return { transform: `translate(${round(x)}px, ${round(y)}px) skewX(${round(skew)}deg) scale(${round(clamp(scale, .2 / base, 4 / base))})`, opacity: clamp(opacity, 0, 1) };
}

type Tick = (deltaMs: number) => boolean;
const listeners = new Set<Tick>();
let frame: number | undefined, last: number | undefined;
function stop() { if (frame !== undefined) cancelAnimationFrame(frame); frame = undefined; last = undefined; }
function schedule() { if (frame === undefined && listeners.size && !document.hidden) frame = requestAnimationFrame(tick); }
function visibility() { stop(); schedule(); }
function tick(now: number) {
    frame = undefined;
    const delta = last === undefined ? 0 : Math.min(100, Math.max(0, now - last)); last = now;
    for (const listener of [...listeners]) if (listeners.has(listener) && !listener(delta)) listeners.delete(listener);
    if (listeners.size) schedule(); else { stop(); document.removeEventListener('visibilitychange', visibility); }
}
export function subscribeTextAnimation(listener: Tick): () => void {
    if (!listeners.size) document.addEventListener('visibilitychange', visibility);
    listeners.add(listener); schedule();
    return () => { listeners.delete(listener); if (!listeners.size) { stop(); document.removeEventListener('visibilitychange', visibility); } };
}
export const textAnimationClockState = () => ({ subscribers: listeners.size, scheduled: frame !== undefined });
