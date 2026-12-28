import React, { useEffect, useRef, useState } from 'react';
import { VNMeterStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';
import { withAlpha } from './colors';
import { pressedByKey } from './pressedByKey';

export const MeterGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNMeterStage;
    const need = Math.max(1, Math.round(stage.hitsNeeded ?? 3));
    const baseZone = Math.max(3, Math.min(80, stage.zonePct ?? 20));
    const randomStart = (w: number) => Math.random() * (100 - w);

    const [hits, setHits] = useState(0);
    const hitsRef = useRef(0);
    const [zone, setZone] = useState(() => ({ start: stage.moveZone === false ? (100 - baseZone) / 2 : randomStart(baseZone), width: baseZone }));
    const zoneRef = useRef(zone);
    zoneRef.current = zone;
    const [flash, setFlash] = useState<'hit' | 'miss' | null>(null);
    const flashRef = useRef<'hit' | 'miss' | null>(null);
    flashRef.current = flash;
    const doneRef = useRef(false);
    const pausedRef = useRef(!!ctx.paused);
    pausedRef.current = !!ctx.paused;

    const sweepRef = useRef(Math.max(300, (stage.sweepSec ?? 1.4) * 1000));
    const clockRef = useRef({ start: performance.now(), frozenAt: null as number | null });
    const posRef = useRef(0);
    const needleRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let raf = 0;
        const tick = () => {
            const c = clockRef.current;
            if (c.frozenAt == null) {
                const phase = ((performance.now() - c.start) / sweepRef.current) % 2;
                posRef.current = (phase <= 1 ? phase : 2 - phase) * 100;
                if (needleRef.current) needleRef.current.style.left = `${posRef.current}%`;
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, []);
    useEffect(() => {
        const c = clockRef.current;
        if (ctx.paused && c.frozenAt == null) c.frozenAt = performance.now();
        else if (!ctx.paused && c.frozenAt != null) { c.start += performance.now() - c.frozenAt; c.frozenAt = null; }
    }, [ctx.paused]);

    const timersRef = useRef<number[]>([]);
    const later = (fn: () => void, ms: number) => { timersRef.current.push(window.setTimeout(fn, ms)); };
    useEffect(() => () => { timersRef.current.forEach(id => clearTimeout(id)); }, []);

    const stop = () => {
        if (doneRef.current || pausedRef.current || flashRef.current) return;
        const pos = posRef.current, z = zoneRef.current;
        if (pos >= z.start && pos <= z.start + z.width) {
            ctx.playInteractSound();
            ctx.reportHit();
            const n = hitsRef.current + 1;
            hitsRef.current = n; setHits(n);
            ctx.reportProgress?.(n / need);
            setFlash('hit');
            if (n >= need) { doneRef.current = true; ctx.stopClock(); later(() => ctx.reportWin(), 450); return; }
            later(() => {
                setFlash(null);
                const width = Math.max(3, z.width * (1 - Math.max(0, Math.min(50, stage.shrinkPct ?? 0)) / 100));
                setZone({ start: stage.moveZone === false ? z.start + (z.width - width) / 2 : randomStart(width), width });
                const speedUp = Math.max(0, Math.min(50, stage.speedUpPct ?? 0)) / 100;
                if (speedUp > 0) {
                    const c = clockRef.current, now = performance.now();
                    const phase = ((now - c.start) / sweepRef.current) % 2;
                    sweepRef.current = Math.max(250, sweepRef.current * (1 - speedUp));
                    c.start = now - phase * sweepRef.current;
                }
            }, 380);
        } else {
            ctx.reportMistake();
            setFlash('miss');
            if (stage.missResets) { hitsRef.current = 0; setHits(0); ctx.reportProgress?.(0); }
            later(() => setFlash(null), 380);
        }
    };
    const stopRef = useRef(stop);
    stopRef.current = stop;

    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.key !== ' ' && e.key !== 'Enter') return;
            e.preventDefault(); e.stopPropagation();
            stopRef.current();
        };
        return playerInput?.register('qte', handler);
    }, [stage.id]);

    const zoneColor = stage.zoneColor || '#34d399';
    const edge = flash === 'miss' ? '#ef4444' : flash === 'hit' ? zoneColor : 'rgba(255,255,255,0.6)';
    return (
        <div onPointerDown={e => { if ((e.target as HTMLElement).closest('[data-mg-stop]')) return; stop(); }}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, touchAction: 'manipulation', userSelect: 'none', cursor: 'pointer' }}>
            <div style={{ display: 'flex', gap: 8, pointerEvents: 'none' }}>
                {Array.from({ length: need }, (_, i) => (
                    <span key={i} data-meter-pip={i < hits ? 'done' : 'open'} style={{ width: 12, height: 12, borderRadius: '50%', background: i < hits ? zoneColor : 'rgba(255,255,255,0.25)', transition: 'background 0.2s' }} />
                ))}
            </div>
            <div data-meter-bar style={{ position: 'relative', width: '80%', maxWidth: 720, height: 36, borderRadius: 10, background: stage.barColor || 'rgba(15,23,42,0.85)', border: `3px solid ${edge}`, boxShadow: '0 2px 12px rgba(0,0,0,0.5)', transition: 'border-color 0.15s', pointerEvents: 'none' }}>
                <div data-meter-zone style={{ position: 'absolute', top: 0, bottom: 0, left: `${zone.start}%`, width: `${zone.width}%`, background: withAlpha(zoneColor, 0.75), borderRadius: 4, transition: 'left 0.25s ease, width 0.25s ease' }} />
                <div ref={needleRef} style={{ position: 'absolute', top: -6, bottom: -6, left: '0%', width: 5, marginLeft: -2.5, borderRadius: 3, background: stage.needleColor || '#facc15', boxShadow: '0 0 8px rgba(0,0,0,0.6)' }} />
            </div>
            <button type="button" data-mg-stop aria-label="Stop" onPointerDown={e => { e.preventDefault(); e.stopPropagation(); stop(); }} onKeyDown={pressedByKey(stop)}
                style={{ width: 72, height: 72, borderRadius: '50%', border: '4px solid rgba(255,255,255,0.9)', background: 'rgba(15,23,42,0.85)', color: '#fff', fontSize: 28, cursor: 'pointer', touchAction: 'manipulation' }}>
                {stage.icon || '⏹'}
            </button>
        </div>
    );
};

export default MeterGameSurface;
