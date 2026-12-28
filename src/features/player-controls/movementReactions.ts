import type { VNProject } from '../../types/project';
import type { MovementControl } from './types';
import type { Point } from './movementModel';
import type { VNCharacter } from '../character/types';
import { poseKey } from '../character/poseVersions';

export const WANDER_DEFAULTS = { walkMin: 1, walkMax: 3, restMin: 1, restMax: 3 } as const;

const seconds = (v: unknown, fallback: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0.1, Math.min(600, v)) : fallback;

export function wanderTimes(control: Pick<MovementControl, 'wander'>) {
    const w = control.wander ?? {};
    const walkMin = seconds(w.walkMin, WANDER_DEFAULTS.walkMin), walkMax = seconds(w.walkMax, WANDER_DEFAULTS.walkMax);
    const restMin = seconds(w.restMin, WANDER_DEFAULTS.restMin), restMax = seconds(w.restMax, WANDER_DEFAULTS.restMax);
    return { walkMin: Math.min(walkMin, walkMax), walkMax: Math.max(walkMin, walkMax), restMin: Math.min(restMin, restMax), restMax: Math.max(restMin, restMax) };
}

export const between = (min: number, max: number, random: () => number) => min + (max - min) * random();

export function pickWanderDirection(axes: MovementControl['axes'], blocked: Point | undefined, random: () => number): Point {
    const sign = (blockedPart: number | undefined) => blockedPart ? -Math.sign(blockedPart) : random() < .5 ? -1 : 1;
    if (axes === 'horizontal') return { x: sign(blocked?.x), y: 0 };
    if (axes === 'vertical') return { x: 0, y: sign(blocked?.y) };
    const angle = blocked && (blocked.x || blocked.y)
        ? Math.atan2(-blocked.y, -blocked.x) + (random() - .5) * (2 * Math.PI / 3)
        : random() * 2 * Math.PI;
    return { x: Math.cos(angle), y: Math.sin(angle) };
}

export function facingFlip(facing: MovementControl['facing'], dx: number): boolean | undefined {
    if (!facing || Math.abs(dx) < 1e-6) return undefined;
    return facing === 'right' ? dx < 0 : dx > 0;
}

export function movementOffInPose(control: Pick<MovementControl, 'target' | 'stillPoseIds'>, character: Pick<VNCharacter, 'poses'> | null | undefined, poseId: string | null | undefined): boolean {
    if (!control.stillPoseIds?.length || control.target?.kind !== 'character' || control.target.characterSource === 'player' || !character) return false;
    return control.stillPoseIds.includes(poseKey(character, poseId));
}

export function movementsInCharge<T>(moves: T[], on: (move: T) => boolean): T[] {
    const live = moves.filter(on);
    return live.length ? live : moves;
}

export function characterMovementControls(project: Pick<VNProject, 'scenes' | 'playerControls'>, sceneId: string | undefined, characterId: string): MovementControl[] {
    const all = [...(sceneId ? project.scenes?.[sceneId]?.playerControls?.movements ?? [] : []), ...(project.playerControls?.movements ?? [])];
    return all.filter(m => m.enabled !== false && m.target.kind === 'character' && m.target.characterSource !== 'player'
        && m.target.characterId === characterId && !!(m.walkAnimationId || m.stopAnimationId));
}

export const FOLLOW_DEFAULT_DISTANCE = 12;
type Box = { x: number; y: number; width: number; height: number };
export interface FollowState { following?: boolean; touching?: boolean }
export function followStep(driver: 'follow' | 'chase', axes: MovementControl['axes'], self: Box, target: Box, viewportWidth: number,
    state: FollowState, distance = FOLLOW_DEFAULT_DISTANCE): { dir: Point; state: FollowState; caught: boolean } {
    const dx = (target.x + target.width / 2) - (self.x + self.width / 2), dy = (target.y + target.height / 2) - (self.y + self.height / 2);
    const toward: Point = axes === 'horizontal' ? { x: Math.abs(dx) > 1 ? Math.sign(dx) : 0, y: 0 }
        : axes === 'vertical' ? { x: 0, y: Math.abs(dy) > 1 ? Math.sign(dy) : 0 }
        : Math.hypot(dx, dy) > 1 ? { x: dx, y: dy } : { x: 0, y: 0 };
    if (driver === 'chase') {
        const overlapX = Math.min(self.x + self.width, target.x + target.width) - Math.max(self.x, target.x);
        const overlapY = Math.min(self.y + self.height, target.y + target.height) - Math.max(self.y, target.y);
        const narrow = Math.min(self.width, target.width);
        const touching = overlapY > 0 && overlapX >= narrow * (state.touching ? 0.15 : 0.3);
        return { dir: touching ? { x: 0, y: 0 } : toward, state: { touching }, caught: touching && state.touching === false };
    }
    const d = axes === 'horizontal' ? Math.abs(dx) : axes === 'vertical' ? Math.abs(dy) : Math.hypot(dx, dy);
    const near = Math.max(0, distance) / 100 * viewportWidth;
    const following = state.following ? d > near : d > near * 1.15;
    return { dir: following ? toward : { x: 0, y: 0 }, state: { following }, caught: false };
}
