
import { VNSetVariableOperator } from '../features/variables/types';
import { rollDice, type DiceSpec } from './dice';
import type { VNCalcOperand, VNValueCalc } from '../types/shared';

export const normalizeSetVariableOperator = (
    variableType: string,
    variableName: string,
    operator: string
): VNSetVariableOperator => {
    if ((operator === 'add' || operator === 'subtract') && variableType !== 'number') {
        console.warn(
            `[SetVariable] Operator "${operator}" is not valid for ${variableType} variable "${variableName}". Forcing operator to "set".`
        );
        return 'set';
    }

    if ((operator === 'random' || operator === 'addRandom' || operator === 'subtractRandom') && variableType !== 'number') {
        console.warn(
            `[SetVariable] Operator "${operator}" is not valid for ${variableType} variable "${variableName}". Forcing operator to "set".`
        );
        return 'set';
    }

    return operator as VNSetVariableOperator;
};

export const normalizeSetVariableOperatorByType = (
    variableType: string,
    variableName: string,
    operator: string
): { effectiveOperator: VNSetVariableOperator; wasCoerced: boolean } => {
    const effectiveOperator = normalizeSetVariableOperator(variableType, variableName, operator);
    return {
        effectiveOperator,
        wasCoerced: effectiveOperator !== operator
    };
};

export const toNumeric = (value: unknown): number => {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

export const coerceValueToType = (
    value: string | number | boolean,
    variableType: string,
    currentValue: string | number | boolean | undefined
): string | number | boolean => {
    const changeValStr = String(value);
    
    switch (variableType) {
        case 'number':
            return toNumeric(changeValStr);
            
        case 'boolean':
            if (typeof value === 'boolean') {
                return value;
            }
            
            const normalized = changeValStr.trim().toLowerCase();

            if (normalized === '' || normalized === 'undefined' || normalized === 'null') {
                return true;
            }

            if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
                return true;
            }
            if (normalized === 'false' || normalized === '0' || normalized === 'no') {
                return false;
            }

            return !!value;
            
        case 'string':
        default:
            return changeValStr;
    }
};

export const clampNumberToBounds = (value: number, min?: number, max?: number): number => {
    let v = value;
    if (typeof min === 'number' && Number.isFinite(min) && v < min) v = min;
    if (typeof max === 'number' && Number.isFinite(max) && v > max) v = max;
    return v;
};

export const calculateVariableValue = (
    operator: VNSetVariableOperator,
    variableType: string,
    currentValue: string | number | boolean | undefined,
    changeValue: string | number | boolean,
    randomMin?: number,
    randomMax?: number,
    originalOperator?: string,
    boundMin?: number,
    boundMax?: number,
    dice?: DiceSpec
): string | number | boolean => {
    const changeValStr = String(changeValue);

    const finish = (result: string | number | boolean): string | number | boolean =>
        typeof result === 'number' ? clampNumberToBounds(result, boundMin, boundMax) : result;

    switch (operator) {
        case 'add':
            return finish(toNumeric(currentValue) + toNumeric(changeValStr));

        case 'subtract':
            return finish(toNumeric(currentValue) - toNumeric(changeValStr));

        case 'random': {
            const min = randomMin ?? boundMin ?? 0;
            const max = randomMax ?? boundMax ?? 100;
            if (dice) return finish(rollDice(dice).total);
            return finish(Math.floor(Math.random() * (max - min + 1)) + min);
        }

        case 'addRandom': {
            const min = randomMin ?? 0;
            const max = randomMax ?? 100;
            const amount = dice ? rollDice(dice).total : Math.floor(Math.random() * (max - min + 1)) + min;
            return finish(toNumeric(currentValue) + amount);
        }

        case 'subtractRandom': {
            const min = randomMin ?? 0;
            const max = randomMax ?? 100;
            const amount = dice ? rollDice(dice).total : Math.floor(Math.random() * (max - min + 1)) + min;
            return finish(toNumeric(currentValue) - amount);
        }

        case 'set':
        default:
            if (variableType === 'boolean' && originalOperator) {
                if (originalOperator === 'add') {
                    console.log('[Boolean Promotion] Normalized add -> set TRUE');
                    return true;
                }
                if (originalOperator === 'subtract') {
                    console.log('[Boolean Promotion] Normalized subtract -> set FALSE');
                    return false;
                }
                if (originalOperator === 'random') {
                    const randomVal = Math.random() >= 0.5;
                    console.log('[Boolean Promotion] Normalized random -> set', randomVal);
                    return randomVal;
                }
            }
            return finish(coerceValueToType(changeValue, variableType, currentValue));
    }
};

export interface SetVariableValueSource {
    value?: string | number | boolean;
    valueSource?: 'variable' | 'calc';
    valueVariableId?: string;
    calc?: VNValueCalc;
}

type VariableValues = Record<string, string | number | boolean | undefined>;

const resolveOperand = (operand: VNCalcOperand | undefined, variables: VariableValues): number => {
    if (!operand) return NaN;
    if (operand.source === 'variable') {
        return operand.variableId !== undefined ? Number(variables[operand.variableId]) : NaN;
    }
    return typeof operand.value === 'number' ? operand.value : NaN;
};

export const resolveSetVariableValue = (
    spec: SetVariableValueSource,
    variables: VariableValues
): string | number | boolean => {
    if (spec.valueSource === 'variable') {
        if (spec.valueVariableId !== undefined) {
            const v = variables[spec.valueVariableId];
            if (v !== undefined) return v;
        }
        return spec.value ?? '';
    }

    if (spec.valueSource === 'calc' && spec.calc) {
        const calc = spec.calc;
        let acc = resolveOperand(calc.first, variables);
        if (!Number.isFinite(acc)) {
            const typed = Number(spec.value);
            acc = Number.isFinite(typed) && String(spec.value).trim() !== '' ? typed : 0;
        }
        for (const step of calc.steps ?? []) {
            const operand = resolveOperand(step, variables);
            if (!Number.isFinite(operand)) continue;
            switch (step.op) {
                case 'add': acc += operand; break;
                case 'subtract': acc -= operand; break;
                case 'multiply': acc *= operand; break;
                case 'divide':
                    if (operand === 0) continue;
                    acc /= operand;
                    break;
                case 'percentOf': acc *= operand / 100; break;
            }
            if (!Number.isFinite(acc)) { acc = 0; break; }
        }
        switch (calc.round ?? 'nearest') {
            case 'nearest': acc = Math.round(acc); break;
            case 'down': acc = Math.floor(acc); break;
            case 'up': acc = Math.ceil(acc); break;
            case 'none': break;
        }
        return Number.isFinite(acc) ? acc : 0;
    }

    return spec.value as string | number | boolean;
};
