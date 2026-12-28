import type { VNGlossaryEntry, VNGlossarySettings } from '../types/project';


export interface NeedleMatch {
    start: number;
    end: number;
    id: string;
}

export interface NeedleSpec {
    needle: string;
    id: string;
    caseSensitive?: boolean;
}

export interface CompiledNeedles {
    findMatches(text: string): NeedleMatch[];
}

interface Needle {
    needle: string;
    foldedNeedle: string;
    caseSensitive: boolean;
    id: string;
    order: number;
}

const WORD_CHAR = /[\p{L}\p{N}_]/u;
const isWordChar = (ch: string | undefined): boolean => ch != null && WORD_CHAR.test(ch);

const EMPTY: NeedleMatch[] = [];

export function compileNeedles(specs: NeedleSpec[]): CompiledNeedles | null {
    const needles: Needle[] = [];
    let order = 0;
    for (const spec of specs) {
        const needle = (spec?.needle || '').trim();
        if (!needle) continue;
        needles.push({ needle, foldedNeedle: needle.toLowerCase(), caseSensitive: !!spec.caseSensitive, id: spec.id, order: order++ });
    }
    if (needles.length === 0) return null;

    const memo = new Map<string, NeedleMatch[]>();
    const MEMO_CAP = 50;

    const findMatches = (text: string): NeedleMatch[] => {
        if (!text) return EMPTY;
        const hit = memo.get(text);
        if (hit) return hit;

        const folded = text.toLowerCase();
        type Candidate = NeedleMatch & { order: number };
        const candidates: Candidate[] = [];

        for (const n of needles) {
            const haystack = n.caseSensitive ? text : folded;
            const needle = n.caseSensitive ? n.needle : n.foldedNeedle;
            let idx = haystack.indexOf(needle);
            while (idx !== -1) {
                const end = idx + needle.length;
                const leftOk = !isWordChar(needle[0]) || !isWordChar(text[idx - 1]);
                const rightOk = !isWordChar(needle[needle.length - 1]) || !isWordChar(text[end]);
                if (leftOk && rightOk) candidates.push({ start: idx, end, id: n.id, order: n.order });
                idx = haystack.indexOf(needle, idx + 1);
            }
        }
        if (candidates.length === 0) {
            memo.set(text, EMPTY);
            return EMPTY;
        }

        candidates.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start) || a.order - b.order);
        const kept: NeedleMatch[] = [];
        let lastEnd = -1;
        for (const c of candidates) {
            if (c.start >= lastEnd) {
                kept.push({ start: c.start, end: c.end, id: c.id });
                lastEnd = c.end;
            }
        }

        if (memo.size >= MEMO_CAP) {
            const oldest = memo.keys().next().value;
            if (oldest !== undefined) memo.delete(oldest);
        }
        memo.set(text, kept);
        return kept;
    };

    return { findMatches };
}


export interface GlossaryMatch {
    start: number;
    end: number;
    entryId: string;
}

export interface CompiledGlossary {
    hasEntries: boolean;
    findMatches(text: string): GlossaryMatch[];
}

export function compileGlossary(
    glossary: { entries: Record<string, VNGlossaryEntry>; settings?: VNGlossarySettings } | undefined | null
): CompiledGlossary | null {
    if (!glossary || glossary.settings?.enabled === false) return null;

    const specs: NeedleSpec[] = [];
    for (const entry of Object.values(glossary.entries || {})) {
        if (!entry || entry.enabled === false) continue;
        const caseSensitive = !!entry.caseSensitive;
        for (const raw of [entry.term, ...(entry.alternatives || [])]) {
            specs.push({ needle: raw, id: entry.id, caseSensitive });
        }
    }
    const compiled = compileNeedles(specs);
    if (!compiled) return null;

    const mapped = new WeakMap<NeedleMatch[], GlossaryMatch[]>();
    return {
        hasEntries: true,
        findMatches: (text: string): GlossaryMatch[] => {
            const inner = compiled.findMatches(text);
            let out = mapped.get(inner);
            if (!out) {
                out = inner.map(m => ({ start: m.start, end: m.end, entryId: m.id }));
                mapped.set(inner, out);
            }
            return out;
        },
    };
}
