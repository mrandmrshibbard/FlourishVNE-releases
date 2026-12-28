import { VNID } from '../types';
import { VNProject } from '../types/project';
import { CommandType, VNCommand } from '../features/scene/types';
import { UIActionType, VNUIAction } from '../types/shared';

export type FlowNodeKind = 'scene' | 'screen' | 'commonEvent' | 'miniGame' | 'map';

export type FlowEdgeKind =
    | 'jump'
    | 'choice'
    | 'fallthrough'
    | 'fallback'
    | 'label'
    | 'call'
    | 'opens'
    | 'outcome';

export type FlowTerminal = 'title' | 'exit' | 'credits' | 'endOfList';

export interface FlowNode {
    key: string;
    kind: FlowNodeKind;
    id: VNID;
    name: string;
    subtitle: string;
    isStart: boolean;
    isEntry: boolean;
    terminals: FlowTerminal[];
    isTerminalOnly: boolean;
    isUnreachable: boolean;
    isDeadEnd: boolean;
    hasDynamicExit: boolean;
    fallsThroughTo?: VNID;
    alwaysRuns?: boolean;
}

export interface FlowEdge {
    id: string;
    from: string;
    to: string;
    kind: FlowEdgeKind;
    conditional: boolean;
    label: string;
    count: number;
    origin?: { sceneId?: VNID; commandIndex?: number };
}

export interface FlowDiagnostics {
    unreachable: string[];
    deadEnds: string[];
    endings: string[];
    danglingTargets: { from: string; target: string; what: string }[];
    hasDynamicRoutes: boolean;
}

export interface StoryGraph {
    nodes: FlowNode[];
    edges: FlowEdge[];
    entryPoints: string[];
    diagnostics: FlowDiagnostics;
}

export const nodeKey = (kind: FlowNodeKind, id: VNID): string => `${kind}:${id}`;

const MAX_DEPTH = 64;

const listOf = (value: any): any[] => Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : [];

interface Ctx {
    project: VNProject;
    nodes: Map<string, FlowNode>;
    edges: Map<string, FlowEdge>;
    hubsWalked: Set<string>;
    labelIndex: Map<string, VNID[]>;
    dangling: { from: string; target: string; what: string }[];
    terminates: boolean;
    dynamic: boolean;
}


function ensureNode(ctx: Ctx, kind: FlowNodeKind, id: VNID, name: string, subtitle = ''): FlowNode | null {
    if (!id) return null;
    const key = nodeKey(kind, id);
    let n = ctx.nodes.get(key);
    if (!n) {
        n = {
            key, kind, id, name, subtitle,
            isStart: false, isEntry: false,
            terminals: [], isTerminalOnly: false,
            isUnreachable: false, isDeadEnd: false, hasDynamicExit: false,
        };
        ctx.nodes.set(key, n);
    }
    return n;
}

function addEdge(ctx: Ctx, from: string, to: string, kind: FlowEdgeKind, conditional: boolean, label: string, origin?: FlowEdge['origin']) {
    if (!from || !to) return;
    const k = `${from}|${to}|${kind}|${conditional ? 1 : 0}`;
    const existing = ctx.edges.get(k);
    if (existing) {
        existing.count += 1;
        if (label && existing.label && existing.label !== label) existing.label = '';
        else if (label && !existing.label) existing.label = label;
        return;
    }
    ctx.edges.set(k, { id: k, from, to, kind, conditional, label, count: 1, origin });
}

function markTerminal(ctx: Ctx, ownerKey: string, t: FlowTerminal, isSceneOwner: boolean, branchDepth: number) {
    const n = ctx.nodes.get(ownerKey);
    if (n && !n.terminals.includes(t)) n.terminals.push(t);
    if (isSceneOwner && branchDepth === 0) ctx.terminates = true;
}


function linkHub(ctx: Ctx, fromKey: string, kind: FlowNodeKind, id: VNID, edgeKind: FlowEdgeKind, conditional: boolean, label: string, origin?: FlowEdge['origin']): void {
    const p = ctx.project;
    let name = '';
    if (kind === 'commonEvent') name = (p.commonEvents as any)?.[id]?.name;
    else if (kind === 'screen') name = (p.uiScreens as any)?.[id]?.name;
    else if (kind === 'map') name = (p.maps as any)?.[id]?.name;
    else if (kind === 'miniGame') name = (p.miniGames as any)?.[id]?.name;
    if (!name) {
        ctx.dangling.push({ from: fromKey, target: id, what: kind });
        return;
    }
    const key = nodeKey(kind, id);
    ensureNode(ctx, kind, id, name);
    addEdge(ctx, fromKey, key, edgeKind, conditional, label, origin);
    walkHub(ctx, kind, id);
}

function walkHub(ctx: Ctx, kind: FlowNodeKind, id: VNID): void {
    const key = nodeKey(kind, id);
    if (ctx.hubsWalked.has(key)) return;
    ctx.hubsWalked.add(key);
    const p = ctx.project;

    if (kind === 'commonEvent') {
        const ce = (p.commonEvents as any)?.[id];
        if (ce?.commands) walkCommands(ctx, ce.commands as VNCommand[], key, false);
        return;
    }
    if (kind === 'screen') {
        const screen = (p.uiScreens as any)?.[id];
        if (screen) collectScreenActions(screen).forEach(({ actions, label, conditional }) =>
            walkActions(ctx, actions, key, false, 0, conditional, label, 0));
        return;
    }
    if (kind === 'map') {
        const map = (p.maps as any)?.[id];
        for (const loc of listOf(map?.locations)) {
            const cond = !!loc?.conditions?.length;
            const label = loc?.label || loc?.name || '';
            if (loc?.targetSceneId) linkScene(ctx, key, loc.targetSceneId, 'outcome', cond, label);
            walkActions(ctx, (loc?.actions ?? []) as VNUIAction[], key, false, 0, cond, label, 0);
        }
        return;
    }
    if (kind === 'miniGame') {
        const g = (p.miniGames as any)?.[id];
        if (!g) return;
        walkActions(ctx, (g.winActions ?? []) as VNUIAction[], key, false, 0, true, 'Win', 0);
        walkActions(ctx, (g.failActions ?? []) as VNUIAction[], key, false, 0, true, 'Lose', 0);
        walkActions(ctx, (g.skipActions ?? []) as VNUIAction[], key, false, 0, true, 'Skip', 0);
        for (const tier of listOf(g.score?.tiers)) {
            walkActions(ctx, (tier?.actions ?? []) as VNUIAction[], key, false, 0, true, tier?.name || '', 0);
        }
    }
}

function linkScene(ctx: Ctx, fromKey: string, sceneId: VNID, kind: FlowEdgeKind, conditional: boolean, label: string, origin?: FlowEdge['origin']) {
    if (!ctx.project.scenes[sceneId]) {
        ctx.dangling.push({ from: fromKey, target: sceneId, what: 'scene' });
        return;
    }
    addEdge(ctx, fromKey, nodeKey('scene', sceneId), kind, conditional, label, origin);
}


interface ActionBundle { actions: VNUIAction[]; label: string; conditional: boolean }

export function collectScreenActions(screen: any): ActionBundle[] {
    const out: ActionBundle[] = [];
    const push = (actions: any, label = '', conditional = false) => {
        if (Array.isArray(actions) && actions.length) out.push({ actions, label, conditional });
    };
    for (const el of Object.values<any>(screen?.elements ?? {})) {
        const label = el?.text || el?.name || '';
        const cond = !!el?.conditions?.length;
        if (el?.action) push([el.action], label, cond);
        push(el?.actions, label, cond);
        push(el?.slotButtonActions, label, cond);
        for (const r of listOf(el?.draggableImageElementRegions)) push(r?.actions, r?.name || label, cond || !!r?.conditions?.length);
    }
    push(screen?.onCloseActions, 'On close');
    push(screen?.winCondition?.actions, 'On win');
    return out;
}


function walkActions(ctx: Ctx, actions: VNUIAction[] | undefined, ownerKey: string, isSceneOwner: boolean,
                     branchDepth: number, baseConditional: boolean, label: string, depth: number): void {
    if (!Array.isArray(actions) || depth > MAX_DEPTH) return;
    const p = ctx.project;
    for (const a of actions) {
        if (!a) continue;
        const cond = baseConditional || branchDepth > 0 || !!(a as any).conditions?.length;
        const act = a as any;
        switch (a.type) {
            case UIActionType.JumpToScene:
                linkScene(ctx, ownerKey, act.targetSceneId, 'jump', cond, label);
                if (isSceneOwner && branchDepth === 0 && !baseConditional) ctx.terminates = true;
                break;
            case UIActionType.JumpToLabel:
                break;
            case UIActionType.CallCommonEvent:
                linkHub(ctx, ownerKey, 'commonEvent', act.commonEventId, 'call', cond, label);
                break;
            case UIActionType.GoToScreen:
            case UIActionType.ToggleScreen:
                linkHub(ctx, ownerKey, 'screen', act.targetScreenId, 'opens', cond, label);
                break;
            case UIActionType.ShowMap:
                linkHub(ctx, ownerKey, 'map', act.mapId, 'opens', cond, label);
                break;
            case UIActionType.ShowMiniGame:
                linkHub(ctx, ownerKey, 'miniGame', act.gameId, 'opens', cond, label);
                break;
            case UIActionType.StartNewGame: {
                const chapterId = (act as any).chapterId as string | undefined;
                const chapterScene = chapterId ? p.chapters?.entries?.[chapterId]?.sceneId : undefined;
                linkScene(ctx, ownerKey, chapterScene || p.startSceneId, 'jump', cond, label);
                break;
            }
            case UIActionType.QuitToTitle:
                markTerminal(ctx, ownerKey, 'title', isSceneOwner, branchDepth);
                break;
            case UIActionType.ExitGame:
                markTerminal(ctx, ownerKey, 'exit', isSceneOwner, branchDepth);
                break;
            case UIActionType.LoadGame:
            case UIActionType.ContinueGame: {
                const n = ctx.nodes.get(ownerKey);
                if (n) n.hasDynamicExit = true;
                ctx.dynamic = true;
                break;
            }
            case UIActionType.StartTimer:
                walkActions(ctx, act.onComplete, ownerKey, isSceneOwner, branchDepth, cond, label, depth + 1);
                break;
            case UIActionType.UseItem:
            case UIActionType.CarryItem: {
                const item = (p.items as any)?.[act.itemId];
                if (item) {
                    walkActions(ctx, item.useEffect, ownerKey, isSceneOwner, branchDepth, true, item.name || label, depth + 1);
                    walkActions(ctx, item.slotButtonActions, ownerKey, isSceneOwner, branchDepth, true, item.name || label, depth + 1);
                }
                break;
            }
            case UIActionType.UseSelectedItem: {
                for (const item of Object.values<any>(p.items ?? {})) {
                    walkActions(ctx, item?.useEffect, ownerKey, isSceneOwner, branchDepth, true, item?.name || '', depth + 1);
                }
                break;
            }
            default:
                break;
        }
    }
}


function walkCommands(ctx: Ctx, cmds: VNCommand[], ownerKey: string, isSceneOwner: boolean): void {
    if (!Array.isArray(cmds)) return;
    const branchStack: VNID[] = [];
    for (let i = 0; i < cmds.length; i++) {
        const cmd: any = cmds[i];
        if (!cmd) continue;
        if (cmd.type === CommandType.BranchStart) { branchStack.push(cmd.branchId); continue; }
        if (cmd.type === CommandType.BranchElseIf || cmd.type === CommandType.BranchElse) continue;
        if (cmd.type === CommandType.BranchEnd) {
            const idx = branchStack.lastIndexOf(cmd.branchId);
            if (idx >= 0) branchStack.length = idx; else branchStack.pop();
            continue;
        }
        const depth = branchStack.length;
        const cmdCond = depth > 0 || !!cmd.conditions?.length;
        const origin = isSceneOwner ? { sceneId: ownerKey.slice(6), commandIndex: i } : undefined;
        visitCommand(ctx, cmd, ownerKey, isSceneOwner, depth, cmdCond, origin);
    }
}

function visitCommand(ctx: Ctx, cmd: any, ownerKey: string, isSceneOwner: boolean, depth: number, cond: boolean, origin?: FlowEdge['origin']): void {
    const p = ctx.project;
    switch (cmd.type) {
        case CommandType.Jump:
            linkScene(ctx, ownerKey, cmd.targetSceneId, 'jump', cond, '', origin);
            if (isSceneOwner && depth === 0 && !cmd.conditions?.length) ctx.terminates = true;
            break;

        case CommandType.JumpToLabel: {
            const owners = ctx.labelIndex.get(cmd.labelId);
            if (!owners || !owners.length) {
                ctx.dangling.push({ from: ownerKey, target: cmd.labelId, what: 'label' });
                break;
            }
            const here = isSceneOwner ? ownerKey.slice(6) : null;
            if (here && owners.includes(here)) break;
            const target = owners[0];
            linkScene(ctx, ownerKey, target, 'label', cond, cmd.labelId, origin);
            if (isSceneOwner && depth === 0 && !cmd.conditions?.length) ctx.terminates = true;
            break;
        }

        case CommandType.CallCommonEvent:
            linkHub(ctx, ownerKey, 'commonEvent', cmd.commonEventId, 'call', cond, '', origin);
            break;

        case CommandType.Choice: {
            for (const opt of listOf(cmd.options)) {
                const oCond = cond || !!opt?.conditions?.length;
                const label = opt?.text || '';
                if (opt?.targetSceneId) linkScene(ctx, ownerKey, opt.targetSceneId, 'choice', oCond, label, origin);
                walkActions(ctx, opt?.actions, ownerKey, isSceneOwner, depth, oCond, label, 0);
            }
            walkActions(ctx, cmd.timeoutActions, ownerKey, isSceneOwner, depth, true, 'Time runs out', 0);
            break;
        }

        case CommandType.ShowButton:
            if (cmd.onClick) walkActions(ctx, [cmd.onClick], ownerKey, isSceneOwner, depth, cond, cmd.text || '', 0);
            walkActions(ctx, cmd.actions, ownerKey, isSceneOwner, depth, cond, cmd.text || '', 0);
            break;

        case CommandType.ShowItem:
        case CommandType.ShowHotSpot:
            walkActions(ctx, cmd.actions, ownerKey, isSceneOwner, depth, cond, cmd.name || '', 0);
            break;

        case CommandType.StartTimer:
            walkActions(ctx, cmd.onComplete, ownerKey, isSceneOwner, depth, cond, '', 0);
            break;

        case CommandType.ShowScreen:
            linkHub(ctx, ownerKey, 'screen', cmd.screenId, 'opens', cond, '', origin);
            break;

        case CommandType.ShowMap:
            linkHub(ctx, ownerKey, 'map', cmd.mapId, 'opens', cond, '', origin);
            break;

        case CommandType.ShowMiniGame:
            linkHub(ctx, ownerKey, 'miniGame', cmd.gameId, 'opens', cond, '', origin);
            break;

        case CommandType.CreditRoll:
            if (cmd.onComplete === 'title') markTerminal(ctx, ownerKey, 'credits', isSceneOwner, depth);
            break;

        case CommandType.RunScript: {
            const n = ctx.nodes.get(ownerKey);
            if (n) n.hasDynamicExit = true;
            ctx.dynamic = true;
            break;
        }

        case CommandType.PhoneIncomingText:
            for (const r of listOf(cmd.replies)) walkActions(ctx, r?.actions, ownerKey, isSceneOwner, depth, true, r?.text || '', 0);
            break;
        case CommandType.PhoneIncomingCall:
            walkActions(ctx, cmd.acceptActions, ownerKey, isSceneOwner, depth, true, 'Answer', 0);
            walkActions(ctx, cmd.declineActions, ownerKey, isSceneOwner, depth, true, 'Decline', 0);
            walkActions(ctx, cmd.timeoutActions, ownerKey, isSceneOwner, depth, true, 'Missed', 0);
            walkConversation(ctx, cmd.conversation, ownerKey, isSceneOwner, depth);
            break;
        case CommandType.StartPhoneCall:
            walkConversation(ctx, cmd.conversation, ownerKey, isSceneOwner, depth);
            break;
        case CommandType.PhoneNotify:
            walkActions(ctx, cmd.tapActions, ownerKey, isSceneOwner, depth, true, '', 0);
            break;
        case CommandType.ShowPhoneText:
            for (const opt of listOf(cmd.choices)) {
                walkActions(ctx, opt?.actions, ownerKey, isSceneOwner, depth, cond || !!opt?.conditions?.length, opt?.text || '', 0);
            }
            break;

        default:
            break;
    }
}

function walkConversation(ctx: Ctx, convo: any, ownerKey: string, isSceneOwner: boolean, depth: number) {
    if (!convo) return;
    for (const line of listOf(convo.lines)) {
        for (const r of listOf(line?.replies)) walkActions(ctx, r?.actions, ownerKey, isSceneOwner, depth, true, r?.text || '', 0);
    }
    walkActions(ctx, convo.endActions, ownerKey, isSceneOwner, depth, true, 'Call ends', 0);
}


export function buildStoryGraph(project: VNProject, opts?: { includeFallthrough?: boolean }): StoryGraph {
    const includeFallthrough = opts?.includeFallthrough !== false;
    const ctx: Ctx = {
        project,
        nodes: new Map(), edges: new Map(), hubsWalked: new Set(),
        labelIndex: new Map(), dangling: [], terminates: false, dynamic: false,
    };

    const sceneIds = Object.keys(project.scenes ?? {});

    for (const sid of sceneIds) {
        for (const c of listOf(project.scenes[sid]?.commands)) {
            if ((c as any)?.type === CommandType.Label && (c as any).labelId) {
                const arr = ctx.labelIndex.get((c as any).labelId) ?? [];
                arr.push(sid);
                ctx.labelIndex.set((c as any).labelId, arr);
            }
        }
    }

    for (const sid of sceneIds) {
        const s = project.scenes[sid];
        ensureNode(ctx, 'scene', sid, s?.name || sid, `${(s?.commands ?? []).length} steps`);
    }

    for (const ce of Object.values<any>(project.commonEvents ?? {})) {
        if (!ce?.enabled) continue;
        if (ce.trigger === 'auto' || ce.trigger === 'parallel') {
            const n = ensureNode(ctx, 'commonEvent', ce.id, ce.name || ce.id);
            if (n) { n.alwaysRuns = true; n.isEntry = true; }
            walkHub(ctx, 'commonEvent', ce.id);
        }
    }

    for (let i = 0; i < sceneIds.length; i++) {
        const sid = sceneIds[i];
        const scene = project.scenes[sid];
        const key = nodeKey('scene', sid);
        ctx.terminates = false;

        walkCommands(ctx, scene?.commands ?? [], key, true);

        if (scene?.conditions?.length && scene.fallbackSceneId) linkScene(ctx, key, scene.fallbackSceneId, 'fallback', true, '');

        if (includeFallthrough && !ctx.terminates) {
            const next = sceneIds[i + 1];
            const node = ctx.nodes.get(key)!;
            if (next) {
                node.fallsThroughTo = next;
                addEdge(ctx, key, nodeKey('scene', next), 'fallthrough', false, '');
            } else {
                if (!node.terminals.includes('endOfList')) node.terminals.push('endOfList');
            }
        }
    }

    const titleId = (project.ui as any)?.titleScreenId;
    if (titleId && (project.uiScreens as any)?.[titleId]) {
        const tKey = nodeKey('screen', titleId);
        ensureNode(ctx, 'screen', titleId, (project.uiScreens as any)[titleId].name || 'Title');
        const t = ctx.nodes.get(tKey); if (t) t.isEntry = true;
        walkHub(ctx, 'screen', titleId);
    }

    const entryPoints: string[] = [];
    const startKey = project.startSceneId ? nodeKey('scene', project.startSceneId) : '';
    if (startKey && ctx.nodes.has(startKey)) {
        ctx.nodes.get(startKey)!.isStart = true;
        ctx.nodes.get(startKey)!.isEntry = true;
        entryPoints.push(startKey);
    }
    for (const n of ctx.nodes.values()) if (n.isEntry && !entryPoints.includes(n.key)) entryPoints.push(n.key);

    const nodes = Array.from(ctx.nodes.values());
    const edges = Array.from(ctx.edges.values());

    const adj = new Map<string, string[]>();
    for (const e of edges) {
        const a = adj.get(e.from) ?? []; a.push(e.to); adj.set(e.from, a);
    }
    const reached = new Set<string>(entryPoints);
    const queue = [...entryPoints];
    while (queue.length) {
        const cur = queue.shift()!;
        for (const to of (adj.get(cur) ?? [])) {
            if (!reached.has(to)) { reached.add(to); queue.push(to); }
        }
    }

    const outCount = new Map<string, number>();
    for (const e of edges) outCount.set(e.from, (outCount.get(e.from) ?? 0) + 1);

    for (const n of nodes) {
        const outs = outCount.get(n.key) ?? 0;
        n.isUnreachable = !reached.has(n.key);
        n.isTerminalOnly = n.terminals.length > 0 && outs === 0;
        n.isDeadEnd = outs === 0 && n.terminals.length === 0 && !n.hasDynamicExit;
    }

    const diagnostics: FlowDiagnostics = {
        unreachable: nodes.filter(n => n.isUnreachable).map(n => n.key),
        deadEnds: nodes.filter(n => n.isDeadEnd).map(n => n.key),
        endings: nodes.filter(n => n.isTerminalOnly).map(n => n.key),
        danglingTargets: ctx.dangling,
        hasDynamicRoutes: ctx.dynamic,
    };

    return { nodes, edges, entryPoints, diagnostics };
}
