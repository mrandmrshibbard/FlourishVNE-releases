import React from 'react';
import { VNMiniGameStageType } from '../../../types/miniGames';
import { MiniGameDef, MiniGameRenderCtx } from './types';
import WipeGameSurface from './WipeGame';
import MemoryGameSurface from './MemoryGame';
import HiddenObjectGameSurface from './HiddenObjectGame';
import SlidingGameSurface from './SlidingGame';
import AssembleGameSurface from './AssembleGame';
import PaintGameSurface from './PaintGame';
import QteGameSurface from './QteGame';
import MeterGameSurface from './MeterGame';
import CodeLockGameSurface from './CodeLockGame';
import QuizGameSurface from './QuizGame';
import SpotDiffGameSurface from './SpotDiffGame';
import TargetsGameSurface from './TargetsGame';
import BlackjackGameSurface from './BlackjackGame';
import RpsGameSurface from './RpsGame';
import Match3GameSurface from './Match3Game';
import DiceGameSurface from './DiceGame';
import LockpickGameSurface from './LockpickGame';


const StubSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => (
    <button
        onClick={() => ctx.reportWin()}
        style={{
            position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%',
            background: 'transparent', border: 'none', cursor: 'pointer',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
            color: 'rgba(255,255,255,0.85)', fontSize: 15,
        }}
    >
        <span style={{ fontSize: 32 }}>🚧</span>
        <span>{(ctx.project.ui as any).miniGameUnavailableText || "This mini game isn't available in this version."}</span>
        <span style={{ fontSize: 12, opacity: 0.7 }}>Tap to continue</span>
    </button>
);

const stub = (label: string): MiniGameDef => ({ label, pad: 'buttons', Surface: StubSurface });

export const MINI_GAMES: Record<VNMiniGameStageType, MiniGameDef> = {
    wipe: { label: 'Wipe away', pad: 'pointer', Surface: WipeGameSurface },
    assemble: { label: 'Assemble the pieces', pad: 'pointer', Surface: AssembleGameSurface },
    paint: { label: 'Painting', pad: 'pointer', Surface: PaintGameSurface },
    memory: { label: 'Memory match', pad: 'arrows', Surface: MemoryGameSurface },
    hidden: { label: 'Hidden objects', pad: 'arrows', Surface: HiddenObjectGameSurface },
    sliding: { label: 'Sliding puzzle', pad: 'arrows', Surface: SlidingGameSurface },
    qte: { label: 'Quick taps', pad: 'arrows', Surface: QteGameSurface },
    meter: { label: 'Timing meter', pad: 'arrows', Surface: MeterGameSurface },
    codelock: { label: 'Code lock', pad: 'buttons', Surface: CodeLockGameSurface },
    quiz: { label: 'Quiz', pad: 'buttons', Surface: QuizGameSurface },
    spotdiff: { label: 'Spot the difference', pad: 'pointer', Surface: SpotDiffGameSurface },
    targets: { label: 'Target practice', pad: 'pointer', Surface: TargetsGameSurface },
    cards21: { label: 'Blackjack', pad: 'buttons', Surface: BlackjackGameSurface },
    rps: { label: 'Rock, paper, scissors', pad: 'buttons', Surface: RpsGameSurface },
    match3: { label: 'Match-3', pad: 'arrows', Surface: Match3GameSurface },
    dice: { label: 'Dice roll', pad: 'arrows', Surface: DiceGameSurface },
    lockpick: { label: 'Lockpick', pad: 'arrows', Surface: LockpickGameSurface },
};

export function resolveMiniGameDef(stageType: string): MiniGameDef {
    return (MINI_GAMES as any)[stageType] || stub('Mini game');
}
