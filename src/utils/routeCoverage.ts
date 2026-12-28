import { VNID } from '../types';
import { FlowEdge, FlowNode, nodeKey, StoryGraph } from './storyGraph';

const COVERAGE_VERSION = 1;

const MAX_ENTRIES = 20000;

export const COVERAGE_UPDATED_EVENT = 'flourish:coverageUpdated';

export interface StoredCoverage {
    v: number;
    visited: string[];
    traversed: string[];
    updatedAt: number;
}

export interface Coverage {
    visited: Set<string>;
    traversed: Set<string>;
    updatedAt: number;
}

export const EMPTY_COVERAGE: Coverage = { visited: new Set(), traversed: new Set(), updatedAt: 0 };

export const coverageStorageKey = (projectId: string): string => `flourish:coverage:${projectId}`;

export const routeKey = (from: string, to: string): string => `${from}->${to}`;


export function loadCoverage(projectId: string): Coverage {
    try {
        const raw = localStorage.getItem(coverageStorageKey(projectId));
        if (!raw) return { visited: new Set(), traversed: new Set(), updatedAt: 0 };
        const parsed = JSON.parse(raw) as StoredCoverage;
        if (!parsed || parsed.v !== COVERAGE_VERSION) return { visited: new Set(), traversed: new Set(), updatedAt: 0 };
        return {
            visited: new Set(Array.isArray(parsed.visited) ? parsed.visited : []),
            traversed: new Set(Array.isArray(parsed.traversed) ? parsed.traversed : []),
            updatedAt: parsed.updatedAt ?? 0,
        };
    } catch {
        return { visited: new Set(), traversed: new Set(), updatedAt: 0 };
    }
}

function writeCoverage(projectId: string, cov: Coverage): void {
    try {
        const payload: StoredCoverage = {
            v: COVERAGE_VERSION,
            visited: [...cov.visited].slice(0, MAX_ENTRIES),
            traversed: [...cov.traversed].slice(0, MAX_ENTRIES),
            updatedAt: cov.updatedAt,
        };
        localStorage.setItem(coverageStorageKey(projectId), JSON.stringify(payload));
    } catch {
    }
}

function announce(projectId: string): void {
    try {
        window.dispatchEvent(new CustomEvent(COVERAGE_UPDATED_EVENT, { detail: { projectId } }));
    } catch {  }
}

export function mergeCoverage(projectId: string, visited: Set<string>, traversed: Set<string>, now: number): void {
    if (!visited.size && !traversed.size) return;
    const existing = loadCoverage(projectId);
    for (const v of visited) existing.visited.add(v);
    for (const tr of traversed) existing.traversed.add(tr);
    existing.updatedAt = now;
    writeCoverage(projectId, existing);
    announce(projectId);
}

export function clearCoverage(projectId: string): void {
    try {
        localStorage.removeItem(coverageStorageKey(projectId));
    } catch {  }
    announce(projectId);
}


export interface CoverageStats {
    scenesSeen: number;
    scenesTotal: number;
    routesSeen: number;
    routesTotal: number;
    untestedNodes: Set<string>;
    untestedEdges: Set<string>;
    coveredEdges: Set<string>;
    hasData: boolean;
}

function isNodeCovered(node: FlowNode, cov: Coverage, anySceneVisited: boolean): boolean {
    if (node.alwaysRuns) return anySceneVisited;
    return cov.visited.has(node.key);
}

export function computeCoverageStats(graph: StoryGraph, cov: Coverage): CoverageStats {
    const anySceneVisited = graph.nodes.some(n => n.kind === 'scene' && cov.visited.has(n.key));

    const untestedNodes = new Set<string>();
    let scenesSeen = 0;
    let scenesTotal = 0;
    for (const n of graph.nodes) {
        const covered = isNodeCovered(n, cov, anySceneVisited);
        if (!covered) untestedNodes.add(n.key);
        if (n.kind === 'scene') {
            scenesTotal++;
            if (covered) scenesSeen++;
        }
    }

    const coveredEdges = new Set<string>();
    const untestedEdges = new Set<string>();
    for (const e of graph.edges) {
        if (isEdgeCovered(e, cov)) coveredEdges.add(e.id);
        else untestedEdges.add(e.id);
    }

    return {
        scenesSeen,
        scenesTotal,
        routesSeen: coveredEdges.size,
        routesTotal: graph.edges.length,
        untestedNodes,
        untestedEdges,
        coveredEdges,
        hasData: cov.visited.size > 0,
    };
}

function isEdgeCovered(e: FlowEdge, cov: Coverage): boolean {
    return cov.traversed.has(routeKey(e.from, e.to));
}


export interface CoverageSnapshot {
    sceneId: VNID | null;
    screenId: VNID | null;
    commonEventId: VNID | null;
    mapId: VNID | null;
    miniGameId: VNID | null;
}

const EMPTY_SNAPSHOT: CoverageSnapshot = {
    sceneId: null, screenId: null, commonEventId: null, mapId: null, miniGameId: null,
};

const FLUSH_MS = 600;

export class CoverageRecorder {
    private readonly projectId: string;
    private cursor: string | null = null;
    private prev: CoverageSnapshot = EMPTY_SNAPSHOT;
    private visited = new Set<string>();
    private traversed = new Set<string>();
    private dirty = false;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private disposed = false;

    constructor(projectId: string) {
        this.projectId = projectId;
    }

    resetCursor(): void {
        this.cursor = null;
        this.prev = EMPTY_SNAPSHOT;
    }

    observe(snap: CoverageSnapshot): void {
        if (this.disposed) return;
        const prev = this.prev;

        const move = (key: string) => {
            if (this.cursor && this.cursor !== key) this.traversed.add(routeKey(this.cursor, key));
            this.cursor = key;
            this.visited.add(key);
            this.dirty = true;
        };

        if (snap.commonEventId && snap.commonEventId !== prev.commonEventId) move(nodeKey('commonEvent', snap.commonEventId));
        if (snap.screenId && snap.screenId !== prev.screenId) move(nodeKey('screen', snap.screenId));
        if (snap.mapId && snap.mapId !== prev.mapId) move(nodeKey('map', snap.mapId));
        if (snap.miniGameId && snap.miniGameId !== prev.miniGameId) move(nodeKey('miniGame', snap.miniGameId));

        if (snap.sceneId && snap.sceneId !== prev.sceneId) {
            move(nodeKey('scene', snap.sceneId));
        } else if (snap.sceneId && !snap.screenId && !snap.mapId && !snap.miniGameId && !snap.commonEventId) {
            this.cursor = nodeKey('scene', snap.sceneId);
        }

        this.prev = snap;
        if (this.dirty) this.scheduleFlush();
    }

    private scheduleFlush(): void {
        if (this.timer !== null) return;
        this.timer = setTimeout(() => { this.timer = null; this.flush(); }, FLUSH_MS);
    }

    flush(): void {
        if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; }
        if (!this.dirty) return;
        this.dirty = false;
        mergeCoverage(this.projectId, this.visited, this.traversed, Date.now());
    }

    dispose(): void {
        this.flush();
        this.disposed = true;
    }
}
