import { StoryGraph, FlowEdge } from './storyGraph';

export interface LayoutOptions { nodeW: number; nodeH: number; gapX: number; gapY: number; componentGap: number }
export interface LayoutResult {
    positions: Record<string, { x: number; y: number }>;
    backEdges: Set<string>;
    width: number;
    height: number;
}

const DEFAULTS: LayoutOptions = { nodeW: 210, nodeH: 96, gapX: 90, gapY: 26, componentGap: 90 };

export function layoutStoryGraph(graph: StoryGraph, options?: Partial<LayoutOptions>): LayoutResult {
    const opt = { ...DEFAULTS, ...options };
    const positions: Record<string, { x: number; y: number }> = {};
    const backEdges = new Set<string>();

    const keys = graph.nodes.map(n => n.key);
    if (!keys.length) return { positions, backEdges, width: 0, height: 0 };

    const order = new Map<string, number>();
    keys.forEach((k, i) => order.set(k, i));

    const edges = graph.edges.filter(e => e.from !== e.to && order.has(e.from) && order.has(e.to));

    const out = new Map<string, FlowEdge[]>();
    for (const e of edges) { const a = out.get(e.from) ?? []; a.push(e); out.set(e.from, a); }

    const WHITE = 0, GREY = 1, BLACK = 2;
    const colour = new Map<string, number>(keys.map(k => [k, WHITE]));
    const roots = [...graph.entryPoints.filter(k => order.has(k)), ...keys];
    for (const root of roots) {
        if (colour.get(root) !== WHITE) continue;
        const stack: [string, number][] = [[root, 0]];
        colour.set(root, GREY);
        while (stack.length) {
            const frame = stack[stack.length - 1];
            const [n, i] = frame;
            const outs = out.get(n) ?? [];
            if (i >= outs.length) { colour.set(n, BLACK); stack.pop(); continue; }
            frame[1] = i + 1;
            const e = outs[i];
            const c = colour.get(e.to);
            if (c === GREY) { backEdges.add(e.id); continue; }
            if (c === WHITE) { colour.set(e.to, GREY); stack.push([e.to, 0]); }
        }
    }

    const dag = edges.filter(e => !backEdges.has(e.id));

    const comp = new Map<string, number>();
    let compCount = 0;
    const undirected = new Map<string, string[]>();
    for (const e of edges) {
        (undirected.get(e.from) ?? undirected.set(e.from, []).get(e.from)!).push(e.to);
        (undirected.get(e.to) ?? undirected.set(e.to, []).get(e.to)!).push(e.from);
    }
    for (const k of keys) {
        if (comp.has(k)) continue;
        const id = compCount++;
        const q = [k];
        comp.set(k, id);
        while (q.length) {
            const cur = q.shift()!;
            for (const nb of (undirected.get(cur) ?? [])) {
                if (!comp.has(nb)) { comp.set(nb, id); q.push(nb); }
            }
        }
    }

    const startKey = graph.entryPoints[0];
    const entrySet = new Set(graph.entryPoints);
    const components: string[][] = Array.from({ length: compCount }, () => []);
    for (const k of keys) components[comp.get(k)!].push(k);

    const rank = (members: string[]) => {
        if (startKey && members.includes(startKey)) return 0;
        if (members.some(m => entrySet.has(m))) return 1;
        return 2;
    };
    const ordered = components
        .map((members, i) => ({ members, i }))
        .sort((a, b) => (rank(a.members) - rank(b.members)) || (b.members.length - a.members.length) || (a.i - b.i));

    let yCursor = 0;
    let maxWidth = 0;

    for (const { members } of ordered) {
        const inComp = new Set(members);
        const cDag = dag.filter(e => inComp.has(e.from) && inComp.has(e.to));

        const indeg = new Map<string, number>(members.map(k => [k, 0]));
        const cOut = new Map<string, string[]>();
        for (const e of cDag) {
            indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1);
            (cOut.get(e.from) ?? cOut.set(e.from, []).get(e.from)!).push(e.to);
        }
        const layer = new Map<string, number>(members.map(k => [k, 0]));
        const queue = members.filter(k => (indeg.get(k) ?? 0) === 0).sort((a, b) => order.get(a)! - order.get(b)!);
        const processed = new Set<string>();
        while (queue.length) {
            const n = queue.shift()!;
            processed.add(n);
            for (const m of (cOut.get(n) ?? [])) {
                layer.set(m, Math.max(layer.get(m) ?? 0, (layer.get(n) ?? 0) + 1));
                const d = (indeg.get(m) ?? 0) - 1;
                indeg.set(m, d);
                if (d === 0) queue.push(m);
            }
        }

        const maxLayer = members.reduce((m, k) => Math.max(m, layer.get(k) ?? 0), 0);
        const layers: string[][] = Array.from({ length: maxLayer + 1 }, () => []);
        for (const k of members.slice().sort((a, b) => order.get(a)! - order.get(b)!)) {
            layers[layer.get(k) ?? 0].push(k);
        }

        const preds = new Map<string, string[]>();
        const succs = new Map<string, string[]>();
        for (const e of cDag) {
            (preds.get(e.to) ?? preds.set(e.to, []).get(e.to)!).push(e.from);
            (succs.get(e.from) ?? succs.set(e.from, []).get(e.from)!).push(e.to);
        }
        const indexIn = (L: number) => {
            const m = new Map<string, number>();
            layers[L]?.forEach((k, i) => m.set(k, i));
            return m;
        };
        const sweep = (L: number, neighbours: Map<string, string[]>, refLayer: number) => {
            if (!layers[L] || refLayer < 0 || refLayer >= layers.length) return;
            const ref = indexIn(refLayer);
            const bary = new Map<string, number>();
            layers[L].forEach((k, i) => {
                const nb = (neighbours.get(k) ?? []).map(x => ref.get(x)).filter((v): v is number => v !== undefined);
                bary.set(k, nb.length ? nb.reduce((a, b) => a + b, 0) / nb.length : i);
            });
            layers[L] = layers[L]
                .map((k, i) => ({ k, i, b: bary.get(k)! }))
                .sort((a, b) => (a.b - b.b) || (a.i - b.i))
                .map(x => x.k);
        };
        for (let pass = 0; pass < 2; pass++) {
            for (let L = 1; L <= maxLayer; L++) sweep(L, preds, L - 1);
            for (let L = maxLayer - 1; L >= 0; L--) sweep(L, succs, L + 1);
        }

        const colHeights = layers.map(col => col.length * opt.nodeH + Math.max(0, col.length - 1) * opt.gapY);
        const tallest = Math.max(0, ...colHeights);
        layers.forEach((col, L) => {
            const offset = (tallest - colHeights[L]) / 2;
            col.forEach((k, i) => {
                positions[k] = {
                    x: L * (opt.nodeW + opt.gapX),
                    y: yCursor + offset + i * (opt.nodeH + opt.gapY),
                };
            });
        });

        const compWidth = (maxLayer + 1) * opt.nodeW + maxLayer * opt.gapX;
        maxWidth = Math.max(maxWidth, compWidth);
        yCursor += tallest + opt.componentGap;
    }

    return {
        positions,
        backEdges,
        width: maxWidth,
        height: Math.max(0, yCursor - opt.componentGap),
    };
}
