import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VNSlidingStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useGameTimers } from './gameTimers';
import { useImageBox } from './useImageBox';
import { sliceCellStyle } from './sliceStyles';
import UnfinishedStage from './UnfinishedStage';
import { stagePicture } from './starterArt';
import HintButton from './HintButton';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';


export const SlidingGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNSlidingStage;
    const url = stagePicture(stage.imageId ? ctx.assetResolver(stage.imageId, 'image') : null, stage.starter);
    const [n] = useState(() => Math.max(3, Math.min(5, stage.gridSize || 3)));
    const cellCount = n * n;
    const blankTile = cellCount - 1;

    const hostRef = useRef<HTMLDivElement>(null);
    const box = useImageBox(hostRef, url);
    const [won, setWon] = useState(false);
    const wonRef = useRef(false);
    const { later, drop } = useGameTimers();

    const initialPos = useMemo(() => {
        const pos = Array.from({ length: cellCount }, (_, i) => i);
        const cellOf = (tile: number) => pos[tile];
        const tileAt = (cell: number) => pos.indexOf(cell);
        let prevBlankCell = -1;
        const moves = Math.max(10, stage.shuffleMoves ?? 80);
        for (let m = 0; m < moves; m++) {
            const b = cellOf(blankTile);
            const r = Math.floor(b / n), c = b % n;
            const neighbors = [
                r > 0 ? b - n : -1, r < n - 1 ? b + n : -1,
                c > 0 ? b - 1 : -1, c < n - 1 ? b + 1 : -1,
            ].filter(x => x >= 0 && x !== prevBlankCell);
            const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
            const t = tileAt(pick);
            pos[t] = b;
            pos[blankTile] = pick;
            prevBlankCell = b;
        }
        if (pos.every((cell, tile) => cell === tile)) {
            const b = pos[blankTile];
            const swap = b % n > 0 ? b - 1 : b + 1;
            const t = pos.indexOf(swap);
            pos[t] = b; pos[blankTile] = swap;
        }
        return pos;
    }, [stage.id, n]);
    const [pos, setPos] = useState<number[]>(initialPos);

    const [hintNumbers, setHintNumbers] = useState(false);
    const hintTimerRef = useRef<number | null>(null);

    const posRef = useRef(pos);
    posRef.current = pos;
    const tapRef = useRef<(tile: number) => void>(() => {});
    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const from: Record<string, [number, number]> = { ArrowLeft: [0, 1], ArrowRight: [0, -1], ArrowUp: [1, 0], ArrowDown: [-1, 0] };
        const handler = (e: KeyboardEvent) => {
            const d = from[e.key];
            if (!d) return;
            e.preventDefault(); e.stopPropagation();
            const blank = posRef.current[blankTile];
            const r = Math.floor(blank / n) + d[0], c = (blank % n) + d[1];
            if (r < 0 || r >= n || c < 0 || c >= n) return;
            const tile = posRef.current.indexOf(r * n + c);
            if (tile >= 0) tapRef.current(tile);
        };
        return playerInput?.register('qte', handler);
    }, [stage.id, n]);

    if (!url) {
        return (
            <UnfinishedStage ctx={ctx} glyph="🔢" issue="noPuzzleImage" />
        );
    }

    const tap = (tile: number) => {
        if (ctx.paused || wonRef.current || won) return;
        const cell = pos[tile], blank = pos[blankTile];
        const sameRow = Math.floor(cell / n) === Math.floor(blank / n) && Math.abs(cell - blank) === 1;
        const sameCol = cell % n === blank % n && Math.abs(cell - blank) === n;
        if (!sameRow && !sameCol) return;
        ctx.playInteractSound();
        const next = [...pos];
        next[tile] = blank;
        next[blankTile] = cell;
        setPos(next);
        const correct = next.reduce((acc, c, t) => acc + (c === t ? 1 : 0), 0);
        ctx.reportProgress?.(correct / cellCount);
        if (next.every((c, t) => c === t)) {
            wonRef.current = true;
            setWon(true);
            ctx.stopClock();
            later(() => ctx.reportWin(), 650);
        }
    };
    tapRef.current = tap;

    const cellPct = 100 / n;
    const gapPx = 2;

    return (
        <div ref={hostRef} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
            <div style={{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, background: 'rgba(0,0,0,0.45)', borderRadius: 6, overflow: 'hidden' }}>
                {Array.from({ length: cellCount }, (_, tile) => {
                    if (tile === blankTile && !won) return null;
                    const cell = pos[tile];
                    const col = tile % n, row = Math.floor(tile / n);
                    return (
                        <button key={tile} onClick={() => tap(tile)}
                            style={{
                                position: 'absolute',
                                left: `${(cell % n) * cellPct}%`, top: `${Math.floor(cell / n) * cellPct}%`,
                                width: `${cellPct}%`, height: `${cellPct}%`,
                                padding: 0, border: 'none', cursor: won ? 'default' : 'pointer',
                                transition: 'left 0.16s ease, top 0.16s ease, opacity 0.4s ease',
                                boxSizing: 'border-box',
                                boxShadow: won ? 'none' : `inset 0 0 0 ${gapPx}px rgba(0,0,0,0.55)`,
                                touchAction: 'manipulation',
                                ...(tile === blankTile ? { opacity: won ? 1 : 0, animation: 'fade-in 0.5s ease-out' } : {}),
                                ...sliceCellStyle(url, n, n, col, row),
                            }}>
                            {(stage.showNumbers || hintNumbers) && !won && tile !== blankTile && (
                                <span style={{ position: 'absolute', left: 4, top: 2, fontSize: 'max(11px, 1.6vmin)', fontWeight: 700, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}>{tile + 1}</span>
                            )}
                        </button>
                    );
                })}
            </div>
            {stage.showReference !== false && !won && (
                <img src={url} alt="" draggable={false}
                    style={{ position: 'absolute', top: 6, left: 6, width: '16%', maxHeight: '22%', objectFit: 'contain', borderRadius: 4, border: '1px solid rgba(255,255,255,0.5)', boxShadow: '0 2px 8px rgba(0,0,0,0.6)', pointerEvents: 'none', opacity: 0.9 }} />
            )}
            {!!stage.hintButton && !stage.showNumbers && !won && (
                <HintButton stage={stage} onHint={() => {
                    setHintNumbers(true);
                    drop(hintTimerRef.current);
                    hintTimerRef.current = later(() => setHintNumbers(false), 3000);
                }} />
            )}
        </div>
    );
};

export default SlidingGameSurface;
