const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
function parseColor(hex: string | undefined, defaultColor: { r: number; g: number; b: number }): { r: number; g: number; b: number } {
    if (!hex) return defaultColor;
    const match = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
    if (!match) return defaultColor;
    return { r: parseInt(match[1], 16), g: parseInt(match[2], 16), b: parseInt(match[3], 16) };
}

export function runFireworksSim(
    canvas: HTMLCanvasElement,
    w: number,
    h: number,
    o: {
        colors: string[];
        intensity: number;
        speedMul?: number;
        continuous: boolean;
        maxBursts?: number;
        heightFrac?: number;
        area?: { cx: number; cy: number; spread: number };
        gapMs?: number;
        onExplode?: () => void;
        onBurst?: (x: number, y: number, rgb: [number, number, number]) => void;
        onIdle?: () => void;
    }
): () => void {
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const palette = (o.colors && o.colors.length ? o.colors : ['#ff3b3b', '#ffd23b', '#3bff6b', '#3b9bff', '#ff7bef', '#ffffff'])
        .map(c => parseColor(c, { r: 255, g: 255, b: 255 }));
    const pick = () => palette[Math.floor(Math.random() * palette.length)];
    const intensity = clamp01(o.intensity ?? 1);
    const speedMul = o.speedMul ?? 1;
    const maxBursts = o.maxBursts ?? 3;

    type Rocket = { x: number; y: number; vy: number; targetY: number; color: { r: number; g: number; b: number } };
    type Part = { x: number; y: number; vx: number; vy: number; life: number; decay: number; size: number; color: { r: number; g: number; b: number } };
    let rockets: Rocket[] = [];
    let parts: Part[] = [];
    let launched = 0;
    let acc = 0;
    let nextLaunch = 0;
    const launchGap = () => o.gapMs !== undefined
        ? o.gapMs * (0.75 + Math.random() * 0.5) / speedMul
        : ((o.continuous ? 520 : 300) + Math.random() * 260) / speedMul;

    const hf = clamp01(o.heightFrac ?? 0.7);
    const launch = () => {
        if (o.area) {
            const { cx, cy, spread } = o.area;
            const tx = Math.max(4, Math.min(w - 4, cx + (Math.random() - 0.5) * spread));
            const ty = Math.max(h * 0.04, Math.min(h * 0.96, cy + (Math.random() - 0.5) * spread * 0.4));
            const climb = Math.max(h * 0.05, h + 4 - ty);
            const vy = -Math.sqrt(2 * h * 0.45 * climb) * 1.08;
            rockets.push({ x: tx, y: h + 4, vy, targetY: ty, color: pick() });
        } else {
            const tx = w * (0.12 + Math.random() * 0.76);
            const ty = Math.max(h * 0.06, h * (0.85 - hf * 0.72) + (Math.random() - 0.5) * h * 0.1);
            const vy = -(h * (0.7 + hf * 0.5 + Math.random() * 0.15));
            rockets.push({ x: tx, y: h + 4, vy, targetY: ty, color: pick() });
        }
        launched++;
    };
    const explode = (x: number, y: number, color: { r: number; g: number; b: number }) => {
        const n = 46 + Math.floor(Math.random() * 42);
        const base = o.area ? Math.max(24, Math.min(Math.min(w, h), o.area.spread * 0.9)) : Math.min(w, h);
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = (0.18 + Math.random() * 0.55) * base;
            parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, decay: 0.45 + Math.random() * 0.55, size: 1.2 + Math.random() * 1.8, color });
        }
        o.onExplode?.();
        o.onBurst?.(x, y, [color.r, color.g, color.b]);
    };

    let raf = 0;
    let stopped = false;
    let idleCalled = false;
    let last = performance.now();
    const draw = (now: number) => {
        if (stopped) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        acc += dt * 1000;
        if (acc >= nextLaunch && (o.continuous || launched < maxBursts)) {
            launch();
            nextLaunch = acc + launchGap();
        }
        ctx.clearRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        rockets = rockets.filter(r => {
            r.vy += h * 0.45 * dt;
            r.y += r.vy * dt;
            ctx.fillStyle = `rgba(${r.color.r}, ${r.color.g}, ${r.color.b}, ${0.85 * intensity})`;
            ctx.fillRect(r.x - 1, r.y, 2, 7);
            if (r.y <= r.targetY || r.vy >= 0) { explode(r.x, r.y, r.color); return false; }
            return true;
        });
        parts = parts.filter(p => {
            p.vy += h * 0.32 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= p.decay * dt;
            if (p.life <= 0) return false;
            const a = clamp01(p.life) * intensity;
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.2);
            g.addColorStop(0, `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${a})`);
            g.addColorStop(1, `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, 0)`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
            ctx.fill();
            return true;
        });
        ctx.globalCompositeOperation = 'source-over';
        if (!o.continuous && launched >= maxBursts && rockets.length === 0 && parts.length === 0) {
            if (!idleCalled) { idleCalled = true; o.onIdle?.(); }
            return;
        }
        raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { stopped = true; cancelAnimationFrame(raf); };
}
