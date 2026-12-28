import type { VNProject } from '../../types/project';
import type { VNCharacter } from '../character/types';
import type { VNScene, VNCommand } from '../scene/types';
import { CommandType } from '../scene/types';
import { UIActionType, type VNCondition } from '../../types/shared';
import type { VNVariable } from '../variables/types';
import { startOfText } from '../dialogue-effects/model';
import { groupTagMatcher } from '../dialogue-effects/groups';
import { cutSpeaker, findCharacterByName, looksLikeSpeaker, makeCharacter, speakerFor, type Speaker } from './scriptLines';
import { ELSE_IF_WORDS, ELSE_WORDS, END_IF_WORDS, isPlayerName, norm, projectBooks, soundName, nameBook, type NameBook } from './scriptNames';
import { sceneThatRunsOn } from './storyEnd';
import { conditionWorld, NO_CONDITION, readConditions } from './scriptConditions';

export type ScriptSpeaker = Speaker | { kind: 'player'; name: string };
export interface ScriptCondition { text: string; again: boolean }
export interface IfPart { line: number; raw: string; condition?: ScriptCondition; body: ImportNode[] }
type Cue = 'background' | 'show' | 'hide' | 'music' | 'stopMusic' | 'sound' | 'wait' | 'set';
export type ImportNode =
    | { k: 'line'; line: number; speaker: ScriptSpeaker; text: string }
    | { k: 'cue'; line: number; cue: Cue; arg: string; raw: string }
    | { k: 'choice'; line: number; options: Array<{ text: string; line: number; raw: string; condition?: ScriptCondition; body: ImportNode[] }> }
    | { k: 'if'; line: number; parts: IfPart[] }
    | { k: 'jump'; line: number; target: string };
export interface ImportScene { name: string; line: number; nodes: ImportNode[] }
export type ImportProblem = { line: number; text: string; reason: 'cue' | 'jump' | 'empty-option' | 'command' | 'condition' | 'end-if' };
export interface ParsedScript { scenes: ImportScene[]; problems: ImportProblem[] }

interface Row { line: number; indent: number; text: string }

const CUES: Record<string, Cue> = {
    background: 'background', bg: 'background', backdrop: 'background',
    show: 'show', enter: 'show', hide: 'hide', exit: 'hide',
    music: 'music', song: 'music', sound: 'sound', sfx: 'sound',
    wait: 'wait', pause: 'wait', set: 'set',
};

const BOLD = /(?<![\p{Lu}\p{Ll}\p{N}*_])([*_]?)(\*\*|__(?=[*_]?[\p{Ps}\p{Pi}"'¿¡….]*[\p{L}\p{N}]))(?=[*_]?[^\s*_])((?:(?!\2).)*?[^\s*_][*_]?)\2\1(?![\p{Lu}\p{Ll}\p{N}*_])/gu;
const withoutBold = (s: string) => s.replace(BOLD, '$1$3$1');
function tidyName(line: string): string {
    const text = line.replace(/^\s*([*_]?)(\*\*|__)(?=[^\s*_])((?:(?!\2).)*[^\s*_])\2\1\s*$/u, '$3');
    const parts = text.match(/^([^:：\n]*)([:：])([\s\S]*)$/);
    if (!parts) return text;
    let [, head, colon, rest] = parts;
    const marks = head.match(/^\s*(\*{1,3}|_{1,3})(?=[^\s*_])/)?.[1];
    if (marks) {
        const open = head.indexOf(marks) + marks.length, close = head.indexOf(marks, open);
        if (close >= 0 && (marks.length > 1 || /^\s*(?:[(（]|$)/.test(head.slice(close + marks.length)))) head = head.slice(open, close) + head.slice(close + marks.length);
        else if (close < 0 && rest.trimStart().startsWith(marks)) { head = head.slice(open); rest = rest.trimStart().slice(marks.length); }
    }
    return (head + colon + rest).replace(/^(\s*[^:：(（\n]{1,40}?)\s*[(（][^)）\n]*[)）]\s*([:：])/, '$1$2');
}
const unquote = (s: string) => s.match(/^\s*["“”„«]([^"“”„«»]*)["“”»]\s*$/)?.[1] ?? s;
export const KEEP_QUOTES = '\u00A0';

export function readLine(text: string, characters: VNProject['characters'], isName: (name: string) => boolean = () => false): { speaker: ScriptSpeaker; text: string } {
    const known = (name: string) => !!findCharacterByName(characters, name) || isPlayerName(name) || isName(name);
    const exact = cutSpeaker(text, characters, known), sure = exact && known(exact.name);
    const cut = sure ? exact : cutSpeaker(tidyName(text), characters, known);
    if (!cut) return { speaker: { kind: 'narrator' }, text: withoutBold(text) };
    const speaker = speakerFor(cut.name, characters), kept = new RegExp(`^\\s*${KEEP_QUOTES}`).test(cut.rest);
    return { speaker: speaker.kind === 'new' && isPlayerName(cut.name) ? { kind: 'player', name: speaker.name } : speaker, text: kept ? cut.rest.trim() : unquote(withoutBold(cut.rest.trim())) };
}

export function insideBrackets(text: string): string | null {
    if (!text.startsWith('[') || !text.endsWith(']')) return null;
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '[') depth++; else if (text[i] === ']') depth--;
        if (!depth && i < text.length - 1) return null;
    }
    return depth ? null : text.slice(1, -1).trim();
}

export function readCue(inside: string): { cue: Cue; arg: string } | null {
    const [word, ...rest] = inside.split(/\s+/);
    const kind = CUES[word.toLowerCase()], arg = rest.join(' ').trim();
    if (word.toLowerCase() === 'stop' && /^music$/i.test(arg)) return { cue: 'stopMusic', arg: '' };
    if (kind === 'music' && /^(stop|off|none)$/i.test(arg)) return { cue: 'stopMusic', arg: '' };
    return !kind || (!arg && kind !== 'wait') ? null : { cue: kind, arg };
}

function readPart(inside: string | null): { part: 'if' | 'elseIf' | 'else' | 'end'; condition?: ScriptCondition } | null {
    if (!inside || inside.startsWith('* ')) return null;
    const again = inside.startsWith('*'), said = inside.replace(/^\*\s*/, ''), lower = norm(said);
    if (END_IF_WORDS.has(lower)) return { part: 'end' };
    if (ELSE_WORDS.has(lower)) return { part: 'else' };
    const word = ELSE_IF_WORDS.find(w => lower.startsWith(w + ' ')) ?? (lower.startsWith('if ') ? 'if' : null);
    return word && { part: word === 'if' ? 'if' : 'elseIf', condition: { text: said.slice(word.length).trim(), again } };
}

const OPTION = /^(?:[-*+]\s+)?\\?>/;
export function readOption(text: string): { text: string; condition?: ScriptCondition } {
    const said = text.replace(/^(?:[-*+]\s+)?\\?>+\s*/, ''), m = said.match(/^([\s\S]*?)\s*(\[\*?\s*if\s[^[\]]+\])$/i);
    return m ? { text: m[1], condition: readPart(insideBrackets(m[2]))?.condition } : { text: said };
}

export const readsAsMore = (text: string) => /^(?:#|>|->|→|=>|\[|[-*+]\s+\\?>)/.test(text);

export function readShown(arg: string, isName: (name: string) => boolean): { name: string; face: string; known: boolean } {
    const words = arg.split(/\s+/);
    for (let n = words.length; n >= 1; n--) if (isName(words.slice(0, n).join(' '))) return { name: words.slice(0, n).join(' '), face: words.slice(n).join(' '), known: true };
    return { name: words[0], face: words.slice(1).join(' '), known: false };
}

export function readSet(arg: string, book: NameBook): { name: string; operator: 'add' | 'subtract' | 'set'; value: string | number | boolean } | null {
    const known = book.labels().filter(l => arg.toLowerCase().startsWith(l.toLowerCase())).sort((a, b) => b.length - a.length)
        .map(l => arg.slice(l.length).match(/^\s*(\+=|-=|\+|-|=)\s*(.+)$/)).find(Boolean);
    const m = known ? [arg, arg.slice(0, arg.length - known[0].length), known[1], known[2]]
        : arg.match(/^(.+?)\s*(\+=|-=|=)\s*(.+)$/) ?? arg.match(/^(.+)\s([+-])\s*(.+)$/) ?? arg.match(/^(.+)([+-])\s*(\d.*)$/) ?? arg.match(/^(.+?)\s*([+-])\s*(.+)$/);
    if (!m) return null;
    const raw = m[3].trim(), num = Number(raw);
    return { name: m[1].trim(), operator: m[2].startsWith('+') ? 'add' : m[2].startsWith('-') ? 'subtract' : 'set',
        value: /^(true|false)$/i.test(raw) ? /^true$/i.test(raw) : Number.isFinite(num) ? num : raw.match(/^["“”«]([\s\S]*)["“”»]$/)?.[1] ?? raw };
}

export function readWait(arg: string): { duration: number; waitForInput: boolean; waitIndefinitelyForInput?: true } {
    if (/^(?:for )?(?:a )?click$/i.test(arg)) return { duration: 1, waitForInput: false, waitIndefinitelyForInput: true };
    const n = parseFloat(arg), s = Number.isFinite(n) ? n : 1;
    return { duration: s === 0 ? 0 : Math.max(0.1, Math.min(600, s)), waitForInput: /\bor click$/i.test(arg) };
}

export function parseScript(source: string, characters: VNProject['characters'], defaultSceneName = 'Imported scene'): ParsedScript {
    const rows: Row[] = [];
    source.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n').forEach((raw, i) => {
        const expanded = raw.replace(groupTagMatcher(), '').replace(/\t/g, '    ');
        if (!expanded.trim()) return;
        rows.push({ line: i + 1, indent: expanded.length - expanded.trimStart().length, text: expanded.trim() });
    });
    const problems: ImportProblem[] = [];
    const scenes: ImportScene[] = [];
    const shown = new Set<string>();
    for (const r of rows) {
        const c = readCue(insideBrackets(r.text) ?? '');
        if (c?.cue === 'show' || c?.cue === 'hide') norm(c.arg).split(' ').reduce((start, word) => { const name = start ? `${start} ${word}` : word; shown.add(name); return name; }, '');
    }
    const isShown = (name: string) => /^[^\s:：][^:：]*\([2-9]\)$/.test(name) && looksLikeSpeaker(name.replace(/\(\d+\)$/, ''), characters) || shown.has(norm(name));

    const isLine = (r: Row) => readsAsMore(r.text) && !!findCharacterByName(characters, cutSpeaker(r.text, characters)?.name ?? '');
    const node = (r: Row): ImportNode | null => {
        const jump = isLine(r) ? null : r.text.match(/^(?:->|→|=>)\s*(.+)$/);
        if (jump) return { k: 'jump', line: r.line, target: jump[1].trim() };
        const inside = insideBrackets(r.text);
        if (inside !== null) {
            if (/^next choice$/i.test(inside)) return null;
            const cue = inside.startsWith('*') ? null : readCue(inside);
            if (!cue) { problems.push({ line: r.line, text: r.text, reason: inside.startsWith('*') ? 'command' : 'cue' }); return null; }
            return { k: 'cue', line: r.line, ...cue, raw: r.text };
        }
        return { k: 'line', line: r.line, ...readLine(r.text, characters, isShown) };
    };

    const isHeading = (r: Row) => r.text.startsWith('#') && !isLine(r), isOption = (r: Row) => OPTION.test(r.text) && !isLine(r);

    const block = (i: number, minIndent: number, inIf = false): { nodes: ImportNode[]; next: number } => {
        const nodes: ImportNode[] = [];
        while (i < rows.length && rows[i].indent >= minIndent && !isHeading(rows[i])) {
            const r = rows[i];
            const part = isLine(r) ? null : readPart(insideBrackets(r.text));
            if (part?.part === 'if') { const b = ifBlock(i, minIndent, part.condition!); nodes.push(...b.nodes); i = b.next; continue; }
            if (part) {
                if (inIf) break;
                problems.push({ line: r.line, text: r.text, reason: 'cue' }); i++; continue;
            }
            if (isOption(r)) {
                const choice: Extract<ImportNode, { k: 'choice' }> = { k: 'choice', line: r.line, options: [] };
                const at = r.indent;
                while (i < rows.length && rows[i].indent === at && isOption(rows[i])) {
                    const option = { ...readOption(rows[i].text), line: rows[i].line, raw: rows[i].text, body: [] as ImportNode[] };
                    const sub = block(i + 1, at + 1);
                    option.body = sub.nodes; i = sub.next;
                    if (!option.text) problems.push({ line: option.line, text: '>', reason: 'empty-option' });
                    else choice.options.push(option);
                }
                if (choice.options.length) nodes.push(choice);
                continue;
            }
            const n = node(r);
            if (n) nodes.push(n);
            i++;
        }
        return { nodes, next: i };
    };

    const ifBlock = (i: number, minIndent: number, condition: ScriptCondition): { nodes: ImportNode[]; next: number } => {
        const start = rows[i], parts: IfPart[] = [{ line: start.line, raw: start.text, condition, body: [] }];
        let indented = false;
        for (i++; ;) {
            const deeper = i < rows.length && rows[i].indent > start.indent && !readPart(insideBrackets(rows[i].text)), last = parts[parts.length - 1];
            indented ||= deeper;
            const b = block(i, deeper ? start.indent + 1 : minIndent, true);
            last.body.push(...b.nodes); i = b.next;
            const r = rows[i], part = r && r.indent >= minIndent && !isHeading(r) ? readPart(insideBrackets(r.text)) : null;
            if (part?.part === 'end') { i++; break; }
            if (!part || part.part === 'if') {
                if (deeper) break;
                if (indented && parts.length > 1 && !last.body.length) break;
                problems.push({ line: start.line, text: start.text, reason: 'end-if' });
                if (parts.length === 1) return { nodes: last.body, next: i };
                break;
            }
            i++;
            if (!last.condition) { problems.push({ line: r.line, text: r.text, reason: 'cue' }); continue; }
            parts.push({ line: r.line, raw: r.text, condition: part.condition, body: [] });
        }
        return { nodes: [{ k: 'if', line: start.line, parts }], next: i };
    };

    let i = 0;
    while (i < rows.length) {
        let scene: ImportScene;
        if (isHeading(rows[i])) { scene = { name: rows[i].text.replace(/^#+\s*/, '').trim() || defaultSceneName, line: rows[i].line, nodes: [] }; i++; }
        else scene = { name: defaultSceneName, line: rows[i].line, nodes: [] };
        const b = block(i, 0);
        scene.nodes = b.nodes; i = b.next;
        scenes.push(scene);
    }
    return { scenes, problems };
}

export interface ImportSummary {
    scenes: string[]; lines: number; choices: number;
    newCharacters: string[]; newExpressions: string[]; newBackgrounds: string[]; newSounds: string[]; newVariables: string[];
}
export interface BuiltImport {
    patch: Pick<VNProject, 'scenes' | 'characters' | 'backgrounds' | 'audio' | 'variables'>;
    sceneIds: string[];
    runsOn: VNScene | null;
    summary: ImportSummary;
    problems: ImportProblem[];
}

const rid = (prefix: string) => `${prefix}-${Math.random().toString(36).substring(2, 9)}`;
const xml = (s: string) => s.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]!));

export function placeholderPicture(name: string, note: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f45"/><stop offset="1" stop-color="#151724"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#g)"/><text x="960" y="520" font-family="sans-serif" font-size="96" fill="#e2e8f0" text-anchor="middle">${xml(name)}</text><text x="960" y="620" font-family="sans-serif" font-size="48" fill="#94a3b8" text-anchor="middle">${xml(note)}</text></svg>`;
    const b64 = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(svg))) : Buffer.from(svg, 'utf8').toString('base64');
    return `data:image/svg+xml;base64,${b64}`;
}

export function buildImport(project: VNProject, parsed: ParsedScript, words: { choiceVariable: string; needsPicture: string; commandNames?: string[] }): BuiltImport {
    const characters: Record<string, VNCharacter> = { ...project.characters } as any;
    const backgrounds = { ...project.backgrounds } as Record<string, any>;
    const audio = { ...project.audio } as Record<string, any>;
    const variables = { ...project.variables } as Record<string, any>;
    const scenes = { ...project.scenes };
    const summary: ImportSummary = { scenes: [], lines: 0, choices: 0, newCharacters: [], newExpressions: [], newBackgrounds: [], newSounds: [], newVariables: [] };
    const problems = [...parsed.problems];
    const books = projectBooks(project), commandNames = new Set((words.commandNames ?? []).map(norm));
    const every = (nodes: ImportNode[], visit: (n: ImportNode) => void): void => nodes.forEach(n => {
        visit(n);
        if (n.k === 'choice') n.options.forEach(o => every(o.body, visit));
        if (n.k === 'if') n.parts.forEach(p => every(p.body, visit));
    });
    const everyLine = (visit: (n: ImportNode) => void) => parsed.scenes.forEach(s => every(s.nodes, visit));
    const speakers = new Set<string>();
    everyLine(n => { if (n.k === 'line' && n.speaker.kind === 'new') speakers.add(norm(n.speaker.name)); });

    const character = (name: string): VNCharacter => {
        const found = findCharacterByName(characters as any, name);
        if (found) return found;
        const made = makeCharacter(name.trim(), Object.keys(characters).length);
        characters[made.id] = made; summary.newCharacters.push(made.name);
        return made;
    };
    const speaks = (s: ScriptSpeaker): object => s.kind === 'player' && project.ui?.playerCharacterVarId ? { characterId: null, characterSource: 'player' }
        : { characterId: s.kind === 'character' ? s.id : s.kind === 'narrator' ? null : character(s.name).id };
    const expression = (c: VNCharacter, name?: string): string => {
        const list = Object.values(c.expressions ?? {});
        if (!name) return list[0]?.id ?? '';
        const found = nameBook(list).find(name);
        if (found) return found;
        const id = rid('expr');
        characters[c.id] = { ...characters[c.id], expressions: { ...characters[c.id].expressions, [id]: { id, name, layerConfiguration: {} } } } as VNCharacter;
        summary.newExpressions.push(`${c.name}: ${name}`);
        return id;
    };
    const shownIn = (arg: string) => readShown(arg, name => !!findCharacterByName(characters as any, name) || speakers.has(norm(name)));
    const showTarget = (arg: string): { c: VNCharacter; face?: string } => { const { name, face } = shownIn(arg); return { c: character(name), face: face || undefined }; };
    const newPictures = new Map<string, string>(), newSounds = new Map<string, string>();
    const background = (name: string): string => {
        const found = books.pictures.find(name) ?? newPictures.get(norm(name));
        if (found) return found;
        const id = rid('bg');
        newPictures.set(norm(name), id);
        backgrounds[id] = { id, name, imageUrl: placeholderPicture(name, words.needsPicture) };
        summary.newBackgrounds.push(name);
        return id;
    };
    const sound = (name: string): string => {
        const found = books.sounds.find(name) ?? books.sounds.find(soundName(name)) ?? newSounds.get(norm(soundName(name)));
        if (found) return found;
        const id = rid('audio');
        newSounds.set(norm(soundName(name)), id);
        audio[id] = { id, name, audioUrl: '' };
        summary.newSounds.push(name);
        return id;
    };
    const coming: Record<string, VNVariable> = {};
    const makeVariable = (name: string, value: string | number | boolean): VNVariable => {
        const type = typeof value === 'boolean' ? 'boolean' : typeof value === 'number' ? 'number' : 'string';
        return { id: rid('var'), name, type, defaultValue: type === 'boolean' ? false : type === 'number' ? 0 : '' } as VNVariable;
    };
    let named = books.variables;
    everyLine(n => {
        const set = n.k === 'cue' && n.cue === 'set' ? readSet(n.arg, named) : null;
        if (!set || named.find(set.name)) return;
        const v = makeVariable(set.name, set.operator === 'set' ? set.value : 0);
        coming[v.id] = v; named = nameBook(Object.values({ ...project.variables, ...coming }) as VNVariable[]);
    });
    const use = (id: string): string => { if (!variables[id] && coming[id]) { variables[id] = coming[id]; summary.newVariables.push(coming[id].name); } return id; };
    const variable = (name: string, value: string | number | boolean): string => {
        const found = named.find(name);
        if (found) return use(found);
        const v = makeVariable(name, value);
        variables[v.id] = v; summary.newVariables.push(name);
        return v.id;
    };
    const world = conditionWorld(project, { ...project.variables, ...coming } as Record<string, VNVariable>);
    const useAll = (list: VNCondition[]): void => list.forEach(c => { if (c.group) useAll(c.group); else { use(c.variableId); if (c.compareVariableId) use(c.compareVariableId); } });
    const conditions = (c: ScriptCondition | undefined, line: number, raw: string): VNCondition[] => {
        if (!c || (c.text === NO_CONDITION && !c.again)) return [];
        const read = c.again ? null : readConditions(c.text, world);
        if (!read) { problems.push({ line, text: raw, reason: 'condition' }); return []; }
        useAll(read);
        return read;
    };

    const taken = new Set(Object.values(project.scenes).map(s => s.name.trim().toLowerCase()));
    const sceneIdByName = new Map<string, string>();
    const planned = parsed.scenes.map(s => {
        let name = s.name, n = 2;
        while (taken.has(name.toLowerCase())) name = `${s.name} (${n++})`;
        taken.add(name.toLowerCase());
        const id = rid('scene');
        if (!sceneIdByName.has(norm(s.name))) sceneIdByName.set(norm(s.name), id);
        return { source: s, id, name };
    });
    const sceneFor = (target: string, line: number): string | null => {
        const id = sceneIdByName.get(norm(target)) ?? books.scenes.find(target);
        if (!id) problems.push({ line, text: '-> ' + target, reason: 'jump' });
        return id ?? null;
    };

    const isThere = (cue: Cue, arg: string) => cue === 'show' || cue === 'hide' ? shownIn(arg).known : cue === 'background' ? !!books.pictures.find(arg)
        : cue === 'music' || cue === 'sound' ? !!books.sounds.find(arg) : cue === 'set' && !!readSet(arg, named);
    let choiceVar: string | null = null;
    const compile = (nodes: ImportNode[], out: VNCommand[], positions: Map<string, string>) => {
        const emit = (c: object) => out.push({ id: rid('cmd'), ...c } as VNCommand);
        const asked = (o: { condition?: ScriptCondition; line: number; raw: string }) => { const list = conditions(o.condition, o.line, o.raw); return list.length ? { conditions: list } : {}; };
        for (const n of nodes) {
            if (n.k === 'line') { summary.lines++; emit({ type: CommandType.Dialogue, ...speaks(n.speaker), text: n.text }); continue; }
            if (n.k === 'jump') { const id = sceneFor(n.target, n.line); if (id) emit({ type: CommandType.Jump, targetSceneId: id }); continue; }
            if (n.k === 'if') {
                const branchId = rid('branch');
                n.parts.forEach((p, i) => {
                    emit({ type: i === 0 ? CommandType.BranchStart : p.condition ? CommandType.BranchElseIf : CommandType.BranchElse, branchId,
                        ...(p.condition ? { conditions: conditions(p.condition, p.line, p.raw) } : {}),
                        ...(i === 0 ? { name: startOfText(p.condition!.text, 40), color: '#38bdf8', isCollapsed: false } : {}) });
                    compile(p.body, out, positions);
                });
                emit({ type: CommandType.BranchEnd, branchId });
                continue;
            }
            if (n.k === 'choice') {
                summary.choices++;
                const onlyJumps = n.options.every(o => o.body.length === 1 && o.body[0].k === 'jump');
                if (onlyJumps) {
                    emit({ type: CommandType.Choice, options: n.options.map(o => {
                        const target = sceneFor((o.body[0] as Extract<ImportNode, { k: 'jump' }>).target, o.body[0].line);
                        return { id: rid('opt'), text: o.text, ...asked(o), actions: target ? [{ type: UIActionType.JumpToScene, targetSceneId: target, sameScene: 'restart' }] : [] };
                    }) });
                    continue;
                }
                choiceVar ??= variable(words.choiceVariable, '');
                const letters = n.options.map((_, i) => String.fromCharCode(65 + i));
                emit({ type: CommandType.Choice, options: n.options.map((o, i) => ({ id: rid('opt'), text: o.text, ...asked(o), actions: [{ type: UIActionType.SetVariable, variableId: choiceVar!, operator: 'set', value: letters[i] }] })) });
                const branchId = rid('branch');
                n.options.forEach((o, i) => {
                    const last = i === n.options.length - 1 && i > 0;
                    const type = i === 0 ? CommandType.BranchStart : last ? CommandType.BranchElse : CommandType.BranchElseIf;
                    emit({ type, branchId, ...(last ? {} : { conditions: [{ variableId: choiceVar, operator: '==', value: letters[i] }] }),
                        ...(i === 0 ? { name: startOfText(o.text, 40), color: '#38bdf8', isCollapsed: false } : {}) });
                    compile(o.body, out, positions);
                });
                emit({ type: CommandType.BranchEnd, branchId });
                continue;
            }
            if (n.arg && commandNames.has(norm(n.raw.slice(1, -1))) && !isThere(n.cue, n.arg)) { problems.push({ line: n.line, text: n.raw, reason: 'command' }); continue; }
            switch (n.cue) {
                case 'background': emit({ type: CommandType.SetBackground, backgroundId: background(n.arg), transition: 'fade', duration: 0.5 }); break;
                case 'show': { const { c, face } = showTarget(n.arg); emit({ type: CommandType.ShowCharacter, characterId: c.id, expressionId: expression(c, face), position: positions.get(c.id) ?? 'center', transition: 'fade', duration: 0.5 }); break; }
                case 'hide': { const { c } = showTarget(n.arg); emit({ type: CommandType.HideCharacter, characterId: c.id, transition: 'fade', duration: 0.5 }); break; }
                case 'music': emit({ type: CommandType.PlayMusic, audioId: sound(n.arg), loop: true, fadeDuration: 1 }); break;
                case 'stopMusic': emit({ type: CommandType.StopMusic, fadeDuration: 1 }); break;
                case 'sound': emit({ type: CommandType.PlaySoundEffect, audioId: sound(n.arg) }); break;
                case 'wait': emit({ type: CommandType.Wait, ...readWait(n.arg) }); break;
                case 'set': {
                    const set = readSet(n.arg, named);
                    if (!set) { problems.push({ line: n.line, text: n.raw, reason: 'cue' }); break; }
                    const variableId = variable(set.name, set.operator === 'set' ? set.value : 0);
                    emit({ type: CommandType.SetVariable, variableId, operator: set.operator, value: yesNo(set.value, variables[variableId]) });
                    break;
                }
            }
        }
    };

    const yesNo = (value: string | number | boolean, v?: VNVariable) => v?.type === 'boolean' && typeof value === 'string' && /^(yes|no|on|off)$/i.test(value) ? /^(yes|on)$/i.test(value) : value;

    const placeOf = (nodes: ImportNode[]): Map<string, string> => {
        const order: string[] = [];
        every(nodes, n => {
            if (n.k !== 'cue' || n.cue !== 'show' || commandNames.has(norm(n.raw.slice(1, -1))) && !isThere(n.cue, n.arg)) return;
            const id = showTarget(n.arg).c.id;
            if (!order.includes(id)) order.push(id);
        });
        const spots = order.length === 1 ? ['center'] : order.length === 2 ? ['left', 'right'] : ['left', 'center', 'right'];
        return new Map(order.slice(0, 3).map((id, i) => [id, spots[i]]));
    };

    for (const p of planned) {
        const commands: VNCommand[] = [];
        compile(p.source.nodes, commands, placeOf(p.source.nodes));
        scenes[p.id] = { id: p.id, name: p.name, commands } as VNScene;
        summary.scenes.push(p.name);
    }
    return { patch: { scenes, characters, backgrounds, audio, variables } as any, sceneIds: planned.map(p => p.id), runsOn: sceneThatRunsOn(project), summary, problems: problems.sort((a, b) => a.line - b.line) };
}

function headingStyles(styles: string | undefined): (id: string) => boolean {
    const names = new Map<string, { name: string; basedOn?: string }>();
    for (const m of (styles ?? '').matchAll(/<w:style\b[^>]*\bw:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g))
        names.set(m[1], { name: (m[2].match(/<w:name w:val="([^"]*)"/)?.[1] ?? '').toLowerCase(), basedOn: m[2].match(/<w:basedOn w:val="([^"]*)"/)?.[1] });
    return id => {
        for (let at: string | undefined = id, i = 0; at && i < 10; i++) {
            const style = names.get(at);
            if (!style) return /^(?:Heading[1-3]|Title)$/.test(at);
            if (/^(?:heading [1-3]|title)$/.test(style.name)) return true;
            at = style.basedOn;
        }
        return false;
    };
}
const TABLE_HEADS = /^(?:characters?|names?|speakers?|who|roles?|lines?|dialogue|dialog|text|what|scene|pictures?|images?|visuals?|video|sounds?|audio|action|place|location|bild|ton|ort|imagen|sonido|lugar|son|lieu|immagine|suono|luogo|imagem|som|изображение|зображення|звук|место|місце|映像|音声|場所|画面|畫面|声音|聲音|地点|地點|figur|person|rolle|sprecher|zeile|personaje|nombre|línea|texto|personnage|nom|réplique|texte|personaggio|nome|battuta|testo|personagem|fala|персонаж|имя|реплика|текст|ім'я|репліка|キャラクター|名前|セリフ|台詞|角色|名字|台词|台詞|对白|對白)$/;

function tableLines(rows: Array<{ cells: string[][]; heads: boolean }>): string[] {
    const said = rows.map(r => r.cells.map(c => c.filter(t => t.trim())))
        .filter((cells, i) => !rows[i].heads && !(i === 0 && cells.length > 1 && cells.every(c => c.length === 1 && TABLE_HEADS.test(norm(c[0])))));
    const nameOf = (cells: string[][]) => {
        const name = cells.length === 2 && cells[0].length === 1 && cells[1].length ? cells[0][0].trim().replace(/\s*[:：]$/, '') : '';
        return name.length <= 40 && /\p{L}|^[¿?？]+$/u.test(name) && !readsAsMore(name) && !/[:：\n]/.test(name) ? name : '';
    };
    const namesSpeakers = (cells: string[][]) => cells[1].some(t => !!cutSpeaker(t.trim(), {}));
    const named = said.filter(nameOf), cellByCell = named.filter(namesSpeakers).length * 2 >= named.length;
    return said.flatMap(cells => {
        const name = nameOf(cells);
        if (!name || (namesSpeakers(cells) && (cellByCell || !looksLikeSpeaker(name, {})))) return cells.flat();
        return cells[1].map(t => readsAsMore(t.trim()) ? t : `${name}: ${t.trim()}`);
    });
}

export async function docxText(bytes: ArrayBuffer): Promise<string> {
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(bytes);
    const doc = await zip.file('word/document.xml')?.async('string');
    if (!doc) throw new Error('This .docx has no text.');
    const isHeading = headingStyles(await zip.file('word/styles.xml')?.async('string'));
    const lines: string[] = [];
    const read = (p: string): string => {
        const text = (p.match(/<w:t[^>]*>[^<]*<\/w:t>|<w:tab\/>|<w:br\/>/g) ?? []).map(t => t === '<w:tab/>' ? '    ' : t === '<w:br/>' ? '\n' : t.replace(/<[^>]+>/g, '')).join('')
            .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
        if (isHeading(p.match(/<w:pStyle w:val="([^"]*)"/)?.[1] ?? '') && text.trim()) return '# ' + text.trim().replace(/^#+\s*/, '');
        const left = Number(p.match(/<w:ind [^>]*w:(?:left|start)="(\d+)"/)?.[1] ?? 0), listed = /<w:numPr>/.test(p);
        const depth = listed ? 1 + Number(p.match(/<w:ilvl w:val="(\d+)"/)?.[1] ?? 0) : Math.round(left / 720);
        return text.split('\n').map(part => ' '.repeat(depth * 4) + part).join('\n');
    };
    const tables: Array<{ rows: Array<{ cells: string[][]; heads: boolean }> }> = [];
    for (const m of doc.matchAll(/<w:tbl[ >]|<\/w:tbl>|<w:tr[ >]|<w:tblHeader(?: w:val="(?:1|true|on)")?\/>|<w:tc[ >]|<w:p(?: [^>]*)?\/>|<w:p[ >][\s\S]*?<\/w:p>/g)) {
        const tag = m[0], row = tables.at(-1)?.rows.at(-1);
        if (/^<w:tbl[ >]/.test(tag)) tables.push({ rows: [] });
        else if (tag === '</w:tbl>') {
            const made = tableLines(tables.pop()?.rows ?? []);
            (tables.at(-1)?.rows.at(-1)?.cells.at(-1) ?? lines).push(...made);
        }
        else if (/^<w:tr[ >]/.test(tag)) tables.at(-1)?.rows.push({ cells: [], heads: false });
        else if (tag.startsWith('<w:tblHeader')) { if (row) row.heads = true; }
        else if (/^<w:tc[ >]/.test(tag)) row?.cells.push([]);
        else (row?.cells.at(-1) ?? lines).push(read(tag));
    }
    return lines.join('\n');
}
