import React, { useEffect, useRef, useState } from 'react';
import { VNSpotDiffStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useImageBox } from './useImageBox';
import UnfinishedStage from './UnfinishedStage';
import FindList from './FindList';
import { STARTER_PICTURE_URL, STARTER_CHANGED_URL } from './starterArt';

type Spot = VNSpotDiffStage['hotspots'][number];
const inside = (h: Spot, px: number, py: number) => {
    if ((h.shape || 'circle') === 'rect') return px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h;
    const cx = h.x + h.w / 2, cy = h.y + h.h / 2, rx = h.w / 2, ry = h.h / 2;
    return rx > 0 && ry > 0 && ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;
};

const Panel: React.FC<{ url: string; spots: Spot[]; found: Set<string>; color: string; foundArt: (h: Spot) => string | null; onLook: (px: number, py: number) => void; miss: { x: number; y: number; key: number } | null; side: string }> = ({ url, spots, found, color, foundArt, onLook, miss, side }) => {
    const ref = useRef<HTMLDivElement>(null);
    const box = useImageBox(ref, url);
    return (
        <div ref={ref} data-spot-panel={side} style={{ position: 'relative', flex: 1, minWidth: 0, height: '100%' }}
            onPointerDown={e => {
                if (!box.width || !box.height || !ref.current) return;
                const r = ref.current.getBoundingClientRect();
                const ix = e.clientX - r.left - box.left, iy = e.clientY - r.top - box.top;
                if (ix < 0 || iy < 0 || ix > box.width || iy > box.height) return;
                onLook((ix / box.width) * 100, (iy / box.height) * 100);
            }}>
            <img src={url} alt="" draggable={false} style={{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, pointerEvents: 'none', borderRadius: 6 }} />
            <div style={{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, pointerEvents: 'none' }}>
                {spots.filter(h => found.has(h.id)).map(h => {
                    const place: React.CSSProperties = { position: 'absolute', left: `${h.x}%`, top: `${h.y}%`, width: `${h.w}%`, height: `${h.h}%` }, art = foundArt(h);
                    return art ? <img key={h.id} src={art} alt="" draggable={false} style={{ ...place, objectFit: 'contain' }} />
                        : <div key={h.id} style={{ ...place, border: `3px solid ${color}`, borderRadius: (h.shape || 'circle') === 'circle' ? '50%' : 8, boxSizing: 'border-box' }} />;
                })}
                {miss && <div key={miss.key} style={{ position: 'absolute', left: `${miss.x}%`, top: `${miss.y}%`, width: 26, height: 26, transform: 'translate(-50%, -50%)', borderRadius: '50%', border: '3px solid rgba(248,113,113,0.9)' }} />}
            </div>
        </div>
    );
};

export const SpotDiffGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNSpotDiffStage;
    const left = (stage.leftImageId ? ctx.assetResolver(stage.leftImageId, 'image') : null) || (stage.starter ? STARTER_PICTURE_URL : null);
    const right = (stage.rightImageId ? ctx.assetResolver(stage.rightImageId, 'image') : null) || (stage.starter ? STARTER_CHANGED_URL : null);
    const spots = (stage.hotspots || []).filter(h => !h.decoy), decoys = (stage.hotspots || []).filter(h => h.decoy);
    const [found, setFound] = useState<Set<string>>(new Set());
    const [miss, setMiss] = useState<{ x: number; y: number; key: number } | null>(null);
    const doneRef = useRef(false);
    const timers = useRef<number[]>([]);
    useEffect(() => () => { timers.current.forEach(id => clearTimeout(id)); }, []);

    if (!left || !right) return <UnfinishedStage ctx={ctx} glyph="🔎" issue="noPictures" />;
    if (!spots.length) return <UnfinishedStage ctx={ctx} glyph="🔎" issue="noDifferences" />;

    const look = (px: number, py: number) => {
        if (doneRef.current || ctx.paused) return;
        const target = spots.find(h => !found.has(h.id) && inside(h, px, py));
        if (target) {
            ctx.playInteractSound();
            ctx.reportHit();
            ctx.runActions?.(target.foundActions);
            const next = new Set(found); next.add(target.id);
            setFound(next);
            ctx.reportProgress?.(next.size / spots.length);
            if (next.size === spots.length) { doneRef.current = true; ctx.stopClock(); timers.current.push(window.setTimeout(() => ctx.reportWin(), 500)); }
            return;
        }
        if (spots.some(h => found.has(h.id) && inside(h, px, py))) return;
        if (!stage.freeMissTaps || decoys.some(h => inside(h, px, py))) ctx.reportMistake();
        setMiss({ x: px, y: py, key: Date.now() });
        timers.current.push(window.setTimeout(() => setMiss(null), 550));
    };
    const color = stage.foundColor || '#34d399';
    const picture = (id?: string | null) => (id ? ctx.assetResolver(id, 'image') : null);
    const foundArt = (h: Spot) => picture(h.foundImageId);
    const showList = spots.some(h => !!picture(h.listImageId));
    return (
        <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', gap: 12, padding: '36px 10px 10px', touchAction: 'manipulation' }}>
            <Panel side="left" url={left} spots={spots} found={found} color={color} foundArt={foundArt} onLook={look} miss={miss} />
            <Panel side="right" url={right} spots={spots} found={found} color={color} foundArt={foundArt} onLook={look} miss={miss} />
            {showList && <FindList ctx={ctx} spots={spots} found={found} names={false} right={stage.showCounter !== false ? 90 : 10} foundColor={stage.foundColor} background="rgba(0,0,0,0.6)" color="#fff" />}
            {stage.showCounter !== false && (
                <div style={{ position: 'absolute', top: 6, ...(showList ? { right: 10 } : { left: '50%', transform: 'translateX(-50%)' }), padding: '3px 12px', borderRadius: 999, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 14, fontWeight: 600, pointerEvents: 'none' }}>
                    {found.size} / {spots.length}
                </div>
            )}
        </div>
    );
};

export default SpotDiffGameSurface;
