import { TEXT_EFFECT_TYPES } from '../scene/textEffects';
import { resolveTextEffects, textEffectStackIssue, type TextEffectSource, type TextEffectStack } from './model';

export type EffectMode = 'inherit' | 'custom' | 'none';
export function effectMode(source: TextEffectSource, line: boolean): EffectMode {
    if (source.textEffectDisabled) return 'none';
    if (source.textEffects !== undefined) return !textEffectStackIssue(source.textEffects) && source.textEffects.effects.length === 0 ? 'none' : 'custom';
    if (source.textEffect) return source.textEffect.type === 'none' ? 'none' : 'custom';
    return line ? 'inherit' : 'none';
}
export const effectFingerprint = (source: TextEffectSource, inherited?: TextEffectSource) => JSON.stringify([
    source.textEffectDisabled, source.textEffect, source.textEffects, inherited?.textEffect, inherited?.textEffects,
]);

export function draftTextEffects(source: TextEffectSource, inherited?: TextEffectSource): TextEffectStack {
    const resolved = resolveTextEffects(source, inherited);
    if (resolved.kind === 'stack') {
        const copy = structuredClone(resolved.stack);
        if (resolved.inherited) copy.effects = copy.effects.map(row => ({ ...row, id: crypto.randomUUID() }));
        return copy;
    }
    if (resolved.kind === 'invalid') return structuredClone(source.textEffects !== undefined ? source.textEffects : inherited?.textEffects) as TextEffectStack;
    return { version: 1, effects: resolved.kind === 'legacy' && resolved.effect && resolved.effect.type !== 'none'
        ? [{ ...structuredClone(resolved.effect), id: crypto.randomUUID(), type: resolved.effect.type }] : [] };
}
export function editableEffectRows(stack: unknown): stack is TextEffectStack {
    if (!stack || typeof stack !== 'object' || (stack as any).version !== 1 || !Array.isArray((stack as any).effects)) return false;
    const rows = (stack as TextEffectStack).effects, ids = new Set<string>();
    return rows.every(row => {
        if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !row.id || ids.has(row.id) || !TEXT_EFFECT_TYPES.includes(row.type)) return false;
        ids.add(row.id); return true;
    });
}
export function textEffectEdit(mode: EffectMode, stack?: TextEffectStack): TextEffectSource {
    if (mode === 'custom' && textEffectStackIssue(stack)) throw Error('Cannot apply invalid text effects');
    return { textEffectDisabled: mode === 'none' ? true : undefined, textEffect: undefined,
        textEffects: mode === 'custom' ? structuredClone(stack) : undefined };
}
