import type { VNProject } from '../../types/project';
import type { VNCharacter } from '../character/types';
import { characterBook, NARRATOR_WORDS, norm } from './scriptNames';

export type Speaker = { kind: 'narrator' } | { kind: 'character'; id: string } | { kind: 'new'; name: string };
export interface ScriptLine { speaker: Speaker; text: string;  name?: string }

export function findCharacterByName(characters: VNProject['characters'], name: string): VNCharacter | undefined {
    const id = characterBook(characters).find(name);
    return id === undefined ? undefined : characters[id]?.id === id ? characters[id] : Object.values(characters).find(c => c.id === id);
}

export function looksLikeSpeaker(name: string, characters: VNProject['characters']): boolean {
    const n = name.trim();
    if (!n || n.length > 40) return false;
    if (NARRATOR_WORDS.has(norm(n)) || findCharacterByName(characters, n)) return true;
    if (!/\p{L}|^[¿?？]+$|\p{Extended_Pictographic}/u.test(n)) return false;
    const words = n.split(/\s+/);
    if (/[\p{Lu}\p{Ll}]/u.test(n)) return words.length <= 3 && words.every(w => /^[\p{Lu}\d]/u.test(w));
    return words.length === 1 && n.length <= 12;
}

export function cutSpeaker(line: string, characters: VNProject['characters'], isName = (name: string) => !!findCharacterByName(characters, name)): { name: string; rest: string } | null {
    let found: { name: string; rest: string } | null = null, colons = 0;
    for (const m of line.matchAll(/[:：]/g)) {
        if (++colons > 5) break;
        const name = line.slice(0, m.index).trim(), rest = line.slice(m.index! + 1);
        if (name && rest.trim() && isName(name)) found = { name, rest };
    }
    if (found) return found;
    const m = line.match(/^\s*([^:：\n]{1,40}?)\s*[:：]([\s\S]*)$/u);
    return m && m[2].trim() && looksLikeSpeaker(m[1], characters) ? { name: m[1].trim(), rest: m[2] } : null;
}

export function splitSpeaker(line: string, characters: VNProject['characters']): { name?: string; text: string } {
    const cut = cutSpeaker(line, characters);
    return cut ? { name: cut.name, text: cut.rest.trim() } : { text: line.trim() };
}

export function speakerFor(name: string, characters: VNProject['characters']): Speaker {
    const c = findCharacterByName(characters, name);
    if (!c && NARRATOR_WORDS.has(norm(name))) return { kind: 'narrator' };
    return c ? { kind: 'character', id: c.id } : { kind: 'new', name: name.trim().replace(/\s+/g, ' ') };
}

export function readTypedLine(line: string, characters: VNProject['characters'], current: Speaker): ScriptLine | null {
    const { name, text } = splitSpeaker(line, characters);
    if (!text) return null;
    return name ? { speaker: speakerFor(name, characters), text, name } : { speaker: current, text };
}

export function readPastedLines(block: string, characters: VNProject['characters']): ScriptLine[] {
    const out: ScriptLine[] = [];
    for (const raw of block.replace(/\r\n?/g, '\n').split('\n')) {
        if (!raw.trim()) continue;
        const { name, text } = splitSpeaker(raw, characters);
        out.push(name ? { speaker: speakerFor(name, characters), text, name } : { speaker: { kind: 'narrator' }, text });
    }
    return out;
}

export function newNames(lines: ScriptLine[]): string[] {
    const seen = new Map<string, string>();
    for (const l of lines) if (l.speaker.kind === 'new' && !seen.has(norm(l.speaker.name))) seen.set(norm(l.speaker.name), l.speaker.name);
    return [...seen.values()];
}

const NEW_CHARACTER_COLORS = ['#F472B6', '#60A5FA', '#34D399', '#FBBF24', '#A78BFA', '#F87171', '#2DD4BF', '#FB923C'];
const randomId = () => Math.random().toString(36).substring(2, 9);

export function makeCharacter(name: string, index: number): VNCharacter {
    const exprId = `expr-${randomId()}`;
    return {
        id: `char-${randomId()}`, name, color: NEW_CHARACTER_COLORS[index % NEW_CHARACTER_COLORS.length], baseImageUrl: null, layers: {},
        expressions: { [exprId]: { id: exprId, name: 'Default', layerConfiguration: {} } },
    } as VNCharacter;
}
