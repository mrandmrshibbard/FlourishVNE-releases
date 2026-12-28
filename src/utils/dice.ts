export interface DiceSpec { count?: number; sides?: number; bonus?: number }

export function normalizeDice(d: DiceSpec | undefined): { count: number; sides: number; bonus: number } {
    const count = Math.max(1, Math.min(20, Math.round(Number(d?.count) || 1)));
    const sides = Math.max(2, Math.min(100, Math.round(Number(d?.sides) || 6)));
    const bonus = Math.round(Number(d?.bonus) || 0);
    return { count, sides, bonus };
}

export function diceRange(d: DiceSpec | undefined): { min: number; max: number } {
    const { count, sides, bonus } = normalizeDice(d);
    return { min: count + bonus, max: count * sides + bonus };
}

export function rollDice(d: DiceSpec | undefined, random: () => number = Math.random): { rolls: number[]; total: number } {
    const { count, sides, bonus } = normalizeDice(d);
    const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.max(0, Math.min(1 - Number.EPSILON, random())) * sides));
    return { rolls, total: rolls.reduce((a, b) => a + b, 0) + bonus };
}

export function diceLabel(d: DiceSpec | undefined): string {
    const { count, sides, bonus } = normalizeDice(d);
    return `${count}d${sides}${bonus > 0 ? ` + ${bonus}` : bonus < 0 ? ` − ${-bonus}` : ''}`;
}

export function diceFields(d: DiceSpec): { randomMode: 'dice'; diceCount: number; diceSides: number; diceBonus: number | undefined; randomMin: number; randomMax: number } {
    const n = normalizeDice(d);
    const r = diceRange(n);
    return { randomMode: 'dice', diceCount: n.count, diceSides: n.sides, diceBonus: n.bonus || undefined, randomMin: r.min, randomMax: r.max };
}

export const diceOf = (spec: { randomMode?: string; diceCount?: number; diceSides?: number; diceBonus?: number } | undefined): DiceSpec | undefined =>
    spec?.randomMode === 'dice' ? { count: spec.diceCount, sides: spec.diceSides, bonus: spec.diceBonus } : undefined;
