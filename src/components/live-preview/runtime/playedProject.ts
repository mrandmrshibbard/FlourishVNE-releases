import { useRef } from 'react';

export function samePlayedProject<P extends object>(a: P, b: P): boolean {
    if (a === b) return true;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    keys.delete('pluginStorage');
    return [...keys].every(key => (a as any)[key] === (b as any)[key]);
}

export function usePlayedProject<P extends object>(project: P): P {
    const played = useRef(project);
    if (!samePlayedProject(played.current, project)) played.current = project;
    return played.current;
}
