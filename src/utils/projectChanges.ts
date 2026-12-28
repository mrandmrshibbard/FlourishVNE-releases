import type { VNProject } from '../types/project';
import { sameProjectValue } from './projectHistory';

export interface ProjectValue { exists: boolean; value?: any }
export interface ProjectChange { path: string[]; before: ProjectValue; after: ProjectValue }
const collections = new Set(['scenes', 'variables', 'characters', 'uiScreens', 'images', 'backgrounds', 'videos', 'audio', 'fonts', 'commonEvents']);
const record = (v: any) => v && typeof v === 'object' && !Array.isArray(v);
const slot = (v: any, key: string): ProjectValue => Object.prototype.hasOwnProperty.call(v, key) ? { exists: true, value: v[key] } : { exists: false };

const entryChangesPreserveOrder = (before: any, after: any): boolean => {
  const previous = Object.keys(before), next = Object.keys(after);
  const oldKeys = new Set(previous), newKeys = new Set(next);
  const replayed = [...previous.filter(id => newKeys.has(id)), ...next.filter(id => !oldKeys.has(id))];
  return replayed.every((id, index) => id === next[index]);
};

export function projectChanges(before: VNProject, after: VNProject): ProjectChange[] {
  const changes: ProjectChange[] = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const a = slot(before, key), b = slot(after, key);
    if (sameProjectValue(a, b)) continue;
    if (collections.has(key) && record(a.value) && record(b.value) && entryChangesPreserveOrder(a.value, b.value)) {
      for (const id of new Set([...Object.keys(a.value), ...Object.keys(b.value)])) {
        const left = slot(a.value, id), right = slot(b.value, id);
        if (!sameProjectValue(left, right)) changes.push({ path: [key, id], before: left, after: right });
      }
    } else changes.push({ path: [key], before: a, after: b });
  }
  return changes;
}

export interface ProjectConflict {
  id: number; author: string; paths: string[][]; changes: ProjectChange[];
}
export interface ProjectSessionFrame {
  sessionId: string; sequence: number; revision: number; ownerClientId: string;
  project: VNProject; isDirty: boolean;
  canUndo: boolean; canRedo: boolean; conflicts: ProjectConflict[];
}

export type ProjectSessionUpdate = Omit<ProjectSessionFrame, 'project'> & {
  project?: VNProject; baseRevision?: number; delta?: Pick<ProjectChange, 'path' | 'after'>[];
};
export function applyProjectDelta(project: VNProject, delta: Pick<ProjectChange, 'path' | 'after'>[]): VNProject {
  if (!delta.length) return project;
  const next = { ...project };
  for (const { path, after } of delta) {
    const [key, id] = path;
    let target: any = next;
    if (path.length === 2) {
      target = { ...(next as any)[key] };
      Object.defineProperty(next, key, { value: target, enumerable: true, writable: true, configurable: true });
    }
    const field = path.length === 2 ? id : key;
    if (after.exists) Object.defineProperty(target, field, { value: after.value, enumerable: true, writable: true, configurable: true });
    else delete target[field];
  }
  return next;
}
