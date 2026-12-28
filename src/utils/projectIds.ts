import { VNID } from '../types';

export const newProjectId = (): VNID => `proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` as VNID;

export function isUsableProjectId(id: unknown): boolean {
    if (typeof id !== 'string') return false;
    const segment = id.replace(/[^a-zA-Z0-9._-]/g, '_');
    return !!segment && !/^\.+$/.test(segment) && !segment.endsWith('.') && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(segment);
}
