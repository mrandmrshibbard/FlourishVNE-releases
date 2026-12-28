import React, { useRef, useState } from 'react';
import type { VNContentBox } from '../../types';
import type { CharacterInteraction } from './contracts';
import { characterAreaBox } from './geometry';
import { acceptClickFeedback, acceptKeyboardFeedback } from '../pointer-feedback/activation';

const keyboardFocus = (el: Element) => { try { return el.matches(':focus-visible'); } catch { return true; } };

export function CharacterHitArea({ interaction, contentBox, label, cursor, activate, sound }: {
    key?: React.Key; interaction: CharacterInteraction; contentBox?: VNContentBox; label: string; cursor?: string;
    activate(): boolean; sound(id: string | null): unknown;
}) {
    const gesture = useRef<{ x: number; y: number; dragged: boolean; pointerId: number }>();
    const [highlight, setHighlight] = useState(false);
    const [focused, setFocused] = useState(false);
    const box = characterAreaBox(interaction.area, contentBox);
    const clipPath = box.shape === 'circle' ? 'ellipse(50% 50% at 50% 50%)' : box.shape === 'poly'
        ? `polygon(${Array.from({ length: box.points.length / 2 }, (_, i) => `${box.points[i * 2]}% ${box.points[i * 2 + 1]}%`).join(',')})` : undefined;
    return <button type="button" aria-label={label} data-character-interaction="" data-player-control=""
        data-feedback-policy={JSON.stringify({ clickSoundId: interaction.clickSoundId, useGlobalClickFeedback: interaction.useGlobalClickFeedback, alsoPlayGlobalSound: interaction.alsoPlayGlobalSound })} data-feedback-control=""
        style={{ position: 'absolute', left: `${box.x}%`, top: `${box.y}%`, width: `${box.width}%`, height: `${box.height}%`,
            padding: 0, border: 0, zIndex: 2147483647, pointerEvents: 'auto', touchAction: 'manipulation', clipPath,
            cursor: cursor ?? (interaction.hoverCursor === 'arrow' ? 'var(--vn-cursor-normal, default)' : 'var(--vn-cursor-hand, pointer)'),
            background: highlight ? interaction.highlightColor ?? 'transparent' : 'transparent',
            outline: focused ? '2px solid currentColor' : undefined, outlineOffset: -2 }}
        onPointerEnter={() => setHighlight(true)} onPointerLeave={() => setHighlight(false)}
        onFocus={e => setFocused(keyboardFocus(e.currentTarget))} onBlur={() => setFocused(false)}
        onPointerDown={e => { e.stopPropagation(); gesture.current = { x: e.clientX, y: e.clientY, dragged: false, pointerId: e.pointerId };
            if (e.button === 0) try { e.currentTarget.setPointerCapture(e.pointerId); } catch {  }
        }}
        onPointerMove={e => { const g = gesture.current; if (g && g.pointerId === e.pointerId && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8) g.dragged = true; }}
        onPointerCancel={() => { if (gesture.current) gesture.current.dragged = true; }}
        onClick={e => { e.stopPropagation(); e.preventDefault(); const g = gesture.current; gesture.current = undefined;
            if (e.button !== 0 || g?.dragged || g && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8) return;
            if (activate()) acceptClickFeedback(e, interaction, sound);
        }}
        onKeyDown={e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.stopPropagation(); e.preventDefault();
            if (!e.repeat && activate()) acceptKeyboardFeedback(e, interaction, sound);
        }} onKeyUp={e => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); e.preventDefault(); } }} />;
}
