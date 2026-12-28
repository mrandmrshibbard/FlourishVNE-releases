import React, { useEffect, useRef, useState } from 'react';
import { VNRpsStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useGameTimers } from './gameTimers';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';

const HANDS = ['rock', 'paper', 'scissors'] as const;
type Hand = typeof HANDS[number];
const EMOJI: Record<Hand, string> = { rock: '✊', paper: '✋', scissors: '✌️' };
const BEATS: Record<Hand, Hand> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

export const RpsGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNRpsStage;
    const need = Math.max(1, Math.round(stage.winsNeeded ?? 2));
    const [wins, setWins] = useState(0);
    const [round, setRound] = useState<{ you: Hand; them: Hand; result: 'win' | 'lose' | 'draw' } | null>(null);
    const busyRef = useRef(false);
    const winsRef = useRef(0);
    const { later } = useGameTimers();

    const art = (h: Hand) => {
        const id = h === 'rock' ? stage.rockImageId : h === 'paper' ? stage.paperImageId : stage.scissorsImageId;
        const url = id ? ctx.assetResolver(id, 'image') : null;
        return url ? <img src={url} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} /> : <span>{EMOJI[h]}</span>;
    };
    const play = (you: Hand) => {
        if (busyRef.current || ctx.paused) return;
        busyRef.current = true;
        const them = HANDS[Math.floor(Math.random() * 3)];
        const result = you === them ? 'draw' : BEATS[you] === them ? 'win' : 'lose';
        setRound({ you, them, result });
        ctx.playInteractSound();
        if (result === 'win') {
            ctx.reportHit();
            const w = winsRef.current + 1; winsRef.current = w; setWins(w);
            ctx.reportProgress?.(w / need);
            if (w >= need) { ctx.stopClock(); later(() => ctx.reportWin(), 900); return; }
        } else if (result === 'lose') ctx.reportMistake();
        later(() => { setRound(null); busyRef.current = false; }, 1100);
    };
    const playRef = useRef(play);
    playRef.current = play;
    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            const i = ['1', '2', '3'].indexOf(e.key);
            if (i < 0) return;
            e.preventDefault(); e.stopPropagation();
            playRef.current(HANDS[i]);
        };
        return playerInput?.register('qte', handler);
    }, [stage.id]);

    const big = { width: 110, height: 110, fontSize: 72, display: 'flex', alignItems: 'center', justifyContent: 'center' } as const;
    const ring = round ? (round.result === 'win' ? '#34d399' : round.result === 'lose' ? '#ef4444' : '#facc15') : 'transparent';
    return (
        <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, userSelect: 'none' }}>
            <div style={{ display: 'flex', gap: 8 }}>
                {Array.from({ length: need }, (_, i) => <span key={i} data-rps-pip={i < wins ? 'won' : 'open'} style={{ width: 12, height: 12, borderRadius: '50%', background: i < wins ? '#34d399' : 'rgba(255,255,255,0.25)' }} />)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 28, minHeight: 120 }}>
                <div data-rps-them style={{ ...big, borderRadius: 16, border: `4px solid ${ring}` }}>{round ? art(round.them) : <span style={{ opacity: 0.5 }}>❔</span>}</div>
                <span style={{ color: '#fff', fontSize: 22, fontWeight: 700 }}>{round ? (round.result === 'win' ? '✓' : round.result === 'lose' ? '✗' : '=') : 'VS'}</span>
                <div style={{ ...big, borderRadius: 16, border: `4px solid ${ring}` }}>{round ? art(round.you) : <span style={{ opacity: 0.5 }}>❔</span>}</div>
            </div>
            <div style={{ display: 'flex', gap: 14 }}>
                {HANDS.map(h => (
                    <button key={h} type="button" aria-label={h} onClick={() => play(h)}
                        style={{ width: 84, height: 84, borderRadius: 16, border: '3px solid rgba(255,255,255,0.6)', background: stage.buttonColor || 'rgba(15,23,42,0.85)', fontSize: 44, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8, touchAction: 'manipulation' }}>
                        {art(h)}
                    </button>
                ))}
            </div>
        </div>
    );
};

export default RpsGameSurface;
