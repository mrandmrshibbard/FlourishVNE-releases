import { useLayoutEffect } from 'react';

export const isPixelArt = (project: { pixelArt?: boolean } | null | undefined): boolean => project?.pixelArt === true;

const STYLE_ID = 'flourish-pixel-art';
export const PIXEL_ART_CSS = [
    'html[data-pixel-art]{image-rendering:crisp-edges;image-rendering:pixelated}',
    'html[data-pixel-art] canvas:not([data-pixel-canvas]){image-rendering:auto}',
].join('');

let holders = 0;
function apply(): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (holders > 0) {
        if (!document.getElementById(STYLE_ID)) {
            const style = document.createElement('style');
            style.id = STYLE_ID; style.textContent = PIXEL_ART_CSS;
            document.head.appendChild(style);
        }
        root.setAttribute('data-pixel-art', '');
    } else {
        root.removeAttribute('data-pixel-art');
    }
}

export function holdPixelArtPage(): () => void {
    holders++; apply();
    let released = false;
    return () => { if (released) return; released = true; holders = Math.max(0, holders - 1); apply(); };
}

export const pixelArtPage = (): boolean => holders > 0;

export function usePixelArtPage(on: boolean): void {
    useLayoutEffect(() => on ? holdPixelArtPage() : undefined, [on]);
}

export function pictureSmoothing(ctx: { imageSmoothingEnabled: boolean } | null | undefined, crisp: boolean = pixelArtPage()): void {
    if (ctx) ctx.imageSmoothingEnabled = !crisp;
}
