import { VNID } from '../../../types';

export function resolveVarNumber(
    variables: Record<VNID, string | number | boolean> | undefined,
    variableId: VNID | null | undefined,
    fallback: number,
    opts?: { min?: number; max?: number; scale?: number },
): number {
    let value = fallback;
    if (variableId && variables) {
        const raw = variables[variableId];
        const n = typeof raw === 'number' ? raw : parseFloat(String(raw));
        if (Number.isFinite(n)) value = n * (opts?.scale ?? 1);
    }
    if (opts?.min !== undefined) value = Math.max(opts.min, value);
    if (opts?.max !== undefined) value = Math.min(opts.max, value);
    return value;
}
