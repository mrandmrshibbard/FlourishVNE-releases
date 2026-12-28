import type { VNProject } from '../../types/project';
import type { VNVariable } from '../variables/types';
import type { VNCondition, VNConditionOperator } from '../../types/shared';
import { describeConditions } from '../../utils/conditionLogic';
import { fieldValue } from '../../utils/runtimeRules';
import { resolveBoolLabels } from '../variables/booleanLabels';
import { sortedBands } from '../variables/bands';
import { characterBook, nameBook, norm, plainName, type NameBook } from './scriptNames';

export interface ConditionWorld { variables: Record<string, VNVariable>; characters: Record<string, { name?: string }>; book: NameBook; people: NameBook; playerVarId?: string | null }

export function conditionWorld(project: Pick<VNProject, 'characters' | 'ui'>, variables: Record<string, VNVariable>): ConditionWorld {
    const book = nameBook(Object.values(variables)), people = characterBook(project.characters);
    return {
        book, people, playerVarId: project.ui?.playerCharacterVarId,
        variables: Object.fromEntries(Object.values(variables).map(v => [v.id, { ...v, name: book.label(v.id) }])),
        characters: Object.fromEntries(Object.values(project.characters ?? {}).map(c => [c.id, { name: people.label(c.id) }])),
    };
}

const PHRASES: [string, VNConditionOperator][] = [
    ['is more than', '>'], ['is less than', '<'], ['is at least', '>='], ['is at most', '<='], ['is below', 'belowBand'], ['starts with', 'startsWith'],
    ['contains', 'contains'], ['is not', '!='], ['is', '=='], ['>=', '>='], ['<=', '<='], ['!=', '!='], ['==', '=='], ['=', '=='], ['>', '>'], ['<', '<'],
];
const YES = new Set(['yes', 'true', 'on']), NO = new Set(['no', 'false', 'off']);
const inQuotes = (s: string) => s.match(/^["“„]([^"“”„]*)["”“]$/)?.[1];
const maybeTwo = (s: string) => /\s(?:and|or)(?:\s|$)/i.test(s);
const isWords = (v?: VNVariable) => v?.type !== 'number' && v?.type !== 'boolean';
const plain = (s: string) => s.replace(/[’‘ʼ]/g, "'").toLowerCase();

function readOne(text: string, world: ConditionWorld): VNCondition | null {
    const start = plain(text);
    const known = Object.values(world.variables).filter(v => start.startsWith(plain(v.name))).sort((a, b) => b.name.length - a.name.length);
    for (const v of known) {
        const rest = text.slice(v.name.length);
        if (rest && !/^[\s=<>!]/.test(rest)) continue;
        const said = rest.trim();
        for (const [phrase, operator] of PHRASES) {
            if (!said.toLowerCase().startsWith(phrase)) continue;
            const after = said.slice(phrase.length);
            if (/[a-z]$/.test(phrase) && after && !/^\s/.test(after)) continue;
            const c = valued(v, operator, after.trim(), world);
            if (c) return c;
            if (isWords(v) && ['>', '<', '>=', '<=', 'belowBand'].includes(operator)) break;
        }
    }
    return null;
}

function valued(v: VNVariable, operator: VNConditionOperator, value: string, world: ConditionWorld): VNCondition | null {
    const equal = operator === '==' || operator === '!=';
    if (v.type === 'boolean') {
        const { yes, no } = resolveBoolLabels(v, 'on', 'off'), said = norm(value);
        const on = said === norm(yes) ? true : said === norm(no) ? false : YES.has(said) ? true : NO.has(said) ? false : undefined;
        return equal && on !== undefined ? { variableId: v.id, operator, value: on } : null;
    }
    if (v.type === 'number') {
        const bands = sortedBands(v), band = (name: string) => bands.find(b => norm(b.name) === norm(name))?.id;
        const better = operator === '==' && value.match(/^(.*) or better$/i);
        if (better && band(better[1])) return { variableId: v.id, operator: 'atLeastBand', value: band(better[1]) };
        if ((operator === '==' || operator === 'belowBand') && band(value)) return { variableId: v.id, operator: operator === '==' ? 'inBand' : operator, value: band(value) };
        if (!equal && !['>', '<', '>=', '<='].includes(operator)) return null;
        if (value && Number.isFinite(Number(value))) return { variableId: v.id, operator, value: Number(value) };
        const other = world.book.find(value);
        return other && world.variables[other]?.type === 'number' ? { variableId: v.id, operator, compareVariableId: other } : null;
    }
    if (!equal && operator !== 'contains' && operator !== 'startsWith') return null;
    const words = (v.id === world.playerVarId ? world.people.find(value) : undefined) ?? inQuotes(value);
    return words === undefined && maybeTwo(value) ? null : { variableId: v.id, operator, value: words ?? value };
}

function unwrapped(s: string): string | null {
    if (!s.startsWith('(') || !s.endsWith(')')) return null;
    let depth = 0;
    for (let i = 0; i < s.length; i++) {
        if (s[i] === '(') depth++; else if (s[i] === ')') depth--;
        if (depth === 0 && i < s.length - 1) return null;
    }
    return depth === 0 ? s.slice(1, -1).trim() : null;
}

export function readConditions(text: string, world: ConditionWorld): VNCondition[] | null {
    const read = new Map<string, VNCondition[] | null>();
    const list = (raw: string): VNCondition[] | null => {
        const s = raw.trim().replace(/\s+/g, ' ');
        if (!s) return null;
        const kept = read.get(s);
        if (kept !== undefined) return kept;
        read.set(s, null);
        const result = split(s);
        read.set(s, result);
        return result;
    };
    const split = (s: string): VNCondition[] | null => {
        const quotes = [...s.matchAll(/\s["“„][^"“”„]*["”“](?=[\s)]|$)/g)].map(m => [m.index!, m.index! + m[0].length]);
        let depth = 0;
        for (let i = s.length - 1; i > 0; i--) {
            if (quotes.some(([from, to]) => i > from && i < to)) continue;
            if (s[i] === ')') depth++; else if (s[i] === '(') depth--;
            const joint = depth === 0 && s[i] === ' ' ? /^ (and|or) /i.exec(s.slice(i, i + 5)) : null;
            if (!joint) continue;
            const right = part(s.slice(i + joint[0].length)), left = right && list(s.slice(0, i));
            if (left) return [...left, { ...right!, connector: joint[1].toLowerCase() as 'and' | 'or' }];
        }
        const one = readOne(s, world);
        if (one) return [one];
        const inside = unwrapped(s);
        return inside === null ? null : list(inside);
    };
    const part = (s: string): VNCondition | null => {
        const one = readOne(s, world);
        if (one) return one;
        const inside = unwrapped(s), group = inside === null ? null : list(inside);
        return group && (group.length === 1 ? group[0] : { variableId: '', operator: '==', group });
    };
    return list(text);
}

function shape(conditions: VNCondition[], variables: Record<string, VNVariable>): unknown[] {
    return conditions.flatMap((c, i): unknown[] => {
        const joint = i ? c.connector ?? 'and' : '';
        if (c.group) {
            const inside = shape(c.group, variables) as [string, ...unknown[]][];
            return !i ? inside : inside.length === 1 ? [[joint, ...inside[0].slice(1)]] : [[joint, 'group', inside]];
        }
        const type = variables[c.variableId]?.type;
        if (type === 'boolean' && (c.operator === 'is true' || c.operator === 'is false')) return [[joint, c.variableId, '==', c.operator === 'is true']];
        const symbolic = c.operator.endsWith('Band') || c.operator === 'contains' || c.operator === 'startsWith';
        return [[joint, c.variableId, c.operator, c.compareVariableId !== undefined ? { of: c.compareVariableId } : symbolic || !type ? String(c.value ?? '') : fieldValue(c.value, type) ?? { unclear: c.value }]];
    });
}
export const sameConditions = (a: VNCondition[], b: VNCondition[], variables: Record<string, VNVariable>) =>
    JSON.stringify(shape(a, variables)) === JSON.stringify(shape(b, variables));

export const NO_CONDITION = '…';
export function writeConditions(conditions: VNCondition[] | undefined, world: ConditionWorld): { text: string; sure: boolean } {
    if (!conditions?.length) return { text: NO_CONDITION, sure: true };
    const quoting = (list: VNCondition[]): VNCondition[] => list.map(c => c.group ? { ...c, group: quoting(c.group) }
        : typeof c.value === 'string' && maybeTwo(c.value) && !/["“”„]/.test(c.value) && isWords(world.variables[c.variableId]) ? { ...c, value: `"${c.value}"` } : c);
    const whole = plainName(describeConditions(quoting(conditions), world.variables, world.characters));
    const text = unwrapped(whole) ?? whole, read = readConditions(text, world);
    return { text, sure: !!read && sameConditions(read, conditions, world.variables) };
}
