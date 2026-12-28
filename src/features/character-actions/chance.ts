import type { RuntimeOwner } from '../player-controls/types';
import { openOwnerKey, isRecord, validOpenOwner, validIdentity } from '../player-controls/runtimeIdentity';

export interface SpawnChance { percent: number; frequency: 'visit' | 'activation'; }
export interface EncounterSource { kind: 'command' | 'action'; id: string; }
export interface ChanceAttempt {
    id: string; owner: RuntimeOwner; source: EncounterSource; activationId: string;
    chance: SpawnChance; succeeded: boolean; settled: boolean;
}
export interface ChanceSnapshot { version: 1; visits: ChanceAttempt[]; pending: ChanceAttempt[]; recent: ChanceAttempt[]; }
const MAX_VISIT_ATTEMPTS = 4096, MAX_PENDING = 128, MAX_RECENT = 128;
export function validSpawnChance(value: unknown): value is SpawnChance {
    return isRecord(value) && typeof value.percent === 'number' && Number.isFinite(value.percent)
        && value.percent >= 0 && value.percent <= 100 && ['visit', 'activation'].includes(value.frequency);
}
const sourceKey = (owner: RuntimeOwner, source: EncounterSource) => JSON.stringify([openOwnerKey(owner), source.kind, source.id]);
export const validEncounterSource = (s: unknown): s is EncounterSource => isRecord(s) && ['command', 'action'].includes(s.kind) && validIdentity(s.id);
const validAttempt = (a: unknown): a is ChanceAttempt => isRecord(a) && validIdentity(a.id) && validOpenOwner(a.owner)
    && a.owner.kind === 'scene' && validEncounterSource(a.source) && validIdentity(a.activationId) && validSpawnChance(a.chance)
    && typeof a.succeeded === 'boolean' && typeof a.settled === 'boolean'
    && (a.chance.percent !== 0 || !a.succeeded) && (a.chance.percent !== 100 || a.succeeded);
export function validateChanceSnapshot(value: unknown, currentOwner?: (owner: RuntimeOwner) => boolean): asserts value is ChanceSnapshot {
    const fail = () => { throw Error('Invalid saved character encounter.'); };
    if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.visits) || !Array.isArray(value.pending)
        || !Array.isArray(value.recent) || value.visits.length > MAX_VISIT_ATTEMPTS || value.pending.length > MAX_PENDING
        || value.recent.length > MAX_RECENT) return fail();
    const ids = new Set<string>(), activations = new Set<string>(), visits = new Set<string>();
    for (const [category, entries] of [['visits', value.visits], ['pending', value.pending], ['recent', value.recent]] as const) {
        for (const a of entries) {
            if (!validAttempt(a) || ids.has(a.id) || currentOwner && !currentOwner(a.owner)) return fail();
            const activation = JSON.stringify([sourceKey(a.owner, a.source), a.activationId]);
            if (activations.has(activation)) return fail();
            if (category === 'visits') {
                const key = sourceKey(a.owner, a.source);
                if (a.chance.frequency !== 'visit' || visits.has(key)) return fail();
                visits.add(key);
            } else if (a.chance.frequency !== 'activation' || a.settled !== (category === 'recent')) return fail();
            ids.add(a.id); activations.add(activation);
        }
    }
}

export class EncounterChanceLedger {
    private state: ChanceSnapshot = { version: 1, visits: [], pending: [], recent: [] };
    constructor(private random: () => number = Math.random) {}
    attempt(owner: RuntimeOwner, source: EncounterSource, activationId: string, chance: SpawnChance | undefined,
        eligible = true): { fresh: boolean; succeeded: boolean; attemptId?: string } {
        if (!validOpenOwner(owner) || owner.kind !== 'scene' || !validEncounterSource(source) || !validIdentity(activationId)) throw Error('Invalid encounter owner.');
        if (chance !== undefined && !validSpawnChance(chance)) throw Error('Invalid spawn chance.');
        if (!eligible) return { fresh: false, succeeded: false };
        if (!chance) return { fresh: true, succeeded: true };
        const key = sourceKey(owner, source);
        const existing = [...this.state.visits, ...this.state.pending, ...this.state.recent].find(a => sourceKey(a.owner, a.source) === key
            && (a.chance.frequency === 'visit' || a.activationId === activationId));
        if (existing) return { fresh: false, succeeded: existing.succeeded, attemptId: existing.id };
        const target = chance.frequency === 'visit' ? this.state.visits : this.state.pending;
        if (target.length >= (chance.frequency === 'visit' ? MAX_VISIT_ATTEMPTS : MAX_PENDING)) throw Error('Too many active character encounters.');
        const roll = chance.percent === 0 ? 1 : chance.percent === 100 ? 0 : this.random();
        if (typeof roll !== 'number' || !Number.isFinite(roll) || roll < 0 || roll > 1 || roll === 1 && chance.percent !== 0) throw Error('Invalid encounter random value.');
        const attempt: ChanceAttempt = { id: crypto.randomUUID(), owner: structuredClone(owner), source: { ...source },
            activationId, chance: { ...chance }, succeeded: roll < chance.percent / 100, settled: false };
        target.push(attempt);
        return { fresh: true, succeeded: attempt.succeeded, attemptId: attempt.id };
    }
    settle(attemptId: string): void {
        const visit = this.state.visits.find(a => a.id === attemptId);
        if (visit) { visit.settled = true; return; }
        const index = this.state.pending.findIndex(a => a.id === attemptId);
        if (index < 0) return;
        const [attempt] = this.state.pending.splice(index, 1);
        this.state.recent.push({ ...attempt, settled: true });
        this.state.recent = this.state.recent.slice(-MAX_RECENT);
    }
    receipt(attemptId: string): ChanceAttempt | undefined {
        const attempt = [...this.state.visits, ...this.state.pending, ...this.state.recent].find(a => a.id === attemptId);
        return attempt ? structuredClone(attempt) : undefined;
    }
    retain(current: (owner: RuntimeOwner) => boolean): void {
        for (const key of ['visits', 'pending', 'recent'] as const) this.state[key] = this.state[key].filter(a => current(a.owner));
    }
    clear(): void { this.state = { version: 1, visits: [], pending: [], recent: [] }; }
    snapshot(): ChanceSnapshot { return structuredClone(this.state); }
    restore(value: unknown, currentOwner?: (owner: RuntimeOwner) => boolean): void {
        validateChanceSnapshot(value, currentOwner);
        this.state = structuredClone(value);
    }
}
