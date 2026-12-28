import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export const MiniGameStandsStill = createContext(false);

interface Wait { fn: () => void; left: number; since: number; id: number | null }

export function useGameTimers(standsStill?: boolean) {
    const around = useContext(MiniGameStandsStill);
    const still = standsStill ?? around;
    const stillRef = useRef(still);
    stillRef.current = still;
    const waits = useRef(new Map<number, Wait>()).current;
    const lastRef = useRef(0);
    const run = (key: number, w: Wait) => {
        w.since = performance.now();
        w.id = window.setTimeout(() => {
            if (stillRef.current) { w.id = null; w.left = 0; return; }
            waits.delete(key);
            w.fn();
        }, w.left);
    };
    const drop = (key: number | null) => {
        const w = key == null ? undefined : waits.get(key);
        if (!w) return;
        if (w.id != null) clearTimeout(w.id);
        waits.delete(key!);
    };
    const later = (fn: () => void, ms: number): number => {
        const key = ++lastRef.current, w: Wait = { fn, left: ms, since: 0, id: null };
        waits.set(key, w);
        if (!stillRef.current) run(key, w);
        return key;
    };
    useEffect(() => {
        for (const [key, w] of waits) {
            if (!still && w.id == null) run(key, w);
            if (still && w.id != null) { clearTimeout(w.id); w.id = null; w.left = Math.max(0, w.left - (performance.now() - w.since)); }
        }
    }, [still]);
    useEffect(() => () => { waits.forEach(w => { if (w.id != null) clearTimeout(w.id); }); waits.clear(); }, [waits]);
    return { later, drop };
}

export function usePageHidden(): boolean {
    const [hidden, setHidden] = useState(() => document.hidden);
    useEffect(() => {
        const changed = () => flushSync(() => setHidden(document.hidden));
        document.addEventListener('visibilitychange', changed);
        return () => document.removeEventListener('visibilitychange', changed);
    }, []);
    return hidden;
}
