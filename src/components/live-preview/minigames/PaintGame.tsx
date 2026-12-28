import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VNPaintStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { capturePointer } from '../../../utils/capturePointer';
import { useImageBox } from './useImageBox';
import { ColorableRegion, RegionPulseStyle, RegionClip, StrokeApi, SwatchBar, resolvePalettes, useMaskHitTesters } from './coloring';
import UnfinishedStage from './UnfinishedStage';


const TAP_SLOP_PX = 7;

export const PaintGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNPaintStage;
    const regions = stage.regions || [];
    const baseUrl = stage.baseImageId ? ctx.assetResolver(stage.baseImageId, 'image') : null;
    const tintMode = stage.tintMode || 'multiply';
    const allowBrush = !!stage.allowBrush;
    const requireAll = stage.requireAllRegions !== false;

    const palettes = useMemo(() => resolvePalettes(stage.palettes, stage.paletteIds, ctx.project), [stage.id, ctx.project]);
    const [activeColor, setActiveColor] = useState<string>(palettes[0]?.colors[0] || '#ef4444');

    const boardRef = useRef<HTMLDivElement>(null);
    const box = useImageBox(boardRef, baseUrl);

    const maskUrl = (r: (typeof regions)[number]) => (r.maskImageId ? ctx.assetResolver(r.maskImageId, 'image') : null);
    const maskUrls = useMemo(() => regions.map(maskUrl), [stage.id, ctx.project]);
    const testers = useMaskHitTesters(maskUrls);

    const [fills, setFills] = useState<Record<string, string>>({});
    const paintedRef = useRef<Set<string>>(new Set());
    const strokeApisRef = useRef<Record<string, StrokeApi | null>>({});
    const wonRef = useRef(false);
    const winTimerRef = useRef<number | null>(null);
    useEffect(() => () => { if (winTimerRef.current != null) clearTimeout(winTimerRef.current); }, []);
    const dragsRef = useRef(new Map<number, { regionKey: string | null; startX: number; startY: number; moved: boolean }>());
    const awayRef = useRef(() => {});
    useEffect(() => {
        const away = () => awayRef.current();
        window.addEventListener('blur', away);
        return () => window.removeEventListener('blur', away);
    }, []);

    if (!regions.length) {
        return (
            <UnfinishedStage ctx={ctx} glyph="🎨" issue="noRegions" />
        );
    }

    const clipFor = (r: (typeof regions)[number], i: number): RegionClip => {
        const u = maskUrls[i];
        if (u) return { maskUrl: u, maskFit: 'stretch' };
        const x = r.x ?? 30, y = r.y ?? 30, w = r.w ?? 40, h = r.h ?? 40;
        if ((r.shape || 'rect') === 'ellipse') {
            return { shapeClip: `ellipse(${w / 2}% ${h / 2}% at ${x + w / 2}% ${y + h / 2}%)` };
        }
        return { shapeClip: `inset(${y}% ${Math.max(0, 100 - x - w)}% ${Math.max(0, 100 - y - h)}% ${x}%)` };
    };

    const hitRegion = (xPct: number, yPct: number): string | null => {
        for (let i = regions.length - 1; i >= 0; i--) {
            const r = regions[i];
            const u = maskUrls[i];
            if (u) {
                const test = testers.current[u];
                if (test ? test(xPct, yPct) : false) return r.id;
            } else {
                const x = r.x ?? 30, y = r.y ?? 30, w = r.w ?? 40, h = r.h ?? 40;
                if ((r.shape || 'rect') === 'ellipse') {
                    const dx = (xPct - (x + w / 2)) / (w / 2), dy = (yPct - (y + h / 2)) / (h / 2);
                    if (dx * dx + dy * dy <= 1) return r.id;
                } else if (xPct >= x && xPct <= x + w && yPct >= y && yPct <= y + h) return r.id;
            }
        }
        return null;
    };

    const boardPct = (e: React.PointerEvent) => {
        const host = boardRef.current;
        if (!host || !box.width || !box.height) return null;
        const rect = host.getBoundingClientRect();
        return {
            x: ((e.clientX - rect.left - box.left) / box.width) * 100,
            y: ((e.clientY - rect.top - box.top) / box.height) * 100,
        };
    };

    const markPainted = (key: string, color: string) => {
        paintedRef.current.add(key);
        const r = regions.find(x => x.id === key);
        if (r?.colorSlot) ctx.reportColors?.({ [r.colorSlot]: color });
        ctx.reportProgress?.(paintedRef.current.size / regions.length);
        if (requireAll && paintedRef.current.size >= regions.length && !wonRef.current) {
            wonRef.current = true;
            ctx.stopClock();
            winTimerRef.current = window.setTimeout(() => ctx.reportWin(), 450);
        }
    };

    const fillRegion = (key: string) => {
        setFills(f => ({ ...f, [key]: activeColor }));
        strokeApisRef.current[key]?.clear();
        ctx.playInteractSound();
        markPainted(key, activeColor);
    };

    const brushSizePct = Math.max(2, Math.min(20, stage.brushSizePct ?? 7));

    const onPointerDown = (e: React.PointerEvent) => {
        if (wonRef.current) return;
        const p = boardPct(e);
        if (!p) return;
        capturePointer(e.currentTarget as HTMLElement, e.pointerId);
        const key = hitRegion(p.x, p.y);
        dragsRef.current.set(e.pointerId, { regionKey: key, startX: e.clientX, startY: e.clientY, moved: false });
    };
    const onPointerMove = (e: React.PointerEvent) => {
        const d = dragsRef.current.get(e.pointerId);
        if (!d || !allowBrush || !d.regionKey) return;
        if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < TAP_SLOP_PX) return;
        d.moved = true;
        const p = boardPct(e);
        if (!p) return;
        strokeApisRef.current[d.regionKey]?.stamp(p.x, p.y, activeColor, brushSizePct);
    };
    const onPointerUp = (e: React.PointerEvent) => {
        const d = dragsRef.current.get(e.pointerId);
        dragsRef.current.delete(e.pointerId);
        if (!d || wonRef.current || !d.regionKey) return;
        if (d.moved) {
            ctx.playInteractSound();
            markPainted(d.regionKey, activeColor);
        } else {
            fillRegion(d.regionKey);
        }
    };
    awayRef.current = () => {
        const strokes = [...dragsRef.current.values()].filter(d => d.moved && d.regionKey);
        dragsRef.current.clear();
        strokes.forEach(d => markPainted(d.regionKey!, activeColor));
    };

    return (
        <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', flexDirection: 'column' }}>
            <RegionPulseStyle />
            <div
                ref={boardRef}
                onPointerDown={onPointerDown} onPointerMove={onPointerMove}
                onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
                style={{ position: 'relative', flex: 1, minHeight: 0, touchAction: 'none', cursor: 'crosshair' }}
            >
                <div style={{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, pointerEvents: 'none' }}>
                    {baseUrl && <img src={baseUrl} alt="" draggable={false} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' }} />}
                    {regions.map((r, i) => (
                        <ColorableRegion
                            key={r.id}
                            clip={clipFor(r, i)}
                            fillColor={fills[r.id] || null}
                            tintMode={tintMode}
                            pulse={!paintedRef.current.has(r.id)}
                            strokeApiRef={allowBrush ? (api => { strokeApisRef.current[r.id] = api; }) : undefined}
                        />
                    ))}
                </div>
            </div>
            <SwatchBar
                palettes={palettes}
                activeColor={activeColor}
                onPick={c => { setActiveColor(c); ctx.playInteractSound(); }}
                trailing={!requireAll ? (
                    <button
                        onClick={() => { if (!wonRef.current) { wonRef.current = true; ctx.reportWin(); } }}
                        style={{ flexShrink: 0, marginLeft: 6, padding: '6px 16px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.4)', background: 'rgba(16,185,129,0.85)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                        ✓ Done
                    </button>
                ) : undefined}
            />
        </div>
    );
};

export default PaintGameSurface;
