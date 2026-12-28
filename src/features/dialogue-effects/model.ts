import { TEXT_EFFECT_TYPES, type TextEffectName } from '../scene/textEffects';
import type { VNDialogueTextEffect } from '../scene/types';
import { actionSites } from '../dialogue-actions/actionWalk';

export interface TextEffectRow {
    id: string;
    type: TextEffectName;
    enabled?: boolean;
    speed?: number;
    intensity?: number;
}
export interface TextEffectStack { version: 1; effects: TextEffectRow[]; }
export interface TextEffectSource {
    textEffectDisabled?: boolean;
    textEffect?: VNDialogueTextEffect;
    textEffects?: TextEffectStack;
}
export type EffectResolution =
    | { kind: 'legacy'; effect?: VNDialogueTextEffect }
    | { kind: 'stack'; stack: TextEffectStack; inherited: boolean }
    | { kind: 'disabled' }
    | { kind: 'invalid'; issue: string };
export const MAX_TEXT_EFFECT_ROWS = 8;
export function projectUsesTextStacks(project: { characters?: Record<string, any>; scenes?: Record<string, any>; commonEvents?: Record<string, any> }): boolean {
    return Object.values(project.characters ?? {}).some(c => c?.textEffects !== undefined || c?.nameTextEffects !== undefined || c?.nameTextEffectGroups !== undefined)
        || [...Object.values(project.scenes ?? {}), ...Object.values(project.commonEvents ?? {})].some(s => s?.commands?.some((c: any) => c?.textEffects !== undefined || c?.textEffectGroups !== undefined))
        || actionSites(project).some(s => s.action.type === 'DisplayDialogue' && ((s.action as any).textEffects !== undefined || (s.action as any).textEffectGroups !== undefined));
}
const ramp = new Set(['shrink', 'grow', 'shrink-fade', 'grow-fade']);
export const isRampEffect = (type: string) => ramp.has(type);
const record = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const safeId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 512
    && !['__proto__', 'constructor', 'prototype'].includes(v);

export function textEffectStackIssue(value: unknown): string | undefined {
    if (!record(value) || value.version !== 1 || !Array.isArray(value.effects)) return 'format';
    if (value.effects.length > MAX_TEXT_EFFECT_ROWS) return 'limit';
    const ids = new Set<string>();
    for (const row of value.effects) {
        if (!record(row) || !safeId(row.id) || ids.has(row.id) || !TEXT_EFFECT_TYPES.includes(row.type)) return 'effect';
        ids.add(row.id);
        if (row.enabled !== undefined && typeof row.enabled !== 'boolean') return 'enabled';
        if (row.speed !== undefined && (typeof row.speed !== 'number' || !Number.isFinite(row.speed) || row.speed < .1 || row.speed > 5)) return 'speed';
        if (row.intensity !== undefined && (typeof row.intensity !== 'number' || !Number.isFinite(row.intensity) || row.intensity < 0 || row.intensity > 3)) return 'intensity';
    }
}

export function resolveTextEffects(line: TextEffectSource, character?: TextEffectSource): EffectResolution {
    if (line.textEffectDisabled) return { kind: 'disabled' };
    if (line.textEffects !== undefined) {
        const issue = textEffectStackIssue(line.textEffects);
        return issue ? { kind: 'invalid', issue } : { kind: 'stack', stack: line.textEffects, inherited: false };
    }
    if (line.textEffect) return { kind: 'legacy', effect: line.textEffect };
    if (character?.textEffects !== undefined) {
        const issue = textEffectStackIssue(character.textEffects);
        return issue ? { kind: 'invalid', issue } : { kind: 'stack', stack: character.textEffects, inherited: true };
    }
    return { kind: 'legacy', effect: character?.textEffect };
}

export function resolvedTextEffectFields(line: TextEffectSource, character?: TextEffectSource): Pick<TextEffectSource, 'textEffect' | 'textEffects'> {
    const resolution = resolveTextEffects(line, character);
    if (resolution.kind === 'legacy') return { textEffect: resolution.effect };
    if (resolution.kind === 'stack') return { textEffect: undefined, textEffects: resolution.stack };
    if (resolution.kind === 'invalid') return { textEffect: undefined, textEffects: line.textEffects !== undefined ? line.textEffects : character?.textEffects };
    return { textEffect: undefined };
}

export interface LegacyEffectSpan { start: number; end: number; effect: string; speed?: number; intensity?: number; }
export function legacyEffectAt(spans: readonly LegacyEffectSpan[], index: number): LegacyEffectSpan | undefined {
    let winner: LegacyEffectSpan | undefined;
    for (const span of spans) {
        if (index < span.start || index >= span.end) continue;
        if (!winner || span.start > winner.start || span.start === winner.start && span.end < winner.end) winner = span;
    }
    return winner;
}

export interface TextCluster { text: string; start: number; end: number; }
let graphemes: Intl.Segmenter, words: Intl.Segmenter;
export function textWords(text: string): Array<{ segment: string; index: number }> {
    if (typeof Intl.Segmenter !== 'function') return Array.from(text.matchAll(/\s+|\S+/gu), m => ({ segment: m[0], index: m.index! }));
    words ??= new Intl.Segmenter(undefined, { granularity: 'word' });
    return Array.from(words.segment(text));
}
export function textClusters(text: string): TextCluster[] {
    if (typeof Intl.Segmenter !== 'function') return textWords(text).map(p => ({ text: p.segment, start: p.index, end: p.index + p.segment.length }));
    graphemes ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(graphemes.segment(text), part =>
        ({ text: part.segment, start: part.index, end: part.index + part.segment.length }));
}
const wholeCharacter = /(?:\r\n|[\u{1f1e6}-\u{1f1ff}]{2}|[\s\S])(?:[\p{M}\u0e33\u0eb3\u200c\u{1f3fb}-\u{1f3ff}\u{e0020}-\u{e007f}]|\u200d\S?)*/gu;
export function textCharacters(text: string): TextCluster[] {
    if (typeof Intl.Segmenter === 'function') return textClusters(text);
    return Array.from(text.matchAll(wholeCharacter), m => ({ text: m[0], start: m.index!, end: m.index! + m[0].length }));
}
export const firstCharacter = (text: string): string => textCharacters(text)[0]?.text ?? '';
export function startOfText(text: string, max: number): string {
    if (text.length <= max) return text;
    if (text.charCodeAt(max) < 0x300) return text.slice(0, max);
    let end = 0;
    for (const c of textCharacters(text.slice(0, max + 40))) { if (c.end > max) break; end = c.end; }
    return text.slice(0, end);
}

export function stackChannels(stack: TextEffectStack, progress: number, preference: 'full' | 'reduced' | 'off' = 'full') {
    const issue = textEffectStackIssue(stack);
    if (issue) throw Error(`Invalid text effects: ${issue}`);
    return composeTextEffectChannels(stack.effects, progress, preference);
}
export function composeTextEffectChannels(rows: readonly TextEffectRow[], progress: number, preference: 'full' | 'reduced' | 'off' = 'full') {
    const active = preference === 'off' ? [] : rows.filter(row => row.enabled !== false);
    const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    let size = 1, opacity = 1;
    for (const row of active) {
        if (!isRampEffect(row.type)) continue;
        const amount = .5 * (row.intensity ?? 1);
        size *= row.type.startsWith('grow') ? Math.min(4, 1 + amount * p) : Math.max(.2, 1 - amount * p);
        if (row.type === 'shrink-fade') opacity *= Math.max(.15, 1 - 1.2 * amount * p);
        if (row.type === 'grow-fade') opacity *= Math.min(1, .25 + p * 1.1);
    }
    return { size: Math.max(.2, Math.min(4, size)), opacity: Math.max(0, Math.min(1, opacity)),
        color: preference === 'full' ? active.filter(row => row.type === 'rainbow').at(-1) : undefined,
        motion: preference === 'full' ? active.filter(row => !isRampEffect(row.type) && row.type !== 'rainbow') : [],
    };
}
