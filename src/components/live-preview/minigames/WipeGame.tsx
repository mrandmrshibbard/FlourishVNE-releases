import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VNWipeStage } from '../../../types/miniGames';
import { pictureSmoothing } from '../../../features/pixel-art/pixelArt';
import { MiniGameRenderCtx } from './types';
import { capturePointer } from '../../../utils/capturePointer';


const SAMPLE_MAX = 128;
const SAMPLE_MIN_MS = 300;
const GRID_COLS = 24;
const GRID_ROWS = 14;

function buildStamp(style: string, sizePx: number, customImg: HTMLImageElement | null): HTMLCanvasElement {
    const d = Math.max(4, Math.ceil(sizePx));
    const c = document.createElement('canvas');
    c.width = d; c.height = d;
    const ctx = c.getContext('2d');
    if (!ctx) return c;
    const r = d / 2;
    if (style === 'custom' && customImg) {
        ctx.drawImage(customImg, 0, 0, d, d);
    } else if (style === 'hardRound') {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(r, r, r, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'sponge') {
        for (let i = 0; i < 46; i++) {
            const a = Math.random() * Math.PI * 2;
            const rr = Math.sqrt(Math.random()) * r * 0.9;
            const cr = r * (0.08 + Math.random() * 0.16);
            const g = ctx.createRadialGradient(r + Math.cos(a) * rr, r + Math.sin(a) * rr, 0, r + Math.cos(a) * rr, r + Math.sin(a) * rr, cr);
            g.addColorStop(0, 'rgba(255,255,255,0.85)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(r + Math.cos(a) * rr, r + Math.sin(a) * rr, cr, 0, Math.PI * 2); ctx.fill();
        }
    } else {
        const g = ctx.createRadialGradient(r, r, 0, r, r, r);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.65, 'rgba(255,255,255,0.9)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, d, d);
    }
    return c;
}

export const WipeGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNWipeStage;
    const { assetResolver } = ctx;

    const hostRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [box, setBox] = useState({ w: 0, h: 0 });
    const [won, setWon] = useState(false);
    const [clearing, setClearing] = useState(false);
    const winTimerRef = useRef<number | null>(null);
    useEffect(() => () => { if (winTimerRef.current != null) clearTimeout(winTimerRef.current); }, []);

    const drawRef = useRef<{
        ctx2d: CanvasRenderingContext2D | null;
        dpr: number;
        stamp: HTMLCanvasElement | null;
        brushPx: number;
        strokes: Map<number, { x: number; y: number }>;
        initialOpaque: number;
        lastSampleAt: number;
        tainted: boolean;
        visited: Set<number>;
        stamped: boolean;
        wonReported: boolean;
    }>({ ctx2d: null, dpr: 1, stamp: null, brushPx: 0, strokes: new Map(), initialOpaque: 0, lastSampleAt: 0, tainted: false, visited: new Set(), stamped: false, wonReported: false });

    const coverType = stage.coverType || 'color';
    const coverUrl = coverType === 'image' && stage.coverImageId ? assetResolver(stage.coverImageId, 'image') : null;
    const coverMaskUrl = stage.coverMaskImageId ? assetResolver(stage.coverMaskImageId, 'image') : null;
    const revealUrl = stage.revealImageId ? assetResolver(stage.revealImageId, 'image') : null;
    const customBrushUrl = (stage.brushStyle === 'custom' && stage.customBrushImageId) ? assetResolver(stage.customBrushImageId, 'image') : null;
    const winFrac = Math.min(100, Math.max(1, stage.winRevealPercent ?? 70)) / 100;

    useEffect(() => {
        const el = hostRef.current;
        if (!el) return;
        const obs = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
        obs.observe(el);
        setBox({ w: el.clientWidth, h: el.clientHeight });
        return () => obs.disconnect();
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        const d = drawRef.current;
        if (!canvas || box.w <= 0 || box.h <= 0) return;
        const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
        canvas.width = Math.floor(box.w * dpr);
        canvas.height = Math.floor(box.h * dpr);
        const c2d = canvas.getContext('2d');
        if (!c2d) return;
        c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        pictureSmoothing(c2d);
        d.ctx2d = c2d;
        d.dpr = dpr;
        d.strokes.clear();
        d.initialOpaque = 0;
        d.lastSampleAt = 0;
        d.tainted = false;
        d.visited = new Set();
        d.stamped = false;
        d.wonReported = false;
        setWon(false);
        setClearing(false);

        const measureBaseline = () => {
            const s = sampleOpaque(canvas);
            if (s == null) { d.tainted = true; d.initialOpaque = 0; }
            else d.initialOpaque = s;
        };
        const applyMaskThenMeasure = () => {
            if (!coverMaskUrl) { measureBaseline(); return; }
            const m = new Image();
            m.onload = () => {
                c2d.save();
                c2d.globalCompositeOperation = 'destination-in';
                c2d.drawImage(m, 0, 0, box.w, box.h);
                c2d.restore();
                measureBaseline();
            };
            m.onerror = () => measureBaseline();
            m.src = coverMaskUrl;
        };

        c2d.globalCompositeOperation = 'source-over';
        c2d.clearRect(0, 0, box.w, box.h);
        if (coverType === 'image' && coverUrl) {
            const img = new Image();
            img.onload = () => {
                const scale = Math.max(box.w / img.naturalWidth, box.h / img.naturalHeight);
                const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
                c2d.drawImage(img, (box.w - w) / 2, (box.h - h) / 2, w, h);
                applyMaskThenMeasure();
            };
            img.onerror = () => { c2d.fillStyle = stage.coverColor || '#9ca3af'; c2d.fillRect(0, 0, box.w, box.h); applyMaskThenMeasure(); };
            img.src = coverUrl;
        } else if (coverType === 'frost') {
            c2d.fillStyle = 'rgba(226, 236, 244, 0.94)';
            c2d.fillRect(0, 0, box.w, box.h);
            c2d.fillStyle = 'rgba(255,255,255,0.5)';
            for (let i = 0; i < 900; i++) {
                c2d.globalAlpha = 0.15 + Math.random() * 0.5;
                c2d.fillRect(Math.random() * box.w, Math.random() * box.h, 1 + Math.random() * 2, 1 + Math.random() * 2);
            }
            c2d.globalAlpha = 1;
            applyMaskThenMeasure();
        } else {
            c2d.fillStyle = stage.coverColor || '#9ca3af';
            c2d.fillRect(0, 0, box.w, box.h);
            applyMaskThenMeasure();
        }
    }, [box.w, box.h, coverType, coverUrl, coverMaskUrl, stage.coverColor, stage.id]);

    useEffect(() => {
        const d = drawRef.current;
        if (box.w <= 0 || box.h <= 0) return;
        const brushPct = Math.min(25, Math.max(4, stage.brushSize ?? 10));
        d.brushPx = Math.max(8, (Math.min(box.w, box.h) * brushPct) / 100);
        let current = true;
        const makeStamp = (customImg: HTMLImageElement | null) => {
            if (current) d.stamp = buildStamp(stage.brushStyle || 'softRound', d.brushPx * d.dpr, customImg);
        };
        if (customBrushUrl) {
            const img = new Image();
            img.onload = () => makeStamp(img);
            img.onerror = () => makeStamp(null);
            img.src = customBrushUrl;
        } else makeStamp(null);
        return () => { current = false; };
    }, [box.w, box.h, stage.brushStyle, stage.brushSize, customBrushUrl, stage.id]);

    const sampleOpaque = (canvas: HTMLCanvasElement): number | null => {
        try {
            const scale = SAMPLE_MAX / Math.max(canvas.width, canvas.height);
            const sw = Math.max(1, Math.floor(canvas.width * scale));
            const sh = Math.max(1, Math.floor(canvas.height * scale));
            const sc = document.createElement('canvas');
            sc.width = sw; sc.height = sh;
            const sctx = sc.getContext('2d', { willReadFrequently: true } as any) as CanvasRenderingContext2D | null;
            if (!sctx) return null;
            sctx.drawImage(canvas, 0, 0, sw, sh);
            const data = sctx.getImageData(0, 0, sw, sh).data;
            let opaque = 0;
            for (let i = 3; i < data.length; i += 4) if (data[i] > 128) opaque++;
            return opaque;
        } catch {
            return null;
        }
    };

    const checkProgress = (force: boolean) => {
        const d = drawRef.current;
        const canvas = canvasRef.current;
        if (!canvas || d.wonReported || !d.stamped) return;
        const now = performance.now();
        if (!force && now - d.lastSampleAt < SAMPLE_MIN_MS) return;
        d.lastSampleAt = now;

        let frac = 0;
        if (!d.tainted && d.initialOpaque > 0) {
            const s = sampleOpaque(canvas);
            if (s == null) d.tainted = true;
            else frac = 1 - s / d.initialOpaque;
        }
        if (d.tainted || d.initialOpaque === 0) {
            frac = d.visited.size / (GRID_COLS * GRID_ROWS);
        }
        ctx.reportProgress?.(Math.min(1, frac));
        if (frac >= winFrac) {
            d.wonReported = true;
            setWon(true);
            if (stage.autoClearOnWin !== false) {
                setClearing(true);
                ctx.stopClock();
                winTimerRef.current = window.setTimeout(() => ctx.reportWin(), 450);
            } else {
                ctx.reportWin();
            }
        }
    };

    const stampAt = (x: number, y: number, angle: number) => {
        const d = drawRef.current;
        const c2d = d.ctx2d;
        if (!c2d) return;
        c2d.save();
        c2d.globalCompositeOperation = 'destination-out';
        if ((ctx.stage as VNWipeStage).brushStyle === 'scratch') {
            c2d.translate(x, y);
            c2d.rotate(angle);
            c2d.fillStyle = '#fff';
            for (let i = 0; i < 3; i++) {
                const off = (i - 1) * d.brushPx * 0.18 + (Math.random() - 0.5) * d.brushPx * 0.1;
                c2d.fillRect(-d.brushPx / 2, off - d.brushPx * 0.045, d.brushPx, d.brushPx * 0.09);
            }
        } else if (d.stamp) {
            const s = d.brushPx;
            c2d.drawImage(d.stamp, x - s / 2, y - s / 2, s, s);
        }
        c2d.restore();
        d.stamped = true;
        const gx = Math.min(GRID_COLS - 1, Math.max(0, Math.floor((x / Math.max(1, box.w)) * GRID_COLS)));
        const gy = Math.min(GRID_ROWS - 1, Math.max(0, Math.floor((y / Math.max(1, box.h)) * GRID_ROWS)));
        d.visited.add(gy * GRID_COLS + gx);
    };

    const pointFrom = (e: React.PointerEvent): { x: number; y: number } => {
        const rect = (canvasRef.current as HTMLCanvasElement).getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerDown = (e: React.PointerEvent) => {
        if (won) return;
        capturePointer(e.currentTarget as HTMLElement, e.pointerId);
        const p = pointFrom(e);
        drawRef.current.strokes.set(e.pointerId, p);
        stampAt(p.x, p.y, 0);
        ctx.playInteractSound();
    };
    const onPointerMove = (e: React.PointerEvent) => {
        const d = drawRef.current;
        const last = d.strokes.get(e.pointerId);
        if (won || !last) return;
        const p = pointFrom(e);
        const dx = p.x - last.x, dy = p.y - last.y;
        const dist = Math.hypot(dx, dy);
        const step = Math.max(2, d.brushPx / 3);
        const angle = Math.atan2(dy, dx);
        for (let t = step; t <= dist; t += step) {
            stampAt(last.x + (dx * t) / dist, last.y + (dy * t) / dist, angle);
        }
        if (dist >= step) d.strokes.set(e.pointerId, p);
        checkProgress(false);
    };
    const endStroke = (e: React.PointerEvent) => {
        if (drawRef.current.strokes.delete(e.pointerId)) checkProgress(true);
    };
    const awayRef = useRef(() => {});
    awayRef.current = () => { if (drawRef.current.strokes.size) { drawRef.current.strokes.clear(); checkProgress(true); } };
    useEffect(() => {
        const away = () => awayRef.current();
        window.addEventListener('blur', away);
        return () => window.removeEventListener('blur', away);
    }, []);

    return (
        <div ref={hostRef} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
            {revealUrl && (
                <img src={revealUrl} alt="" draggable={false}
                    style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />
            )}
            <canvas
                ref={canvasRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endStroke}
                onPointerCancel={endStroke}
                onPointerLeave={endStroke}
                style={{
                    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%',
                    touchAction: 'none',
                    opacity: clearing ? 0 : 1,
                    transition: clearing ? 'opacity 0.4s ease-out' : undefined,
                }}
            />
        </div>
    );
};

export default WipeGameSurface;
