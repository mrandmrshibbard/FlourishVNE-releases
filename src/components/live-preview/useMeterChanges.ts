import { useEffect, useRef, useState } from 'react';

export function useMeterChanges(values: Record<string, number>) {
    const previous = useRef(values);
    const [active, setActive] = useState<Record<string, { direction: 'up' | 'down'; until: number }>>({});
    const fingerprint = JSON.stringify(values);
    useEffect(() => {
        const now = Date.now();
        const prior = previous.current;
        setActive(old => {
            const next = { ...old };
            for (const [id, raw] of Object.entries(values)) {
                const before = prior[id];
                if (before !== undefined && before !== raw && Number.isFinite(raw)) next[id] = {direction: raw > before ? 'up' : 'down', until: now + 500};
            }
            for (const id of Object.keys(next)) if (!(id in values) || next[id].until <= now) delete next[id];
            return next;
        });
        previous.current = values;
    }, [fingerprint]);
    useEffect(() => {
        const deadlines = Object.values(active as Record<string, {direction:'up'|'down'; until:number}>).map(c => c.until);
        if (!deadlines.length) return;
        const timer = window.setTimeout(() => setActive((old: Record<string, {direction:'up'|'down'; until:number}>) => Object.fromEntries(Object.entries(old).filter(([, c]) => c.until > Date.now()))), Math.max(0, Math.min(...deadlines) - Date.now()));
        return () => window.clearTimeout(timer);
    }, [active]);
    return active;
}
