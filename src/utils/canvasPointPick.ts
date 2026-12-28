import React from 'react';

export interface CanvasPickRequest {
    sceneId: string;
    commandIndex: number;
    field: string;
    label?: string;
}

let active: CanvasPickRequest | null = null;
const listeners = new Set<() => void>();
const emit = () => { listeners.forEach(l => l()); };

export const canvasPointPick = {
    get(): CanvasPickRequest | null { return active; },
    begin(req: CanvasPickRequest) {
        active = (active && active.field === req.field && active.commandIndex === req.commandIndex && active.sceneId === req.sceneId) ? null : req;
        emit();
    },
    cancel() { if (active) { active = null; emit(); } },
    subscribe(cb: () => void): () => void { listeners.add(cb); return () => { listeners.delete(cb); }; },
};

export function useCanvasPointPick(): CanvasPickRequest | null {
    const [, force] = React.useReducer((x: number) => x + 1, 0);
    React.useEffect(() => canvasPointPick.subscribe(force), []);
    return canvasPointPick.get();
}
