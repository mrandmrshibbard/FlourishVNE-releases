import { VNCondition, VNConditionOperator } from '../types/shared';
import { VNVariable } from '../features/variables/types';
import { bandById } from '../features/variables/bands';
import { resolveBoolLabels } from '../features/variables/booleanLabels';
import { fieldValue } from './runtimeRules';

const OP_TEXT: Record<VNConditionOperator, string> = {
    '==': 'is',
    '!=': 'is not',
    '>': 'is more than',
    '<': 'is less than',
    '>=': 'is at least',
    '<=': 'is at most',
    'is true': 'is on',
    'is false': 'is off',
    'contains': 'contains',
    'startsWith': 'starts with',
    'inBand': 'is',
    'atLeastBand': 'is at least',
    'belowBand': 'is below',
};

export function describeConditions(
    conditions: VNCondition[] | undefined,
    variables: Record<string, VNVariable | undefined>,
    characters?: Record<string, { name?: string } | undefined>,
    assetName?: (id: string) => string | undefined,
): string {
    if (!conditions || conditions.length === 0) return '';
    const phrases = conditions.map((c) => {
        if (c.group) return `(${describeConditions(c.group, variables, characters, assetName) || 'Always'})`;
        const v = variables[c.variableId];
        const name = v?.name || 'a variable';
        const body = describeOne(v, c, name, variables, characters, assetName);
        return body;
    });
    return phrases.slice(1).reduce((text, body, i) => `(${text} ${conditions[i + 1].connector ?? 'and'} ${body})`, phrases[0]);
}

function describeOne(
    v: VNVariable | undefined,
    c: VNCondition,
    name: string,
    variables: Record<string, VNVariable | undefined>,
    characters?: Record<string, { name?: string } | undefined>,
    assetName?: (id: string) => string | undefined,
): string {
    if (c.operator === 'is true' || c.operator === 'is false') {
        const { yes, no } = resolveBoolLabels(v, 'on', 'off');
        return `${name} is ${c.operator === 'is true' ? yes : no}`;
    }
    if (c.operator === 'inBand' || c.operator === 'atLeastBand' || c.operator === 'belowBand') {
        const band = bandById(v, c.value);
        if (!band) return `${name} — a range that no longer exists`;
        if (c.operator === 'inBand') return `${name} is ${band.name}`;
        if (c.operator === 'atLeastBand') return `${name} is ${band.name} or better`;
        return `${name} is below ${band.name}`;
    }
    if (c.compareVariableId !== undefined) {
        const otherName = variables[c.compareVariableId]?.name;
        return `${name} ${OP_TEXT[c.operator]} ${otherName || 'a variable that no longer exists'}`;
    }
    const yesNo = v?.type === 'boolean' && (c.operator === '==' || c.operator === '!=') ? fieldValue(c.value, 'boolean') : undefined;
    if (yesNo !== undefined) {
        const { yes, no } = resolveBoolLabels(v, 'on', 'off');
        return `${name} ${OP_TEXT[c.operator]} ${yesNo ? yes : no}`;
    }
    if (typeof c.value === 'string' && c.value.startsWith('char-') && characters) {
        const charName = characters[c.value]?.name;
        return `${name} ${OP_TEXT[c.operator]} ${charName || 'a character that no longer exists'}`;
    }
    if (typeof c.value === 'string' && assetName) {
        const resolved = assetName(c.value);
        if (resolved !== undefined) {
            return `${name} ${OP_TEXT[c.operator]} ${resolved || 'something that no longer exists'}`;
        }
    }
    return `${name} ${OP_TEXT[c.operator]} ${c.value ?? ''}`.trim();
}

export function resolveConditionValue(
    c: VNCondition,
    variables: Record<string, string | number | boolean | undefined>
): string | number | boolean | undefined {
    if (c.compareVariableId !== undefined) {
        const v = variables[c.compareVariableId];
        if (v !== undefined) return v;
    }
    return c.value;
}

export function combineConditions(
    conditions: VNCondition[] | undefined,
    evalOne: (condition: VNCondition) => boolean
): boolean {
    if (!conditions || conditions.length === 0) return true;
    let result = evalOne(conditions[0]);
    for (let i = 1; i < conditions.length; i++) {
        const condition = conditions[i];
        const met = evalOne(condition);
        if ((condition.connector ?? 'and') === 'or') {
            result = result || met;
        } else {
            result = result && met;
        }
    }
    return result;
}
