export interface StrokePoint { x: number; y: number }

export const dabSpacing = (brushSize: number) => Math.max(2, brushSize / 4);

export function dabsAlong(last: StrokePoint, to: StrokePoint, step: number): { dabs: StrokePoint[]; last: StrokePoint } {
    const dist = Math.hypot(to.x - last.x, to.y - last.y);
    const dabs: StrokePoint[] = [];
    for (let d = step; d <= dist; d += step) dabs.push({ x: last.x + ((to.x - last.x) * d) / dist, y: last.y + ((to.y - last.y) * d) / dist });
    return { dabs, last: dabs[dabs.length - 1] ?? last };
}
