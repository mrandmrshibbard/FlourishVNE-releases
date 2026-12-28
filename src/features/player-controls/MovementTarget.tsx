import React, { createContext, useContext, useLayoutEffect, useRef } from 'react';
import type { MovementAdapter, MovementRuntime } from './movementRuntime';
export const MovementContext = createContext<MovementRuntime | null>(null);
export function MovementTarget({ children, ...adapter }: MovementAdapter & { children: React.ReactNode; key?: string }) {
    const runtime = useContext(MovementContext), marker = useRef<HTMLSpanElement>(null), latest = useRef(adapter); latest.current = adapter;
    const attached = useRef<{element: HTMLElement; runtime: MovementRuntime; dispose: () => void} | null>(null);
    const configured = runtime?.configured(adapter.owner, adapter.targets, adapter.instance);
    useLayoutEffect(() => {
        let element = configured && runtime ? marker.current?.firstElementChild as HTMLElement | null : null;
        while (element && getComputedStyle(element).display === 'contents') element = element.firstElementChild as HTMLElement | null;
        if (attached.current?.element !== element || attached.current?.runtime !== runtime) {
            attached.current?.dispose(); attached.current = null;
            if (element && runtime) attached.current = {element, runtime, dispose: runtime.attach(element, () => latest.current)};
        } else if(element) runtime?.refresh(element);
    });
    useLayoutEffect(() => () => { attached.current?.dispose(); attached.current = null; }, []);
    if (!configured) return <>{children}</>;
    return <span ref={marker} data-vn-movement-target={JSON.stringify(adapter.targets[0])} style={{ display: 'contents' }}>{children}</span>;
}
