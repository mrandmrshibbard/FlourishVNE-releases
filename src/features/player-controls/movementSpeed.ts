export const RUN_SPEED_DEFAULT = 200;

export function movementSpeedFactor(o: { characterPercent?: number; moodSpeed?: number; running?: boolean; runSpeed?: number }): number {
    const pct = (v: number | undefined, fallback: number) => (Number.isFinite(v) ? Math.max(0, v!) : fallback) / 100;
    return pct(o.characterPercent, 100) * pct(o.moodSpeed, 100) * (o.running ? pct(o.runSpeed, RUN_SPEED_DEFAULT) : 1);
}
