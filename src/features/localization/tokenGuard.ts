import { groupTagMatcher, groupedTextIssue, type TextEffectGroups } from '../dialogue-effects/groups';
import { dialogueTagMatcher, knownTagKind } from '../../components/live-preview/dialogueTextCodes';

export type TokenKind = 'variable' | 'pause' | 'br' | 'size' | 'effect' | 'group';

export interface TextToken {
    raw: string;
    kind: TokenKind;
    normalized: string;
}

const VARIABLE_RE = /\{([^}]+)\}/g;

export function extractTokens(text: string, groups?: TextEffectGroups): TextToken[] {
    if (!text) return [];
    const found: (TextToken & { at: number })[] = [];

    const variables = new RegExp(VARIABLE_RE.source, 'g');
    for (let m = variables.exec(text); m; m = variables.exec(text)) {
        found.push({ raw: m[0], kind: 'variable', normalized: m[0], at: m.index });
    }

    if(groups!==undefined) for(const m of text.matchAll(groupTagMatcher()))found.push({raw:m[0],kind:'group',normalized:m[0],at:m.index!});
    const tags = dialogueTagMatcher();
    for (let m = tags.exec(text); m; m = tags.exec(text)) {
        const [raw, closing, name, amount] = m;
        const lower = name.toLowerCase();
        const kind = knownTagKind(lower);
        if (!kind) continue;
        found.push({
            raw,
            kind: kind === 'effect' ? 'effect' : kind,
            normalized: `[${closing}${lower}${amount ? ` ${amount}` : ''}]`,
            at: m.index,
        });
    }

    return found.sort((a, b) => a.at - b.at).map(({ at: _at, ...token }) => token);
}

export function describeTokens(text: string, groups?: TextEffectGroups): string {
    const tokens = extractTokens(text, groups);
    if (!tokens.length) return '';
    const seen: string[] = [];
    for (const t of tokens) if (!seen.includes(t.raw)) seen.push(t.raw);
    const variables = seen.filter(r => r.startsWith('{'));
    const isBreak = (r: string) => /^\[br\]$/i.test(r);
    const isSize = (r: string) => /^\[\/?size\b/i.test(r);
    const breaks = seen.filter(isBreak);
    const sizes = seen.filter(isSize);
    const codes = seen.filter(r => r.startsWith('[') && !isBreak(r) && !isSize(r));
    const parts: string[] = [];
    if (variables.length) parts.push(`Keep ${variables.join(' ')} exactly — the game fills ${variables.length > 1 ? 'these in' : 'this in'}.`);
    if (codes.length) parts.push(`Keep ${codes.join(' ')} exactly — ${codes.length > 1 ? 'these are' : 'this is'} a text effect, not words.`);
    if (breaks.length) parts.push(`Keep ${breaks.join(' ')} where the line should break — ${breaks.length > 1 ? 'they start new lines' : 'it starts a new line'}, not words.`);
    if (sizes.length) parts.push(`Keep ${sizes.join(' ')} exactly, around the words that should change size.`);
    return parts.join(' ');
}

export interface TokenComparison {
    ok: boolean;
    missing: string[];
    added: string[];
}

export function compareTokens(source: string, translation: string, groups?: TextEffectGroups): TokenComparison {
    const tally = (text: string) => {
        const counts = new Map<string, number>();
        for (const t of extractTokens(text, groups)) counts.set(t.normalized, (counts.get(t.normalized) || 0) + 1);
        return counts;
    };
    const malformed=groups!==undefined&&!!groupedTextIssue(translation,groups);
    const from = tally(source);
    const to = tally(translation);
    const missing: string[] = [];
    const added: string[] = malformed ? ['[fx: check paired effect markers]'] : [];

    for (const [token, count] of from) {
        for (let i = 0; i < count - (to.get(token) || 0); i++) missing.push(token);
    }
    for (const [token, count] of to) {
        for (let i = 0; i < count - (from.get(token) || 0); i++) added.push(token);
    }
    return { ok: missing.length === 0 && added.length === 0, missing, added };
}

const MARKER_STYLES: { make: (index: number) => string; pattern: string }[] = [
    { make: i => `%%${i}%%`, pattern: '%%(\\d+)%%' },
    { make: i => `{${i}}`, pattern: '\\{(\\d+)\\}' },
    { make: i => `<${i}>`, pattern: '<(\\d+)>' },
    { make: i => `[${i}]`, pattern: '\\[(\\d+)\\]' },
];

export const MARKER_STYLE_COUNT = MARKER_STYLES.length;

const styleAt = (style: number) => MARKER_STYLES[Math.min(Math.max(style, 0), MARKER_STYLES.length - 1)];

export interface ProtectedText {
    text: string;
    tokens: string[];
}

export function protectTokens(text: string, style = 0, groups?: TextEffectGroups): ProtectedText {
    const tokens: TextToken[] = extractTokens(text, groups);
    if (!tokens.length) return { text, tokens: [] };

    const marker = styleAt(style).make;
    let out = '';
    let cursor = 0;
    const raws: string[] = [];
    for (const token of tokens) {
        const at = text.indexOf(token.raw, cursor);
        if (at < 0) continue;
        out += text.slice(cursor, at) + marker(raws.length);
        raws.push(token.raw);
        cursor = at + token.raw.length;
    }
    return { text: out + text.slice(cursor), tokens: raws };
}

export interface RestoreResult {
    text: string;
    ok: boolean;
    reason?: string;
}

export function restoreTokens(translated: string, tokens: string[], style = 0): RestoreResult {
    if (!tokens.length) return { text: translated, ok: true };

    const { pattern } = styleAt(style);
    const seen = new Map<number, number>();
    const matcher = new RegExp(pattern, 'g');
    for (let m = matcher.exec(translated); m; m = matcher.exec(translated)) {
        const index = Number(m[1]);
        seen.set(index, (seen.get(index) || 0) + 1);
    }

    for (let i = 0; i < tokens.length; i++) {
        const count = seen.get(i) || 0;
        if (count === 0) return { text: translated, ok: false, reason: `${tokens[i]} didn't survive the translation` };
        if (count > 1) return { text: translated, ok: false, reason: `${tokens[i]} came back more than once` };
    }
    for (const index of seen.keys()) {
        if (index >= tokens.length) {
            return { text: translated, ok: false, reason: 'the translator added something that was never sent' };
        }
    }

    const text = translated.replace(new RegExp(pattern, 'g'), (_m, index) => tokens[Number(index)]);
    return { text, ok: true };
}

export function explainMismatch(comparison: TokenComparison): string {
    if (comparison.ok) return '';
    const parts: string[] = [];
    if (comparison.missing.length) parts.push(`missing ${comparison.missing.join(' ')}`);
    if (comparison.added.length) parts.push(`unexpected ${comparison.added.join(' ')}`);
    return `The translation ${parts.join(' and ')} — copy ${comparison.missing.length ? 'it' : 'the original codes'} across exactly as written.`;
}
