import type { VNProject } from '../types/project';
import type { VNValueCalc, VNCalcOperand } from '../types/shared';
import { calculateVariableValue, normalizeSetVariableOperatorByType, resolveSetVariableValue } from './variableUtils';
import { fieldValue, normalizeVariableWrite, typedValue, type RuntimeValues, type RuntimeValue } from './runtimeRules';
import { eventVariableDefinitions } from './eventExecution';
import { diceOf, rollDice } from './dice';
export interface VariableWriteSpec {
    variableId: string; operator: any; value?: RuntimeValue; randomMin?: number; randomMax?: number;
    randomMode?: 'integer' | 'continuous' | 'dice'; diceCount?: number; diceSides?: number; diceBonus?: number; calculationFallback?: 'retain' | 'value';
    valueSource?: 'variable' | 'calc'; valueVariableId?: string; calc?: VNValueCalc;
}
export function calculationTrace(calc: VNValueCalc | undefined, values: RuntimeValues): { value?: number; steps: string[] } {
    const operand = (o?: VNCalcOperand) => typedValue(o?.source === 'variable' ? values[o.variableId ?? ''] : o?.value, 'number') as number | undefined;
    let n = operand(calc?.first); const steps: string[] = [];
    if (n === undefined) return { steps: ['The starting value is missing or is not a finite number.'] };
    steps.push(`Start: ${n}`);
    for (const [i, step] of (calc?.steps ?? []).entries()) {
        const x = operand(step);
        if (x === undefined || step.op === 'divide' && x === 0) return { steps: [...steps, `Step ${i + 1}: ${x === 0 ? 'division by zero' : 'missing or invalid input'}.`] };
        switch (step.op) {
            case 'add': n += x; break; case 'subtract': n -= x; break; case 'multiply': n *= x; break;
            case 'divide': n /= x; break; case 'percentOf': n *= x / 100; break;
        }
        if (!Number.isFinite(n)) return { steps: [...steps, `Step ${i + 1}: result is too large.`] };
        steps.push(`Step ${i + 1}: ${n}`);
    }
    switch (calc?.round ?? 'nearest') {
        case 'nearest': n = Math.round(n); break; case 'down': n = Math.floor(n); break; case 'up': n = Math.ceil(n); break;
    }
    return { value: n, steps: [...steps, `Final: ${n}`] };
}
export function resolveVariableWrite(project: VNProject, spec: VariableWriteSpec, values: RuntimeValues, random = Math.random): RuntimeValue | undefined {
    const def = project.variables[spec.variableId] ?? eventVariableDefinitions(project)[spec.variableId];
    if (!def) return undefined;
    const old = values[spec.variableId] ?? def.defaultValue;
    
    const fallback = () => spec.calculationFallback === 'value' ? normalizeVariableWrite(def, spec.value) ?? old : old;
    const operator = spec.operator || 'set';
    let value: RuntimeValue | undefined = def.type === 'boolean' ? fieldValue(spec.value, 'boolean') : spec.value;
    if (spec.valueSource === 'variable') value = values[spec.valueVariableId ?? ''];
    if (spec.valueSource === 'calc') value = calculationTrace(spec.calc, values).value;
    const dice = diceOf(spec);
    if (dice && ['random', 'addRandom', 'subtractRandom'].includes(operator)) {
        if (def.type !== 'number') return fallback();
        const roll = rollDice(dice, random).total;
        const start = typedValue(old, 'number');
        value = operator === 'random' ? roll : typeof start === 'number' ? start + (operator === 'subtractRandom' ? -roll : roll) : undefined;
    } else if (['random', 'addRandom', 'subtractRandom'].includes(operator)) {
        const min = spec.randomMin ?? (operator === 'random' ? def.min ?? 0 : 0);
        const max = spec.randomMax ?? (operator === 'random' ? def.max ?? 100 : 100);
        if (def.type !== 'number' || !Number.isFinite(min) || !Number.isFinite(max) || min > max
            || spec.randomMode !== 'continuous' && (!Number.isInteger(min) || !Number.isInteger(max))) return fallback();
        const sample = Math.max(0, Math.min(1 - Number.EPSILON, random()));
        const roll = spec.randomMode === 'continuous' ? min * (1 - sample) + max * sample : min + Math.floor(sample * (max - min + 1));
        const start = typedValue(old, 'number');
        value = operator === 'random' ? roll : typeof start === 'number' ? start + (operator === 'subtractRandom' ? -roll : roll) : undefined;
    } else if (operator === 'add' || operator === 'subtract') {
        const start = typedValue(old, 'number'), amount = typedValue(value, 'number');
        value = def.type === 'number' && typeof start === 'number' && typeof amount === 'number'
            ? start + (operator === 'subtract' ? -amount : amount) : undefined;
    } else if (operator !== 'set') return fallback();
    return normalizeVariableWrite(def, value) ?? fallback();
}
