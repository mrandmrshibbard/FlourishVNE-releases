import { VNVariable } from './types';

export function resolveBoolLabels(
    variable: VNVariable | undefined | null,
    fallbackTrue: string,
    fallbackFalse: string,
): { yes: string; no: string } {
    return {
        yes: (variable?.trueLabel ?? '').trim() || fallbackTrue,
        no: (variable?.falseLabel ?? '').trim() || fallbackFalse,
    };
}
