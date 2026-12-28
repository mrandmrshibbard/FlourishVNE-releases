import { CommandType, VNCommand } from '../../features/scene/types';
import { TEXT_EFFECT_TYPES } from '../../features/scene/textEffects';
import { groupTextView, type TextEffectGroups, type TextEffectGroup } from '../../features/dialogue-effects/groups';

export const DEFAULT_PAUSE_MS = 400;

export const EFFECT_TAGS: ReadonlySet<string> = new Set<string>(TEXT_EFFECT_TYPES);

type Token =
    | { kind: 'text'; value: string }
    | { kind: 'pause'; ms: number }
    | { kind: 'br' }
    | { kind: 'open'; effect: string; intensity?: number; group?: TextEffectGroup }
    | { kind: 'close'; effect: string };

const TAG_RE = /\[(\/?)([a-z][a-z-]*)(?:\s+(\d+(?:\.\d+)?))?\]/gi;

export type DialogueTagKind = 'pause' | 'br' | 'effect' | 'size';

export const knownTagKind = (name: string): DialogueTagKind | null => {
    const n = name.toLowerCase();
    return n === 'pause' ? 'pause' : n === 'br' ? 'br' : n === 'size' ? 'size' : EFFECT_TAGS.has(n) ? 'effect' : null;
};

const STANDALONE_TAGS = new Set<DialogueTagKind>(['pause', 'br']);

const WRAPPER_TAGS = new Set<DialogueTagKind>(['effect', 'size']);

export const dialogueTagMatcher = (): RegExp => new RegExp(TAG_RE.source, 'gi');

export const tokenizeDialogueText = (raw: string, groups?: TextEffectGroups): Token[] => {
    const out: Token[] = [];
    let last = 0;
    const openNames: string[] = [];
    const pushText = (value: string) => {
        if (!value) return;
        const prev = out[out.length - 1];
        if (prev && prev.kind === 'text') prev.value += value;
        else out.push({ kind: 'text', value });
    };
    const grouped = groups !== undefined && !groupTextView(raw, groups).issue;
    const matcher = grouped ? new RegExp(TAG_RE.source.replace('[a-z][a-z-]*','[a-zA-Z][a-zA-Z-]*') + '|\\[(\\/?)fx ([A-Za-z0-9_-]{1,80})\\]', 'g') : new RegExp(TAG_RE.source, 'gi');
    for (let m = matcher.exec(raw); m; m = matcher.exec(raw)) {
        if (m[5]) {
            pushText(raw.slice(last,m.index));
            const group = groups!.groups.find(g => g.id === m[5])!;
            out.push(m[4] ? { kind:'close',effect:'group:'+group.id } : { kind:'open',effect:'group:'+group.id,group });
            last=m.index+m[0].length; continue;
        }
        const [whole, slash, rawName, num] = m;
        const name = rawName.toLowerCase();
        const known = knownTagKind(name);
        if (!known || (slash && STANDALONE_TAGS.has(known))) { pushText(raw.slice(last, m.index) + whole); last = m.index + whole.length; continue; }
        if (known === 'size' && !slash && num === undefined) { pushText(raw.slice(last, m.index) + whole); last = m.index + whole.length; continue; }
        if (WRAPPER_TAGS.has(known) && slash && !openNames.includes(name)) {
            pushText(raw.slice(last, m.index) + whole);
            last = m.index + whole.length;
            continue;
        }
        pushText(raw.slice(last, m.index));
        if (known === 'pause') {
            out.push({ kind: 'pause', ms: num !== undefined ? Math.max(0, parseFloat(num) * 1000) : DEFAULT_PAUSE_MS });
        } else if (known === 'br') {
            out.push({ kind: 'br' });
        } else if (slash) {
            openNames.splice(openNames.lastIndexOf(name), 1);
            out.push({ kind: 'close', effect: name });
        } else {
            openNames.push(name);
            out.push({ kind: 'open', effect: name, ...(num !== undefined ? { intensity: parseFloat(num) } : {}) });
        }
        last = m.index + whole.length;
    }
    pushText(raw.slice(last));
    return out;
};

export interface ParsedDialogueCodes {
    segments: string[];
    pausesMs: number[];
}

export const parseDialogueTextCodes = (raw: string, groups?: TextEffectGroups): ParsedDialogueCodes => {
    const segments: string[] = [];
    const pausesMs: number[] = [];
    let current = '';
    for (const token of tokenizeDialogueText(raw, groups)) {
        if (token.kind === 'text') current += token.value;
        else if (token.kind === 'br') current += '\n';
        else if (token.kind === 'pause') { segments.push(current); current = ''; pausesMs.push(token.ms); }
    }
    segments.push(current);
    return { segments, pausesMs };
};

export const stripDialogueTextCodes = (raw: string, groups?: TextEffectGroups): string =>
    parseDialogueTextCodes(raw, groups).segments.join('');

export interface EffectSpan {
    start: number;
    end: number;
    effect: string;
    intensity?: number;
    speed?: number;
    group?: TextEffectGroup;
}

export interface SizeSpan {
    start: number;
    end: number;
    scale: number;
}

export interface ProcessedDialogueText {
    cleanText: string;
    pauses: Array<{ index: number; ms: number }>;
    effectSpans: EffectSpan[];
    sizeSpans: SizeSpan[];
}

export const processDialogueText = (
    raw: string,
    interpolate: (segment: string) => string,
    groups?: TextEffectGroups,
): ProcessedDialogueText => {
    let cleanText = '';
    const pauses: Array<{ index: number; ms: number }> = [];
    const effectSpans: EffectSpan[] = [];
    const sizeSpans: SizeSpan[] = [];
    const open: Array<{ effect: string; intensity?: number; start: number; group?: TextEffectGroup }> = [];
    const closeSpan = (o: { effect: string; intensity?: number; start: number; group?: TextEffectGroup }, end: number) => {
        if (end <= o.start) return;
        if (o.effect === 'size') sizeSpans.push({ start: o.start, end, scale: o.intensity ?? 1 });
        else effectSpans.push({ start: o.start, end, effect: o.effect, intensity: o.intensity, ...(o.group ? { group:o.group } : {}) });
    };

    for (const token of tokenizeDialogueText(raw, groups)) {
        if (token.kind === 'text') {
            cleanText += interpolate(token.value);
        } else if (token.kind === 'br') {
            cleanText += '\n';
        } else if (token.kind === 'pause') {
            pauses.push({ index: cleanText.length, ms: token.ms });
        } else if (token.kind === 'open') {
            open.push({ effect: token.effect, intensity: token.intensity, start: cleanText.length, ...(token.group ? {group:token.group} : {}) });
        } else {
            const at = [...open].reverse().findIndex(o => o.effect === token.effect);
            if (at === -1) continue;
            const idx = open.length - 1 - at;
            const [o] = open.splice(idx, 1);
            closeSpan(o, cleanText.length);
        }
    }
    for (const o of open) closeSpan(o, cleanText.length);
    effectSpans.sort((a, b) => a.start - b.start || a.end - b.end);
    sizeSpans.sort((a, b) => a.start - b.start || a.end - b.end);
    return { cleanText, pauses, effectSpans, sizeSpans };
};

export const smartJoin = (prev: string, next: string): string => {
    if (!prev || !next) return prev + next;
    const nextStartsWord = /[\p{L}\p{N}]/u.test(next[0]);
    const prevEndsJoiner = /[\s\p{Pd}([{«"'‘“]$/u.test(prev);
    return nextStartsWord && !prevEndsJoiner ? `${prev} ${next}` : prev + next;
};


export interface PunctuationPacingCfg {
    commaMs: number;
    sentenceMs: number;
    ellipsisMs: number;
}

export const DEFAULT_PUNCTUATION_PACING: PunctuationPacingCfg = { commaMs: 150, sentenceMs: 300, ellipsisMs: 450 };

const COMMA_CLASS = new Set([',', ';', ':']);
const SENTENCE_CLASS = new Set(['.', '!', '?']);
const CLOSERS = new Set(['"', '”', '’', "'", ')', ']', '}', '»']);
const DIGIT = /[0-9]/;

export const punctuationPauses = (
    cleanText: string,
    cfg: PunctuationPacingCfg
): Array<{ index: number; ms: number }> => {
    const out: Array<{ index: number; ms: number }> = [];
    let i = 0;
    while (i < cleanText.length) {
        const ch = cleanText[i];
        const isComma = COMMA_CLASS.has(ch);
        const isSentence = SENTENCE_CLASS.has(ch);
        const isEllipsisChar = ch === '…';
        if (!isComma && !isSentence && !isEllipsisChar) { i++; continue; }
        if ((ch === '.' || ch === ',' || ch === ':')
            && DIGIT.test(cleanText[i - 1] ?? '') && DIGIT.test(cleanText[i + 1] ?? '')) {
            i++;
            continue;
        }
        let dots = 0;
        let strongest: 'comma' | 'sentence' | 'ellipsis' = 'comma';
        let j = i;
        while (j < cleanText.length) {
            const c = cleanText[j];
            if (c === '…') { strongest = 'ellipsis'; j++; continue; }
            if (c === '.') { dots++; if (dots >= 2) strongest = 'ellipsis'; else if (strongest === 'comma') strongest = 'sentence'; j++; continue; }
            if (SENTENCE_CLASS.has(c)) { if (strongest === 'comma') strongest = 'sentence'; j++; continue; }
            if (COMMA_CLASS.has(c)) { j++; continue; }
            break;
        }
        while (j < cleanText.length && CLOSERS.has(cleanText[j])) j++;
        if (j < cleanText.length) {
            const ms = strongest === 'ellipsis' ? cfg.ellipsisMs : strongest === 'sentence' ? cfg.sentenceMs : cfg.commaMs;
            if (ms > 0) out.push({ index: j, ms });
        }
        i = j;
    }
    return out;
};

export const walkToAppendGroupHead = (commands: VNCommand[] | undefined, index: number): number => {
    if (!commands) return index;
    let i = Math.max(0, Math.min(index, commands.length - 1));
    while (i > 0) {
        const cmd = commands[i] as any;
        if (cmd?.type === CommandType.Dialogue && cmd.append) i--;
        else break;
    }
    return i;
};
