import type { InteractionSnapshot, VisualTarget } from '../player-controls/types';
import { positionKey } from '../player-controls/model';

type Positions = InteractionSnapshot['positions'];
export interface SwapCarry { carried: VisualTarget; carrier: VisualTarget; x: number; y: number }
interface SavedTweens { resting?: Record<string, unknown>; active?: Array<{ targetId?: unknown; targetType?: unknown }> }

const isCharacter = (t: VisualTarget | undefined, id: string) => !!t && t.kind === 'character' && t.characterSource !== 'player' && t.characterId === id;
const sameThing = (a: VisualTarget, b: VisualTarget) => JSON.stringify(carryKey(a)) === JSON.stringify(carryKey(b));
const carryKey = (t: VisualTarget) => t.kind === 'character' ? ['character', t.characterId] : t.kind === 'command' ? ['command', t.commandId]
    : t.kind === 'element' ? ['element', t.screenId, t.elementId] : ['visual', t.visualId];

export const stageInstance = (entry: { controlInstanceId?: string }, fallbackId: string) => entry.controlInstanceId ?? fallbackId;

export function swapCarries<T extends SwapCarry>(carries: T[] | undefined, from: string, to: string): T[] | undefined {
    if (!carries?.length || from === to) return carries;
    if (!carries.some(c => [c.carried, c.carrier].some(t => isCharacter(t, from) || isCharacter(t, to)))) return carries;
    const point = (t: VisualTarget): VisualTarget => t.kind === 'character' && isCharacter(t, from) ? { ...t, characterId: to } : t;
    const next: T[] = [];
    for (const c of carries) {
        if (isCharacter(c.carried, to) || isCharacter(c.carrier, to)) continue;
        const moved = { ...c, carried: point(c.carried), carrier: point(c.carrier) };
        if (sameThing(moved.carried, moved.carrier)) continue;
        const held = next.findIndex(n => sameThing(n.carried, moved.carried));
        if (held >= 0) next.splice(held, 1);
        next.push(moved);
    }
    return next.length ? next : undefined;
}

export function retargetPositions(positions: Positions, from: string, to: string, fromInstance: string, toInstance: string, keep = false): boolean {
    if (from === to && fromInstance === toInstance) return false;
    const target: VisualTarget = { kind: 'character', characterId: to };
    const moving = Object.entries(positions).filter(([, p]) => isCharacter(p.target, from) && p.instance === fromInstance);
    let changed = false;
    for (const [key, p] of Object.entries(positions)) if (isCharacter(p.target, to) && p.instance === toInstance && !moving.some(([k]) => k === key)) { delete positions[key]; changed = true; }
    for (const [key, p] of moving) {
        const next = positionKey(p.owner, target, toInstance);
        if (!keep && next !== key) delete positions[key];
        positions[next] = { ...p, target, instance: toInstance };
        changed = true;
    }
    return changed;
}

export function assignStageKeys(entries: Array<{ charId: string; renderKey?: string }>, memo: Map<string, { key: string; spot?: string }>): string[] {
    const present = new Set(entries.map(e => e.charId));
    for (const id of [...memo.keys()]) if (!present.has(id)) memo.delete(id);
    const used = new Set<string>(), seen = new Set<string>(), keys: string[] = new Array(entries.length);
    entries.forEach((e, i) => {
        const m = memo.get(e.charId);
        if (!m || seen.has(e.charId) || used.has(m.key) || e.renderKey !== undefined && e.renderKey !== m.spot) return;
        keys[i] = m.key; used.add(m.key); seen.add(e.charId);
    });
    entries.forEach((e, i) => {
        if (keys[i] !== undefined) return;
        let key = e.renderKey !== undefined && !used.has(e.renderKey) ? e.renderKey : e.charId;
        for (let n = 2; used.has(key); n++) key = e.charId + '#' + n;
        keys[i] = key; used.add(key);
        if (!seen.has(e.charId)) { memo.set(e.charId, { key, spot: e.renderKey }); seen.add(e.charId); }
    });
    return keys;
}

export function repairSwappedCharacters(
    stage: { characters?: Record<string, any>; carries?: SwapCarry[] } | undefined,
    interactions?: { positions?: Positions } | null,
    tweens?: SavedTweens | null,
    characters?: Record<string, unknown>,
): boolean {
    const onStage = stage?.characters;
    if (!onStage || typeof onStage !== 'object') return false;
    let changed = false;
    for (const [key, entry] of Object.entries(onStage)) {
        const old = entry?.charId;
        if (!entry || typeof entry !== 'object' || typeof old !== 'string' || old === key) continue;
        if (key.startsWith('__ghost') || old.startsWith('__ghost') || entry.characterPlacement) continue;
        if (characters && !characters[key]) continue;
        const oldEntry = onStage[old], oldHere = !!oldEntry && typeof oldEntry === 'object' && oldEntry.charId === old;
        const fromInstance = stageInstance(entry, old), toInstance = stageInstance(entry, key);
        if (interactions?.positions && typeof interactions.positions === 'object') {
            retargetPositions(interactions.positions, old, key, fromInstance, toInstance, oldHere && stageInstance(oldEntry, old) === fromInstance);
        }
        if (!oldHere) {
            if (tweens && typeof tweens === 'object') {
                const resting = tweens.resting, a = 'character:' + old, b = 'character:' + key;
                if (resting && typeof resting === 'object' && Object.prototype.hasOwnProperty.call(resting, a)) {
                    if (!Object.prototype.hasOwnProperty.call(resting, b)) resting[b] = resting[a];
                    delete resting[a];
                }
                const active = Array.isArray(tweens.active) ? tweens.active : [];
                const mine = active.some(t => t?.targetType === 'character' && t.targetId === key);
                if (!mine) for (const t of active) if (t?.targetType === 'character' && t.targetId === old) t.targetId = key;
            }
            if (Array.isArray(stage!.carries)) {
                const next = swapCarries(stage!.carries, old, key);
                if (next) stage!.carries = next; else delete stage!.carries;
            }
        }
        entry.charId = key;
        if (entry.characterId === key) delete entry.characterId;
        changed = true;
    }
    return changed;
}
