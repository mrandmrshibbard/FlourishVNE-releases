import type { ChapterEntry } from '../../../types/project';
import type { VNCondition } from '../../../types/shared';
import {checkedChapterValue} from '../../../utils/settingsRules';
import type {VNVariable} from '../../../features/variables/types';

type Vars = Record<string, string | number | boolean>;

export function isChapterUnlocked(
    entry: ChapterEntry,
    vars: Vars,
    evalConditions: (conditions: VNCondition[] | undefined, vars: Vars) => boolean,
    checked = false,
): boolean {
    if (entry.availability === 'always') return true;
    if (entry.availability === 'whenReached') {
        if (!entry.unlockVariableId) return false;
        const val = vars[entry.unlockVariableId];
        return checked ? val === true : val === true || val === 'true' || val === 1;
    }
    if (!entry.conditions || entry.conditions.length === 0) return true;
    return evalConditions(entry.conditions, vars);
}

export function applyChapterDefaults(
    initialVariables: Vars,
    entry: ChapterEntry | undefined,
    projectVariables: Record<string, (Omit<Partial<VNVariable>,'scope'> & {scope?:string}) | undefined>,
    checked = false,
): Vars {
    if (!entry?.defaultVariables) return initialVariables;
    const out = { ...initialVariables };
    for (const [vid, value] of Object.entries(entry.defaultVariables)) {
        const def = projectVariables[vid];
        if (!def) continue;
        if ((def.scope || 'global') === 'persistent') continue;
        if(checked){
            if(def.isInternal)continue;
            const normalized=checkedChapterValue(value,def as Partial<VNVariable>);
            if(normalized!==undefined)out[vid]=normalized;
        }else out[vid] = value;
    }
    return out;
}

export function orderedChapters(entries: Record<string, ChapterEntry> | undefined): ChapterEntry[] {
    return Object.values(entries || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
}
