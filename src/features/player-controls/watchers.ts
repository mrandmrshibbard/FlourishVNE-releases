import type { VNCondition, VNUIAction } from '../../types/shared';

export interface PlayerWatcher {
    id: string; name: string; enabled?: boolean;
    conditions?: VNCondition[];
    actions: VNUIAction[];
    repeat?: 'every';
}
export type WatcherMemory = Record<string, { met: boolean; fired?: boolean }>;

export function stepWatchers(
    watchers: Array<{ key: string; watcher: PlayerWatcher }>,
    isMet: (watcher: PlayerWatcher) => boolean,
    memory: WatcherMemory,
    seed = false,
): { fire: Array<{ key: string; watcher: PlayerWatcher }>; memory: WatcherMemory } {
    const next: WatcherMemory = { ...memory }, fire: Array<{ key: string; watcher: PlayerWatcher }> = [];
    for (const entry of watchers) {
        const { key, watcher } = entry;
        if (watcher.enabled === false || !watcher.conditions?.length) continue;
        const met = isMet(watcher), before = memory[key];
        if (!before && seed) { next[key] = met ? { met, fired: true } : { met }; continue; }
        const rising = met && !before?.met;
        const allowed = watcher.repeat === 'every' || !before?.fired;
        if (rising && allowed) fire.push(entry);
        const fired = !!before?.fired || (rising && allowed);
        if (!before || before.met !== met || !!before.fired !== fired) next[key] = fired ? { met, fired } : { met };
    }
    return { fire, memory: next };
}

export function readWatcherMemory(value: unknown): WatcherMemory | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const out: WatcherMemory = {};
    for (const [key, v] of Object.entries(value as Record<string, any>).slice(0, 4096)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key) || !v || typeof v !== 'object' || typeof v.met !== 'boolean') continue;
        out[key] = v.fired === true ? { met: v.met, fired: true } : { met: v.met };
    }
    return out;
}

export const watcherKey = (owner: { kind: 'global' | 'scene' | 'screen'; id?: string }, id: string) =>
    owner.kind === 'global' ? 'global:' + id : owner.kind + ':' + owner.id + ':' + id;
