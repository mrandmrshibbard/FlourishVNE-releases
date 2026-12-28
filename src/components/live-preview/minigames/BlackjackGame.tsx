import React, { useEffect, useRef, useState } from 'react';
import { VNBlackjackStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useGameTimers } from './gameTimers';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';
import { shuffled } from './random';
import FitToHost from './FitToHost';

type Card = { rank: string; suit: string };
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♦', '♣'];
const newDeck = (): Card[] => shuffled(SUITS.flatMap(suit => RANKS.map(rank => ({ rank, suit }))));
export const handTotal = (cards: Card[]) => {
    let total = 0, aces = 0;
    for (const c of cards) { if (c.rank === 'A') { aces++; total += 11; } else total += ['J', 'Q', 'K'].includes(c.rank) ? 10 : Number(c.rank); }
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return total;
};

export const BlackjackGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNBlackjackStage;
    const need = Math.max(1, Math.round(stage.roundsToWin ?? 1));
    const standOn = Math.max(12, Math.min(21, Math.round(stage.standOn ?? 17)));
    const deckRef = useRef<Card[]>([]);
    const draw = () => { if (!deckRef.current.length) deckRef.current = newDeck(); return deckRef.current.pop() as Card; };
    const deal = () => { deckRef.current = newDeck(); return { you: [draw(), draw()], dealer: [draw(), draw()] }; };
    const [hand, setHand] = useState(deal);
    const [phase, setPhase] = useState<'play' | 'win' | 'lose' | 'push'>('play');
    const [wins, setWins] = useState(0);
    const winsRef = useRef(0);
    const { later } = useGameTimers();

    const finish = (result: 'win' | 'lose' | 'push') => {
        setPhase(result);
        if (result === 'win') {
            ctx.reportHit();
            const w = winsRef.current + 1; winsRef.current = w; setWins(w);
            ctx.reportProgress?.(w / need);
            if (w >= need) { ctx.stopClock(); later(() => ctx.reportWin(), 1200); return; }
        } else if (result === 'lose') ctx.reportMistake();
        later(() => { setHand(deal()); setPhase('play'); }, 1600);
    };
    const hit = () => {
        if (phase !== 'play' || ctx.paused) return;
        ctx.playInteractSound();
        const you = [...hand.you, draw()];
        setHand({ ...hand, you });
        if (handTotal(you) > 21) finish('lose');
    };
    const stand = () => {
        if (phase !== 'play' || ctx.paused) return;
        const dealer = [...hand.dealer];
        while (handTotal(dealer) < standOn) dealer.push(draw());
        setHand({ ...hand, dealer });
        const y = handTotal(hand.you), d = handTotal(dealer);
        finish(d > 21 || y > d ? 'win' : y < d ? 'lose' : 'push');
    };
    const keyRef = useRef({ hit, stand });
    keyRef.current = { hit, stand };
    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            const k = e.key.toLowerCase();
            if (k !== 'h' && k !== 's') return;
            e.preventDefault(); e.stopPropagation();
            if (k === 'h') keyRef.current.hit(); else keyRef.current.stand();
        };
        return playerInput?.register('qte', handler);
    }, [stage.id]);

    const showDealer = phase !== 'play';
    const cardView = (c: Card, hidden: boolean, i: number) => (
        <div key={i} data-card={hidden ? 'hidden' : `${c.rank}${c.suit}`} style={{ width: 54, height: 76, borderRadius: 8, background: hidden ? (stage.cardBackColor || '#7c3aed') : '#fff', border: '2px solid rgba(0,0,0,0.25)', boxShadow: '0 2px 6px rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 800, color: c.suit === '♥' || c.suit === '♦' ? '#dc2626' : '#111827' }}>
            {hidden ? '' : `${c.rank}${c.suit}`}
        </div>
    );
    const label = { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: 600 } as const;
    const mark = phase === 'win' ? '✓' : phase === 'lose' ? '✗' : phase === 'push' ? '=' : '';
    return (
        <FitToHost gap={12} style={{ background: stage.tableColor || 'rgba(20,83,45,0.85)', borderRadius: 12, userSelect: 'none' }}>
            <div style={{ display: 'flex', gap: 8 }}>{Array.from({ length: need }, (_, i) => <span key={i} style={{ width: 12, height: 12, borderRadius: '50%', background: i < wins ? '#34d399' : 'rgba(255,255,255,0.25)' }} />)}</div>
            <div style={label}>{stage.dealerLabel || 'Dealer'}{showDealer ? ` · ${handTotal(hand.dealer)}` : ''}</div>
            <div style={{ display: 'flex', gap: 8 }}>{hand.dealer.map((c, i) => cardView(c, i === 1 && !showDealer, i))}</div>
            <div data-bj-result style={{ color: '#fff', fontSize: 30, fontWeight: 800, minHeight: 36 }}>{mark}</div>
            <div style={{ display: 'flex', gap: 8 }}>{hand.you.map((c, i) => cardView(c, false, i))}</div>
            <div style={label}>{stage.youLabel || 'You'} · {handTotal(hand.you)}</div>
            <div style={{ display: 'flex', gap: 12 }}>
                {([['hit', stage.hitLabel || 'Hit', hit], ['stand', stage.standLabel || 'Stand', stand]] as const).map(([k, text, fn]) => (
                    <button key={k} type="button" disabled={phase !== 'play'} onClick={fn}
                        style={{ minWidth: 96, padding: '10px 18px', borderRadius: 10, border: '2px solid rgba(255,255,255,0.6)', background: 'rgba(15,23,42,0.85)', color: '#fff', fontSize: 16, fontWeight: 700, cursor: phase === 'play' ? 'pointer' : 'default', opacity: phase === 'play' ? 1 : 0.5 }}>
                        {text}
                    </button>
                ))}
            </div>
        </FitToHost>
    );
};

export default BlackjackGameSurface;
