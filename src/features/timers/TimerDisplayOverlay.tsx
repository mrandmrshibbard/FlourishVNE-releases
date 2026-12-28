import React from 'react';
import { ShownTimer, TIMER_FONT_PX } from './timerDisplay';

export const TimerDisplayOverlay: React.FC<{ timers: ShownTimer[]; scale: number }> = ({ timers, scale }) => {
    if (!timers.length) return null;
    return (
        <div aria-hidden style={{ position: 'absolute', inset: '2.5%', pointerEvents: 'none', zIndex: 43 }}>
            <style>{`@keyframes vn-timer-warn { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }`}</style>
            {timers.map(t => {
                const d = t.display, px = TIMER_FONT_PX[d.size] * scale;
                return (
                    <div key={t.key} data-vn-timer={t.key} data-vn-timer-warn={t.warn ? '' : undefined}
                        style={{
                            position: 'absolute', left: `${d.x * 100}%`, top: `${d.y * 100}%`,
                            transform: `translate(${-d.x * 100}%, ${-d.y * 100}%)`,
                            display: 'flex', alignItems: 'baseline', gap: `${0.35 * px}px`,
                            padding: `${0.18 * px}px ${0.45 * px}px`, borderRadius: `${0.4 * px}px`,
                            background: d.background, color: t.warn ? d.warnColor : d.color,
                            fontWeight: 700, lineHeight: 1.1, whiteSpace: 'nowrap',
                            textShadow: '0 1px 2px rgba(0,0,0,0.6)',
                        }}>
                        {d.label && <span style={{ fontSize: `${px * 0.55}px`, fontWeight: 600, opacity: 0.9 }}>{d.label}</span>}
                        <span style={{ fontSize: `${px}px`, fontVariantNumeric: 'tabular-nums', display: 'inline-block', animation: t.warn ? 'vn-timer-warn 0.8s ease-in-out infinite' : undefined }}>{t.text}</span>
                    </div>
                );
            })}
        </div>
    );
};
