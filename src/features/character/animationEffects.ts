import type { VNCharacterAnimation, VNAnimationEffect } from './types';
import type { PlayedAnimation } from './spriteAnim';
import { UIActionType, type SetVariableAction } from '../../types/shared';

export interface EffectMoment { owner: string; key: string; anim: VNCharacterAnimation; edge: 'start' | 'end'; times?: number; begins?: boolean }
export interface LoopingSound { id: string; effect: VNAnimationEffect }

export const effectsAt = (anim: VNCharacterAnimation, edge: 'start' | 'end', begins = false): VNAnimationEffect[] =>
    (anim.effects ?? []).filter(e => e.kind === 'variable' ? edge === 'end' : e.when === 'begin' ? edge === 'start' && begins : e.when === edge || e.when === 'both');

export const usableEffect = (e: VNAnimationEffect) => e.kind === 'particles' ? !!e.particleEffectId : e.kind === 'variable' ? !!e.action?.variableId : !!e.audioId;

export function variableEffectAction(effect: VNAnimationEffect, variable: { type?: string } | null | undefined): SetVariableAction | null {
    const saved = effect.kind === 'variable' ? effect.action : undefined;
    if (!saved?.variableId || !variable) return null;
    if (variable.type === 'boolean') return { type: UIActionType.SetVariable, variableId: saved.variableId, operator: 'set', value: saved.value !== false };
    if (variable.type !== 'number') return null;
    const operator = saved.operator === 'subtract' || saved.operator === 'set' ? saved.operator : 'add';
    const value = typeof saved.value === 'number' && Number.isFinite(saved.value) ? saved.value : 1;
    return { type: UIActionType.SetVariable, variableId: saved.variableId, operator, value };
}

export const VARIABLE_EFFECT_CATCH_UP_MS = 1000;
const VARIABLE_EFFECT_MAX_RUNS = 60;

export function variableEffectRuns(action: Pick<SetVariableAction, 'operator'>, times: number | undefined, sinceLastTickMs: number): number {
    if (action.operator !== 'add' && action.operator !== 'subtract') return 1;
    const finished = Number.isFinite(times) ? Math.floor(times as number) : 1;
    if (finished <= 1 || !(sinceLastTickMs <= VARIABLE_EFFECT_CATCH_UP_MS)) return 1;
    return Math.min(finished, VARIABLE_EFFECT_MAX_RUNS);
}

export interface EffectHost {
    burst(effect: VNAnimationEffect): void;
    sound(audioId: string, volume: number): void;
    run(action: SetVariableAction): void;
    variable(variableId: string): { type?: string } | null | undefined;
}

export function fireEffectMoments(moments: EffectMoment[], sinceLastTickMs: number, host: EffectHost): void {
    for (const m of moments) for (const fx of effectsAt(m.anim, m.edge, m.begins)) {
        if (!usableEffect(fx)) continue;
        if (fx.kind === 'variable') {
            const change = variableEffectAction(fx, host.variable(fx.action!.variableId));
            if (change) for (let runs = variableEffectRuns(change, m.times, sinceLastTickMs); runs > 0; runs--) host.run(change);
        }
        else if (fx.kind === 'particles') host.burst(fx);
        else host.sound(fx.audioId!, fx.volume ?? 1);
    }
}

export class AnimationEffectTracker {
    private seen = new Map<string, { loops: number; t: number; ended: boolean; animId: string }>();

    update(owner: string, played: PlayedAnimation[]): EffectMoment[] {
        const moments: EffectMoment[] = [], present = new Set<string>();
        for (const p of played) {
            const id = owner + '\u0000' + p.key, dur = Math.max(1, p.anim.durationMs || 1);
            present.add(id);
            const loops = Math.floor(Math.max(0, p.t) / dur), prev = this.seen.get(id);
            const fresh = !prev || p.t < prev.t || prev.animId !== p.anim.id;
            if (fresh) {
                const finished = p.loop ? !p.playing : !p.playing || p.t >= dur;
                if (!finished) moments.push({ owner, key: p.key, anim: p.anim, edge: 'start', begins: true });
                this.seen.set(id, { loops, t: p.t, ended: finished, animId: p.anim.id });
                continue;
            }
            if (p.loop) {
                if (loops > prev.loops && !prev.ended) {
                    moments.push({ owner, key: p.key, anim: p.anim, edge: 'end', times: loops - prev.loops });
                    if (p.playing) moments.push({ owner, key: p.key, anim: p.anim, edge: 'start' });
                }
                this.seen.set(id, { loops, t: p.t, ended: prev.ended || !p.playing, animId: p.anim.id });
            } else {
                if (!prev.ended && (p.t >= dur || !p.playing)) moments.push({ owner, key: p.key, anim: p.anim, edge: 'end' });
                this.seen.set(id, { loops, t: p.t, ended: prev.ended || p.t >= dur || !p.playing, animId: p.anim.id });
            }
        }
        for (const id of [...this.seen.keys()]) if (id.startsWith(owner + '\u0000') && !present.has(id)) this.seen.delete(id);
        return moments;
    }

    keepOnly(owners: Set<string>) {
        for (const id of [...this.seen.keys()]) if (!owners.has(id.slice(0, id.indexOf('\u0000')))) this.seen.delete(id);
    }

    clear() { this.seen.clear(); }
}

export function loopingSounds(owner: string, played: PlayedAnimation[]): LoopingSound[] {
    const out: LoopingSound[] = [];
    for (const p of played) {
        const dur = Math.max(1, p.anim.durationMs || 1);
        if (!p.playing || !p.loop && p.t >= dur) continue;
        for (const e of p.anim.effects ?? []) if (e.kind === 'sound' && e.when === 'loop' && e.audioId) out.push({ id: `${owner}\u0000${p.key}\u0000${e.id}`, effect: e });
    }
    return out;
}
