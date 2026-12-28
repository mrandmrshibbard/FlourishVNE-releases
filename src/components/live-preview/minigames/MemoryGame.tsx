import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VNMemoryStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useGameTimers } from './gameTimers';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';
import UnfinishedStage from './UnfinishedStage';
import { pickSome } from './random';
import HintButton from './HintButton';


const CARD_ASPECT = { tall: 4 / 3, square: 1, wide: 3 / 4 } as const;

export const MemoryGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNMemoryStage;
    const faces = useMemo(() => pickSome(stage.faces || [], stage.faceCount), [stage.id]);

    const hostRef = useRef<HTMLDivElement>(null);
    const [host, setHost] = useState({ w: 0, h: 0 });
    const [flipped, setFlipped] = useState<number[]>([]);
    const [matched, setMatched] = useState<Set<number>>(new Set());
    const lockRef = useRef(false);
    const { later } = useGameTimers();
    const wonRef = useRef(false);

    const deck = useMemo(() => {
        const cards = faces.flatMap((f, fi) => [{ faceId: f.id, faceIndex: fi, side: 0 }, { faceId: f.id, faceIndex: fi, side: 1 }]);
        for (let i = cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [cards[i], cards[j]] = [cards[j], cards[i]];
        }
        return cards;
    }, [stage.id]);

    useEffect(() => {
        const el = hostRef.current;
        if (!el) return;
        const obs = new ResizeObserver(() => setHost({ w: el.clientWidth, h: el.clientHeight }));
        obs.observe(el);
        setHost({ w: el.clientWidth, h: el.clientHeight });
        return () => obs.disconnect();
    }, []);

    const peekMs = Math.max(0, stage.peekMs || 0);
    const [peeking, setPeeking] = useState(peekMs > 0 && faces.length > 0);
    const peekLeftRef = useRef(peekMs);
    useEffect(() => {
        if (!peeking || ctx.paused) return;
        const since = performance.now();
        const id = window.setTimeout(() => setPeeking(false), peekLeftRef.current);
        return () => { clearTimeout(id); peekLeftRef.current = Math.max(0, peekLeftRef.current - (performance.now() - since)); };
    }, [peeking, ctx.paused]);
    const peekingRef = useRef(peeking);
    peekingRef.current = peeking;
    const [hintPair, setHintPair] = useState<number[] | null>(null);

    const [cursor, setCursor] = useState<number | null>(null);
    const cursorRef = useRef<number | null>(null);
    const tapRef = useRef<(idx: number) => void>(() => {});
    const gridRef = useRef({ cols: 1, count: 0 });
    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            const { cols, count } = gridRef.current;
            if (!count) return;
            const move: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
            const c = cursorRef.current;
            if (e.key in move) {
                e.preventDefault(); e.stopPropagation();
                const next = c == null ? 0 : Math.max(0, Math.min(count - 1, c + move[e.key]));
                cursorRef.current = next; setCursor(next);
            } else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault(); e.stopPropagation();
                if (c == null) { cursorRef.current = 0; setCursor(0); } else tapRef.current(c);
            }
        };
        return playerInput?.register('qte', handler);
    }, [stage.id]);

    const backUrl = stage.cardBackImageId ? ctx.assetResolver(stage.cardBackImageId, 'image') : null;

    if (!faces.length) {
        return (
            <UnfinishedStage ctx={ctx} glyph="🃏" issue="noFaces" />
        );
    }

    const count = deck.length;
    const cols = Math.min(count, Math.max(2, stage.cols || Math.ceil(Math.sqrt(count))));
    const rows = Math.ceil(count / cols);
    const gap = 8;
    const aspect = CARD_ASPECT[stage.cardShape || 'tall'] ?? CARD_ASPECT.tall;
    const sizeScale = Math.max(0.3, Math.min(1, (stage.cardSizePct ?? 100) / 100));
    const cardW = host.w && host.h
        ? Math.max(24, sizeScale * Math.min((host.w - (cols - 1) * gap) / cols, ((host.h - (rows - 1) * gap) / rows) / aspect))
        : 0;
    const cardH = cardW * aspect;
    const backFill = stage.cardBackColor ? `linear-gradient(135deg, rgba(255,255,255,0.14), rgba(0,0,0,0.28)), ${stage.cardBackColor}` : 'linear-gradient(135deg,#334155,#1e293b)';
    gridRef.current = { cols, count };

    const tap = (idx: number) => {
        if (ctx.paused || peekingRef.current || lockRef.current || wonRef.current || matched.has(idx) || flipped.includes(idx)) return;
        ctx.playInteractSound();
        const next = [...flipped, idx];
        setFlipped(next);
        if (next.length < 2) return;
        const [a, b] = next;
        if (deck[a].faceId === deck[b].faceId) {
            ctx.playSound(stage.matchSfxId ?? null);
            ctx.reportHit();
            ctx.runActions?.(faces[deck[a].faceIndex]?.matchActions);
            const m = new Set(matched); m.add(a); m.add(b);
            setMatched(m);
            setFlipped([]);
            ctx.reportProgress?.(m.size / count);
            if (m.size === count && !wonRef.current) {
                wonRef.current = true;
                ctx.stopClock();
                later(() => ctx.reportWin(), 450);
            }
        } else {
            ctx.reportMistake();
            lockRef.current = true;
            later(() => {
                setFlipped([]);
                lockRef.current = false;
            }, Math.max(200, stage.flipBackDelayMs ?? 900));
        }
    };
    tapRef.current = tap;
    const showHint = () => {
        if (ctx.paused || lockRef.current || wonRef.current || peekingRef.current) return;
        const open = deck.map((_, i) => i).filter(i => !matched.has(i) && !flipped.includes(i));
        if (!open.length) return;
        const a = open[Math.floor(Math.random() * open.length)];
        const b = open.find(i => i !== a && deck[i].faceId === deck[a].faceId);
        if (b == null) return;
        lockRef.current = true;
        setHintPair([a, b]);
        later(() => { setHintPair(null); lockRef.current = false; }, 1000);
    };

    return (
        <div ref={hostRef} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${cardW}px)`, gridAutoRows: `${cardH}px`, gap }}>
                {deck.map((card, idx) => {
                    const up = (peeking && !ctx.paused) || matched.has(idx) || flipped.includes(idx) || !!hintPair?.includes(idx);
                    const face = faces[card.faceIndex];
                    const partner = card.side === 1 && !!(face?.pairImageId || face?.pairLabel?.trim());
                    const shownImageId = partner ? face?.pairImageId : face?.imageId;
                    const shownLabel = (partner ? face?.pairLabel : face?.label)?.trim() || '';
                    const faceUrl = shownImageId ? ctx.assetResolver(shownImageId, 'image') : null;
                    const faceText = shownLabel || String(card.faceIndex + 1);
                    return (
                        <button key={idx} onClick={() => tap(idx)}
                            aria-label={up ? `${idx + 1}: ${faceText}` : String(idx + 1)} aria-pressed={up}
                            style={{ position: 'relative', width: cardW, height: cardH, padding: 0, border: 'none', background: 'transparent', cursor: up ? 'default' : 'pointer', perspective: '600px', touchAction: 'manipulation',
                                outline: cursor === idx ? '3px solid #facc15' : 'none', outlineOffset: 3, borderRadius: Math.max(4, cardW * 0.08) }}>
                            <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, transformStyle: 'preserve-3d', transition: 'transform 0.35s ease', transform: up ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
                                <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', borderRadius: Math.max(4, cardW * 0.08), overflow: 'hidden', border: '1px solid rgba(255,255,255,0.25)', background: backUrl ? undefined : backFill, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    {backUrl
                                        ? <img src={backUrl} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }} />
                                        : <span style={{ fontSize: cardW * 0.4, opacity: 0.5 }}>✦</span>}
                                </div>
                                <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: Math.max(4, cardW * 0.08), overflow: 'hidden', border: matched.has(idx) ? '2px solid rgba(52,211,153,0.9)' : '1px solid rgba(255,255,255,0.35)', background: stage.cardFaceColor || '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    {faceUrl
                                        ? <img src={faceUrl} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }} />
                                        : shownLabel
                                            ? <span style={{ fontSize: cardW * (shownLabel.length > 3 ? 0.18 : 0.42), color: stage.cardTextColor || '#e2e8f0', lineHeight: 1.1, textAlign: 'center', padding: '0 6%', wordBreak: 'break-word' }}>{shownLabel}</span>
                                            : <span style={{ fontSize: cardW * 0.35, color: stage.cardTextColor || '#94a3b8' }}>{card.faceIndex + 1}</span>}
                                </div>
                            </div>
                        </button>
                    );
                })}
            </div>
            {!!stage.hintButton && matched.size < count && <HintButton stage={stage} onHint={showHint} />}
        </div>
    );
};

export default MemoryGameSurface;
