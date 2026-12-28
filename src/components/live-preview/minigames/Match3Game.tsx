import React, { useEffect, useRef, useState } from 'react';
import { VNMatch3Stage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useGameTimers } from './gameTimers';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';
import UnfinishedStage from './UnfinishedStage';

type Board = number[];

export const findMatches = (b: Board, n: number): Set<number> => {
    const out = new Set<number>();
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const k = b[r * n + c];
        if (k < 0) continue;
        if (c <= n - 3 && b[r * n + c + 1] === k && b[r * n + c + 2] === k) { let e = c; while (e < n && b[r * n + e] === k) { out.add(r * n + e); e++; } }
        if (r <= n - 3 && b[(r + 1) * n + c] === k && b[(r + 2) * n + c] === k) { let e = r; while (e < n && b[e * n + c] === k) { out.add(e * n + c); e++; } }
    }
    return out;
};
const swapped = (b: Board, a: number, c: number) => { const x = [...b]; [x[a], x[c]] = [x[c], x[a]]; return x; };
const hasMove = (b: Board, n: number) => {
    for (let i = 0; i < n * n; i++) {
        if (i % n < n - 1 && findMatches(swapped(b, i, i + 1), n).size) return true;
        if (i + n < n * n && findMatches(swapped(b, i, i + n), n).size) return true;
    }
    return false;
};
export const freshBoard = (n: number, kinds: number): Board => {
    for (;;) {
        const b: Board = [];
        for (let i = 0; i < n * n; i++) {
            let k: number;
            do { k = Math.floor(Math.random() * kinds); }
            while ((i % n >= 2 && b[i - 1] === k && b[i - 2] === k) || (i >= 2 * n && b[i - n] === k && b[i - 2 * n] === k));
            b.push(k);
        }
        if (hasMove(b, n)) return b;
    }
};
const settle = (b: Board, n: number, kinds: number): Board => {
    const x = [...b];
    for (let c = 0; c < n; c++) {
        const col = [] as number[];
        for (let r = n - 1; r >= 0; r--) if (x[r * n + c] >= 0) col.push(x[r * n + c]);
        for (let r = n - 1, i = 0; r >= 0; r--, i++) x[r * n + c] = i < col.length ? col[i] : Math.floor(Math.random() * kinds);
    }
    return x;
};

export const Match3GameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNMatch3Stage;
    const tiles = (stage.tiles || []).slice(0, 7);
    const n = Math.max(5, Math.min(8, Math.round(stage.size ?? 6)));
    const kinds = tiles.length;
    const goal = Math.max(3, Math.round(stage.goal ?? 30));
    const movesLimit = Math.max(0, Math.round(stage.movesLimit ?? 0));
    const [board, setBoard] = useState<Board>(() => (kinds >= 3 ? freshBoard(n, kinds) : []));
    const boardRef = useRef(board);
    boardRef.current = board;
    const [picked, setPicked] = useState<number | null>(null);
    const [cleared, setCleared] = useState(0);
    const clearedRef = useRef(0);
    const [moves, setMoves] = useState(0);
    const movesRef = useRef(0);
    const [cursor, setCursor] = useState<number | null>(null);
    const busyRef = useRef(false);
    const doneRef = useRef(false);
    const { later } = useGameTimers();

    const resolve = (b: Board) => {
        const m = findMatches(b, n);
        if (!m.size) {
            busyRef.current = false;
            if (clearedRef.current >= goal) { doneRef.current = true; ctx.reportWin(); return; }
            if (movesLimit && movesRef.current >= movesLimit) { doneRef.current = true; ctx.reportFail(); return; }
            if (!hasMove(b, n)) setBoard(freshBoard(n, kinds));
            return;
        }
        const emptied = b.map((k, i) => (m.has(i) ? -1 : k));
        clearedRef.current += m.size; setCleared(clearedRef.current);
        if (clearedRef.current >= goal) ctx.stopClock();
        ctx.reportProgress?.(Math.min(1, clearedRef.current / goal));
        setBoard(emptied);
        later(() => { const s = settle(emptied, n, kinds); setBoard(s); later(() => resolve(s), 220); }, 220);
    };
    const tap = (i: number) => {
        if (busyRef.current || doneRef.current || ctx.paused) return;
        if (picked == null) { setPicked(i); return; }
        if (picked === i) { setPicked(null); return; }
        const a = picked;
        const near = (Math.abs(a - i) === 1 && Math.floor(a / n) === Math.floor(i / n)) || Math.abs(a - i) === n;
        if (!near) { setPicked(i); return; }
        setPicked(null);
        const b = swapped(boardRef.current, a, i);
        if (!findMatches(b, n).size) {
            busyRef.current = true;
            setBoard(b);
            later(() => { setBoard(swapped(b, a, i)); busyRef.current = false; }, 260);
            return;
        }
        ctx.playInteractSound();
        ctx.reportHit();
        movesRef.current += 1; setMoves(movesRef.current);
        busyRef.current = true;
        setBoard(b);
        later(() => resolve(b), 160);
    };
    const tapRef = useRef(tap);
    tapRef.current = tap;
    const cursorRef = useRef<number | null>(null);
    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n };
        const handler = (e: KeyboardEvent) => {
            const c = cursorRef.current;
            if (e.key in step) {
                e.preventDefault(); e.stopPropagation();
                const next = c == null ? 0 : Math.max(0, Math.min(n * n - 1, c + step[e.key]));
                cursorRef.current = next; setCursor(next);
            } else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault(); e.stopPropagation();
                if (c == null) { cursorRef.current = 0; setCursor(0); } else tapRef.current(c);
            }
        };
        return playerInput?.register('qte', handler);
    }, [stage.id, n]);

    if (kinds < 3) return <UnfinishedStage ctx={ctx} glyph="💎" issue="noTiles" />;
    return (
        <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, userSelect: 'none' }}>
            <div style={{ display: 'flex', gap: 14, color: '#fff', fontSize: 14, fontWeight: 600 }}>
                <span data-m3-cleared style={{ padding: '3px 12px', borderRadius: 999, background: 'rgba(0,0,0,0.6)' }}>{Math.min(cleared, goal)} / {goal}</span>
                {movesLimit > 0 && <span data-m3-moves style={{ padding: '3px 12px', borderRadius: 999, background: 'rgba(0,0,0,0.6)' }}>↔ {Math.max(0, movesLimit - moves)}</span>}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, 1fr)`, gap: 4, height: '80%', aspectRatio: '1', maxWidth: '92%', padding: 6, borderRadius: 12, background: stage.boardColor || 'rgba(15,23,42,0.75)' }}>
                {board.map((k, i) => {
                    const tile = k >= 0 ? tiles[k] : null;
                    const url = tile?.imageId ? ctx.assetResolver(tile.imageId, 'image') : null;
                    return (
                        <button key={i} type="button" data-m3-cell={k} onClick={() => tap(i)} aria-label={tile?.label || String(k + 1)}
                            style={{ borderRadius: 8, border: picked === i ? '3px solid #facc15' : cursor === i ? '3px solid rgba(250,204,21,0.6)' : '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.08)', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'min(5vmin, 34px)', cursor: 'pointer', opacity: k < 0 ? 0 : 1, transition: 'opacity 0.15s', minWidth: 0, minHeight: 0, touchAction: 'manipulation' }}>
                            {url ? <img src={url} alt="" draggable={false} style={{ width: '80%', height: '80%', objectFit: 'contain', pointerEvents: 'none' }} /> : tile?.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default Match3GameSurface;
