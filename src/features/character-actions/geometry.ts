import type { VNPosition, VNContentBox } from '../../types';
import type { CharacterClickArea } from './contracts';
import type { Affine, Point } from '../player-controls/movementModel';
import { inverse, transformPoint } from '../player-controls/movementModel';

export function characterCustomPosition(position: VNPosition, stage: { width: number; height: number }): Point {
    if (typeof position === 'object') return { ...position };
    const center = { left: 25, center: 50, right: 75, 'off-left': -25, 'off-right': 125 }[position];
    return { x: center - (stage.height * .9 * .75 / stage.width * 100) / 2, y: 10 };
}
export function characterFrameMatrix(position: VNPosition, stage: { width: number; height: number },
    scale = 1, rotation = 0, flipX = false, flipY = false): Affine {
    const p = characterCustomPosition(position, stage), w = stage.height * .9 * .75, h = stage.height * .9;
    const radians = rotation * Math.PI / 180, sx = scale * (flipX ? -1 : 1), sy = scale * (flipY ? -1 : 1);
    const a = Math.cos(radians) * sx, b = Math.sin(radians) * sx, c = -Math.sin(radians) * sy, d = Math.cos(radians) * sy;
    return { a, b, c, d, e: p.x * stage.width / 100 + w / 2 - a * w / 2 - c * h, f: p.y * stage.height / 100 + h - b * w / 2 - d * h };
}
export function characterLocalPoint(point: Point, frameToViewport: Affine, frame: { width: number; height: number }): Point | undefined {
    const back = inverse(frameToViewport); if (!back || frame.width <= 0 || frame.height <= 0) return;
    const local = transformPoint(back, point); return { x: local.x / frame.width * 100, y: local.y / frame.height * 100 };
}
export function characterAreaBox(area?: CharacterClickArea, contentBox?: VNContentBox) {
    if (area && area.shape !== 'bounds') return area;
    const b = contentBox ?? { left: 0, right: 0, top: 0, bottom: 0 };
    return { shape: 'rect' as const, x: b.left * 100, y: b.top * 100, width: (1 - b.left - b.right) * 100, height: (1 - b.top - b.bottom) * 100 };
}
