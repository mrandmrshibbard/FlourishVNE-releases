import React, { useMemo } from 'react';
import type { VNDialogueTextEffect, VNTextEffectType } from '../../features/scene/types';
import type { TextEffectStack } from '../../features/dialogue-effects/model';
import { textCharacters, type TextCluster } from '../../features/dialogue-effects/model';
import { StackedDialogueText } from './StackedDialogueText';

export interface GlossaryMatchSpan {
    start: number;
    end: number;
    entryId: string;
    color: string;
    style: 'color' | 'glow' | 'underline';
}

export interface MentionSpan {
    start: number;
    end: number;
    color?: string;
    fontFamily?: string;
    bold?: boolean;
    effect?: { type: string; speed?: number; intensity?: number };
    effects?: TextEffectStack;
    groupSpans?: import('./dialogueTextCodes').EffectSpan[];
}

export const mentionStyle = (m: MentionSpan): React.CSSProperties => ({
    ...(m.color ? { color: m.color, WebkitTextFillColor: m.color } as React.CSSProperties : {}),
    ...(m.fontFamily ? { fontFamily: m.fontFamily } : {}),
    ...(m.bold ? { fontWeight: 700 } : {}),
});

export interface AnimatedDialogueTextProps {
    displayText: string;
    textEffect?: VNDialogueTextEffect;
    textEffects?: TextEffectStack;
    fullText?: string;
    effectsPaused?: boolean;
    effectPreference?: 'full' | 'reduced' | 'off';
    animationKey?: string | number;
    textStyle?: React.CSSProperties;
    gradientStyle?: React.CSSProperties;
    revealHighlight?: { start: number; end?: number; color: string; style: 'color' | 'glow' | 'underline' } | null;
    glossaryMatches?: GlossaryMatchSpan[] | null;
    onGlossaryHover?: (entryId: string | null, ev: React.MouseEvent) => void;
    mentionSpans?: MentionSpan[] | null;
    effectSpans?: import('./dialogueTextCodes').EffectSpan[] | null;
    fullLength?: number;
    sizeSpans?: Array<{ start: number; end: number; scale: number }> | null;
}

export function revealHighlightStyle(hl: { color: string; style: 'color' | 'glow' | 'underline' }): React.CSSProperties {
    switch (hl.style) {
        case 'glow':
            return { textShadow: `0 0 8px ${hl.color}, 0 0 14px ${hl.color}` };
        case 'underline':
            return { textDecoration: 'underline', textDecorationColor: hl.color, textUnderlineOffset: '3px', textDecorationThickness: '2px' } as React.CSSProperties;
        case 'color':
        default:
            return { color: hl.color, WebkitTextFillColor: hl.color } as React.CSSProperties;
    }
}

export const glossaryTermStyle = (m: GlossaryMatchSpan): React.CSSProperties => ({
    ...revealHighlightStyle({ color: m.color, style: m.style }),
    cursor: 'help',
});

export const glossarySpanProps = (entryId: string, onGlossaryHover?: (entryId: string | null, ev: React.MouseEvent) => void) => ({
    'data-vn-no-advance': 'true',
    onClick: (e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); },
    onMouseEnter: (e: React.MouseEvent) => onGlossaryHover?.(entryId, e),
    onMouseMove: (e: React.MouseEvent) => onGlossaryHover?.(entryId, e),
    onMouseLeave: (e: React.MouseEvent) => onGlossaryHover?.(null, e),
});

const TEXT_EFFECT_KEYFRAMES = `
@keyframes vnTextShake {
    0%, 100% { transform: translate(0, 0); }
    10% { transform: translate(-1px, -1px); }
    20% { transform: translate(1px, 0); }
    30% { transform: translate(-1px, 1px); }
    40% { transform: translate(1px, -1px); }
    50% { transform: translate(-1px, 0px); }
    60% { transform: translate(1px, 1px); }
    70% { transform: translate(0, -1px); }
    80% { transform: translate(-1px, 1px); }
    90% { transform: translate(1px, 0); }
}

@keyframes vnTextWave {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(var(--wave-amplitude, -4px)); }
}

@keyframes vnTextPulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(var(--pulse-scale, 1.15)); opacity: 0.85; }
}

@keyframes vnTextBounce {
    0%, 100% { transform: translateY(0); }
    30% { transform: translateY(var(--bounce-height, -6px)); }
    50% { transform: translateY(0); }
    70% { transform: translateY(var(--bounce-height-small, -3px)); }
}

@keyframes vnTextFadeIn {
    0% { opacity: 0; transform: translateY(4px); }
    100% { opacity: 1; transform: translateY(0); }
}

@keyframes vnTextGlitch {
    0%, 100% { transform: translate(0, 0) skew(0deg); opacity: 1; }
    7% { transform: translate(-2px, -1px) skew(-2deg); }
    10% { transform: translate(2px, 1px) skew(2deg); opacity: 0.8; }
    15% { transform: translate(-1px, 2px) skew(-1deg); }
    20% { transform: translate(0, 0) skew(0deg); opacity: 1; }
}

@keyframes vnTextTypewriterBounce {
    0% { transform: scale(0.5) translateY(8px); opacity: 0; }
    60% { transform: scale(1.1) translateY(-2px); opacity: 1; }
    80% { transform: scale(0.95) translateY(1px); }
    100% { transform: scale(1) translateY(0); opacity: 1; }
}
`;

let stylesInjected = false;

function injectTextEffectStyles() {
    if (stylesInjected) return;
    stylesInjected = true;
    const style = document.createElement('style');
    style.setAttribute('data-vn-text-effects', 'true');
    style.textContent = TEXT_EFFECT_KEYFRAMES;
    document.head.appendChild(style);
}

function getRainbowColor(index: number, speed: number): string {
    const hue = (index * 30 + Date.now() * speed * 0.05) % 360;
    return `hsl(${hue}, 85%, 65%)`;
}

const RAMP_EFFECTS = new Set(['shrink', 'shrink-fade', 'grow', 'grow-fade']);

export function rampCharacterStyle(
    type: string,
    progress: number,
    intensity: number,
): React.CSSProperties {
    const p = Math.max(0, Math.min(1, progress));
    const amount = 0.5 * Math.max(0, intensity);
    const growing = type === 'grow' || type === 'grow-fade';
    const scale = growing
        ? Math.min(4, 1 + amount * p)
        : Math.max(0.2, 1 - amount * p);
    const style: React.CSSProperties = { fontSize: `${scale}em`, verticalAlign: 'baseline' };
    if (type === 'shrink-fade') {
        style.opacity = Math.max(0.15, 1 - 0.6 * amount * p * 2);
    } else if (type === 'grow-fade') {
        style.opacity = Math.min(1, 0.25 + p * 1.1);
    }
    return style;
}

function cutLine(text: string) {
    const words: Array<{ text: string; start: number; letters: TextCluster[] | null }> = [];
    const before = [0];
    let start = 0;
    for (const token of text.split(/(\s+)/)) {
        if (token === '') continue;
        const letters = /^\s+$/.test(token) ? null
            : textCharacters(token).map(c => ({ text: c.text, start: start + c.start, end: start + c.end }));
        if (letters) for (const c of letters) before.push(...Array(c.end - c.start).fill(before[c.start] + 1));
        else for (let i = 0; i < token.length; i++) before.push(before[start + i] + 1);
        words.push({ text: token, start, letters });
        start += token.length;
    }
    const order = (place: number) => place <= text.length ? before[place] : before[text.length] + place - text.length;
    return { words, order };
}

function getCharacterStyle(
    effect: VNDialogueTextEffect | undefined,
    charIndex: number,
    totalChars: number,
    progress: number = 0,
): React.CSSProperties {
    if (!effect || effect.type === 'none') return {};
    const speed = effect.speed ?? 1;
    const intensity = effect.intensity ?? 1;
    const duration = 1 / speed;
    const delay = charIndex * 0.05 / speed;

    if (RAMP_EFFECTS.has(effect.type)) return rampCharacterStyle(effect.type, progress, intensity);

    switch (effect.type) {
        case 'shake':
            return {
                display: 'inline-block',
                animation: `vnTextShake ${0.3 / speed}s ease-in-out infinite`,
                animationDelay: `${delay}s`,
                '--shake-intensity': `${intensity}px`,
            } as React.CSSProperties;

        case 'wave':
            return {
                display: 'inline-block',
                animation: `vnTextWave ${0.8 / speed}s ease-in-out infinite`,
                animationDelay: `${delay}s`,
                '--wave-amplitude': `${-4 * intensity}px`,
            } as React.CSSProperties;

        case 'rainbow':
            return {
                display: 'inline-block',
                color: getRainbowColor(charIndex, speed),
                transition: 'color 0.1s',
            };

        case 'glitch':
            return {
                display: 'inline-block',
                animation: `vnTextGlitch ${0.5 / speed}s ease-in-out infinite`,
                animationDelay: `${charIndex * 0.1}s`,
            };

        case 'pulse':
            return {
                display: 'inline-block',
                animation: `vnTextPulse ${1 / speed}s ease-in-out infinite`,
                animationDelay: `${delay}s`,
                '--pulse-scale': `${1 + 0.15 * intensity}`,
            } as React.CSSProperties;

        case 'fade-in':
            return {
                display: 'inline-block',
                animation: `vnTextFadeIn ${0.4 / speed}s ease-out forwards`,
                animationDelay: `${charIndex * 0.03 / speed}s`,
                opacity: 0,
            };

        case 'bounce':
            return {
                display: 'inline-block',
                animation: `vnTextBounce ${0.6 / speed}s ease-in-out infinite`,
                animationDelay: `${delay}s`,
                '--bounce-height': `${-6 * intensity}px`,
                '--bounce-height-small': `${-3 * intensity}px`,
            } as React.CSSProperties;

        case 'typewriter-bounce':
            return {
                display: 'inline-block',
                animation: `vnTextTypewriterBounce ${0.3 / speed}s ease-out forwards`,
                animationDelay: `0s`,
            };

        default:
            return {};
    }
}

export const AnimatedDialogueText: React.FC<AnimatedDialogueTextProps> = props =>
    props.textEffects !== undefined || props.effectSpans?.some(s => s.group) || props.mentionSpans?.some(m => m.effects !== undefined || m.groupSpans?.length)
        ? <StackedDialogueText key={props.animationKey ?? props.fullText} {...props} />
        : <LegacyAnimatedDialogueText {...props} />;

export const LegacyAnimatedDialogueText: React.FC<AnimatedDialogueTextProps> = ({
    displayText,
    fullText,
    textEffect,
    textStyle,
    gradientStyle,
    revealHighlight,
    glossaryMatches,
    onGlossaryHover,
    effectSpans,
    mentionSpans,
    fullLength,
    sizeSpans,
}) => {
    useMemo(() => {
        injectTextEffectStyles();
    }, []);

    const visibleGlossary = (glossaryMatches ?? []).filter(m => m.start < m.end && m.end <= displayText.length);

    const visibleMentions = (mentionSpans ?? [])
        .filter(m => m.start < m.end && m.start < displayText.length)
        .map(m => (m.end <= displayText.length ? m : { ...m, end: displayText.length }));

    const spans = effectSpans && effectSpans.length ? effectSpans : null;
    const sizes = sizeSpans && sizeSpans.length ? sizeSpans : null;
    const plainLine = (!textEffect || textEffect.type === 'none') && !spans && !sizes;
    const wholeLine = fullText !== undefined && fullText.startsWith(displayText) ? fullText : displayText;
    const line = useMemo(() => cutLine(plainLine ? '' : wholeLine), [plainLine, wholeLine]);
    const lineLength = fullLength ?? displayText.length;
    const effectForChar = (index: number): { effect: VNDialogueTextEffect | undefined; from: number; to: number } => {
        if (spans) {
            let winner: { start: number; end: number; effect: string; intensity?: number; speed?: number } | null = null;
            for (const s of spans) {
                if (index < s.start || index >= s.end) continue;
                if (!winner || s.start > winner.start || (s.start === winner.start && s.end < winner.end)) winner = s;
            }
            if (winner) return {
                effect: { type: winner.effect as VNTextEffectType, ...(winner.intensity !== undefined ? { intensity: winner.intensity } : {}), ...(winner.speed !== undefined ? { speed: winner.speed } : {}) },
                from: winner.start,
                to: winner.end,
            };
        }
        return { effect: textEffect, from: 0, to: lineLength };
    };

    const sizeForChar = (index: number): number | null => {
        let winner: { start: number; end: number; scale: number } | null = null;
        for (const sp of sizeSpans ?? []) {
            if (index < sp.start || index >= sp.end) continue;
            if (!winner || sp.start > winner.start || (sp.start === winner.start && sp.end < winner.end)) winner = sp;
        }
        return winner ? winner.scale : null;
    };

    const rangeProgress = (index: number, from: number, to: number): number => {
        const span = to - from - 1;
        return span > 0 ? (index - from) / span : 0;
    };

    if (plainLine) {
        const hlActive = !!(revealHighlight && revealHighlight.start < displayText.length);
        if (!hlActive && visibleGlossary.length === 0 && visibleMentions.length === 0) {
            return <span style={gradientStyle || undefined}>{displayText}</span>;
        }
        const hlStart = hlActive ? revealHighlight!.start : -1;
        const hlEnd = hlActive ? Math.min(revealHighlight!.end ?? displayText.length, displayText.length) : -1;
        const bounds = new Set<number>([0, displayText.length]);
        if (hlActive) { bounds.add(hlStart); bounds.add(hlEnd); }
        for (const m of visibleGlossary) { bounds.add(m.start); bounds.add(m.end); }
        for (const m of visibleMentions) { bounds.add(m.start); bounds.add(m.end); }
        const sorted = Array.from(bounds).sort((a, b) => a - b);
        const parts: React.ReactNode[] = [];
        for (let i = 0; i < sorted.length - 1; i++) {
            const s = sorted[i], e = sorted[i + 1];
            if (s >= e) continue;
            const text = displayText.slice(s, e);
            const match = visibleGlossary.find(m => m.start <= s && m.end >= e);
            const mention = visibleMentions.find(m => m.start <= s && m.end >= e);
            const inKaraoke = hlActive && s >= hlStart && e <= hlEnd;
            if (match) {
                parts.push(
                    <span key={i} {...glossarySpanProps(match.entryId, onGlossaryHover)}
                        style={{ ...glossaryTermStyle(match), ...(inKaraoke ? revealHighlightStyle(revealHighlight!) : {}) }}>
                        {text}
                    </span>
                );
            } else if (mention) {
                parts.push(
                    <span key={i} style={{ ...mentionStyle(mention), ...(inKaraoke ? revealHighlightStyle(revealHighlight!) : {}) }}>
                        {text}
                    </span>
                );
            } else if (inKaraoke) {
                parts.push(<span key={i} style={revealHighlightStyle(revealHighlight!)}>{text}</span>);
            } else {
                parts.push(<React.Fragment key={i}>{text}</React.Fragment>);
            }
        }
        return <span style={gradientStyle || undefined}>{parts}</span>;
    }

    const totalChars = displayText.length;

    return (
        <span style={gradientStyle || undefined}>
            {line.words.map(({ text, start: wordStart, letters }, ti) => {
                if (wordStart >= displayText.length) return null;
                if (!letters) return <span key={ti}>{text.slice(0, displayText.length - wordStart)}</span>;
                const wordEnd = Math.min(wordStart + text.length, displayText.length);
                const wordMatch = visibleGlossary.find(m => m.start < wordEnd && m.end > wordStart);
                return (
                    <span
                        key={ti}
                        style={{ display: 'inline-block', whiteSpace: 'nowrap', ...(wordMatch ? { cursor: 'help' } : {}) }}
                        {...(wordMatch ? glossarySpanProps(wordMatch.entryId, onGlossaryHover) : {})}
                    >
                        {letters.map(({ text: char, start: gi, end }) => {
                            if (end > displayText.length) return null;
                            const sizeAt = sizeForChar(gi);
                            const resolved = effectForChar(gi);
                            const charStyle = getCharacterStyle(
                                resolved.effect, line.order(gi), totalChars,
                                rangeProgress(line.order(gi), line.order(resolved.from), line.order(resolved.to)),
                            );
                            const hlStyle = revealHighlight && gi >= revealHighlight.start && gi < (revealHighlight.end ?? displayText.length)
                                ? revealHighlightStyle(revealHighlight) : undefined;
                            const glStyle = wordMatch && gi >= wordMatch.start && gi < wordMatch.end
                                ? glossaryTermStyle(wordMatch) : undefined;
                            const mnMatch = visibleMentions.find(m => gi >= m.start && gi < m.end);
                            const mnStyle = mnMatch ? mentionStyle(mnMatch) : undefined;
                            return (
                                <span
                                    key={gi}
                                    style={{
                                        ...(sizeAt !== null ? { fontSize: `${sizeAt}em` } : {}),
                                        ...charStyle,
                                        ...(gradientStyle ? {
                                            WebkitBackgroundClip: undefined,
                                            backgroundClip: undefined,
                                            WebkitTextFillColor: undefined,
                                        } : {}),
                                        ...(mnStyle || {}),
                                        ...(glStyle || {}),
                                        ...(hlStyle || {}),
                                    }}
                                >
                                    {char}
                                </span>
                            );
                        })}
                    </span>
                );
            })}
        </span>
    );
};

export function useRainbowTick(active: boolean, intervalMs: number = 100) {
    const [, setTick] = React.useState(0);
    React.useEffect(() => {
        if (!active) return;
        const id = setInterval(() => setTick(t => t + 1), intervalMs);
        return () => clearInterval(id);
    }, [active, intervalMs]);
}
