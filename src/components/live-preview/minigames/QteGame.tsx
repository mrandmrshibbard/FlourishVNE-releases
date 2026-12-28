import { PlayerInputContext } from '../../../features/player-controls/InputContext';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VNQteStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import UnfinishedStage from './UnfinishedStage';
import { withAlpha } from './colors';
import { randomKeyFrom } from './random';
import { pressedByKey } from './pressedByKey';


type PromptPhase = 'active' | 'gap' | 'hitFlash' | 'missFlash';

const normKey = (raw: string): string => {
    if (raw === ' ') return ' ';
    const l = (raw || '').toLowerCase().trim();
    if (l === 'space' || l === 'spacebar') return ' ';
    if (l === 'up' || l === 'arrowup') return 'arrowup';
    if (l === 'down' || l === 'arrowdown') return 'arrowdown';
    if (l === 'left' || l === 'arrowleft') return 'arrowleft';
    if (l === 'right' || l === 'arrowright') return 'arrowright';
    if (l === 'esc' || l === 'escape') return 'escape';
    if (l === 'return' || l === 'enter') return 'enter';
    return l;
};

export const keyCapLabel = (raw?: string): string => {
    switch (normKey(raw || '')) {
        case ' ': return 'SPACE';
        case 'arrowup': return '↑';
        case 'arrowdown': return '↓';
        case 'arrowleft': return '←';
        case 'arrowright': return '→';
        case 'enter': return '⏎';
        case 'escape': return 'ESC';
        default: return (raw || '?').toUpperCase();
    }
};

type HeldBy = { key: string; code: string } | { pointer: number };

export const QteGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNQteStage;
    const prompts = useMemo(() => {
        const list = [...(stage.prompts || [])];
        if (stage.randomOrder) for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
        return list.map(p => ({
            ...p,
            ...(stage.randomPositions ? { xPct: 15 + Math.random() * 70, yPct: 20 + Math.random() * 60 } : {}),
            ...(stage.randomKeys && p.kind === 'key' ? { key: randomKeyFrom(stage.randomKeys) ?? p.key } : {}),
            ...(stage.drift ? { driftAngle: Math.random() * Math.PI * 2 } : {}),
        })) as (VNQteStage['prompts'][number] & { driftAngle?: number })[];
    }, [stage.id]);
    const ringColor = stage.ringColor || '#facc15';
    const ringWarnColor = stage.ringWarnColor || '#ef4444';
    const gapMs = Math.max(0, stage.gapMs ?? 400);
    const onMiss = stage.onMiss || 'retry';
    const showPips = stage.showProgressPips !== false;
    const groupSize = Math.max(1, Math.min(4, Math.round(stage.targetsAtOnce ?? 1)));
    const groupOf = (start: number) => { const out: number[] = []; for (let n = start; n < Math.min(prompts.length, start + groupSize); n++) out.push(n); return out; };

    const [idx, setIdx] = useState(0);
    const [phase, setPhase] = useState<PromptPhase>('gap');
    const doneRef = useRef(false);
    const idxRef = useRef(0);
    const phaseRef = useRef<PromptPhase>('gap');
    phaseRef.current = phase;
    idxRef.current = idx;
    const [doneInGroup, setDoneInGroup] = useState<number[]>([]);
    const doneInGroupRef = useRef<number[]>([]);
    const [progress, setProgress] = useState<Record<number, number>>({});
    const progressRef = useRef<Record<number, number>>({});
    const holdsRef = useRef(new Map<number, { by: HeldBy; raf: number }>());

    const ringRefs = useRef<Record<number, HTMLDivElement | null>>({});
    const rafRef = useRef<number | null>(null);
    const timerRef = useRef<number | null>(null);
    const deadlineRef = useRef(0);
    const windowMsRef = useRef(1500);

    const prompt = prompts[idx];
    const pausedRef = useRef(!!ctx.paused);
    pausedRef.current = !!ctx.paused;
    const pendingRef = useRef<{ fn: () => void; due: number } | null>(null);

    const clearTimers = () => {
        if (timerRef.current != null) { clearTimeout(timerRef.current); timerRef.current = null; }
        if (rafRef.current != null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
        pendingRef.current = null;
    };

    const schedule = (fn: () => void, ms: number) => {
        if (timerRef.current != null) clearTimeout(timerRef.current);
        pendingRef.current = { fn, due: performance.now() + ms };
        timerRef.current = window.setTimeout(() => { timerRef.current = null; pendingRef.current = null; fn(); }, ms);
    };

    const armPrompt = (i: number, ms: number) => {
        deadlineRef.current = performance.now() + ms;
        const tick = () => {
            if (doneRef.current || phaseRef.current !== 'active' || idxRef.current !== i) return;
            const left = deadlineRef.current - performance.now();
            const frac = Math.max(0, left / windowMsRef.current);
            for (const n of groupOf(i)) {
                const ring = ringRefs.current[n];
                if (!ring) continue;
                ring.style.transform = `translate(-50%, -50%) scale(${1 + frac * 0.9})`;
                ring.style.opacity = String(0.35 + (1 - frac) * 0.65);
                ring.style.borderColor = frac < 0.25 ? ringWarnColor : ringColor;
            }
            if (left <= 0) { miss(i); return; }
            rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
        schedule(() => { if (!doneRef.current && phaseRef.current === 'active' && idxRef.current === i) miss(i); }, ms + 40);
    };

    const startPrompt = (i: number) => {
        if (doneRef.current) return;
        const group = groupOf(i);
        if (!group.length) return;
        const p = prompts[i];
        const windowMs = Math.max(300, ...group.map(n => prompts[n].windowMs ?? 1500));
        windowMsRef.current = windowMs;
        if (p.bgImageId !== undefined) ctx.setBackground(p.bgImageId ?? null);
        cancelHolds();
        doneInGroupRef.current = []; setDoneInGroup([]);
        progressRef.current = {}; setProgress({});
        setIdx(i); setPhase('active');
        armPrompt(i, windowMs);
    };

    const hit = (n: number) => {
        if (pausedRef.current) return;
        const i = idxRef.current;
        if (doneRef.current || phaseRef.current !== 'active' || !groupOf(i).includes(n) || doneInGroupRef.current.includes(n)) return;
        ctx.playInteractSound();
        ctx.reportHit(prompts[n]?.hitExpressionId ?? null, prompts[n]?.hitFeedback ?? null, { x: prompts[n]?.xPct ?? 50, y: prompts[n]?.yPct ?? 50 });
        const doneNow = [...doneInGroupRef.current, n];
        doneInGroupRef.current = doneNow; setDoneInGroup(doneNow);
        if (doneNow.length < groupOf(i).length) return;
        clearTimers();
        setPhase('hitFlash');
        const next = i + groupSize;
        const isLast = next >= prompts.length;
        if (isLast) ctx.stopClock();
        schedule(() => {
            if (doneRef.current) return;
            if (isLast) { doneRef.current = true; ctx.reportWin(); return; }
            setPhase('gap');
            schedule(() => startPrompt(next), gapMs);
        }, 160);
    };

    const cancelHolds = (which: (by: HeldBy) => boolean = () => true) => {
        for (const [n, h] of [...holdsRef.current]) {
            if (!which(h.by)) continue;
            cancelAnimationFrame(h.raf);
            holdsRef.current.delete(n);
            if (!doneInGroupRef.current.includes(n)) { progressRef.current = { ...progressRef.current, [n]: 0 }; setProgress(progressRef.current); }
        }
    };
    const startHold = (n: number, by: HeldBy) => {
        if (holdsRef.current.has(n)) return;
        const need = Math.max(200, prompts[n].holdMs ?? 1000), start = performance.now();
        const h = { by, raf: 0 };
        holdsRef.current.set(n, h);
        const step = () => {
            if (holdsRef.current.get(n) !== h) return;
            const frac = Math.min(1, (performance.now() - start) / need);
            progressRef.current = { ...progressRef.current, [n]: frac }; setProgress(progressRef.current);
            if (frac >= 1) { holdsRef.current.delete(n); hit(n); return; }
            h.raf = requestAnimationFrame(step);
        };
        h.raf = requestAnimationFrame(step);
    };
    const act = (n: number, by: HeldBy) => {
        if (pausedRef.current || doneRef.current || phaseRef.current !== 'active') return;
        if (!groupOf(idxRef.current).includes(n) || doneInGroupRef.current.includes(n)) return;
        const p = prompts[n];
        if (p.action === 'mash') {
            const need = Math.max(2, Math.round(p.mashCount ?? 5));
            const count = (progressRef.current[n] ?? 0) + 1;
            progressRef.current = { ...progressRef.current, [n]: count }; setProgress(progressRef.current);
            if (count >= need) hit(n); else ctx.playInteractSound();
            return;
        }
        if (p.action === 'hold') { startHold(n, by); return; }
        hit(n);
    };
    const actRef = useRef(act);
    actRef.current = act;
    const cancelHoldsRef = useRef(cancelHolds);
    cancelHoldsRef.current = cancelHolds;
    useEffect(() => {
        const release = () => cancelHoldsRef.current();
        const pointerUp = (e: PointerEvent) => cancelHoldsRef.current(by => 'pointer' in by && by.pointer === e.pointerId);
        const keyUp = (e: KeyboardEvent) => cancelHoldsRef.current(by => 'key' in by && (by.key === normKey(e.key) || (!!e.code && by.code === e.code)));
        window.addEventListener('pointerup', pointerUp); window.addEventListener('pointercancel', pointerUp);
        window.addEventListener('keyup', keyUp, true); window.addEventListener('blur', release);
        return () => {
            window.removeEventListener('pointerup', pointerUp); window.removeEventListener('pointercancel', pointerUp);
            window.removeEventListener('keyup', keyUp, true); window.removeEventListener('blur', release);
        };
    }, []);

    const miss = (i: number) => {
        if (pausedRef.current) return;
        if (doneRef.current || phaseRef.current !== 'active' || idxRef.current !== i) return;
        clearTimers();
        cancelHolds();
        const m = groupOf(i).find(n => !doneInGroupRef.current.includes(n)) ?? i;
        ctx.reportMistake(prompts[m]?.missExpressionId ?? null, prompts[m]?.missFeedback ?? null, { x: prompts[m]?.xPct ?? 50, y: prompts[m]?.yPct ?? 50 });
        setPhase('missFlash');
        if (onMiss === 'fail') {
            doneRef.current = true;
            schedule(() => ctx.reportFail(), 350);
            return;
        }
        const restartIdx = onMiss === 'retryPrompt' ? i : 0;
        schedule(() => { if (!doneRef.current) { setPhase('gap'); schedule(() => startPrompt(restartIdx), Math.max(350, gapMs)); } }, 420);
    };

    useEffect(() => {
        if (!prompts.length) return;
        doneRef.current = false;
        schedule(() => startPrompt(0), 350);
        return () => { doneRef.current = true; clearTimers(); };
    }, [stage.id]);

    const frozenRef = useRef<{ prompt: number; left: number } | { fn: () => void; left: number } | null>(null);
    useEffect(() => {
        if (ctx.paused) {
            if (frozenRef.current || doneRef.current) return;
            cancelHolds();
            const now = performance.now();
            if (phaseRef.current === 'active') frozenRef.current = { prompt: idxRef.current, left: Math.max(0, deadlineRef.current - now) };
            else if (pendingRef.current) frozenRef.current = { fn: pendingRef.current.fn, left: Math.max(0, pendingRef.current.due - now) };
            clearTimers();
            return;
        }
        const f = frozenRef.current;
        frozenRef.current = null;
        if (!f || doneRef.current) return;
        if ('prompt' in f) armPrompt(f.prompt, f.left);
        else schedule(f.fn, f.left);
    }, [ctx.paused]);

    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (doneRef.current || phaseRef.current !== 'active') return;
            const got = normKey(e.key);
            const n = groupOf(idxRef.current).find(x => !doneInGroupRef.current.includes(x) && prompts[x].kind === 'key' && normKey(prompts[x].key || ' ') === got);
            if (n == null) return;
            e.preventDefault(); e.stopPropagation();
            actRef.current(n, { key: got, code: e.code });
        };
        return playerInput?.register('qte', handler);
    }, [stage.id]);

    const holderRefs = useRef<Record<number, HTMLDivElement | null>>({});
    const driftAnimsRef = useRef<Animation[]>([]);
    useEffect(() => {
        if (!stage.drift || phase !== 'active') return;
        const dist = Math.max(40, (hostRef.current ? Math.min(hostRef.current.clientWidth, hostRef.current.clientHeight) : 300) * 0.22);
        const anims: Animation[] = [];
        for (const n of groupOf(idx)) {
            const el = holderRefs.current[n];
            const angle = prompts[n]?.driftAngle ?? 0;
            if (!el || typeof el.animate !== 'function') continue;
            anims.push(el.animate([{ transform: 'translate(0px, 0px)' }, { transform: `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px)` }], { duration: windowMsRef.current, easing: 'linear', fill: 'forwards' }));
        }
        driftAnimsRef.current = anims;
        return () => { anims.forEach(a => a.cancel()); driftAnimsRef.current = []; };
    }, [phase, idx, stage.drift]);
    useEffect(() => { driftAnimsRef.current.forEach(a => (ctx.paused ? a.pause() : a.play())); }, [ctx.paused]);

    const hostRef = useRef<HTMLDivElement>(null);
    const [hostMin, setHostMin] = useState(0);
    useEffect(() => {
        const el = hostRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const measure = () => setHostMin(Math.min(el.clientWidth, el.clientHeight));
        const obs = new ResizeObserver(measure);
        obs.observe(el);
        measure();
        return () => obs.disconnect();
    }, [prompts.length > 0]);

    if (!prompts.length) {
        return (
            <UnfinishedStage ctx={ctx} glyph="⚡" issue="noPrompts" />
        );
    }
    const sizeScale = Math.max(0.5, Math.min(2, (stage.targetSizePct ?? 100) / 100));
    const lo = sizeScale >= 1 ? 44 : Math.max(32, 44 * sizeScale);
    const targetPx = hostMin ? Math.round(Math.max(lo, Math.min(150 * sizeScale, hostMin * 0.16 * sizeScale))) : Math.round(88 * sizeScale);
    const ringPx = Math.round(targetPx * (108 / 88));
    const shape = stage.targetShape || 'circle';
    const radiusFor = (px: number) => shape === 'circle' ? '50%' : shape === 'rounded' ? Math.round(px * 0.24) : Math.round(px * 0.06);
    const edgeColor = stage.targetEdgeColor || 'rgba(255,255,255,0.9)';
    const k = targetPx / 88;

    const ui = ctx.project.ui as any;
    const showTarget = phase === 'active' || phase === 'hitFlash' || phase === 'missFlash';
    const effMissFb = prompt?.missFeedback ?? stage.missFeedback;
    const customMissShown = !!effMissFb && effMissFb.enabled !== false && !!(effMissFb.text || effMissFb.imageId);
    const builtInCue = !customMissShown && !ctx.game.playOnScene && !stage.hideMissCue;

    return (
        <div ref={hostRef} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, touchAction: 'none', userSelect: 'none' }}>
            <style>{'@keyframes mgQtePop{0%{transform:translate(-50%,-50%) scale(0.5);opacity:0}100%{transform:translate(-50%,-50%) scale(1);opacity:1}}'}</style>

            {showTarget && groupOf(idx).map(n => {
                const p = prompts[n];
                const imgUrl = p.imageId ? ctx.assetResolver(p.imageId, 'image') : null;
                const isKey = p.kind === 'key';
                const keyLabel = isKey ? keyCapLabel(p.key) : '';
                const isDone = phase === 'hitFlash' || doneInGroup.includes(n);
                const edge = isDone ? '#34d399' : phase === 'missFlash' ? '#ef4444' : edgeColor;
                const prog = progress[n] ?? 0;
                const mashNeed = Math.max(2, Math.round(p.mashCount ?? 5));
                const doLine = p.action === 'hold' ? (ui.miniGameHoldText || 'Hold!')
                    : p.action === 'mash' ? `${ui.miniGameMashText || 'Tap fast!'} ${Math.min(mashNeed, prog)}/${mashNeed}`
                    : isKey ? (p.label || ui.miniGameQtePrompt || 'Press the key!') : null;
                return (
                    <div key={p.id} ref={el => { holderRefs.current[n] = el; }} style={{ position: 'absolute', left: `${p.xPct ?? 50}%`, top: `${p.yPct ?? 50}%`, width: 0, height: 0 }}>
                        {phase === 'active' && !isDone && (
                            <div ref={el => { ringRefs.current[n] = el; }} style={{
                                position: 'absolute', left: 0, top: 0, width: ringPx, height: ringPx, borderRadius: radiusFor(ringPx),
                                border: `4px solid ${ringColor}`, transform: 'translate(-50%, -50%) scale(1.9)', opacity: 0.35,
                                pointerEvents: 'none', boxShadow: `0 0 14px ${withAlpha(ringColor, 0.35)}`,
                            }} />
                        )}
                        <button
                            data-vn-pad-now={phase === 'active' && !isDone && !(isKey && normKey(p.key || ' ').startsWith('arrow')) ? '' : undefined}
                            onPointerDown={e => { e.preventDefault(); if (!isKey || e.pointerType === 'touch' || e.pointerType === 'pen') act(n, { pointer: e.pointerId }); }}
                            onKeyDown={pressedByKey(e => { const key = normKey(e.key); if (!isKey || normKey(p.key || ' ') === key) act(n, { key, code: e.code }); })}
                            aria-label={isKey ? keyLabel : (p.label || undefined)}
                            style={{
                                position: 'absolute', left: 0, top: 0, transform: 'translate(-50%, -50%)',
                                width: targetPx, height: targetPx, borderRadius: radiusFor(targetPx), cursor: isKey ? 'default' : 'pointer',
                                border: `4px solid ${edge}`,
                                background: stage.targetColor || (imgUrl ? 'rgba(0,0,0,0.35)' : 'rgba(15,23,42,0.85)'),
                                display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
                                color: stage.targetEdgeColor || '#fff', animation: 'mgQtePop 0.18s ease-out',
                                boxShadow: isDone ? '0 0 22px rgba(52,211,153,0.8)' : phase === 'missFlash' ? '0 0 22px rgba(239,68,68,0.8)' : '0 2px 12px rgba(0,0,0,0.6)',
                                touchAction: 'none',
                            }}>
                            {p.action === 'hold' && prog > 0 && (
                                <span data-qte-hold style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${Math.round(prog * 100)}%`, background: withAlpha(ringColor, 0.45), pointerEvents: 'none' }} />
                            )}
                            {imgUrl
                                ? <img src={imgUrl} alt="" draggable={false} style={{ position: 'relative', width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />
                                : isKey
                                    ? <span style={{ position: 'relative', fontSize: Math.round((keyLabel.length > 2 ? 15 : 26) * k), fontWeight: 800, letterSpacing: 1 }}>{keyLabel}</span>
                                    : <span style={{ position: 'relative', fontSize: Math.round((p.label && p.label.length > 3 ? 14 : 22) * k), fontWeight: 800, padding: '0 6px', textAlign: 'center', lineHeight: 1.15 }}>{p.label || '👆'}</span>}
                        </button>
                        {doLine && phase === 'active' && !isDone && (
                            <div style={{ position: 'absolute', left: 0, top: targetPx / 2 + 12, transform: 'translateX(-50%)', whiteSpace: 'nowrap', color: 'rgba(255,255,255,0.75)', fontSize: Math.max(11, Math.round(12 * k)), textShadow: '0 1px 3px rgba(0,0,0,0.8)', pointerEvents: 'none' }}>
                                {doLine}
                            </div>
                        )}
                        {n === idx && phase === 'missFlash' && onMiss !== 'fail' && builtInCue && (
                            <div style={{ position: 'absolute', left: 0, top: -(ringPx / 2 + 14), transform: 'translate(-50%, -100%)', whiteSpace: 'nowrap', color: '#fca5a5', fontSize: Math.max(12, Math.round(15 * k)), fontWeight: 700, textShadow: '0 1px 4px rgba(0,0,0,0.8)', pointerEvents: 'none' }}>
                                ↺ {onMiss === 'retryPrompt' ? (ui.miniGameRetryText || 'Try again!') : (ui.miniGameRestartText || 'From the top!')}
                            </div>
                        )}
                    </div>
                );
            })}

            {showPips && prompts.length > 1 && (
                <div style={{ position: 'absolute', left: '50%', bottom: 8, transform: 'translateX(-50%)', display: 'flex', gap: 7, pointerEvents: 'none' }}>
                    {prompts.map((p, i) => {
                        const inGroup = i >= idx && i < idx + groupSize;
                        const done = i < idx || (inGroup && (doneInGroup.includes(i) || (phase === 'hitFlash' && idx + groupSize >= prompts.length)));
                        const current = inGroup && phase !== 'gap' && !done;
                        return (
                            <span key={p.id} style={{
                                width: 10, height: 10, borderRadius: '50%',
                                background: done ? '#34d399' : current ? '#facc15' : 'rgba(255,255,255,0.25)',
                                boxShadow: current ? '0 0 8px rgba(250,204,21,0.7)' : undefined,
                                transition: 'background 0.2s',
                            }} />
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default QteGameSurface;
