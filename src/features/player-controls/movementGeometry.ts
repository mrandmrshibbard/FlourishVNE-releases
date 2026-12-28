import { clipPolygon, enclosing, fittedRect, rectPoints, transformPoint, type Affine, type Point } from './movementModel';
import type { VNContentBox } from '../../types';

export function elementMatrix(element: HTMLElement): Affine {
    let matrix = new DOMMatrix();
    for (let el: HTMLElement | null = element; el; el = el.parentElement) {
        const style = getComputedStyle(el);
        let next = new DOMMatrix();
        if (style.rotate && style.rotate !== 'none') next = next.rotate(parseFloat(style.rotate) || 0);
        if (style.scale && style.scale !== 'none') { const values = style.scale.split(/\s+/).map(Number); next = next.scale(values[0], values[1] ?? values[0]); }
        if (style.transform !== 'none') next = next.multiply(new DOMMatrix(style.transform));
        matrix = next.multiply(matrix);
    }
    const style = getComputedStyle(element), rect = element.getBoundingClientRect();
    const width = parseFloat(style.width) || element.offsetWidth, height = parseFloat(style.height) || element.offsetHeight;
    const basis = { a: matrix.a, b: matrix.b, c: matrix.c, d: matrix.d, e: 0, f: 0 };
    const box = enclosing(rectPoints({ x: 0, y: 0, width, height }).map(p => transformPoint(basis, p)));
    return { ...basis, e: rect.left - box.x, f: rect.top - box.y };
}
export function visualFootprint(root: HTMLElement, contentBox?: VNContentBox): Point[] {
    const media = [...root.querySelectorAll<HTMLImageElement | HTMLVideoElement | HTMLCanvasElement>('img,video,canvas')];
    const points = media.flatMap(el => {
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return [];
        const w = parseFloat(style.width) || el.offsetWidth, h = parseFloat(style.height) || el.offsetHeight;
        if (!w || !h) return [];
        const naturalW = el instanceof HTMLImageElement ? el.naturalWidth : el instanceof HTMLVideoElement ? el.videoWidth : el.width;
        const naturalH = el instanceof HTMLImageElement ? el.naturalHeight : el instanceof HTMLVideoElement ? el.videoHeight : el.height;
        let points = rectPoints(fittedRect(w, h, naturalW, naturalH, style.objectFit, style.objectPosition)).map(p => transformPoint(elementMatrix(el), p));
        for (let parent = el.parentElement; parent && root.contains(parent); parent = parent.parentElement) {
            const ps = getComputedStyle(parent);
            if (['hidden', 'clip', 'scroll', 'auto'].includes(ps.overflowX) || ['hidden', 'clip', 'scroll', 'auto'].includes(ps.overflowY)) {
                const box = rectPoints({ x: 0, y: 0, width: parseFloat(ps.width) || parent.clientWidth, height: parseFloat(ps.height) || parent.clientHeight }).map(p => transformPoint(elementMatrix(parent), p));
                points = clipPolygon(points, box);
            }
        }
        return points;
    });
    const s = getComputedStyle(root);
    const width=parseFloat(s.width)||root.offsetWidth,height=parseFloat(s.height)||root.offsetHeight;
    const box=contentBox && ['left','right','top','bottom'].every(k=>Number.isFinite(contentBox[k])&&contentBox[k]>=0&&contentBox[k]<=1) && contentBox.left+contentBox.right<1 && contentBox.top+contentBox.bottom<1 ? {x:contentBox.left*width,y:contentBox.top*height,width:Math.max(0,1-contentBox.left-contentBox.right)*width,height:Math.max(0,1-contentBox.top-contentBox.bottom)*height} : {x:0,y:0,width,height};
    const quad=rectPoints(box).map(p=>transformPoint(elementMatrix(root),p));
    if(contentBox) return quad;
    return points.length ? points : quad;
}
