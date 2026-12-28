
export type ResizeCorner = 'tl' | 'tr' | 'bl' | 'br';
export const RESIZE_CORNERS: ResizeCorner[] = ['tl', 'tr', 'bl', 'br'];

export interface CornerResizeStart {
    corner: ResizeCorner;
    w: number;
    h: number;
    x: number;
    y: number;
    ax: number;
    ay: number;
    box?: { left: number; top: number; right: number; bottom: number };
    rotation?: number;
    scaleX?: number;
    scaleY?: number;
    stageW: number;
    stageH: number;
}

export interface CornerResizeResult { width: number; height: number; x: number; y: number }

const round1 = (n: number) => Math.round(n * 10) / 10;

export function cornerResize(
    s: CornerResizeStart,
    dxPx: number,
    dyPx: number,
    opts: { keepRatio?: boolean; min?: number } = {},
): CornerResizeResult {
    const sw = s.stageW || 1, sh = s.stageH || 1;
    const W = (s.w / 100) * sw, H = (s.h / 100) * sh;
    const th = ((s.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(th), sin = Math.sin(th);
    const kx = s.scaleX || 1, ky = s.scaleY || 1;
    const lx = (cos * dxPx + sin * dyPx) / kx;
    const ly = (-sin * dxPx + cos * dyPx) / ky;

    const b = s.box || { left: 0, top: 0, right: 0, bottom: 0 };
    const isLeft = s.corner[1] === 'l', isTop = s.corner[0] === 't';
    const hx = isLeft ? b.left : 1 - b.right, fx = isLeft ? 1 - b.right : b.left;
    const hy = isTop ? b.top : 1 - b.bottom, fy = isTop ? 1 - b.bottom : b.top;
    const span = (n: number, sign: number) => (Math.abs(n) < 0.02 ? 0.02 * sign : n);
    const spanX = span(hx - fx, isLeft ? -1 : 1), spanY = span(hy - fy, isTop ? -1 : 1);

    let nW = W + lx / spanX;
    let nH = H + ly / spanY;
    const minW = ((opts.min ?? 1) / 100) * sw, minH = ((opts.min ?? 1) / 100) * sh;
    if (opts.keepRatio && W > 0 && H > 0) {
        const rx = nW / W, ry = nH / H;
        let k = Math.abs(rx - 1) >= Math.abs(ry - 1) ? rx : ry;
        k = Math.max(k, minW / W, minH / H);
        nW = W * k; nH = H * k;
    } else {
        nW = Math.max(minW, nW);
        nH = Math.max(minH, nH);
    }

    const ux = kx * (fx - 0.5) * (nW - W), uy = ky * (fy - 0.5) * (nH - H);
    const dCx = -(cos * ux - sin * uy), dCy = -(sin * ux + cos * uy);
    const nx = (s.x / 100) * sw + dCx - (0.5 - s.ax) * (nW - W);
    const ny = (s.y / 100) * sh + dCy - (0.5 - s.ay) * (nH - H);

    return {
        width: Math.max(opts.min ?? 1, round1((nW / sw) * 100)),
        height: Math.max(opts.min ?? 1, round1((nH / sh) * 100)),
        x: round1((nx / sw) * 100),
        y: round1((ny / sh) * 100),
    };
}

export function resizeReadout(kind: string, width: number, height: number): string {
    if (kind === 'text' || kind === 'image') return `${Math.round((width * 1280) / 100)} × ${Math.round((height * 720) / 100)} px`;
    return `${round1(width)}% × ${round1(height)}%`;
}
