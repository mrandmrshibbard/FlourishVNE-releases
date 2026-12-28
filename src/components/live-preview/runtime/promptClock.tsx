import { createContext, useContext, useEffect, useRef, useState } from 'react';
export interface PromptClockState { identity?: string; clocks: Record<string, { elapsedMs: number; completed: boolean }>; }
export const PromptClockContext = createContext<{ state: PromptClockState; identity: string; active: boolean; hydrateFirstFrame?: boolean } | null>(null);

export function usePromptCountdown(name: string, seconds: number, ready: boolean, onComplete?: () => boolean | void): number | undefined {
    const scope = useContext(PromptClockContext);
    const callback = useRef(onComplete); callback.current = onComplete;
    const active = useRef(false); active.current = !!scope?.active && ready;
    const [left, setLeft] = useState(() => scope?.hydrateFirstFrame
        ? Math.max(0, seconds - (scope.state.clocks[scope.identity + ':' + name]?.elapsedMs ?? 0) / 1000) : seconds);
    useEffect(() => {
        if (!scope || !seconds) return;
        const key = scope.identity + ':' + name;
        const clock = scope.state.clocks[key] ??= { elapsedMs: 0, completed: false };
        clock.completed = false;
        setLeft(Math.max(0, seconds - clock.elapsedMs / 1000));
        let last = performance.now(), raf = 0;
        const resetClock = () => { last = performance.now(); };
        document.addEventListener('visibilitychange', resetClock);
        const tick = () => {
            const now = performance.now(), delta = now - last; last = now;
            if (active.current && !document.hidden && !clock.completed) {
                clock.elapsedMs += delta;
                setLeft(Math.max(0, seconds - clock.elapsedMs / 1000));
                if (clock.elapsedMs >= seconds * 1000) { clock.completed = true; if (callback.current?.() === false) clock.completed = false; }
            }
            if (!clock.completed) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', resetClock); };
    }, [scope?.identity, seconds, name]);
    return scope ? left : undefined;
}
