import { collectTranslatableText, setIn, type TextSite } from '../localization/walkTranslatable';
import { dialogueTagMatcher, knownTagKind } from '../../components/live-preview/dialogueTextCodes';
import { groupTagMatcher, type TextEffectGroups } from '../dialogue-effects/groups';
import { startOfText } from '../dialogue-effects/model';
import type { VNProject } from '../../types/project';

export interface ReplaceOptions { matchCase?: boolean; wholeWords?: boolean }

export interface ReplaceMatch {
    site: TextSite;
    count: number;
    after: string;
    emptied?: string[];
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function findPattern(find: string, opts: ReplaceOptions = {}): RegExp | null {
    if (!find) return null;
    let source = escapeRegExp(find);
    if (opts.wholeWords) source = `(?<![\\p{L}\\p{N}_])${source}(?![\\p{L}\\p{N}_])`;
    return new RegExp(source, opts.matchCase ? 'gu' : 'giu');
}

const getIn = (root: unknown, path: (string | number)[]): unknown =>
    path.reduce<any>((value, key) => (value == null ? undefined : value[key]), root);

export function codeSpans(text: string): [number, number][] {
    const spans: [number, number][] = [];
    for (const m of text.matchAll(dialogueTagMatcher())) if (knownTagKind(m[2])) spans.push([m.index!, m.index! + m[0].length]);
    for (const m of text.matchAll(groupTagMatcher())) spans.push([m.index!, m.index! + m[0].length]);
    return spans;
}

function storyMatches(text: string, pattern: RegExp): [number, number, string][] {
    const spans = codeSpans(text);
    const out: [number, number, string][] = [];
    pattern.lastIndex = 0;
    for (const m of text.matchAll(pattern)) {
        const start = m.index!, end = start + m[0].length;
        if (!m[0].length || spans.some(([a, b]) => start < b && end > a)) continue;
        out.push([start, end, m[0]]);
    }
    return out;
}

function replaceOutsideCodes(text: string, pattern: RegExp, replaceWith: string): { after: string; count: number } {
    const found = storyMatches(text, pattern);
    let after = '', last = 0;
    for (const [start, end] of found) { after += text.slice(last, start) + replaceWith; last = end; }
    return { after: after + text.slice(last), count: found.length };
}

const groupsPath = (path: (string | number)[]) => [...path.slice(0, -1), path.at(-1) === 'name' ? 'nameTextEffectGroups' : 'textEffectGroups'];
function dropEmptied(before: string, after: string): { after: string; emptied?: string[] } {
    const empty = /\[fx ([A-Za-z0-9_-]{1,80})\](\s*)\[\/fx \1\]/g, was = new Set([...before.matchAll(empty)].map(m => m[1])), emptied: string[] = [];
    const clean = after.replace(empty, (all, id, space) => { if (was.has(id)) return all; emptied.push(id); return space; });
    return emptied.length ? { after: clean, emptied } : { after };
}

export function findMatches(project: VNProject, find: string, replaceWith: string, opts: ReplaceOptions = {}): ReplaceMatch[] {
    const pattern = findPattern(find, opts);
    if (!pattern) return [];
    const seen = new Set<string>();
    const matches: ReplaceMatch[] = [];
    for (const site of collectTranslatableText(project)) {
        const key = JSON.stringify(site.path);
        if (seen.has(key)) continue;
        seen.add(key);
        if (getIn(project, site.path) !== site.value) continue;
        const { after, count } = replaceOutsideCodes(site.value, pattern, replaceWith);
        if (!count) continue;
        matches.push({ site, count, ...dropEmptied(site.value, after) });
    }
    return matches;
}

export function replaceUpdate(project: VNProject, chosen: ReplaceMatch[]): { patch: Partial<VNProject>; changed: number } {
    let next: VNProject = project;
    let changed = 0;
    for (const m of chosen) {
        if (getIn(next, m.site.path) !== m.site.value) continue;
        next = setIn(next, m.site.path, m.after);
        const at = groupsPath(m.site.path), kept = m.emptied && getIn(next, at) as TextEffectGroups | undefined;
        if (Array.isArray(kept?.groups)) next = setIn(next, at, { ...kept, groups: kept!.groups.filter(g => !m.emptied!.includes(g.id)) });
        changed++;
    }
    const patch: Partial<VNProject> = {};
    for (const key of Object.keys(next) as (keyof VNProject)[]) {
        if (next[key] !== project[key]) (patch as any)[key] = next[key];
    }
    return { patch, changed };
}

export function matchSnippet(text: string, find: string, opts: ReplaceOptions = {}, room = 40): { before: string; match: string; rest: string } | null {
    const pattern = findPattern(find, opts);
    if (!pattern) return null;
    const first = storyMatches(text, pattern)[0];
    if (!first) return null;
    const [at, stop, match] = first;
    const start = startOfText(text, Math.max(0, at - room)).length;
    const end = stop + startOfText(text.slice(stop), room).length;
    return {
        before: (start > 0 ? '…' : '') + text.slice(start, at),
        match,
        rest: text.slice(stop, end) + (end < text.length ? '…' : ''),
    };
}
