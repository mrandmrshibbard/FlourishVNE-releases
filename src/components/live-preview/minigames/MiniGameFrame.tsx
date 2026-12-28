import { PlayerInputContext, attachPlayerInput, usePlayerKey } from '../../../features/player-controls/InputContext';
import { dropButtonFocus } from '../../../features/player-controls/buttonFocus';
import { PlayerInputDispatcher, reservedKey } from '../../../features/player-controls/inputDispatcher';
import AspectRatioBox from '../../ui/AspectRatioBox';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNMiniGameConfig, VNMiniGameMessage } from '../../../types/miniGames';
import { MiniGameRenderCtx, FeedbackPos } from './types';
import { MiniGameStandsStill, useGameTimers, usePageHidden } from './gameTimers';
import { VNUIAction } from '../../../types/shared';
import { evaluateConditions } from '../systems/conditionEvaluator';
import { difficultyFromValue, hasDifficulty, stageAtLevel } from '../../../utils/miniGameDifficulty';
import { resolveMiniGameDef } from './registry';
import { interpolateVariables } from '../../../utils/variableInterpolation';
import { resolveFieldUrl } from '../../../utils/assetStore';
import { cssFontFamily } from '../../../utils/styleUtils';

function characterExpressionUrls(project: VNProject, characterId: VNID, expressionId: VNID | null): string[] {
    const ch: any = (project.characters as any)?.[characterId];
    if (!ch) return [];
    const urls: string[] = [];
    if (ch.baseImageUrl) urls.push(resolveFieldUrl(project.id, ch.baseImageUrl) || ch.baseImageUrl);
    const expr = expressionId ? ch.expressions?.[expressionId] : Object.values(ch.expressions || {})[0];
    const cfg = (expr as any)?.layerConfiguration;
    if (cfg) {
        for (const layerId of Object.keys(cfg)) {
            const assetId = cfg[layerId];
            if (!assetId) continue;
            const asset = ch.layers?.[layerId]?.assets?.[assetId];
            if (asset?.imageUrl) urls.push(resolveFieldUrl(project.id, asset.imageUrl) || asset.imageUrl);
        }
    }
    return urls;
}

const MessageBody: React.FC<{
    cfg: VNMiniGameMessage;
    variables: Record<VNID, string | number | boolean>;
    project: VNProject;
    assetResolver: (id: VNID | null, type: 'audio' | 'video' | 'image') => string | null;
    scale?: number;
}> = ({ cfg, variables, project, assetResolver, scale = 1 }) => {
    const imgUrl = cfg.imageId ? assetResolver(cfg.imageId, 'image') : null;
    return (
        <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 * scale,
            maxWidth: '80%', padding: cfg.panelColor ? `${18 * scale}px ${32 * scale}px` : 0, borderRadius: 16 * scale,
            background: cfg.panelColor || 'transparent',
        }}>
            {imgUrl && <img src={imgUrl} alt="" draggable={false} style={{ maxWidth: `${40 * scale}vmin`, maxHeight: `${30 * scale}vmin`, objectFit: 'contain', pointerEvents: 'none' }} />}
            {cfg.text && (
                <div style={{
                    fontSize: (cfg.fontSize ?? 48) * scale,
                    fontFamily: cssFontFamily(cfg.fontFamily) || undefined,
                    color: cfg.color || '#ffffff',
                    fontWeight: cfg.bold === false ? 'normal' : 'bold',
                    fontStyle: cfg.italic ? 'italic' : 'normal',
                    textAlign: 'center', whiteSpace: 'pre-wrap',
                    textShadow: '0 2px 10px rgba(0,0,0,0.7)',
                }}>{interpolateVariables(cfg.text, variables, project)}</div>
            )}
        </div>
    );
};


type Phase = 'intro' | 'play' | 'cleared' | 'stageWon' | 'cutscene' | 'won' | 'failed';

const ACTIONS_MS = 30;

export interface MiniGameScore { hits: number; misses: number; accuracy: number; stagesCleared?: number; timeLeftSec?: number }

const lossesThisSession = new Map<string, number>();

const MiniGameFrame: React.FC<{
    game: VNMiniGameConfig;
    project: VNProject;
    variables: Record<VNID, string | number | boolean>;
    assetResolver: (id: VNID | null, type: 'audio' | 'video' | 'image') => string | null;
    playSound: (id: VNID | null) => void;
    onResolve: (kind: 'win' | 'skip' | 'fail', slotColors?: Record<string, string>, score?: MiniGameScore) => void;
    onActions?: (actions: VNUIAction[]) => void;
    assist?: 'easy' | 'skip' | 'both';
    paused?: boolean;
    isEditorPreview?: boolean;
    inEditor?: boolean;
}> = ({ game, project, variables, assetResolver, playSound: hostPlaySound, onResolve, onActions, assist: playerChoice, paused, isEditorPreview, inEditor }) => {
    const hostRef = useRef({ playSound: hostPlaySound, onResolve, onActions });
    hostRef.current = { playSound: hostPlaySound, onResolve, onActions };
    const playSound = (id: VNID | null) => hostRef.current.playSound(id);
    const hidden = usePageHidden();
    const frozen = !!paused || hidden;
    const frozenRef = useRef(frozen);
    frozenRef.current = frozen;
    const { later, drop } = useGameTimers(frozen);
    const assist = game.playerAssist ? playerChoice : undefined;
    const startVarsRef = useRef(variables);
    const varNumber = (id?: VNID | null): number | null => {
        if (!id) return null;
        const raw = startVarsRef.current[id];
        const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
        return Number.isFinite(n) ? n : null;
    };
    const easy = assist === 'easy' || assist === 'both';
    const level = easy ? 'easy' : game.difficultyVariableId ? difficultyFromValue(startVarsRef.current[game.difficultyVariableId]) : null;
    const stages = useMemo(() => (game.stages || []).map(st => (level && hasDifficulty(st) ? stageAtLevel(st, level) : st)), [game.stages, level]);
    const gameTimeSec = varNumber(game.timeLimitVariableId) ?? game.timeLimitSec ?? 0;
    const typedTries = Math.max(0, Math.round(varNumber(game.mistakeLimitVariableId) ?? game.mistakeLimit ?? 0));
    const mistakeLimit = typedTries > 0 && easy ? typedTries + 2 : typedTries;
    const [losses, setLosses] = useState(() => lossesThisSession.get(game.id) ?? 0);
    const skipOffered = !!game.skippable || assist === 'skip' || assist === 'both' || ((game.offerSkipAfterFails ?? 0) > 0 && losses >= (game.offerSkipAfterFails as number));
    const variablesRef = useRef(variables);
    variablesRef.current = variables;
    const playableFrom = (from: number): number => {
        for (let i = Math.max(0, from); i < stages.length; i++) {
            if (evaluateConditions(stages[i].conditions, variablesRef.current, project.variables as any)) return i;
        }
        return -1;
    };
    const firstPlayableRef = useRef<number | null>(null);
    if (firstPlayableRef.current === null) firstPlayableRef.current = playableFrom(0);
    const [stageIndex, setStageIndex] = useState(() => Math.max(0, firstPlayableRef.current ?? 0));
    const stagesClearedRef = useRef(0);
    const actionsUntilRef = useRef<number | null>(0);
    const runActions = (acts?: VNUIAction[] | null) => {
        if (!acts?.length || !hostRef.current.onActions) return;
        actionsUntilRef.current = null;
        hostRef.current.onActions(acts);
        queueMicrotask(() => { actionsUntilRef.current = performance.now() + ACTIONS_MS; });
    };
    const [attempt, setAttempt] = useState(0);
    const [phase, setPhase] = useState<Phase>(game.introText ? 'intro' : 'play');
    const [progress, setProgress] = useState(0);
    const [remainingMs, setRemainingMs] = useState<number | null>(null);
    const [mistakes, setMistakes] = useState(0);
    const mistakesRef = useRef(0);
    const failCauseRef = useRef<'time' | 'mistakes'>('time');
    const resolvedRef = useRef(false);
    const deadlineRef = useRef<number | null>(null);
    const leftMsRef = useRef<number | null>(null);
    const clockForRef = useRef<string | null>(null);
    const clockLimitRef = useRef(0);
    const stageClearedRef = useRef(false);
    const rafRef = useRef<number | null>(null);
    const [reaction, setReaction] = useState<'idle' | 'hit' | 'miss' | 'win' | 'fail'>('idle');
    const reactionOverrideRef = useRef<VNID | null>(null);
    const reactionTimerRef = useRef<number | null>(null);
    const hitsRef = useRef(0);
    const missesRef = useRef(0);
    const [bgOverride, setBgOverride] = useState<VNID | null>(null);
    const [feedbackFlash, setFeedbackFlash] = useState<{ cfg: VNMiniGameMessage; pos?: FeedbackPos; nonce: number } | null>(null);
    const feedbackTimerRef = useRef<number | null>(null);
    const feedbackNonceRef = useRef(0);

    const stage = stages[stageIndex];
    const stageOwnTime = game.timePerStage && stage && typeof stage.timeLimitSec === 'number' ? stage.timeLimitSec : null;
    const timeLimitSec = stageOwnTime != null ? stageOwnTime : gameTimeSec;
    const timeLimitMs = timeLimitSec > 0 ? timeLimitSec * (easy ? 1.5 : 1) * 1000 : 0;

    const nextTimerRef = useRef<number | null>(null);
    const dropNext = () => { drop(nextTimerRef.current); nextTimerRef.current = null; };
    const next = (fn: () => void, ms: number) => { dropNext(); nextTimerRef.current = later(fn, ms); };

    const phaseRef = useRef(phase);
    const enter = (p: Phase) => { phaseRef.current = p; setPhase(p); };

    const slotColorsRef = useRef<Record<string, string>>({});

    const computeScore = (): MiniGameScore => {
        const hits = hitsRef.current, misses = missesRef.current, total = hits + misses;
        const leftMs = timeLimitMs <= 0 ? null : deadlineRef.current != null ? deadlineRef.current - performance.now() : leftMsRef.current;
        return {
            hits, misses, accuracy: total > 0 ? Math.round((hits / total) * 100) : 100,
            stagesCleared: stagesClearedRef.current,
            timeLeftSec: leftMs == null ? undefined : Math.max(0, Math.ceil(leftMs / 1000)),
        };
    };
    const stopClock = () => {
        if (deadlineRef.current == null) return;
        leftMsRef.current = Math.max(0, deadlineRef.current - performance.now());
        deadlineRef.current = null;
    };
    const stopClockForNextStage = () => { stageClearedRef.current = true; stopClock(); };

    const resolve = (kind: 'win' | 'skip' | 'fail') => {
        if (resolvedRef.current) return;
        resolvedRef.current = true;
        dropNext();
        if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
        hostRef.current.onResolve(kind, kind === 'win' ? { ...slotColorsRef.current } : undefined, computeScore());
    };

    const flashReaction = (kind: 'hit' | 'miss', override?: VNID | null) => {
        if (!game.character || phaseRef.current === 'won' || phaseRef.current === 'failed') return;
        reactionOverrideRef.current = override ?? null;
        setReaction(kind);
        drop(reactionTimerRef.current);
        reactionTimerRef.current = later(() => { setReaction('idle'); reactionOverrideRef.current = null; }, Math.max(120, game.character.reactMs ?? 500));
    };

    const retryAttempt = () => {
        dropNext();
        resolvedRef.current = false;
        mistakesRef.current = 0; setMistakes(0);
        hitsRef.current = 0; missesRef.current = 0;
        setProgress(0); setBgOverride(null); setReaction('idle'); setFeedbackFlash(null);
        stageClearedRef.current = false;
        if (game.retryScope !== 'stage') { stagesClearedRef.current = 0; setStageIndex(Math.max(0, playableFrom(0))); }
        setAttempt(a => a + 1);
        enter('play');
    };

    const onScene = !!game.playOnScene;
    const popupKind = (msg: VNMiniGameMessage | undefined): 'none' | 'custom' | 'builtin' =>
        msg?.enabled === false ? 'none' : msg && (msg.text || msg.imageId) ? 'custom' : onScene ? 'none' : 'builtin';

    const triggerFail = (cause: 'time' | 'mistakes') => {
        if (resolvedRef.current || phaseRef.current !== 'play') return;
        failCauseRef.current = cause;
        stopClock();
        const lost = (lossesThisSession.get(game.id) ?? 0) + 1;
        lossesThisSession.set(game.id, lost);
        setLosses(lost);
        enter('failed');
        setReaction('fail');
        playSound(game.failSfxId ?? null);
        const retry = game.failMode === 'retry';
        const fm = game.failMessage;
        const kind = popupKind(fm);
        const holdMs = kind === 'none' ? 150 : kind === 'custom' ? Math.max(150, fm!.durationMs ?? 1200) : retry ? 650 : 750;
        next(() => { if (retry) retryAttempt(); else resolve('fail'); }, holdMs);
    };

    const showFeedback = (kind: 'hit' | 'miss', override?: VNMiniGameMessage | null, pos?: FeedbackPos) => {
        const cfg = override ?? (kind === 'hit' ? stage?.hitFeedback : stage?.missFeedback);
        if (!cfg || cfg.enabled === false || !(cfg.text || cfg.imageId)) return;
        drop(feedbackTimerRef.current);
        feedbackNonceRef.current = (feedbackNonceRef.current + 1) | 0;
        setFeedbackFlash({ cfg, pos, nonce: feedbackNonceRef.current });
        feedbackTimerRef.current = later(() => setFeedbackFlash(null), Math.max(250, cfg.durationMs ?? 900));
    };

    const handleMistake = (override?: VNID | null, feedbackOverride?: VNMiniGameMessage | null, pos?: FeedbackPos) => {
        if (resolvedRef.current || phaseRef.current !== 'play') return;
        missesRef.current += 1;
        flashReaction('miss', override);
        showFeedback('miss', feedbackOverride, pos);
        const limit = mistakeLimit;
        if (limit <= 0) return;
        mistakesRef.current += 1;
        setMistakes(mistakesRef.current);
        if (mistakesRef.current >= limit) triggerFail('mistakes');
    };

    const handleHit = (override?: VNID | null, feedbackOverride?: VNMiniGameMessage | null, pos?: FeedbackPos) => {
        if (resolvedRef.current || phaseRef.current !== 'play') return;
        hitsRef.current += 1;
        flashReaction('hit', override);
        showFeedback('hit', feedbackOverride, pos);
    };

    const heldRef = useRef<(() => void)[]>([]);
    const whenPlaying = (fn: () => void) => { if (frozenRef.current) heldRef.current.push(fn); else fn(); };
    useEffect(() => {
        if (!frozen) heldRef.current.splice(0).forEach(report => report());
    }, [frozen]);
    const clockRuns = phase === 'play' && !frozen;
    const clockStage = game.timePerStage ? stageIndex : -1;
    useEffect(() => {
        if (!timeLimitMs) { clockForRef.current = null; return; }
        if (phase === 'intro' || phase === 'won' || phase === 'failed') return;
        const clockFor = [timeLimitSec, attempt, clockStage].join();
        const left = clockForRef.current !== clockFor ? timeLimitMs : (leftMsRef.current ?? timeLimitMs) * timeLimitMs / clockLimitRef.current;
        if (clockForRef.current !== clockFor || clockLimitRef.current !== timeLimitMs) { leftMsRef.current = left; setRemainingMs(left); }
        clockForRef.current = clockFor; clockLimitRef.current = timeLimitMs;
        if (!clockRuns || stageClearedRef.current) return;
        deadlineRef.current = performance.now() + (leftMsRef.current ?? timeLimitMs);
        const tick = () => {
            if (resolvedRef.current || deadlineRef.current == null) return;
            const left = deadlineRef.current - performance.now();
            setRemainingMs(Math.max(0, left));
            if (left <= 0) { triggerFail('time'); return; }
            rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
        return () => { if (rafRef.current != null) cancelAnimationFrame(rafRef.current); stopClock(); };
    }, [timeLimitMs, clockRuns, attempt, clockStage]);

    useEffect(() => {
        if (stages.length && firstPlayableRef.current === -1) next(() => resolve('win'), 0);
    }, []);

    const enterWin = () => {
        lossesThisSession.delete(game.id);
        enter('won');
        setReaction('win');
        playSound(game.winSfxId ?? null);
        const wm = game.winMessage;
        const kind = popupKind(wm);
        const holdMs = kind === 'none' ? 150 : kind === 'custom' ? Math.max(150, wm!.durationMs ?? 1200) : 750;
        next(() => resolve('win'), holdMs);
    };

    const advanceToNextStage = () => {
        const coming = playableFrom(stageIndex + 1);
        if (coming < 0) { enterWin(); return; }
        if (game.mistakesPerStage) { mistakesRef.current = 0; setMistakes(0); }
        stageClearedRef.current = false;
        setStageIndex(coming); setProgress(0); setBgOverride(null); setReaction('idle'); setFeedbackFlash(null); enter('play');
    };

    const afterActions = (decide: () => void) => {
        const ms = actionsUntilRef.current === null ? ACTIONS_MS : actionsUntilRef.current - performance.now();
        if (ms <= 0) { dropNext(); decide(); return; }
        enter('cleared');
        next(decide, ms);
    };

    const dismissCutscene = () => { if (phaseRef.current === 'cutscene') afterActions(advanceToNextStage); };

    const frameRef = useRef<HTMLDivElement>(null);
    const goOn = () => {
        playSound(game.interactSfxId ?? null);
        if (phaseRef.current === 'intro') enter('play'); else dismissCutscene();
    };
    const goOnRef = useRef(goOn); goOnRef.current = goOn;
    usePlayerKey('first', e => {
        if (frozenRef.current || (phaseRef.current !== 'intro' && phaseRef.current !== 'cutscene')) return;
        if (reservedKey(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
        const go = e.key === ' ' || e.key === 'Enter';
        if (go && e.target instanceof Element && e.target.closest('button') && frameRef.current?.contains(e.target)) return;
        e.preventDefault();
        if (go) goOnRef.current();
    }, []);

    const handleStageWin = () => {
        if (resolvedRef.current || phaseRef.current !== 'play') return;
        stopClockForNextStage();
        stagesClearedRef.current += 1;
        runActions(stage?.clearActions);
        const cut = stage?.cutscene;
        const hasCut = !!cut && !!(cut.text || cut.imageId || cut.characterId);
        playSound(stage?.stageWinSfxId ?? game.interactSfxId ?? null);
        if (hasCut) {
            enter('cutscene');
            if (cut!.durationMs && cut!.durationMs > 0) next(dismissCutscene, cut!.durationMs);
            return;
        }
        afterActions(() => {
            if (playableFrom(stageIndex + 1) < 0) enterWin();
            else { enter('stageWon'); next(advanceToNextStage, onScene ? 350 : 750); }
        });
    };
    const reportsRef = useRef({ win: handleStageWin, mistake: handleMistake, hit: handleHit, fail: triggerFail, act: runActions });
    reportsRef.current = { win: handleStageWin, mistake: handleMistake, hit: handleHit, fail: triggerFail, act: runActions };

    const cursorUrl = stage?.cursorImageId ? assetResolver(stage.cursorImageId, 'image') : null;
    const cursorRef = useRef<HTMLImageElement>(null);
    const surfaceRef = useRef<HTMLDivElement>(null);
    const moveCursor = (e: React.PointerEvent) => {
        const el = cursorRef.current, host = surfaceRef.current;
        if (!el || !host) return;
        const rect = host.getBoundingClientRect();
        el.style.transform = `translate3d(${e.clientX - rect.left}px, ${e.clientY - rect.top}px, 0) translate(-50%, -50%)`;
        el.style.opacity = '1';
    };
    const hideCursor = () => { if (cursorRef.current) cursorRef.current.style.opacity = '0'; };
    const cursorSizePct = Math.min(30, Math.max(2, stage?.cursorSizePct ?? 6));

    if (!stage) return null;
    const def = resolveMiniGameDef(stage.stageType);
    const Surface = def.Surface as any;
    const activeBgId = bgOverride ?? (onScene ? null : game.backgroundImage) ?? null;
    const bgUrl = activeBgId ? assetResolver(activeBgId, 'image') : null;

    const char = game.character;
    const reactionExprId = char ? (
        reaction === 'hit' ? (reactionOverrideRef.current || char.hitExpressionId || char.idleExpressionId || null)
        : reaction === 'miss' ? (reactionOverrideRef.current || char.missExpressionId || char.idleExpressionId || null)
        : reaction === 'win' ? (char.winExpressionId || char.idleExpressionId || null)
        : reaction === 'fail' ? (char.failExpressionId || char.idleExpressionId || null)
        : (char.idleExpressionId || null)
    ) : null;
    const charUrls = char ? characterExpressionUrls(project, char.characterId, reactionExprId) : [];

    const ctx: MiniGameRenderCtx = {
        stage, game, project, variables, assetResolver,
        playInteractSound: () => playSound(game.interactSfxId ?? null),
        playSound,
        reportWin: () => whenPlaying(() => reportsRef.current.win()),
        stopClock: stopClockForNextStage,
        reportMistake: (...how) => whenPlaying(() => reportsRef.current.mistake(...how)),
        reportHit: (...how) => whenPlaying(() => reportsRef.current.hit(...how)),
        setBackground: (id) => setBgOverride(id),
        reportFail: () => whenPlaying(() => reportsRef.current.fail('mistakes')),
        reportProgress: setProgress,
        reportColors: slots => { Object.assign(slotColorsRef.current, slots); },
        isEditorPreview,
        inEditor: !!(inEditor || isEditorPreview),
        paused: frozen || phase === 'intro',
        runActions: acts => whenPlaying(() => reportsRef.current.act(acts)),
    };

    const timerFrac = timeLimitMs && remainingMs != null ? remainingMs / timeLimitMs : 1;
    const blocking = phase !== 'play';

    return (
        <div ref={frameRef} data-mg-on-scene={onScene ? '' : undefined} data-mg-pad={phase === 'intro' || phase === 'cutscene' ? 'buttons' : def.pad} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, background: onScene ? 'transparent' : (game.backgroundColor || 'rgba(0,0,0,0.75)'), display: 'flex', flexDirection: 'column', userSelect: 'none', fontFamily: cssFontFamily(game.fontFamily) || undefined }}>
            {bgUrl && <img src={bgUrl} alt="" draggable={false} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }} />}

            <div style={onScene
                ? { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, padding: '10px 18px 0', textAlign: 'center', color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.8)', pointerEvents: 'none' }
                : { position: 'relative', zIndex: 2, padding: '14px 18px 8px', textAlign: 'center', color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.8)', pointerEvents: 'none' }}>
                {!onScene && (game.title || game.name) && <div style={{ fontSize: 22, fontWeight: 700 }}>{game.title || game.name}</div>}
                {!onScene && game.instructions && <div style={{ fontSize: 14, opacity: 0.9, marginTop: 2 }}>{game.instructions}</div>}
                {!onScene && stage.instructions && phase !== 'intro' && <div style={{ fontSize: 14, opacity: 0.95, marginTop: 4, fontStyle: 'italic' }}>{stage.instructions}</div>}
                {!onScene && stages.length > 1 && phase !== 'intro' && (
                    <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>{((project.ui as any).miniGameStepLabel || 'Step {i} of {n}').split('{i}').join(String(Math.min(stageIndex + 1, stages.length))).split('{n}').join(String(stages.length))}</div>
                )}
                {timeLimitMs > 0 && game.showTimer !== false && phase !== 'intro' && (
                    <div style={{ margin: '8px auto 0', width: 'min(420px, 70%)', height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
                        <div style={{ width: `${Math.max(0, Math.min(1, timerFrac)) * 100}%`, height: '100%', borderRadius: 3, background: timerFrac < 0.25 ? '#ef4444' : '#facc15', transition: 'width 0.1s linear' }} />
                    </div>
                )}
                {mistakeLimit > 0 && game.showMistakes !== false && phase !== 'intro' && (
                    <div style={{ marginTop: 5, fontSize: 17, letterSpacing: 3, lineHeight: 1 }}>
                        {Array.from({ length: mistakeLimit }).map((_, i) => (
                            <span key={i} style={{ color: '#f87171', opacity: i < mistakeLimit - mistakes ? 1 : 0.22, transition: 'opacity 0.25s' }}>♥</span>
                        ))}
                    </div>
                )}
            </div>

            <div
                ref={surfaceRef}
                style={{ position: 'relative', zIndex: 1, flex: 1, minHeight: 0, margin: onScene ? 0 : '4px 4% 12px', cursor: cursorUrl ? 'none' : undefined, pointerEvents: frozen ? 'none' : undefined }}
                onPointerMove={cursorUrl ? moveCursor : undefined}
                onPointerDown={cursorUrl ? moveCursor : undefined}
                onPointerLeave={cursorUrl ? hideCursor : undefined}
                onPointerUp={cursorUrl ? (e => { if (e.pointerType !== 'mouse') hideCursor(); }) : undefined}
            >
                <MiniGameStandsStill.Provider value={!!ctx.paused}><Surface key={`${stage.id}-${attempt}`} ctx={ctx} /></MiniGameStandsStill.Provider>
                {char && charUrls.length > 0 && (
                    <AspectRatioBox axis="height" style={{
                        position: 'absolute',
                        left: `${char.x ?? 22}%`, top: `${char.y ?? 8}%`,
                        height: `${char.size ?? 62}%`, aspectRatio: '3 / 4',
                        transform: char.flipX ? 'scaleX(-1)' : undefined,
                        pointerEvents: 'none', zIndex: 15,
                        transition: 'transform 0.12s ease-out',
                    }}>
                        {charUrls.map((u, i) => (
                            <img key={i} src={u} alt="" draggable={false}
                                style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
                        ))}
                    </AspectRatioBox>
                )}
                {cursorUrl && (
                    <img ref={cursorRef} src={cursorUrl} alt="" draggable={false}
                        style={{ position: 'absolute', left: 0, top: 0, width: `${cursorSizePct}%`, opacity: 0, pointerEvents: 'none', zIndex: 30, willChange: 'transform' }} />
                )}
                {!onScene && phase === 'play' && progress > 0 && progress < 1 && (
                    <div style={{ position: 'absolute', right: 10, bottom: 10, zIndex: 20, padding: '2px 10px', borderRadius: 999, background: 'rgba(0,0,0,0.55)', color: '#fff', fontSize: 12, pointerEvents: 'none' }}>
                        {Math.round(progress * 100)}%
                    </div>
                )}
                {feedbackFlash && phase === 'play' && (
                    <div style={{
                        position: 'absolute',
                        left: feedbackFlash.pos ? `${feedbackFlash.pos.x}%` : '50%',
                        top: feedbackFlash.pos ? `${feedbackFlash.pos.y}%` : '40%',
                        transform: 'translate(-50%, -50%)', zIndex: 22, pointerEvents: 'none',
                    }}>
                        <style>{'@keyframes mgPopIn{0%{transform:scale(0.6);opacity:0}70%{transform:scale(1.06);opacity:1}100%{transform:scale(1)}}'}</style>
                        <div key={feedbackFlash.nonce} style={{
                            animation: (feedbackFlash.cfg.animation ?? 'pop') === 'pop' ? 'mgPopIn 0.3s ease-out'
                                : (feedbackFlash.cfg.animation ?? 'pop') === 'fade' ? 'fade-in 0.25s ease-out' : undefined,
                        }}>
                            <MessageBody cfg={feedbackFlash.cfg} variables={variables} project={project} assetResolver={assetResolver} scale={0.6} />
                        </div>
                    </div>
                )}
                {blocking && phase !== 'intro' && (() => {
                    const isWin = phase === 'won';
                    const isFail = phase === 'failed';
                    const cfg = isWin ? game.winMessage : isFail ? game.failMessage : undefined;
                    const kind = isWin || isFail ? popupKind(cfg) : onScene || phase === 'cleared' ? 'none' : 'builtin';
                    const msgHidden = kind === 'none';
                    const custom = kind === 'custom' ? cfg! : null;
                    const dim = msgHidden ? false : custom ? custom.dimBackground !== false : true;
                    const anim = custom ? (custom.animation ?? 'pop') : 'fade';
                    return (
                        <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 25, display: 'flex', alignItems: 'center', justifyContent: 'center', background: dim ? 'rgba(0,0,0,0.35)' : 'transparent', animation: 'fade-in 0.15s ease-out' }}>
                            <style>{'@keyframes mgPopIn{0%{transform:scale(0.6);opacity:0}70%{transform:scale(1.06);opacity:1}100%{transform:scale(1)}}'}</style>
                            {msgHidden ? null : custom ? (
                                <div style={{ animation: anim === 'pop' ? 'mgPopIn 0.35s ease-out' : anim === 'fade' ? 'fade-in 0.3s ease-out' : undefined }}>
                                    <MessageBody cfg={custom} variables={variables} project={project} assetResolver={assetResolver} />
                                </div>
                            ) : (
                                <div style={{ fontSize: 72, textShadow: '0 2px 12px rgba(0,0,0,0.7)' }}>
                                    {isFail ? (game.failMode === 'retry' ? '↻' : failCauseRef.current === 'mistakes' ? '✖' : '⏰') : '✓'}
                                </div>
                            )}
                        </div>
                    );
                })()}
            </div>

            {skipOffered && phase !== 'won' && phase !== 'failed' && (
                <button data-mg-skip
                    onClick={() => { playSound(game.interactSfxId ?? null); resolve('skip'); }}
                    style={{ position: 'absolute', right: 14, bottom: 12, zIndex: 3, padding: '7px 16px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.4)', background: 'rgba(0,0,0,0.55)', color: '#fff', fontSize: 13, cursor: 'pointer' }}>
                    {game.skipLabel || 'Skip'}
                </button>
            )}

            {phase === 'cutscene' && stage.cutscene && (() => {
                const cut = stage.cutscene;
                const cutImg = cut.imageId ? assetResolver(cut.imageId, 'image') : null;
                const cutCharUrls = cut.characterId ? characterExpressionUrls(project, cut.characterId, cut.expressionId ?? null) : [];
                return (
                    <button data-vn-pad-first
                        onClick={goOn}
                        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 26, background: cut.backgroundColor || 'rgba(0,0,0,0.82)', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, color: '#fff', animation: 'fade-in 0.25s ease-out' }}>
                        {cutCharUrls.length > 0 && (
                            <AspectRatioBox axis="height" style={{ position: 'relative', height: '46%', aspectRatio: '3 / 4' }}>
                                {cutCharUrls.map((u, i) => <img key={i} src={u} alt="" draggable={false} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain' }} />)}
                            </AspectRatioBox>
                        )}
                        {cutImg && <img src={cutImg} alt="" draggable={false} style={{ maxWidth: '50vmin', maxHeight: '34vmin', objectFit: 'contain' }} />}
                        {cut.text && <span style={{ fontSize: 19, maxWidth: '74%', whiteSpace: 'pre-wrap', textAlign: 'center', textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}>{interpolateVariables(cut.text, variables, project)}</span>}
                        {!cut.durationMs && <span style={{ fontSize: 13, opacity: 0.8 }}>{(project.ui as any).miniGameTapToContinue || '▶ Tap to continue'}</span>}
                    </button>
                );
            })()}

            {phase === 'intro' && (
                <button data-vn-pad-first
                    onClick={goOn}
                    style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 4, background: 'rgba(0,0,0,0.6)', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: '#fff' }}>
                    <span style={{ fontSize: 18, maxWidth: '70%', whiteSpace: 'pre-wrap', textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>{game.introText}</span>
                    <span style={{ fontSize: 13, opacity: 0.8 }}>{(project.ui as any).miniGameTapToStart || '▶ Tap to start'}</span>
                </button>
            )}
        </div>
    );
};

const MiniGameWithInput: React.FC<React.ComponentProps<typeof MiniGameFrame>> = props => {
    const parent = React.useContext(PlayerInputContext);
    const latest = useRef(props); latest.current = props;
    const root = useRef<HTMLDivElement>(null);
    const input = useRef(new PlayerInputDispatcher(() => ({ token: String(latest.current.game.id) + ':' + !!latest.current.paused,
        owners: [], blocking: true, suspended: !!latest.current.paused || document.hidden, conditions: () => true }))).current;
    useEffect(() => { if (parent) dropButtonFocus(); }, []);
    useEffect(() => !parent && root.current ? attachPlayerInput(input, root.current) : undefined, [parent, input]);
    input.refresh();
    return parent ? <MiniGameFrame {...props} /> : <PlayerInputContext.Provider value={input}><div ref={root} style={{ display: 'contents' }}><MiniGameFrame {...props} /></div></PlayerInputContext.Provider>;
};
export default MiniGameWithInput;
