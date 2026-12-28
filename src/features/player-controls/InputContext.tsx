import React, { createContext, useContext, useEffect } from 'react';
import { PlayerInputDispatcher, type InputLane } from './inputDispatcher';
import { PAGE_CONTROL, dropButtonFocus } from './buttonFocus';

export const PlayerInputContext = createContext<PlayerInputDispatcher | null>(null);
export function usePlayerKey(lane: InputLane, handler: (event: KeyboardEvent) => void, dependencies: React.DependencyList) {
    const input = useContext(PlayerInputContext);
    useEffect(() => input?.register(lane, handler), [input, lane, ...dependencies]);
}

const players: { input: PlayerInputDispatcher; root: HTMLElement }[] = [];
let active: PlayerInputDispatcher | undefined;
export function attachPlayerInput(input: PlayerInputDispatcher, root: HTMLElement): () => void {
    const entry = { input, root }; players.push(entry); active?.cancel(); active = input;
    const activate = () => { if (active !== input) { active?.cancel(); active = input; } };
    const belongs = (event: KeyboardEvent) => active === input && (!event.target || event.target === document.body || event.target === window || root.contains(event.target as Node));
    const down = (event: KeyboardEvent) => { if (belongs(event) && input.keydown(event)) { event.preventDefault(); event.stopPropagation(); } };
    const up = (event: KeyboardEvent) => { const owned = belongs(event); if (!owned) input.cancel(); const consumed = input.keyup(event); if (owned && consumed) { event.preventDefault(); event.stopPropagation(); } };
    const cancel = () => input.cancel();
    const focus = (event: FocusEvent) => { if (root.contains(event.target as Node)) activate(); else cancel(); };
    let pointed = false;
    const pressed = () => { pointed = false; };
    const lifted = () => { if (pointed) dropButtonFocus(root); };
    const pointer = (event: PointerEvent) => {
        pointed = root.contains(event.target as Node);
        if ((event.target as Element | null)?.closest?.(`[${PAGE_CONTROL}]`)) return;
        if (pointed) activate(); else if (active === input) { cancel(); active = undefined; }
    };
    window.addEventListener('keydown', pressed, true);
    for (const up of ['pointerup', 'mouseup', 'click']) window.addEventListener(up, lifted, true);
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true);
    window.addEventListener('blur', cancel); document.addEventListener('visibilitychange', cancel);
    document.addEventListener('focusin', focus); document.addEventListener('pointerdown', pointer, true);
    return () => {
        input.cancel(); players.splice(players.indexOf(entry), 1);
        if (active === input) { active = players.at(-1)?.input; active?.cancel(); }
        window.removeEventListener('keydown', pressed, true);
        for (const up of ['pointerup', 'mouseup', 'click']) window.removeEventListener(up, lifted, true);
        window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true);
        window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', cancel);
        document.removeEventListener('focusin', focus); document.removeEventListener('pointerdown', pointer, true);
    };
}
