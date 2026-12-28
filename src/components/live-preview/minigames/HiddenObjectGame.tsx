import AspectRatioBox from '../../ui/AspectRatioBox';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VNHiddenObjectStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useImageBox } from './useImageBox';
import UnfinishedStage from './UnfinishedStage';
import FindList from './FindList';
import { useGameTimers } from './gameTimers';
import { pickSome } from './random';
import { stagePicture } from './starterArt';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';


export const HiddenObjectGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNHiddenObjectStage;
    const hotspots = useMemo(() => pickSome((stage.hotspots || []).filter(h => !h.decoy), stage.findCount), [stage.id]);
    const decoys = useMemo(() => (stage.hotspots || []).filter(h => h.decoy), [stage.id]);
    const url = stagePicture(stage.sceneImageId ? ctx.assetResolver(stage.sceneImageId, 'image') : null, stage.starter);

    const hostRef = useRef<HTMLDivElement>(null);
    const box = useImageBox(hostRef, url);
    const [found, setFound] = useState<Set<string>>(new Set());
    const [miss, setMiss] = useState<{ x: number; y: number; key: number } | null>(null);
    const [hintId, setHintId] = useState<string | null>(null);
    const [hintRemaining, setHintRemaining] = useState(0);
    const wonRef = useRef(false);
    const { later } = useGameTimers();
    const countHint = (ms: number) => { setHintRemaining(ms); if (ms > 0) later(() => countHint(Math.max(0, ms - 500)), Math.min(500, ms)); };

    const [aim, setAim] = useState<{ x: number; y: number } | null>(null);
    const aimRef = useRef<{ x: number; y: number } | null>(null);
    const lookRef = useRef<(px: number, py: number) => void>(() => {});
    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const handler = (e: KeyboardEvent) => {
            const d = dirs[e.key];
            const cur = aimRef.current;
            if (d) {
                e.preventDefault(); e.stopPropagation();
                const step = e.shiftKey ? 8 : 2.5;
                const next = cur ? { x: Math.max(0, Math.min(100, cur.x + d[0] * step)), y: Math.max(0, Math.min(100, cur.y + d[1] * step)) } : { x: 50, y: 50 };
                aimRef.current = next; setAim(next);
            } else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault(); e.stopPropagation();
                if (!cur) { aimRef.current = { x: 50, y: 50 }; setAim(aimRef.current); } else lookRef.current(cur.x, cur.y);
            }
        };
        return playerInput?.register('qte', handler);
    }, [stage.id]);

    if (!url || !hotspots.length) {
        return (
            <UnfinishedStage ctx={ctx} glyph="🔍" issue={!url ? 'noSceneImage' : 'noObjects'} />
        );
    }

    const hit = (h: VNHiddenObjectStage['hotspots'][number], px: number, py: number) => {
        if ((h.shape || 'circle') === 'rect') {
            return px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h;
        }
        const cx = h.x + h.w / 2, cy = h.y + h.h / 2;
        const dx = (px - cx) / (h.w / 2), dy = (py - cy) / (h.h / 2);
        return dx * dx + dy * dy <= 1;
    };

    const tap = (e: React.PointerEvent) => {
        if (wonRef.current || !box.width || !box.height) return;
        const rect = (hostRef.current as HTMLDivElement).getBoundingClientRect();
        const ix = e.clientX - rect.left - box.left;
        const iy = e.clientY - rect.top - box.top;
        if (ix < 0 || iy < 0 || ix > box.width || iy > box.height) return;
        look((ix / box.width) * 100, (iy / box.height) * 100);
    };
    const foundColor = stage.foundColor || '#34d399';
    const labelBg = stage.labelColor || 'rgba(0,0,0,0.6)';
    const labelText = stage.labelTextColor || '#fff';
    const look = (px: number, py: number) => {
        if (wonRef.current) return;
        const target = hotspots.find(h => !found.has(h.id) && hit(h, px, py));
        if (target) {
            ctx.playInteractSound();
            ctx.reportHit();
            ctx.runActions?.(target.foundActions);
            const next = new Set(found); next.add(target.id);
            setFound(next);
            setHintId(cur => (cur === target.id ? null : cur));
            ctx.reportProgress?.(next.size / hotspots.length);
            if (next.size === hotspots.length && !wonRef.current) {
                wonRef.current = true;
                ctx.stopClock();
                later(() => ctx.reportWin(), 450);
            }
        } else {
            if (!stage.freeMissTaps || decoys.some(h => hit(h, px, py))) ctx.reportMistake();
            const key = Date.now();
            setMiss({ x: px, y: py, key });
            later(() => setMiss(m => (m?.key === key ? null : m)), 600);
        }
    };
    lookRef.current = look;

    const hintCooldownMs = Math.max(1, stage.hintCooldownSec ?? 10) * 1000;
    const useHint = () => {
        const unfound = hotspots.filter(h => !found.has(h.id));
        if (!unfound.length || hintRemaining > 0 || ctx.paused) return;
        ctx.playInteractSound();
        const pick = unfound[Math.floor(Math.random() * unfound.length)];
        setHintId(pick.id);
        countHint(hintCooldownMs);
        later(() => setHintId(cur => (cur === pick.id ? null : cur)), 1800);
    };

    const pctRect = (h: VNHiddenObjectStage['hotspots'][number]): React.CSSProperties => ({
        position: 'absolute',
        left: `${h.x}%`, top: `${h.y}%`, width: `${h.w}%`, height: `${h.h}%`,
    });

    return (
        <div ref={hostRef} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, touchAction: 'manipulation' }} onPointerDown={tap}>
            <style>{'@keyframes mgMissRipple{0%{transform:scale(0.4);opacity:0.9}100%{transform:scale(1.6);opacity:0}}@keyframes mgHintPulse{0%,100%{transform:scale(1);opacity:0.9}50%{transform:scale(1.25);opacity:0.4}}@keyframes mgFoundPop{0%{transform:scale(0.5);opacity:0}70%{transform:scale(1.15);opacity:1}100%{transform:scale(1)}}'}</style>
            <img src={url} alt="" draggable={false}
                style={{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, pointerEvents: 'none' }}>
                {stage.showFoundMarkers !== false && hotspots.filter(h => found.has(h.id)).map(h => {
                    const foundUrl = h.foundImageId ? ctx.assetResolver(h.foundImageId, 'image') : null;
                    return (
                        <div key={h.id} style={{ ...pctRect(h), animation: 'mgFoundPop 0.3s ease-out' }}>
                            {foundUrl
                                ? <img src={foundUrl} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                : <div style={{ width: '100%', height: '100%', border: `3px solid ${stage.foundColor || 'rgba(52,211,153,0.95)'}`, borderRadius: (h.shape || 'circle') === 'circle' ? '50%' : 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: foundColor, fontWeight: 700, textShadow: '0 1px 4px rgba(0,0,0,0.8)', fontSize: 'min(4vmin, 22px)' }}>✓</div>}
                        </div>
                    );
                })}
                {hintId && (() => {
                    const h = hotspots.find(x => x.id === hintId);
                    if (!h) return null;
                    return <div style={{ ...pctRect(h), border: `3px solid ${stage.hintColor || 'rgba(250,204,21,0.95)'}`, borderRadius: (h.shape || 'circle') === 'circle' ? '50%' : 8, animation: 'mgHintPulse 0.6s ease-in-out infinite' }} />;
                })()}
                {aim && (
                    <div style={{ position: 'absolute', left: `${aim.x}%`, top: `${aim.y}%`, width: 34, height: 34, transform: 'translate(-50%, -50%)', borderRadius: '50%', border: '3px solid #facc15', boxShadow: '0 0 0 2px rgba(0,0,0,0.6)' }}>
                        <div style={{ position: 'absolute', left: '50%', top: '50%', width: 6, height: 6, transform: 'translate(-50%, -50%)', borderRadius: '50%', background: '#facc15' }} />
                    </div>
                )}
                {miss && (
                    <AspectRatioBox key={miss.key} style={{ position: 'absolute', left: `${miss.x}%`, top: `${miss.y}%`, width: '6%', aspectRatio: '1', transform: 'translate(-50%, -50%)', border: `3px solid ${stage.missColor || 'rgba(248,113,113,0.9)'}`, borderRadius: '50%', animation: 'mgMissRipple 0.55s ease-out forwards' }} />
                )}
            </div>
            {!!stage.showFindList && <FindList ctx={ctx} spots={hotspots} found={found} right={stage.showCounter !== false ? 90 : 10} foundColor={stage.foundColor} background={labelBg} color={labelText} />}
            {stage.showCounter !== false && (
                <div style={{ position: 'absolute', top: 8, right: 10, padding: '3px 12px', borderRadius: 999, background: labelBg, color: labelText, fontSize: 14, fontWeight: 600, pointerEvents: 'none' }}>
                    {found.size} / {hotspots.length}
                </div>
            )}
            {!!stage.hintButton && found.size < hotspots.length && (
                <button onClick={e => { e.stopPropagation(); useHint(); }} onPointerDown={e => e.stopPropagation()} disabled={hintRemaining > 0}
                    style={{ position: 'absolute', left: 10, bottom: 10, padding: '7px 16px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.4)', background: stage.labelColor || 'rgba(0,0,0,0.55)', color: labelText, fontSize: 13, cursor: hintRemaining > 0 ? 'default' : 'pointer', opacity: hintRemaining > 0 ? 0.55 : 1 }}>
                    {hintRemaining > 0 ? `${stage.hintLabel || '💡 Hint'} (${Math.ceil(hintRemaining / 1000)})` : (stage.hintLabel || '💡 Hint')}
                </button>
            )}
        </div>
    );
};

export default HiddenObjectGameSurface;
