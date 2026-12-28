import type { VNProject } from '../types/project';

export function sameProjectValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;
  const left = Object.keys(a), right = Object.keys(b);
  if (left.length !== right.length) return false;
  return left.every((key, index) => key === right[index]
    && sameProjectValue((a as any)[key], (b as any)[key]));
}

export function historyEditKey(type: string, before: VNProject, after: VNProject): string | null {
  if (!type.startsWith('UPDATE_') || type === 'UPDATE_PROJECT') return null;
  const paths: string[][] = [];
  const visit = (a: any, b: any, path: string[]) => {
    if (Object.is(a, b) || paths.length > 8) return;
    if (a && b && typeof a === 'object' && typeof b === 'object'
      && Array.isArray(a) === Array.isArray(b)) {
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (!Object.prototype.hasOwnProperty.call(a, key) || !Object.prototype.hasOwnProperty.call(b, key)) paths.push([...path, key]);
        else visit(a[key], b[key], [...path, key]);
        if (paths.length > 8) break;
      }
    } else paths.push(path);
  };
  visit(before, after, []);
  if (paths.some(path => path.some(key => key === 'textEffectGroups' || key === 'nameTextEffectGroups' || key === 'textEffects' || key === 'nameTextEffects' || key === 'textEffectDisabled'))) return null;
  if (paths.some(path => path.includes('encounter'))) return null;
  if (paths.some(path => {
    let left: any = before, right: any = after;
    for (const key of path) {
      left = left?.[key]; right = right?.[key];
      if (left?.type === 'DisplayDialogue' || right?.type === 'DisplayDialogue') return true;
      if ([left, right].some(v => v?.destination === 'scene' && (v.type === 'ShowCharacter' || v.type === 'HideCharacter'))) return true;
    }
    return false;
  })) return null;
  return paths.length && paths.length <= 8 ? JSON.stringify([type, paths.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))]) : null;
}
