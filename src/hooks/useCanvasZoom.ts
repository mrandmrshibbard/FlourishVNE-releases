import { useCallback, useEffect, useState, RefObject } from 'react';

export const CANVAS_ZOOM_MIN = 0.5;
export const CANVAS_ZOOM_MAX = 4;
const WHEEL_STEP = 1.15;
const BUTTON_STEP = 1.25;

const clamp = (z: number) => Math.max(CANVAS_ZOOM_MIN, Math.min(CANVAS_ZOOM_MAX, Math.round(z * 100) / 100));

export interface CanvasZoom {
    zoom: number;
    zoomIn: () => void;
    zoomOut: () => void;
    reset: () => void;
    percent: number;
}

export function useCanvasZoom(containerRef: RefObject<HTMLElement>): CanvasZoom {
    const [zoom, setZoom] = useState(1);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            if (!e.ctrlKey) return;
            e.preventDefault();
            setZoom(z => clamp(z * (e.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP)));
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, [containerRef]);

    const zoomIn = useCallback(() => setZoom(z => clamp(z * BUTTON_STEP)), []);
    const zoomOut = useCallback(() => setZoom(z => clamp(z / BUTTON_STEP)), []);
    const reset = useCallback(() => setZoom(1), []);

    return { zoom, zoomIn, zoomOut, reset, percent: Math.round(zoom * 100) };
}
