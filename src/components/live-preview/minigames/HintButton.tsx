import React, { useContext, useState } from 'react';
import { MiniGameStandsStill, useGameTimers } from './gameTimers';

export const HintButton: React.FC<{ stage: any; onHint: () => void; corner?: 'bottom-left' | 'top-left' }> = ({ stage, onHint, corner = 'bottom-left' }) => {
    const cooldownMs = Math.max(1, stage.hintCooldownSec ?? 10) * 1000;
    const [remaining, setRemaining] = useState(0);
    const paused = useContext(MiniGameStandsStill);
    const { later } = useGameTimers();
    const count = (ms: number) => { setRemaining(ms); if (ms > 0) later(() => count(Math.max(0, ms - 500)), Math.min(500, ms)); };
    const label = stage.hintLabel || '💡 Hint';
    return (
        <>
            <style>{'@keyframes mgHintGlow{0%,100%{opacity:1}50%{opacity:0.35}}'}</style>
            <button type="button" disabled={remaining > 0} onPointerDown={e => e.stopPropagation()}
                onClick={e => { e.stopPropagation(); if (remaining > 0 || paused) return; onHint(); count(cooldownMs); }}
                style={{ position: 'absolute', left: 10, ...(corner === 'top-left' ? { top: 10 } : { bottom: 10 }), zIndex: 5, padding: '7px 16px', borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.4)', background: stage.labelColor || 'rgba(0,0,0,0.55)', color: stage.labelTextColor || '#fff', fontSize: 13,
                    cursor: remaining > 0 ? 'default' : 'pointer', opacity: remaining > 0 ? 0.55 : 1 }}>
                {remaining > 0 ? `${label} (${Math.ceil(remaining / 1000)})` : label}
            </button>
        </>
    );
};

export default HintButton;
