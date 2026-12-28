import React, { useEffect, useRef, useState } from 'react';
import { VNDiceStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useGameTimers } from './gameTimers';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';
import { UIActionType } from '../../../types/shared';
import { normalizeDice, rollDice } from '../../../utils/dice';
import FitToHost from './FitToHost';

const PIPS: Record<number, [number, number][]> = {
    1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

export const Die: React.FC<{ value: number; sides: number; color: string; pip: string; tumbling: boolean; size: number }> = ({ value, sides, color, pip, tumbling, size }) => (
    <div data-die={value} style={{
        position: 'relative', width: size, height: size, borderRadius: sides === 6 ? size * 0.18 : sides === 4 ? 6 : size * 0.3,
        background: color, boxShadow: '0 6px 14px rgba(0,0,0,0.45), inset 0 -4px 0 rgba(0,0,0,0.15)',
        transform: sides === 4 ? 'rotate(45deg)' : undefined,
        animation: tumbling ? 'mgDiceTumble 0.32s linear infinite' : 'mgDiceLand 0.3s ease-out',
    }}>
        {sides === 6
            ? (PIPS[value] || []).map(([x, y], i) => <span key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: size * 0.17, height: size * 0.17, borderRadius: '50%', background: pip, transform: 'translate(-50%, -50%)' }} />)
            : <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: pip, fontWeight: 800, fontSize: size * 0.42, transform: sides === 4 ? 'rotate(-45deg)' : undefined }}>{value}</span>}
    </div>
);

export const DiceGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNDiceStage;
    const dice = normalizeDice({ count: stage.diceCount ?? 2, sides: stage.diceSides ?? 6, bonus: stage.diceBonus });
    const goal = stage.goal || 'total';
    const target = Math.round(stage.target ?? 7);
    const [you, setYou] = useState<number[]>(() => Array(dice.count).fill(1));
    const [them, setThem] = useState<number[]>(() => Array(dice.count).fill(1));
    const [phase, setPhase] = useState<'ready' | 'rolling' | 'win' | 'miss' | 'tie'>('ready');
    const busyRef = useRef(false);
    const doneRef = useRef(false);
    const { later, drop } = useGameTimers();

    const total = (rolls: number[]) => rolls.reduce((a, b) => a + b, 0) + dice.bonus;
    const roll = () => {
        if (busyRef.current || doneRef.current || ctx.paused) return;
        busyRef.current = true;
        setPhase('rolling');
        ctx.playInteractSound();
        const shuffle = () => {
            setYou(Array.from({ length: dice.count }, () => 1 + Math.floor(Math.random() * dice.sides)));
            if (goal === 'beat') setThem(Array.from({ length: dice.count }, () => 1 + Math.floor(Math.random() * dice.sides)));
            tumble = later(shuffle, 80);
        };
        let tumble = later(shuffle, 80);
        later(() => {
            drop(tumble);
            const mine = rollDice(dice).rolls;
            const theirs = goal === 'beat' ? rollDice(dice).rolls : them;
            setYou(mine); setThem(theirs);
            const t = total(mine);
            if (stage.resultVariableId) ctx.runActions?.([{ type: UIActionType.SetVariable, variableId: stage.resultVariableId, operator: 'set', value: t } as any]);
            const result = goal === 'roll' ? 'win' : goal === 'beat' ? (t > total(theirs) ? 'win' : t < total(theirs) ? 'miss' : 'tie') : (t >= target ? 'win' : 'miss');
            setPhase(result);
            if (result === 'win') { doneRef.current = true; ctx.reportHit(); ctx.stopClock(); later(() => ctx.reportWin(), 1200); return; }
            if (result === 'miss') {
                if (stage.oneRoll) { doneRef.current = true; ctx.reportMistake(); later(() => ctx.reportFail(), 1200); return; }
                ctx.reportMistake();
            }
            later(() => { busyRef.current = false; setPhase('ready'); }, 1000);
        }, 900);
    };
    const rollRef = useRef(roll);
    rollRef.current = roll;
    const autoRolledRef = useRef(false);
    useEffect(() => {
        if (!stage.autoRoll || autoRolledRef.current || ctx.paused) return;
        const id = window.setTimeout(() => { autoRolledRef.current = true; rollRef.current(); }, 600);
        return () => clearTimeout(id);
    }, [stage.autoRoll, ctx.paused]);

    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.key !== ' ' && e.key !== 'Enter') return;
            e.preventDefault(); e.stopPropagation();
            rollRef.current();
        };
        return playerInput?.register('qte', handler);
    }, [stage.id]);

    const color = stage.diceColor || '#f8fafc';
    const pip = stage.pipColor || '#111827';
    const size = dice.count > 4 ? 56 : 72;
    const tumbling = phase === 'rolling';
    const shown = phase !== 'ready' && phase !== 'rolling';
    const row = (rolls: number[]) => <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 6 * (size + 14) }}>{rolls.map((v, i) => <Die key={i} value={v} sides={dice.sides} color={color} pip={pip} tumbling={tumbling} size={size} />)}</div>;
    const label = { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: 600 } as const;
    const mark = phase === 'win' ? '✓' : phase === 'miss' ? '✗' : phase === 'tie' ? '=' : '';
    const bonusText = dice.bonus ? ` ${dice.bonus > 0 ? '+' : '−'} ${Math.abs(dice.bonus)}` : '';
    return (
        <FitToHost style={{ userSelect: 'none' }}>
            <style>{'@keyframes mgDiceTumble{0%{transform:rotate(0) translateY(0)}25%{transform:rotate(90deg) translateY(-10px)}50%{transform:rotate(180deg) translateY(0)}75%{transform:rotate(270deg) translateY(-6px)}100%{transform:rotate(360deg) translateY(0)}}@keyframes mgDiceLand{0%{transform:scale(1.15)}100%{transform:scale(1)}}'}</style>
            {goal === 'total' && <div data-dice-goal style={label}>🎯 {target}+</div>}
            {goal === 'beat' && <>
                <div style={label}>{stage.opponentLabel || 'Them'}{shown ? ` · ${total(them)}` : ''}</div>
                {row(them)}
            </>}
            <div data-dice-result style={{ color: '#fff', fontSize: 30, fontWeight: 800, minHeight: 36 }}>{shown ? `${mark} ${total(you)}` : ''}</div>
            {row(you)}
            {goal === 'beat' && <div style={label}>{stage.youLabel || 'You'}</div>}
            {shown && dice.bonus !== 0 && <div style={{ ...label, fontSize: 12, opacity: 0.8 }}>{you.join(' + ')}{bonusText}</div>}
            <button type="button" onClick={roll} disabled={phase !== 'ready'}
                style={{ minWidth: 120, padding: '12px 22px', borderRadius: 12, border: '2px solid rgba(255,255,255,0.6)', background: 'rgba(15,23,42,0.85)', color: '#fff', fontSize: 18, fontWeight: 700, cursor: phase === 'ready' ? 'pointer' : 'default', opacity: phase === 'ready' ? 1 : 0.5 }}>
                🎲 {stage.rollLabel || 'Roll'}
            </button>
        </FitToHost>
    );
};

export default DiceGameSurface;
