import { VNID } from '../types';
import { VNProject } from '../types/project';
import { VNCondition } from '../types/shared';
import { UIActionType } from '../types/shared';
import { CommandType, VNCommand } from '../features/scene/types';
import { VNVariable } from '../features/variables/types';
import { FlowEdge, FlowNode, nodeKey, StoryGraph } from './storyGraph';
import { sortedBands, bandById, isBandOperator, nextBand } from '../features/variables/bands';
import { variableLabel } from './variableLanguage';

export interface Range { lo: number; hi: number }

export interface FlowOp {
    kind: 'add' | 'set' | 'random' | 'addRange';
    value: number;
    lo?: number;
    hi?: number;
    optional: boolean;
}

export interface NodeFlow {
    arrive: Range | null;
    leave: Range | null;
    ops: FlowOp[];
    summary: string;
    unbounded: boolean;
}

export interface DeadGate {
    nodeKey: string;
    nodeName: string;
    message: string;
}

export interface VariableFlow {
    variableId: VNID;
    nodes: Map<string, NodeFlow>;
    flowingEdges: Set<string>;
    deadGates: DeadGate[];
    incomplete: boolean;
}


const union = (a: Range | null, b: Range | null): Range | null =>
    !a ? b : !b ? a : { lo: Math.min(a.lo, b.lo), hi: Math.max(a.hi, b.hi) };

const same = (a: Range | null, b: Range | null): boolean =>
    (!a && !b) || (!!a && !!b && a.lo === b.lo && a.hi === b.hi);

function clamp(r: Range, variable: VNVariable): Range {
    let { lo, hi } = r;
    if (variable.min !== undefined) { lo = Math.max(lo, variable.min); hi = Math.max(hi, variable.min); }
    if (variable.max !== undefined) { lo = Math.min(lo, variable.max); hi = Math.min(hi, variable.max); }
    return { lo, hi };
}

export function applyOps(start: Range, ops: FlowOp[], variable: VNVariable): Range {
    let r = start;
    for (const op of ops) {
        let next: Range;
        if (op.kind === 'add') next = { lo: r.lo + op.value, hi: r.hi + op.value };
        else if (op.kind === 'set') next = { lo: op.value, hi: op.value };
        else if (op.kind === 'addRange') next = { lo: r.lo + (op.lo ?? 0), hi: r.hi + (op.hi ?? 0) };
        else next = { lo: op.lo ?? 0, hi: op.hi ?? 0 };
        r = clamp(op.optional ? (union(r, next) as Range) : next, variable);
    }
    return r;
}


const opFromSetVariable = (c: any, optional: boolean, defs?: Record<string, VNVariable>): FlowOp | null => {
    if ((c.valueSource === 'variable' || c.valueSource === 'calc') &&
        (c.operator === 'set' || c.operator === 'add' || c.operator === 'subtract')) {
        const src = c.valueSource === 'variable' && c.valueVariableId ? defs?.[c.valueVariableId] : undefined;
        const lo = src?.min !== undefined ? src.min : -Infinity;
        const hi = src?.max !== undefined ? src.max : Infinity;
        if (c.operator === 'set') return { kind: 'random', value: 0, lo, hi, optional };
        if (c.operator === 'add') return { kind: 'addRange', value: 0, lo, hi, optional };
        return { kind: 'addRange', value: 0, lo: -hi, hi: -lo, optional };
    }
    const n = Number(c.value);
    switch (c.operator) {
        case 'add': return Number.isFinite(n) ? { kind: 'add', value: n, optional } : null;
        case 'subtract': return Number.isFinite(n) ? { kind: 'add', value: -n, optional } : null;
        case 'random': return { kind: 'random', value: 0, lo: Number(c.randomMin ?? 0), hi: Number(c.randomMax ?? 100), optional };
        case 'addRandom': return { kind: 'addRange', value: 0, lo: Number(c.randomMin ?? 0), hi: Number(c.randomMax ?? 100), optional };
        case 'subtractRandom': return { kind: 'addRange', value: 0, lo: -Number(c.randomMax ?? 100), hi: -Number(c.randomMin ?? 0), optional };
        case 'set': return Number.isFinite(n) ? { kind: 'set', value: n, optional } : null;
        default: return null;
    }
};

function readOps(commands: VNCommand[], variableId: VNID, defs?: Record<string, VNVariable>): FlowOp[] {
    const ops: FlowOp[] = [];
    let branchDepth = 0;

    for (const command of commands) {
        const c = command as any;
        const type = command.type;

        if (type === CommandType.BranchStart) { branchDepth++; continue; }
        if (type === CommandType.BranchEnd) { branchDepth = Math.max(0, branchDepth - 1); continue; }

        const conditional = branchDepth > 0 || (Array.isArray(c.conditions) && c.conditions.length > 0);

        if (type === CommandType.SetVariable && c.variableId === variableId) {
            const op = opFromSetVariable(c, conditional, defs);
            if (op) ops.push(op);
        }

        if (type === CommandType.Choice) {
            for (const opt of (c.options ?? []) as any[]) {
                for (const a of (opt?.actions ?? []) as any[]) {
                    if (a?.type === UIActionType.SetVariable && a.variableId === variableId) {
                        const op = opFromSetVariable(a, true, defs);
                        if (op) ops.push(op);
                    }
                }
            }
        }

        for (const key of ['actions', 'onClick', 'onComplete', 'timeoutActions']) {
            const list = Array.isArray(c[key]) ? c[key] : (c[key] ? [c[key]] : []);
            for (const a of list as any[]) {
                if (a?.type === UIActionType.SetVariable && a.variableId === variableId) {
                    const op = opFromSetVariable(a, true, defs);
                    if (op) ops.push(op);
                }
            }
        }

        if (type === CommandType.TextInput && c.variableId === variableId) {
            ops.push({ kind: 'random', value: 0, lo: -Infinity, hi: Infinity, optional: false });
        }
    }
    return ops;
}

function summarise(ops: FlowOp[], variable: VNVariable): string {
    if (!ops.length) return '';
    if (ops.every(o => o.kind === 'add' && !o.optional)) {
        const total = ops.reduce((s, o) => s + o.value, 0);
        if (total === 0) return '±0';
        return total > 0 ? `+${total}` : `−${Math.abs(total)}`;
    }
    if (ops.length === 1 && ops[0].kind === 'set') return `set to ${ops[0].value}`;

    const r = applyOps({ lo: 0, hi: 0 }, ops.map(o => ({ ...o })), { ...variable, min: undefined, max: undefined });
    if (!Number.isFinite(r.lo) || !Number.isFinite(r.hi)) return 'changes';
    const fmt = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
    return r.lo === r.hi ? fmt(r.lo) : `${fmt(r.lo)} to ${fmt(r.hi)}`;
}


function canSatisfy(cond: VNCondition, range: Range, variable: VNVariable): boolean {
    if (cond.compareVariableId !== undefined) return true;
    if (!Number.isFinite(range.lo) || !Number.isFinite(range.hi)) return true;

    if (isBandOperator(cond.operator)) {
        const band = bandById(variable, cond.value);
        if (!band) return true;
        const above = nextBand(variable, band);
        const bandLo = band.min;
        const bandHi = above ? above.min - Number.EPSILON : Infinity;
        if (cond.operator === 'inBand') return range.hi >= bandLo && range.lo <= bandHi;
        if (cond.operator === 'atLeastBand') return range.hi >= bandLo;
        return range.lo < bandLo;
    }

    const v = Number(cond.value);
    if (!Number.isFinite(v)) return true;
    switch (cond.operator) {
        case '>': return range.hi > v;
        case '>=': return range.hi >= v;
        case '<': return range.lo < v;
        case '<=': return range.lo <= v;
        case '==': return range.lo <= v && v <= range.hi;
        default: return true;
    }
}

function describeNeed(cond: VNCondition, variable: VNVariable): string {
    if (isBandOperator(cond.operator)) {
        const band = bandById(variable, cond.value);
        const name = band?.name ?? '…';
        return cond.operator === 'inBand' ? `to be ${name}`
            : cond.operator === 'atLeastBand' ? `to be ${name} or better`
            : `to be below ${name}`;
    }
    const word = cond.operator === '>' ? 'more than'
        : cond.operator === '>=' ? 'at least'
        : cond.operator === '<' ? 'less than'
        : cond.operator === '<=' ? 'at most'
        : 'to be';
    return `${word} ${cond.value}`;
}

function readConditions(commands: VNCommand[], variableId: VNID): VNCondition[] {
    const out: VNCondition[] = [];
    const take = (list: unknown) => {
        if (!Array.isArray(list)) return;
        for (const c of list as VNCondition[]) if (c?.variableId === variableId) out.push(c);
    };
    for (const command of commands) {
        const c = command as any;
        take(c.conditions);
        take(c.showConditions);
        take(c.waitConditions);
        for (const opt of (c.options ?? []) as any[]) take(opt?.conditions);
    }
    return out;
}


const WIDEN_AFTER = 6;
const MAX_PASSES = 40;

export function computeVariableFlow(project: VNProject, graph: StoryGraph, variableId: VNID): VariableFlow {
    const variable = project.variables[variableId];
    const empty: VariableFlow = { variableId, nodes: new Map(), flowingEdges: new Set(), deadGates: [], incomplete: false };
    if (!variable || variable.type !== 'number') return empty;

    const opsByNode = new Map<string, FlowOp[]>();
    const condsByNode = new Map<string, VNCondition[]>();
    for (const node of graph.nodes) {
        const commands: VNCommand[] =
            node.kind === 'scene' ? ((project.scenes as any)[node.id]?.commands ?? [])
            : node.kind === 'commonEvent' ? (((project as any).commonEvents ?? {})[node.id]?.commands ?? [])
            : [];
        if (!commands.length) continue;
        const ops = readOps(commands, variableId, project.variables);
        if (ops.length) opsByNode.set(node.key, ops);
        const conds = readConditions(commands, variableId);
        if (conds.length) condsByNode.set(node.key, conds);
    }

    const start = Number(variable.defaultValue) || 0;
    const arrive = new Map<string, Range | null>();
    for (const node of graph.nodes) arrive.set(node.key, null);

    const entries = graph.entryPoints.length
        ? graph.entryPoints
        : [nodeKey('scene', project.startSceneId)];
    for (const key of entries) {
        if (arrive.has(key)) arrive.set(key, clamp({ lo: start, hi: start }, variable));
    }

    const outgoing = new Map<string, FlowEdge[]>();
    for (const e of graph.edges) {
        if (!outgoing.has(e.from)) outgoing.set(e.from, []);
        outgoing.get(e.from)!.push(e);
    }

    const leaveOf = (key: string): Range | null => {
        const a = arrive.get(key) ?? null;
        if (!a) return null;
        return applyOps(a, opsByNode.get(key) ?? [], variable);
    };

    const widen = (before: Range, after: Range): Range => ({
        lo: after.lo < before.lo ? (variable.min ?? -Infinity) : after.lo,
        hi: after.hi > before.hi ? (variable.max ?? Infinity) : after.hi,
    });

    let passes = 0;
    let changed = true;
    while (changed && passes < MAX_PASSES) {
        changed = false;
        passes++;
        for (const node of graph.nodes) {
            const out = leaveOf(node.key);
            if (!out) continue;
            for (const e of outgoing.get(node.key) ?? []) {
                const before = arrive.get(e.to) ?? null;
                let merged = union(before, out);
                if (before && merged && passes > WIDEN_AFTER) merged = widen(before, merged);
                if (!same(before, merged)) {
                    arrive.set(e.to, merged);
                    changed = true;
                }
            }
        }
    }

    const unbounded = new Set<string>();
    for (const node of graph.nodes) {
        const a = arrive.get(node.key);
        if (a && (!Number.isFinite(a.lo) || !Number.isFinite(a.hi))) unbounded.add(node.key);
    }

    const nodes = new Map<string, NodeFlow>();
    for (const node of graph.nodes) {
        const ops = opsByNode.get(node.key) ?? [];
        const a = arrive.get(node.key) ?? null;
        nodes.set(node.key, {
            arrive: a,
            leave: leaveOf(node.key),
            ops,
            summary: summarise(ops, variable),
            unbounded: unbounded.has(node.key),
        });
    }

    const flowingEdges = new Set<string>();
    for (const e of graph.edges) {
        const f = nodes.get(e.from);
        if (f && f.ops.length) flowingEdges.add(e.id);
    }

    const byKey = new Map(graph.nodes.map(n => [n.key, n] as [string, FlowNode]));
    const deadGates: DeadGate[] = [];
    for (const [key, conds] of condsByNode) {
        const flow = nodes.get(key);
        if (!flow || !flow.arrive || flow.unbounded) continue;
        const span = union(flow.arrive, flow.leave)!;
        for (const cond of conds) {
            if (canSatisfy(cond, span, variable)) continue;
            const node = byKey.get(key);
            deadGates.push({
                nodeKey: key,
                nodeName: node?.name ?? key,
                message: `“${node?.name ?? key}” needs ${variableLabel(variable)} ${describeNeed(cond, variable)}, but no route through your story can get it past ${fmtRange(span)}. That branch can never happen.`,
            });
        }
    }

    return {
        variableId,
        nodes,
        flowingEdges,
        deadGates,
        incomplete: graph.diagnostics.hasDynamicRoutes || unbounded.size > 0,
    };
}

export function fmtRange(r: Range): string {
    if (!Number.isFinite(r.lo) || !Number.isFinite(r.hi)) return 'anything';
    const round = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
    return r.lo === r.hi ? round(r.lo) : `${round(r.lo)}–${round(r.hi)}`;
}
