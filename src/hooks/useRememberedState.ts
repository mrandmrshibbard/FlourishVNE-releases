import { useCallback, useState, useEffect } from 'react';

const bag = new Map<string, unknown>();
const listeners = new Map<string, Set<(value: unknown) => void>>();

export function rememberValue(projectId: string | undefined, key: string, value: unknown): void {
    const fullKey = `${projectId || 'no-project'}::${key}`;
    bag.set(fullKey, value);
    listeners.get(fullKey)?.forEach(listener => listener(value));
}
export function recallValue<T>(projectId: string | undefined, key: string): T | undefined {
    return bag.get(`${projectId || 'no-project'}::${key}`) as T | undefined;
}

export function useRememberedState<T>(
    projectId: string | undefined,
    key: string,
    initial: (remembered: T | undefined) => T,
): [T, (next: T | ((prev: T) => T)) => void] {
    const fullKey = `${projectId || 'no-project'}::${key}`;
    const [stored, setStored] = useState<{ key: string; value: T }>(() => {
        const v = initial(bag.get(fullKey) as T | undefined);
        bag.set(fullKey, v);
        return { key: fullKey, value: v };
    });
    let value = stored.value;
    if (stored.key !== fullKey) {
        value = initial(bag.get(fullKey) as T | undefined);
        bag.set(fullKey, value);
        setStored({ key: fullKey, value });
    }
    useEffect(() => {
        const receive = (next: unknown) => setStored({key:fullKey,value:initial(next as T | undefined)});
        const group = listeners.get(fullKey) ?? new Set();group.add(receive);listeners.set(fullKey,group);
        return () => {group.delete(receive);if(!group.size)listeners.delete(fullKey);};
    },[fullKey,initial]);
    const set = useCallback((next: T | ((prev: T) => T)) => {
        setStored(prev => {
            const current = prev.key === fullKey ? prev.value : initial(bag.get(fullKey) as T | undefined);
            const v = typeof next === 'function' ? (next as (p: T) => T)(current) : next;
            bag.set(fullKey, v);
            return { key: fullKey, value: v };
        });
    }, [fullKey]);
    return [value, set];
}
