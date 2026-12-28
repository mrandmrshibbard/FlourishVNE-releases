import { animationsInPose } from './poseVersions';
import { VNID } from '../../types';
import { VNCharacter, VNCharacterAnimation } from './types';
import { assetArtForPose, characterBaseArtForPose } from './poseArt';
import { HIDE_BASE_KEY } from './baseLayer';
import { animationTurn, pickTurnPlays, pickTurnMs, repeatsForever } from './animationTurn';
export { HIDE_BASE_KEY };

const sortedKeys = (keys: Array<{ atMs: number; assetId: VNID | null }>) =>
    [...keys].sort((a, b) => a.atMs - b.atMs);

export function frameAssetAt(anim: VNCharacterAnimation, tMs: number): Map<VNID, VNID | null> {
    const out = new Map<VNID, VNID | null>();
    const dur = Math.max(1, anim.durationMs || 1);
    const t = anim.loop ? ((tMs % dur) + dur) % dur : Math.min(Math.max(0, tMs), dur);
    for (const track of anim.tracks || []) {
        if (!track?.layerId) continue;
        let current: { atMs: number; assetId: VNID | null } | null = null;
        for (const key of sortedKeys(track.keys || [])) {
            if (key.atMs <= t) current = key;
            else break;
        }
        if (current) out.set(track.layerId, current.assetId);
    }
    return out;
}

export function applyAnimationFrame(
    selections: Record<VNID, VNID | null>,
    anim: VNCharacterAnimation,
    tMs: number
): Record<VNID, VNID | null> {
    const frame = frameAssetAt(anim, tMs);
    if (frame.size === 0 && !anim.hideRest) return selections;
    let changed = false;
    const next: Record<VNID, VNID | null> = { ...selections };
    if (anim.hideRest) {
        const own = new Set((anim.tracks || []).map(track => track?.layerId).filter(Boolean) as VNID[]);
        for (const layerId of Object.keys(next)) if (!own.has(layerId) && next[layerId] !== null) { next[layerId] = null; changed = true; }
        if (next[HIDE_BASE_KEY] !== null) { next[HIDE_BASE_KEY] = null; changed = true; }
    }
    frame.forEach((assetId, layerId) => {
        if (next[layerId] !== assetId) { next[layerId] = assetId; changed = true; }
    });
    return changed ? next : selections;
}

function lerpKeysAt<K extends { atMs: number }>(
    keys: K[],
    dur: number,
    t: number,
    loop: boolean,
    value: (k: K) => number,
): number {
    if (t <= keys[0].atMs) {
        if (loop && keys.length > 1) {
            const last = keys[keys.length - 1];
            const span = (dur - last.atMs) + keys[0].atMs;
            return span <= 0 ? value(keys[0])
                : value(last) + (value(keys[0]) - value(last)) * (((t - last.atMs) + dur) % dur) / span;
        }
        return value(keys[0]);
    }
    if (t >= keys[keys.length - 1].atMs) {
        const last = keys[keys.length - 1];
        if (loop && keys.length > 1) {
            const span = (dur - last.atMs) + keys[0].atMs;
            return span <= 0 ? value(keys[0]) : value(last) + (value(keys[0]) - value(last)) * ((t - last.atMs) / span);
        }
        return value(last);
    }
    for (let i = 0; i + 1 < keys.length; i++) {
        const a = keys[i], b = keys[i + 1];
        if (t >= a.atMs && t <= b.atMs) {
            const span = b.atMs - a.atMs;
            return span <= 0 ? value(b) : value(a) + (value(b) - value(a)) * ((t - a.atMs) / span);
        }
    }
    return value(keys[0]);
}

export function rotationAt(anim: VNCharacterAnimation, tMs: number): Record<VNID, number> {
    const out: Record<VNID, number> = {};
    const dur = Math.max(1, anim.durationMs || 1);
    const t = anim.loop ? ((tMs % dur) + dur) % dur : Math.min(Math.max(0, tMs), dur);
    for (const track of anim.tracks || []) {
        if (!track?.layerId || !track.rotationKeys?.length) continue;
        const keys = [...track.rotationKeys].sort((a, b) => a.atMs - b.atMs);
        out[track.layerId] = lerpKeysAt(keys, dur, t, !!anim.loop, k => k.deg);
    }
    return out;
}

export interface LayerAnimAdjust {
    deg?: number;
    sx?: number;
    sy?: number;
    opacity?: number;
    dx: number;
    dy: number;
    pivotX: number;
    pivotY: number;
}

export interface AdjustTransformParts { pre: string; rot: string; scl: string; origin?: string }
export function layerAdjustParts(
    a: LayerAnimAdjust | undefined,
    box?: { width?: number; height?: number } | null,
): AdjustTransformParts {
    if (!a) return { pre: '', rot: '', scl: '' };
    const bw = box?.width || 100;
    const bh = box?.height || 100;
    const hasScale = a.sx !== undefined && (a.sx !== 1 || a.sy !== 1);
    return {
        pre: (a.dx || a.dy) ? `translate(${((a.dx / bw) * 100).toFixed(2)}%, ${((a.dy / bh) * 100).toFixed(2)}%) ` : '',
        rot: (a.deg !== undefined && a.deg !== 0) ? `rotate(${a.deg.toFixed(2)}deg) ` : '',
        scl: hasScale ? `scale(${(a.sx ?? 1).toFixed(3)}, ${(a.sy ?? 1).toFixed(3)}) ` : '',
        origin: (a.pivotX !== 50 || a.pivotY !== 50) ? `${a.pivotX}% ${a.pivotY}%` : undefined,
    };
}

export function layerAdjustAt(anim: VNCharacterAnimation, tMs: number): Record<VNID, LayerAnimAdjust> {
    const rot = rotationAt(anim, tMs);
    const dur = Math.max(1, anim.durationMs || 1);
    const t = anim.loop ? ((tMs % dur) + dur) % dur : Math.min(Math.max(0, tMs), dur);
    const out: Record<VNID, LayerAnimAdjust> = {};
    for (const track of anim.tracks || []) {
        if (!track?.layerId) continue;
        const deg = rot[track.layerId];
        let frameNudgeX = 0;
        let frameNudgeY = 0;
        if (track.keys?.length) {
            let current: { atMs: number; dx?: number; dy?: number } | null = null;
            for (const key of [...track.keys].sort((a, b) => a.atMs - b.atMs)) {
                if (key.atMs <= t) current = key;
                else break;
            }
            if (current) {
                frameNudgeX = current.dx ?? 0;
                frameNudgeY = current.dy ?? 0;
            }
        }
        let glideX = 0;
        let glideY = 0;
        if (track.moveKeys?.length) {
            const keys = [...track.moveKeys].sort((a, b) => a.atMs - b.atMs);
            glideX = lerpKeysAt(keys, dur, t, !!anim.loop, k => k.dx ?? 0);
            glideY = lerpKeysAt(keys, dur, t, !!anim.loop, k => k.dy ?? 0);
        }
        const dx = (track.offsetX ?? 0) + frameNudgeX + glideX;
        const dy = (track.offsetY ?? 0) + frameNudgeY + glideY;
        let sx: number | undefined;
        let sy: number | undefined;
        if (track.scaleKeys?.length) {
            const keys = [...track.scaleKeys].sort((a, b) => a.atMs - b.atMs);
            sx = lerpKeysAt(keys, dur, t, !!anim.loop, k => k.sx ?? 1);
            sy = lerpKeysAt(keys, dur, t, !!anim.loop, k => k.sy ?? 1);
        }
        let opacity: number | undefined;
        if (track.fadeKeys?.length) {
            const keys = [...track.fadeKeys].sort((a, b) => a.atMs - b.atMs);
            opacity = Math.max(0, Math.min(1, lerpKeysAt(keys, dur, t, !!anim.loop, k => k.opacity ?? 1)));
        }
        if (deg === undefined && sx === undefined && opacity === undefined && dx === 0 && dy === 0) continue;
        out[track.layerId] = {
            ...(deg !== undefined ? { deg } : {}),
            ...(sx !== undefined ? { sx, sy } : {}),
            ...(opacity !== undefined ? { opacity } : {}),
            dx, dy,
            pivotX: track.pivotX ?? 50,
            pivotY: track.pivotY ?? 50,
        };
    }
    return out;
}

export function characterMotionAt(anim: VNCharacterAnimation, tMs: number): { dx: number; dy: number } | null {
    const raw = anim.motionKeys;
    if (!raw?.length) return null;
    const keys = [...raw].sort((a, b) => a.atMs - b.atMs);
    const dur = Math.max(1, anim.durationMs || 1);
    const t = anim.loop ? ((tMs % dur) + dur) % dur : Math.min(Math.max(0, tMs), dur);
    return {
        dx: lerpKeysAt(keys, dur, t, !!anim.loop, k => k.dx ?? 0),
        dy: lerpKeysAt(keys, dur, t, !!anim.loop, k => k.dy ?? 0),
    };
}

export function animationFrameUrls(
    charData: VNCharacter,
    anims: VNCharacterAnimation[],
    poseId?: VNID | null
): string[] {
    const urls = new Set<string>();
    for (const anim of anims) {
        for (const track of anim?.tracks || []) {
            const layer = charData.layers?.[track?.layerId];
            if (!layer) continue;
            for (const key of track.keys || []) {
                if (!key?.assetId) continue;
                const asset = layer.assets?.[key.assetId];
                if (!asset) continue;
                const art = assetArtForPose(asset, poseId ?? undefined);
                if (art?.imageUrl) urls.add(art.imageUrl);
            }
        }
    }
    return [...urls];
}

export function autoAnimationsOf(charData: VNCharacter | undefined | null, poseId?: VNID | null): VNCharacterAnimation[] {
    if (!charData?.animations) return [];
    return animationsInPose(charData, poseId)
        .filter(a => a && (a.trigger === 'always' || a.trigger === 'idle' || a.trigger === 'speaking'));
}

export function animationIdleSelections(
    charData: VNCharacter | undefined | null,
    selections: Record<VNID, VNID | null>
): Record<VNID, VNID | null> {
    if (!charData?.animations) return selections;
    let out = selections;
    for (const anim of Object.values(charData.animations) as VNCharacterAnimation[]) {
        if (anim?.trigger === 'always') out = applyAnimationFrame(out, anim, 0);
    }
    return out;
}

export interface MoveAnimations { id: string; walk?: VNCharacterAnimation; stop?: VNCharacterAnimation;  rate?: number }
export function characterAnimationStep(o: {
    key: string;
    base: Record<VNID, VNID | null>;
    anims: VNCharacterAnimation[];
    manualId?: VNID | null;
    manualStart?: number;
    moves: MoveAnimations[];
    now: number;
    epoch: number;
    schedule: Map<string, number>;
    speaking: (now: number) => boolean;
    motionOf: (movementId: string) => { moving: boolean; since: number } | undefined;
    random?: () => number;
    canPromote?: boolean;
    allowed?: (anim: VNCharacterAnimation) => boolean;
    rateOf?: (animationId: VNID) => number;
}): { sel: Record<VNID, VNID | null>; rot: Record<string, LayerAnimAdjust>; active: VNID[]; promote?: VNID; played: PlayedAnimation[] } {
    const { now, epoch, schedule } = o, random = o.random ?? Math.random;
    const rated = (stateKey: string, animationId: VNID, elapsed: number) => o.rateOf ? ratedElapsed(schedule, stateKey + '#rate', elapsed, o.rateOf(animationId)) : elapsed;
    let sel = o.base;
    const active: VNID[] = [];
    const played: PlayedAnimation[] = [];
    const note = (key: string, anim: VNCharacterAnimation, t: number, loop: boolean, playing: boolean) => { if (anim.effects?.length) played.push({ key, anim, t, loop, playing }); };
    let promote: VNID | undefined;
    const runProgress = (anim: VNCharacterAnimation, run: Exclude<ReturnType<typeof animationTurn>, { kind: 'once' }>, stateKey: string, startedAt: number): { t: number; playing: boolean; as: VNCharacterAnimation } => {
        const dur = Math.max(1, anim.durationMs || 1), repeating = { ...anim, loop: true };
        const t = animationTime(repeating, rated(stateKey, anim.id, now - startedAt), schedule, stateKey, random);
        if (schedule.get(stateKey + '#of') !== startedAt) { schedule.set(stateKey + '#of', startedAt); schedule.delete(stateKey + '#plays'); schedule.delete(stateKey + '#for'); }
        let plays = schedule.get(stateKey + '#plays');
        if (plays === undefined && run.kind === 'times') { plays = pickTurnPlays(run, random); schedule.set(stateKey + '#plays', plays); }
        if (plays === undefined && run.kind === 'seconds') {
            let forMs = schedule.get(stateKey + '#for');
            if (forMs === undefined) { forMs = pickTurnMs(run, random); schedule.set(stateKey + '#for', forMs); }
            if (now - startedAt >= forMs) { plays = Math.max(1, Math.ceil(t / dur)); schedule.set(stateKey + '#plays', plays); }
        }
        return plays === undefined || t < plays * dur ? { t, playing: true, as: repeating } : { t: plays * dur, playing: false, as: { ...anim, loop: false } };
    };
    const manual = o.manualId ? o.anims.find(a => a.id === o.manualId) : undefined;
    const manualRun = manual && !playsUntilClicked(manual) ? animationTurn(manual) : { kind: 'once' as const };
    const manualKey = manual ? `${o.key}:${manual.id}#played` : '';
    const manualProgress = manual && manualRun.kind !== 'once' ? runProgress(manual, manualRun, manualKey, o.manualStart ?? epoch) : undefined;
    const manualAs = manualProgress ? manualProgress.as : manual;
    const manualT = manualProgress ? manualProgress.t : manual ? animationTime(manual, rated(manualKey, manual.id, now - (o.manualStart ?? epoch)), schedule, manualKey, random) : 0;
    const manualPlaying = manualProgress ? manualProgress.playing : !!manual && (playsUntilClicked(manual) || animationStillPlaying(manual, manualT));
    const manualRest = manualAs;
    const manualRepeats = manualRun.kind !== 'once' || !!manual?.loop;
    const manualGoesBack = !!manual && manual.atEnd === 'back' && (manualRun.kind !== 'once' || !manual.loop);
    if (manual && manualPlaying) active.push(manual.id);
    if (manual) note(manualKey, manual, manualT, manualRepeats, manualPlaying);
    const rot: Record<string, LayerAnimAdjust> = {};
    const mergeRot = (anim: VNCharacterAnimation, tMs: number) => {
        const r = layerAdjustAt(anim, tMs);
        for (const lid of Object.keys(r)) rot[lid] = r[lid];
        const m = characterMotionAt(anim, tMs);
        if (m) rot['__char'] = { dx: m.dx, dy: m.dy, pivotX: 50, pivotY: 50 };
    };
    for (const anim of o.anims) {
        const key = `${o.key}:${anim.id}`;
        if (anim === manual) {
            if (o.canPromote && playsUntilClicked(anim)) schedule.set(key, Infinity);
            continue;
        }
        const allowed = !o.allowed || !anim.conditions?.length || o.allowed(anim);
        if (anim.trigger === 'always') {
            if (!allowed) continue;
            const run = animationTurn(anim);
            if (run.kind !== 'once') {
                const p = runProgress(anim, run, key, epoch);
                if (!p.playing && anim.atEnd === 'back') { note(key, anim, p.t, true, false); continue; }
                sel = applyAnimationFrame(sel, p.as, p.t);
                mergeRot(p.as, p.t);
                active.push(anim.id);
                note(key, anim, p.t, true, p.playing);
                continue;
            }
            const t = animationTime(anim, rated(key, anim.id, now - epoch), schedule, key, random);
            if (goesBackWhenDone(anim) && !animationStillPlaying(anim, t)) { note(key, anim, t, false, false); continue; }
            sel = applyAnimationFrame(sel, anim, t);
            mergeRot(anim, t);
            active.push(anim.id);
            note(key, anim, t, !!anim.loop, true);
        } else if (anim.trigger === 'speaking') {
            if (o.speaking(now) && allowed) {
                if (!schedule.has(key)) schedule.set(key, now);
                const start = schedule.get(key)!, talk = { ...anim, loop: true };
                const t = animationTime(talk, rated(key + '#talk', anim.id, now - start), schedule, key + '#talk', random);
                sel = applyAnimationFrame(sel, talk, t);
                mergeRot(talk, t);
                active.push(anim.id);
                note(key + '#talk', anim, t, true, true);
            } else {
                schedule.delete(key);
            }
        } else if (anim.trigger === 'idle') {
            const startAt = schedule.get(key);
            const untilClicked = !!o.canPromote && playsUntilClicked(anim);
            if (startAt === Infinity) { schedule.delete(key); continue; }
            if (startAt !== undefined && startAt < 0) {
                if (now + startAt > 2000) schedule.delete(key);
                continue;
            }
            if (startAt === undefined) {
                const min = anim.idleMinMs ?? 2000, max = anim.idleMaxMs ?? 6000;
                schedule.set(key, now + min + random() * Math.max(0, max - min));
            } else if (now >= startAt) {
                const rollKey = key + '#roll';
                if (!schedule.has(rollKey)) schedule.set(rollKey, allowed && (anim.chance === undefined || random() * 100 < anim.chance) ? 1 : 0);
                if (!schedule.get(rollKey)) { schedule.delete(key); schedule.delete(rollKey); continue; }
                if (untilClicked && manual && manualPlaying && (!repeatsForever(manual) || playsUntilClicked(manual))) continue;
                if (untilClicked) { promote = anim.id; schedule.set(key, -now); schedule.delete(rollKey); continue; }
                const turn = animationTurn(anim);
                if (turn.kind !== 'once') {
                    const turnKey = key + '#turn', dur = Math.max(1, anim.durationMs || 1), repeating = { ...anim, loop: true };
                    const t = animationTime(repeating, rated(turnKey, anim.id, now - startAt), schedule, turnKey, random);
                    if (schedule.get(turnKey + '#of') !== startAt) { schedule.set(turnKey + '#of', startAt); schedule.delete(turnKey + '#plays'); schedule.delete(turnKey + '#for'); }
                    let plays = schedule.get(turnKey + '#plays');
                    if (plays === undefined && turn.kind === 'times') { plays = pickTurnPlays(turn, random); schedule.set(turnKey + '#plays', plays); }
                    if (plays === undefined && turn.kind === 'seconds') {
                        let forMs = schedule.get(turnKey + '#for');
                        if (forMs === undefined) { forMs = pickTurnMs(turn, random); schedule.set(turnKey + '#for', forMs); }
                        if (now - startAt >= forMs) { plays = Math.max(1, Math.ceil(t / dur)); schedule.set(turnKey + '#plays', plays); }
                    }
                    if (plays === undefined || t < plays * dur) {
                        sel = applyAnimationFrame(sel, repeating, t);
                        mergeRot(repeating, t);
                        active.push(anim.id);
                        note(turnKey, anim, t, true, true);
                    } else {
                        note(turnKey, anim, plays * dur, true, false);
                        schedule.delete(key); schedule.delete(rollKey);
                        schedule.delete(turnKey + '#of'); schedule.delete(turnKey + '#plays'); schedule.delete(turnKey + '#for');
                    }
                    continue;
                }
                const t = animationTime({ ...anim, loop: false }, rated(key + '#turn', anim.id, now - startAt), schedule, key + '#turn', random);
                if (t <= Math.max(1, anim.durationMs)) {
                    sel = applyAnimationFrame(sel, anim, t);
                    mergeRot(anim, t);
                    active.push(anim.id);
                    note(key + '#turn', anim, t, false, true);
                } else {
                    note(key + '#turn', anim, t, false, false);
                    schedule.delete(key); schedule.delete(rollKey);
                }
            }
        }
    }
    if (manualRest && !manualPlaying && !manualGoesBack) { sel = applyAnimationFrame(sel, manualRest, manualT); mergeRot(manualRest, manualT); }
    const mayPlay = (anim: VNCharacterAnimation) => !o.allowed || !anim.conditions?.length || o.allowed(anim);
    for (const mv of o.moves) {
        const motion = o.motionOf(mv.id);
        if (motion?.moving && mv.walk && mayPlay(mv.walk)) {
            const walk = { ...mv.walk, loop: true };
            const perAnim = o.rateOf ? o.rateOf(mv.walk.id) : 1, walkRate = perAnim === 1 ? mv.rate : (mv.rate ?? 1) * perAnim;
            const t = animationTime(walk, pacedElapsed(schedule, `${o.key}:${mv.id}:walk`, now, motion.since, walkRate), schedule, `${o.key}:${mv.id}:walk`, random);
            sel = applyAnimationFrame(sel, walk, t);
            mergeRot(walk, t);
            note(`${o.key}:${mv.id}:walk`, mv.walk, t, true, true);
        } else if (!motion?.moving && mv.stop && mayPlay(mv.stop)) {
            const t = animationTime(mv.stop, rated(`${o.key}:${mv.id}:stand`, mv.stop.id, now - (motion?.since ?? epoch)), schedule, `${o.key}:${mv.id}:stand`, random);
            if (goesBackWhenDone(mv.stop) && !animationStillPlaying(mv.stop, t)) { note(`${o.key}:${mv.id}:stand`, mv.stop, t, false, false); continue; }
            sel = applyAnimationFrame(sel, mv.stop, t);
            mergeRot(mv.stop, t);
            note(`${o.key}:${mv.id}:stand`, mv.stop, t, !!mv.stop.loop, true);
        }
    }
    if (manualAs && manualPlaying) { sel = applyAnimationFrame(sel, manualAs, manualT); mergeRot(manualAs, manualT); }
    return { sel, rot, active, played, ...(promote ? { promote } : {}) };
}
export function ratedElapsed(schedule: Map<string, number>, key: string, elapsed: number, rate: number | undefined): number {
    const kA = key + '#at', kL = key + '#last';
    const r = Number.isFinite(rate) && rate! > 0 ? rate! : 1;
    if (r === 1 && !schedule.has(kL)) return elapsed;
    const last = schedule.get(kL);
    const acc = last === undefined ? elapsed
        : elapsed < last ? elapsed * r
        : (schedule.get(kA) ?? last) + (elapsed - last) * r;
    schedule.set(kA, acc); schedule.set(kL, elapsed);
    return acc;
}
export function pacedElapsed(schedule: Map<string, number>, key: string, now: number, since: number, rate: number | undefined): number {
    const kS = key + '#paceSince', kA = key + '#paceAt', kL = key + '#paceLast';
    const r = Number.isFinite(rate) && rate! > 0 ? rate! : 1;
    if (r === 1 && !schedule.has(kS)) return now - since;
    if (schedule.get(kS) !== since) { schedule.set(kS, since); schedule.set(kA, (now - since) * r); schedule.set(kL, now); return (now - since) * r; }
    const acc = (schedule.get(kA) ?? 0) + Math.max(0, now - (schedule.get(kL) ?? now)) * r;
    schedule.set(kA, acc); schedule.set(kL, now);
    return acc;
}
export interface PlayedAnimation { key: string; anim: VNCharacterAnimation; t: number; loop: boolean; playing: boolean }
export function animationTime(
    anim: Pick<VNCharacterAnimation, 'loop' | 'durationMs' | 'speedMin' | 'speedMax'>,
    elapsed: number, schedule: Map<string, number>, stateKey: string, random: () => number = Math.random,
): number {
    if (anim.speedMin === undefined && anim.speedMax === undefined) return elapsed;
    const a = anim.speedMin ?? anim.speedMax ?? 100, b = anim.speedMax ?? a;
    const min = Math.max(1, Math.min(a, b)), max = Math.max(min, a, b);
    const pick = () => (min + random() * (max - min)) / 100;
    const dur = Math.max(1, anim.durationMs || 1);
    const kS = stateKey + '#speed', kA = stateKey + '#speedAt', kL = stateKey + '#speedLoops', kE = stateKey + '#speedLast';
    let speed = schedule.get(kS), at = schedule.get(kA) ?? 0, loops = schedule.get(kL) ?? 0;
    const last = schedule.get(kE);
    if (speed === undefined || last === undefined || elapsed < last) { speed = pick(); at = 0; loops = 0; }
    if (anim.loop) {
        for (let guard = 0; (elapsed - at) * speed >= dur && guard < 10000; guard++) { at += dur / speed; loops += 1; speed = pick(); }
    }
    schedule.set(kS, speed); schedule.set(kA, at); schedule.set(kL, loops); schedule.set(kE, elapsed);
    return anim.loop ? loops * dur + (elapsed - at) * speed : elapsed * speed;
}

export const animationStillPlaying = (anim: Pick<VNCharacterAnimation, 'loop' | 'durationMs'>, t: number) => !!anim.loop || t <= Math.max(1, anim.durationMs || 0);
export const goesBackWhenDone = (anim: Pick<VNCharacterAnimation, 'loop' | 'atEnd'>) => !anim.loop && anim.atEnd === 'back';
export const playsUntilClicked = (anim: Pick<VNCharacterAnimation, 'trigger' | 'untilClicked'>) => anim.trigger === 'idle' && !!anim.untilClicked;
export const alwaysAnimationShows = (anim: Pick<VNCharacterAnimation, 'trigger' | 'chance' | 'id'>, rolls?: Record<VNID, boolean>) =>
    anim.trigger !== 'always' || anim.chance === undefined || anim.chance >= 100 || rolls?.[anim.id] === true;
export function animationChanged(
    a: { sel: Record<VNID, VNID | null>; rot: Record<string, LayerAnimAdjust> } | null,
    b: { sel: Record<VNID, VNID | null>; rot: Record<string, LayerAnimAdjust> },
): boolean {
    if (!a) return true;
    const sk = new Set([...Object.keys(a.sel), ...Object.keys(b.sel)]);
    for (const k of sk) if (a.sel[k] !== b.sel[k]) return true;
    const rk = Object.keys(b.rot);
    if (rk.length !== Object.keys(a.rot).length) return true;
    for (const k of rk) {
        const x = b.rot[k], y = a.rot[k];
        if (!y || Math.abs((x.deg ?? 0) - (y.deg ?? 0)) > 0.05 || Math.abs((x.sx ?? 1) - (y.sx ?? 1)) > 0.005 || Math.abs((x.sy ?? 1) - (y.sy ?? 1)) > 0.005
            || Math.abs(x.dx - y.dx) > 0.05 || Math.abs(x.dy - y.dy) > 0.05 || Math.abs((x.opacity ?? 1) - (y.opacity ?? 1)) > 0.01
            || x.pivotX !== y.pivotX || x.pivotY !== y.pivotY) return true;
    }
    return false;
}

export { characterBaseArtForPose };
