
import { VNCondition } from '../../../types/shared';
import { VNID } from '../../../types';
import { combineConditions, resolveConditionValue } from '../../../utils/conditionLogic';
import { VNVariable } from '../../../features/variables/types';
import { compareBand, isBandOperator } from '../../../features/variables/bands';
import { evaluateTypedConditions } from '../../../utils/runtimeRules';
let consistentRules = false;
export const setConsistentConditionRules = (enabled: boolean): void => { consistentRules = enabled; };

let variableDefinitions: Record<VNID, VNVariable> = {};

export const setVariableDefinitions = (defs: Record<VNID, VNVariable> | undefined): void => {
    variableDefinitions = defs ?? {};
};

let assetNameResolver: ((id: string) => string | undefined) | undefined;

export const setAssetNameResolver = (fn: ((id: string) => string | undefined) | undefined): void => {
    assetNameResolver = fn;
};

export const evaluateConditions = (
    conditions: VNCondition[] | undefined,
    variables: Record<VNID, string | number | boolean>,
    definitions?: Record<VNID, VNVariable>,
    useTypedRules = consistentRules,
): boolean => {
    if (!conditions || conditions.length === 0) return true;
    const defs = definitions ?? variableDefinitions;
    if (useTypedRules) return evaluateTypedConditions(conditions, variables, defs);

    return combineConditions(conditions, condition => {
        const varValue = variables[condition.variableId];
        if (varValue === undefined) return false;

        if (isBandOperator(condition.operator)) {
            return compareBand(defs[condition.variableId], varValue, String(condition.value), condition.operator);
        }

        const cmpValue = resolveConditionValue(condition, variables);

        const varString = String(varValue);
        const condString = String(cmpValue).toLowerCase();
        const assetName = assetNameResolver?.(varString)?.toLowerCase();
        const matchesString = varString.toLowerCase() === condString;
        const matchesAsset = assetName !== undefined && assetName === condString;

        switch (condition.operator) {
            case 'is true':
                return !!varValue;
            case 'is false':
                return !varValue;
            case '==':
                return matchesString || matchesAsset;
            case '!=':
                return !matchesString && !matchesAsset;
            case '>':
                return Number(varValue) > Number(cmpValue);
            case '<':
                return Number(varValue) < Number(cmpValue);
            case '>=':
                return Number(varValue) >= Number(cmpValue);
            case '<=':
                return Number(varValue) <= Number(cmpValue);
            case 'contains':
                return varString.toLowerCase().includes(condString)
                    || (assetName !== undefined && assetName.includes(condString));
            case 'startsWith':
                return varString.toLowerCase().startsWith(condString)
                    || (assetName !== undefined && assetName.startsWith(condString));
            default:
                return false;
        }
    });
};
