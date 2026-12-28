import React, { useEffect, useRef, useState } from 'react';
import { VNLockpickStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { capturePointer } from '../../../utils/capturePointer';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';
import HintButton from './HintButton';
import FitToHost from './FitToHost';
import { pressedByKey } from './pressedByKey';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const LockpickGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNLockpickStage;
    const sweet = clamp(stage.sweetSpotDeg ?? 18, 4, 60);
    const near = clamp(stage.nearDeg ?? 40, 5, 120);
    const breakSec = clamp(stage.breakSec ?? 1.2, 0.3, 6);
    const locksNeeded = Math.max(1, Math.round(stage.locksNeeded ?? 1));
    const turnSpeed = clamp(stage.turnSpeed ?? 120, 30, 400);
    const newSpot = () => -80 + Math.random() * 160;

    const [pick, setPick] = useState(0);
    const [turn, setTurn] = useState(0);
    const [strain, setStrain] = useState(0);
    const [opened, setOpened] = useState(0);
    const [flash, setFlash] = useState<'open' | 'broke' | null>(null);
    const [hint, setHint] = useState(false);
    const st = useRef({ pick: 0, turn: 0, strain: 0, spot: newSpot(), left: false, right: false, turning: false, turnPointer: -1, busy: false, done: false, opened: 0, lastClick: 0 });
    const pausedRef = useRef(!!ctx.paused);
    pausedRef.current = !!ctx.paused;
    const ctxRef = useRef(ctx);
    ctxRef.current = ctx;
    const timers = useRef<number[]>([]);
    const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
    useEffect(() => () => { timers.current.forEach(id => clearTimeout(id)); }, []);

    const reach = (p: number) => {
        const d = Math.abs(p - st.current.spot);
        if (d <= sweet / 2) return 90;
        return 90 * clamp(1 - (d - sweet / 2) / near, 0, 0.85);
    };

    useEffect(() => {
        let raf = 0, last = performance.now();
        const tick = () => {
            const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const s = st.current;
            if (!pausedRef.current && !s.done && !s.busy) {
                if (!s.turning) {
                    if (s.left) s.pick = clamp(s.pick - 90 * dt, -90, 90);
                    if (s.right) s.pick = clamp(s.pick + 90 * dt, -90, 90);
                }
                const max = reach(s.pick);
                if (s.turning) {
                    s.turn = Math.min(max, s.turn + turnSpeed * dt);
                    if (max >= 90 && s.turn >= 89.5) {
                        s.busy = true; s.turn = 90; s.opened += 1;
                        setOpened(s.opened); setFlash('open');
                        ctxRef.current.reportHit();
                        ctxRef.current.reportProgress?.(s.opened / locksNeeded);
                        ctxRef.current.playSound(stage.openSfxId ?? null);
                        if (s.opened >= locksNeeded) { s.done = true; ctxRef.current.stopClock(); later(() => ctxRef.current.reportWin(), 700); }
                        else later(() => { s.turn = 0; s.strain = 0; s.spot = newSpot(); s.busy = false; setFlash(null); }, 900);
                    } else if (s.turn >= max - 0.5) {
                        s.strain = Math.min(1, s.strain + dt / breakSec);
                        if (now - s.lastClick > 220) { s.lastClick = now; ctxRef.current.playSound(stage.strainSfxId ?? null); }
                        if (s.strain >= 1) {
                            s.busy = true; setFlash('broke');
                            ctxRef.current.reportMistake();
                            ctxRef.current.playSound(stage.breakSfxId ?? null);
                            later(() => { s.turn = 0; s.strain = 0; s.turning = false; s.busy = false; setFlash(null); }, 700);
                        }
                    }
                } else {
                    s.turn = Math.max(0, s.turn - turnSpeed * 1.5 * dt);
                    s.strain = Math.max(0, s.strain - dt);
                }
            }
            setPick(s.pick); setTurn(s.turn); setStrain(s.strain);
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [stage.id]);

    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const set = (key: string, on: boolean) => {
            const s = st.current, k = key.toLowerCase();
            if (k === 'arrowleft' || k === 'a') { s.left = on; return true; }
            if (k === 'arrowright' || k === 'd') { s.right = on; return true; }
            if (k === ' ' || k === 'arrowup' || k === 'w') { s.turning = on && !s.busy; return true; }
            return false;
        };
        const down = (e: KeyboardEvent) => { if (set(e.key, true)) { e.preventDefault(); e.stopPropagation(); } };
        const up = (e: KeyboardEvent) => { if (!set(e.key, false) && e.key === 'Enter') st.current.turning = false; };
        const off = playerInput?.register('qte', down);
        window.addEventListener('keyup', up, true);
        const stopTurn = (e: PointerEvent) => { if (e.pointerId === st.current.turnPointer) { st.current.turning = false; st.current.turnPointer = -1; } };
        window.addEventListener('pointerup', stopTurn); window.addEventListener('pointercancel', stopTurn);
        const blur = () => { Object.assign(st.current, { left: false, right: false, turning: false, turnPointer: -1 }); };
        window.addEventListener('blur', blur);
        return () => { off?.(); window.removeEventListener('keyup', up, true); window.removeEventListener('pointerup', stopTurn); window.removeEventListener('pointercancel', stopTurn); window.removeEventListener('blur', blur); };
    }, [stage.id]);

    const lockRef = useRef<HTMLDivElement>(null);
    const aimAt = (e: React.PointerEvent) => {
        const s = st.current;
        if (!lockRef.current || s.turning || s.busy) return;
        const r = lockRef.current.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        s.pick = clamp((Math.atan2(dx, -dy) * 180) / Math.PI, -90, 90);
    };

    const plate = stage.plateColor || '#64748b';
    const core = stage.coreColor || '#cbd5e1';
    const pickColor = stage.pickColor || '#e2e8f0';
    const plateUrl = stage.plateImageId ? ctx.assetResolver(stage.plateImageId, 'image') : null;
    const pickUrl = stage.pickImageId ? ctx.assetResolver(stage.pickImageId, 'image') : null;
    const shake = strain > 0.05 && !flash ? `translateX(${Math.sin(performance.now() / 18) * strain * 3}px)` : undefined;
    return (
        <>
        <FitToHost gap={16} style={{ userSelect: 'none', touchAction: 'none' }}>
            {locksNeeded > 1 && (
                <div style={{ display: 'flex', gap: 8 }}>{Array.from({ length: locksNeeded }, (_, i) => <span key={i} style={{ width: 12, height: 12, borderRadius: '50%', background: i < opened ? '#34d399' : 'rgba(255,255,255,0.25)' }} />)}</div>
            )}
            <div ref={lockRef} data-lock style={{ position: 'relative', width: 320, height: 320, flexShrink: 0, transform: shake, cursor: 'grab' }}
                onPointerDown={e => { capturePointer(e.target as HTMLElement, e.pointerId); aimAt(e); }}
                onPointerMove={e => { if (e.buttons) aimAt(e); }}>
                <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: plateUrl ? `center / cover no-repeat url("${plateUrl}")` : `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.35), rgba(0,0,0,0.25) 70%), ${plate}`, border: `6px solid ${flash === 'open' ? '#34d399' : flash === 'broke' ? '#ef4444' : 'rgba(0,0,0,0.35)'}`, boxShadow: '0 10px 30px rgba(0,0,0,0.5)', boxSizing: 'border-box' }} />
                <div data-lock-core={Math.round(turn)} style={{ position: 'absolute', left: '30%', top: '30%', width: '40%', height: '40%', borderRadius: '50%', background: `radial-gradient(circle at 40% 35%, rgba(255,255,255,0.5), rgba(0,0,0,0.2) 75%), ${core}`, boxShadow: 'inset 0 0 0 4px rgba(0,0,0,0.35)', transform: `rotate(${turn}deg)` }}>
                    <div style={{ position: 'absolute', left: '44%', top: '22%', width: '12%', height: '56%', borderRadius: 6, background: 'rgba(0,0,0,0.75)' }} />
                </div>
                {hint && <div data-lock-hint style={{ position: 'absolute', left: '50%', top: '50%', width: 6, height: '50%', marginLeft: -3, transformOrigin: '50% 0%', transform: `rotate(${180 + st.current.spot}deg)`, background: 'linear-gradient(to bottom, transparent 40%, rgba(250,204,21,0.9))', borderRadius: 3, pointerEvents: 'none' }} />}
                <div data-lock-pick={Math.round(pick)} style={{ position: 'absolute', left: '50%', bottom: '50%', width: pickUrl ? 28 : 7, height: '52%', marginLeft: pickUrl ? -14 : -3.5, transformOrigin: '50% 100%', transform: `rotate(${pick}deg)`, pointerEvents: 'none' }}>
                    {pickUrl
                        ? <img src={pickUrl} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                        : <>
                            <div style={{ position: 'absolute', inset: 0, borderRadius: 4, background: pickColor, boxShadow: '0 2px 6px rgba(0,0,0,0.5)' }} />
                            <div style={{ position: 'absolute', top: -6, left: -5, width: 17, height: 9, borderRadius: 4, background: pickColor }} />
                        </>}
                </div>
            </div>
            <button type="button" data-lock-turn
                onPointerDown={e => { e.preventDefault(); if (!st.current.busy) { st.current.turning = true; st.current.turnPointer = e.pointerId; } }}
                onKeyDown={pressedByKey(() => { if (!st.current.busy && !pausedRef.current) st.current.turning = true; })}
                style={{ minWidth: 120, padding: '12px 22px', borderRadius: 12, border: '2px solid rgba(255,255,255,0.6)', background: 'rgba(15,23,42,0.85)', color: '#fff', fontSize: 18, fontWeight: 700, cursor: 'pointer', touchAction: 'none' }}>
                ↻ {stage.turnLabel || 'Turn'}
            </button>
        </FitToHost>
        {!!stage.hintButton && <HintButton stage={stage} onHint={() => { setHint(true); later(() => setHint(false), 1200); }} />}
        </>
    );
};

export default LockpickGameSurface;
