import React, { useContext, useLayoutEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { TextPlaybackContext, type TextPlayback } from '../../features/dialogue-effects/PlaybackContext';
import { composeTextEffectChannels, isRampEffect, legacyEffectAt, textClusters, textWords, textEffectStackIssue, type TextEffectRow, type TextEffectStack } from '../../features/dialogue-effects/model';
import { revealDuration, revealEffect, sampleTextMotion, subscribeTextAnimation } from '../../features/dialogue-effects/animation';
import { glossarySpanProps, glossaryTermStyle, mentionStyle, revealHighlightStyle, type AnimatedDialogueTextProps } from './AnimatedDialogueText';
import { groupBudgetIssue } from '../../features/dialogue-effects/groups';

const empty: TextEffectStack = { version: 1, effects: [] };
const joinedScript = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Mongolian}\p{Script=Nko}]/u;
const freelyWrapping = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const rightToLeft = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Nko}\p{Script=Thaana}\p{Script=Adlam}]/u;

export function StackedDialogueText(props: AnimatedDialogueTextProps) {
    const { t } = useTranslation('ui');
    const { displayText, fullText = displayText, fullLength = fullText.length, textEffects, textEffect, effectSpans,
        mentionSpans, sizeSpans, glossaryMatches, onGlossaryHover, revealHighlight, gradientStyle,
        effectPreference = 'full', effectsPaused = false } = props;
    const cache = useContext(TextPlaybackContext), saved = useRef<TextPlayback | null>(null);
    if (!saved.current) {
        const key = props.animationKey;
        saved.current = key !== undefined && cache?.get(key) || { elapsed: 0, births: new Map() };
        if (cache && key !== undefined) { cache.set(key, saved.current); while (cache.size > 32) cache.delete(cache.keys().next().value!); }
    }
    const root = useRef<HTMLSpanElement>(null), elapsed = useRef(saved.current.elapsed);
    const births = useRef(new Map<HTMLElement, number>()), unsubscribe = useRef<(() => void) | null>(null);
    const gradientBackground = gradientStyle?.backgroundImage || gradientStyle?.background;
    const alignGradient = () => {
        const host = root.current; if (!host || !gradientBackground) return;
        const size = `${Math.max(1, host.offsetWidth)}px ${Math.max(1, host.offsetHeight)}px`;
        for (const node of host.querySelectorAll<HTMLElement>('[data-vn-fx-unit]')) {
            node.style.backgroundSize = size;
            node.style.backgroundPosition = `${-node.offsetLeft}px ${-node.offsetTop}px`;
        }
    };
    const issue = textEffects !== undefined ? textEffectStackIssue(textEffects) : undefined;
    const groups = useMemo(() => {
        const clusters = textClusters(fullText), line = textEffects === undefined
            ? textEffect && textEffect.type !== 'none' ? { version: 1 as const, effects: [{ ...textEffect, id: 'legacy-base' } as TextEffectRow] } : empty
            : issue ? empty : textEffects;
        const words = textWords(fullText), ordinals = new Map(clusters.map((c, i) => [c.start, i]));
        const ranges = new Map<string, { first: number; count: number }>();
        let clusterAt = 0;
        const rendered = words.map(word => {
            const begin = clusterAt; while (clusterAt < clusters.length && clusters[clusterAt].start < word.index + word.segment.length) clusterAt++;
            const parts = joinedScript.test(word.segment) ? [{ text: word.segment, start: word.index, end: word.index + word.segment.length }]
                : clusters.slice(begin, clusterAt);
            return { start: word.index, text: word.segment, rtl: rightToLeft.test(word.segment), parts: parts.map(part => {
                const inline = legacyEffectAt((effectSpans ?? []).filter(s => !s.group), part.start);
                const group = effectSpans?.find(s => s.group && part.start >= s.start && part.start < s.end);
                const mention = mentionSpans?.find(m => m.effects !== undefined && part.start >= m.start && part.start < m.end);
                const useMention = mention && (!inline || mention.start > inline.start || mention.start === inline.start && mention.end < inline.end);
                let stack = line, from = 0, to = fullLength;
                if (useMention) { stack = textEffectStackIssue(mention.effects) ? empty : mention.effects!; from = mention.start; to = mention.end; }
                else if (inline) { stack = { version: 1, effects: [{ id: 'inline', type: inline.effect, speed: inline.speed, intensity: inline.intensity } as TextEffectRow] }; from = inline.start; to = inline.end; }
                const nameGroup = mentionSpans?.flatMap(m => m.groupSpans ?? []).find(s => s.group && part.start >= s.start && part.start < s.end);
                const selected = group ?? nameGroup;
                let added: typeof selected, invalidGroup=false;
                if (selected?.group) {
                    if (groupBudgetIssue(selected.group, stack)) {stack = empty;invalidGroup=true;}
                    else if (selected.group.mode === 'replace') { stack=selected.group.stack;from=selected.start;to=selected.end; }
                    else added=selected;
                }
                const safe = { version: 1 as const, effects: stack.effects.map(row => ({ ...row, speed: Number.isFinite(row.speed) && row.speed! > 0 ? row.speed! : 1, intensity: Number.isFinite(row.intensity) ? Math.max(0, row.intensity!) : 1 })) };
                const rangeKey = `${from}:${to}`;
                if (!ranges.has(rangeKey)) { const inRange = clusters.filter(c => c.start >= from && c.start < to); ranges.set(rangeKey, { first: ordinals.get(inRange[0]?.start) ?? 0, count: inRange.length }); }
                const range = ranges.get(rangeKey)!, ordinal = ordinals.get(part.start) ?? 0;
                const progress = props.fullText !== undefined ? Math.max(0, ordinal - range.first) / Math.max(1, range.count - 1) : part.start / Math.max(1, fullLength - 1);
                let channels = composeTextEffectChannels(safe.effects, progress, effectPreference);
                const extra = added?.group?.stack.effects ?? [];
                if (added && extra.length) {
                    const inRange=clusters.filter(c=>c.start>=added.start&&c.start<added.end);
                    const p=Math.max(0,ordinal-(ordinals.get(inRange[0]?.start)??0))/Math.max(1,inRange.length-1);
                    const more=composeTextEffectChannels(extra,p,effectPreference);
                    channels={size:Math.max(.2,Math.min(4,channels.size*more.size)),opacity:Math.max(0,Math.min(1,channels.opacity*more.opacity)),color:more.color??channels.color,motion:[...channels.motion,...more.motion]};
                }
                const allRows=[...safe.effects,...extra];
                const size = (sizeSpans ?? []).filter(s => part.start >= s.start && part.start < s.end).sort((a,b) => b.start-a.start || a.end-b.end)[0]?.scale;
                return { ...part, ...channels, ordinal, invalidGroup,
                    fontSize: effectPreference !== 'off' && allRows.some(r => r.enabled !== false && isRampEffect(r.type)) ? channels.size : size,
                    continuous: !!channels.color || channels.motion.some(row => !revealEffect(row.type)),
                    authoredRevealMs: Math.max(0, ...allRows.filter(row => row.enabled !== false && revealEffect(row.type)).map(revealDuration)),
                    revealMs: Math.max(0, ...channels.motion.filter(row => revealEffect(row.type)).map(revealDuration)) };
            }) };
        });
        return rendered.reduce<typeof rendered>((runs, word) => {
            const last = runs.at(-1);
            if (last?.rtl && (word.rtl || !/[\p{Letter}\p{Number}]/u.test(word.text))) {
                last.text += word.text; last.parts.push(...word.parts);
            } else runs.push(word);
            return runs;
        }, []);
    }, [fullText, fullLength, textEffects, textEffect, effectSpans, mentionSpans, sizeSpans, effectPreference, issue]);
    const shown = groups.flatMap(g => g.parts).filter(p => p.start < displayText.length);
    const draw = useRef<(delta: number) => boolean>(() => false);
    draw.current = delta => {
        elapsed.current += delta; saved.current!.elapsed = elapsed.current;
        let pending = false;
        for (const node of root.current?.querySelectorAll<HTMLElement>('[data-vn-fx-unit]') ?? []) {
            const unit = shown[Number(node.dataset.vnFxUnit)]; if (!unit) continue;
            const prior = saved.current!.births.get(unit.start);
            const birth = effectPreference !== 'full' ? elapsed.current - unit.authoredRevealMs
                : births.current.get(node) ?? (prior?.text === unit.text ? prior.at : elapsed.current);
            births.current.set(node, birth);
            saved.current!.births.set(unit.start, { text: unit.text, at: birth });
            const age = elapsed.current - birth, sampled = sampleTextMotion(unit.motion, unit.ordinal, elapsed.current, age, unit.size);
            node.style.transform = unit.motion.length ? sampled.transform : '';
            node.style.opacity = String(unit.opacity * sampled.opacity);
            if (unit.color) node.style.setProperty('--vn-stack-color', `hsl(${(unit.ordinal * 30 + elapsed.current * .05 * (unit.color.speed ?? 1)) % 360}, 85%, 65%)`);
            else node.style.removeProperty('--vn-stack-color');
            pending ||= unit.continuous || age < unit.revealMs;
        }
        return pending;
    };
    useLayoutEffect(() => {
        alignGradient();
        const nodes = new Set(root.current?.querySelectorAll<HTMLElement>('[data-vn-fx-unit]'));
        for (const node of births.current.keys()) if (!nodes.has(node)) births.current.delete(node);
        const pending = draw.current(0);
        if (effectsPaused || !pending) { unsubscribe.current?.(); unsubscribe.current = null; }
        else if (!unsubscribe.current) unsubscribe.current = subscribeTextAnimation(delta => {
            if (draw.current(delta)) return true; unsubscribe.current = null; return false;
        });
    });
    useLayoutEffect(() => {
        if (!gradientBackground || !root.current?.parentElement || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(alignGradient);
        observer.observe(root.current); observer.observe(root.current.parentElement); return () => observer.disconnect();
    }, [gradientBackground]);
    useLayoutEffect(() => () => { unsubscribe.current?.(); unsubscribe.current = null; births.current.clear(); }, []);
    const visibleGlossary = glossaryMatches?.filter(m => m.end <= displayText.length) ?? [];
    let index = 0;
    const displayIssue=issue || groups.some(g=>g.parts.some(p=>p.invalidGroup))&&'group-limit';
    return <span ref={root} dir="auto" data-vn-text-stack data-vn-text-effect-issue={displayIssue || undefined} title={displayIssue ? t('textEffects.invalid', 'Some text effects cannot be shown. Check this line’s effects.') : undefined} style={gradientBackground ? { ...gradientStyle, position: 'relative' } : gradientStyle}>
        {groups.map(group => {
            if (group.start >= displayText.length) return null;
            const match = !group.rtl ? visibleGlossary.find(m => m.start < group.start + group.text.length && m.end > group.start) : undefined;
            return <span key={group.start} dir={group.rtl ? 'rtl' : undefined} style={{ unicodeBidi: group.rtl ? 'embed' : undefined, whiteSpace: group.rtl || /^\s+$/.test(group.text) || freelyWrapping.test(group.text) || group.text.length > 40 ? undefined : 'nowrap', ...(match ? { cursor: 'help' } : {}) }} {...(match ? glossarySpanProps(match.entryId, onGlossaryHover) : {})}>
                {group.parts.map(unit => {
                    if (unit.start >= displayText.length) return null;
                    const revealed = textClusters(unit.text).filter(c => unit.start + c.end <= displayText.length).map(c => c.text).join('');
                    const n = index++;
                    if (!revealed) return null;
                    const mention = mentionSpans?.find(m => unit.start >= m.start && unit.start < m.end);
                    const unitMatch = group.rtl ? visibleGlossary.find(m => unit.start >= m.start && unit.start < m.end) : match && unit.start >= match.start && unit.start < match.end ? match : undefined;
                    const gl = unitMatch ? glossaryTermStyle(unitMatch) : {};
                    const hl = revealHighlight && unit.start >= revealHighlight.start && unit.start < (revealHighlight.end ?? displayText.length) ? revealHighlightStyle(revealHighlight) : {};
                    return <span key={unit.start} data-vn-fx-unit={n} data-vn-fx-start={unit.start} {...(group.rtl && unitMatch ? glossarySpanProps(unitMatch.entryId, onGlossaryHover) : {})} style={{ display: /^\s+$/.test(unit.text) ? undefined : 'inline-block', verticalAlign: 'baseline',
                        ...(unit.fontSize !== undefined ? { fontSize: `${unit.fontSize}em` } : {}), opacity: unit.opacity,
                        ...(gradientBackground ? { backgroundImage: gradientBackground, backgroundClip: 'text', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundRepeat: 'no-repeat' } : {}),
                        ...(unit.color ? { color: 'var(--vn-stack-color)', WebkitTextFillColor: 'var(--vn-stack-color)' } : {}),
                        ...(mention ? mentionStyle(mention) : {}), ...gl, ...hl }}>{revealed}</span>;
                })}
            </span>;
        })}
    </span>;
}
