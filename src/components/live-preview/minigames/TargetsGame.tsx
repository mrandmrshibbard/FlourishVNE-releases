import React, { useEffect, useRef, useState } from 'react';
import { VNTargetsStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useGameTimers } from './gameTimers';
import { pressedByKey } from './pressedByKey';

type Live = { id: number; x: number; y: number; decoy: boolean; born: number };

export const TargetsGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNTargetsStage;
    const need = Math.max(1, Math.round(stage.hitsNeeded ?? 10));
    const showMs = Math.max(300, stage.showMs ?? 1400);
    const atOnce = Math.max(1, Math.min(5, Math.round(stage.maxAtOnce ?? 2)));
    const spawnMs = Math.max(200, stage.spawnMs ?? 600);
    const decoyChance = Math.max(0, Math.min(60, stage.decoyPct ?? 0)) / 100;
    const [live, setLive] = useState<Live[]>([]);
    const liveRef = useRef<Live[]>([]);
    const [hits, setHits] = useState(0);
    const hitsRef = useRef(0);
    const doneRef = useRef(false);
    const clockRef = useRef(0);
    const lastSpawnRef = useRef(-Infinity);
    const nextIdRef = useRef(1);
    const { later } = useGameTimers();
    const pausedRef = useRef(!!ctx.paused);
    pausedRef.current = !!ctx.paused;
    const ctxRef = useRef(ctx);
    ctxRef.current = ctx;

    const set = (next: Live[]) => { liveRef.current = next; setLive(next); };
    const lastRef = useRef(performance.now());
    useEffect(() => {
        const id = window.setInterval(() => {
            const now = performance.now(), dt = now - lastRef.current;
            lastRef.current = now;
            if (pausedRef.current || doneRef.current) return;
            clockRef.current += dt;
            const t = clockRef.current;
            const gone = liveRef.current.filter(x => t - x.born >= showMs);
            let list = liveRef.current;
            if (gone.length) {
                list = list.filter(x => t - x.born < showMs);
                if (stage.escapeIsMistake !== false) gone.filter(x => !x.decoy).forEach(() => ctxRef.current.reportMistake());
            }
            if (list.length < atOnce && t - lastSpawnRef.current >= spawnMs) {
                lastSpawnRef.current = t;
                list = [...list, { id: nextIdRef.current++, x: 10 + Math.random() * 80, y: 15 + Math.random() * 70, decoy: Math.random() < decoyChance, born: t }];
            }
            if (list !== liveRef.current) set(list);
        }, 50);
        return () => clearInterval(id);
    }, [stage.id]);

    useEffect(() => { lastRef.current = performance.now(); }, [ctx.paused]);

    const hit = (target: Live) => {
        if (doneRef.current || pausedRef.current) return;
        set(liveRef.current.filter(x => x.id !== target.id));
        if (target.decoy) { ctx.reportMistake(); return; }
        ctx.playInteractSound();
        ctx.reportHit(null, null, { x: target.x, y: target.y });
        const n = hitsRef.current + 1; hitsRef.current = n; setHits(n);
        ctx.reportProgress?.(n / need);
        if (n >= need) { doneRef.current = true; ctx.stopClock(); set([]); later(() => ctx.reportWin(), 400); }
    };

    const size = `${Math.max(6, Math.min(30, stage.targetSizePct ?? 12))}%`;
    const imgUrl = stage.targetImageId ? ctx.assetResolver(stage.targetImageId, 'image') : null;
    const decoyUrl = stage.decoyImageId ? ctx.assetResolver(stage.decoyImageId, 'image') : null;
    return (
        <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, touchAction: 'manipulation', userSelect: 'none' }}>
            <div style={{ position: 'absolute', top: 8, left: '50%', transform: 'translateX(-50%)', padding: '3px 12px', borderRadius: 999, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 14, fontWeight: 600, pointerEvents: 'none' }}>
                {hits} / {need}
            </div>
            {live.map(x => {
                const url = x.decoy ? decoyUrl : imgUrl;
                return (
                    <button key={x.id} type="button" data-target={x.decoy ? 'decoy' : 'target'} aria-label={x.decoy ? 'decoy' : 'target'}
                        onPointerDown={e => { e.preventDefault(); hit(x); }} onKeyDown={pressedByKey(() => hit(x))}
                        style={{ position: 'absolute', left: `${x.x}%`, top: `${x.y}%`, width: size, aspectRatio: '1', transform: 'translate(-50%, -50%)', border: 'none', background: 'transparent', padding: 0, cursor: 'crosshair', fontSize: 'min(9vmin, 64px)', lineHeight: 1 }}>
                        {url ? <img src={url} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} /> : (x.decoy ? (stage.decoyEmoji || '🐥') : (stage.targetEmoji || '🎯'))}
                    </button>
                );
            })}
        </div>
    );
};

export default TargetsGameSurface;
