
export function shuffled<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
}

export function pickSome<T>(list: readonly T[], count?: number | null): T[] {
    if (!count || count <= 0 || count >= list.length) return [...list];
    const keep = new Set(shuffled(list.map((_, i) => i)).slice(0, Math.round(count)));
    return list.filter((_, i) => keep.has(i));
}

const KEY_POOLS: Record<string, string[]> = {
    arrows: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
    wasd: ['w', 'a', 's', 'd'],
    letters: 'abcdefghijklmnopqrstuvwxyz'.split(''),
    numbers: '123456789'.split(''),
};
export function randomKeyFrom(pool: string | undefined): string | null {
    const keys = pool ? KEY_POOLS[pool] : undefined;
    return keys ? keys[Math.floor(Math.random() * keys.length)] : null;
}
