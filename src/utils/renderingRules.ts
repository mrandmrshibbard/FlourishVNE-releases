import type { VNProject } from '../types/project';

export const usesAuthoredRendering = (_project?: Pick<VNProject, 'renderingRules'>) => true;

export function musicPlaybackVolume(project: Pick<VNProject, 'renderingRules'>, authored: number | undefined, player: number): number {
    const value = ((authored ?? 1) * player);
    return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.8;
}

export function authoredNumber(project: Pick<VNProject, 'renderingRules'>, value: number | undefined, fallback: number): number {
    return (value ?? fallback);
}
