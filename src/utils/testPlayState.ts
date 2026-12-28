import React from 'react';

let active = false;
const listeners = new Set<() => void>();

export const testPlayState = {
    get(): boolean { return active; },
    set(v: boolean) { if (v !== active) { active = v; listeners.forEach(l => l()); } },
    subscribe(cb: () => void): () => void { listeners.add(cb); return () => { listeners.delete(cb); }; },
};

export function useTestPlayActive(): boolean {
    const [, force] = React.useReducer((x: number) => x + 1, 0);
    React.useEffect(() => testPlayState.subscribe(force), []);
    return active;
}
