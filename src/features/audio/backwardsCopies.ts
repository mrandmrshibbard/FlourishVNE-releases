import { useSyncExternalStore } from 'react';
import type { VNProject } from '../../types/project';
import { bakeReversedCopyFromUrl, reversedAssetName, type ReverseBakeFailure } from '../../utils/reverseAudioAsset';
import { ingestUpload, resolveFieldUrl } from '../../utils/assetStore';
import { projectTransaction } from '../../state/projectTransaction';

export type CopyStatus = { state: 'making' } | { state: 'failed'; reason: ReverseBakeFailure | 'changed' };

const status = new Map<string, CopyStatus>();
const listeners = new Set<() => void>();
let version = 0;
const changed = () => { version++; listeners.forEach(l => l()); };
const keyOf = (projectId: string, songId: string) => projectId + '\u0000' + songId;

export function backwardsCopyOf(project: Pick<VNProject, 'audio'>, songId: string): string | null {
    const copy = (project.audio as any)?.[songId]?.reversedAudioId;
    return copy && (project.audio as any)?.[copy] ? copy : null;
}

export const isBackwardsCopy = (project: Pick<VNProject, 'audio'>, audioId: string) => !!(project.audio as any)?.[audioId]?.reverseOf;

export function songsPlayedIn(project: VNProject, where?: { sceneId?: string; commonEventId?: string }): string[] {
    const commands: any[] = where?.commonEventId ? (project as any).commonEvents?.[where.commonEventId]?.commands ?? []
        : where?.sceneId ? project.scenes?.[where.sceneId]?.commands ?? [] : [];
    const out: string[] = [];
    const visit = (list: any[]) => list.forEach(c => {
        if (c?.type === 'PlayMusic' && c.audioId && (project.audio as any)?.[c.audioId] && !isBackwardsCopy(project, c.audioId) && !out.includes(c.audioId)) out.push(c.audioId);
        for (const k of ['commands', 'thenCommands', 'elseCommands']) if (Array.isArray(c?.[k])) visit(c[k]);
    });
    visit(commands);
    return out;
}

export function copyStatus(projectId: string, songId: string): CopyStatus | undefined { return status.get(keyOf(projectId, songId)); }

export function useCopyStatusVersion(): number {
    return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => version, () => version);
}

const jobs = new Map<string, Promise<boolean>>();

export function makeBackwardsCopy(project: VNProject, songId: string, dispatch: (a: any) => void, current: () => VNProject): Promise<boolean> {
    const key = keyOf(project.id, songId);
    if (backwardsCopyOf(project, songId)) return Promise.resolve(true);
    const running = jobs.get(key);
    if (running) return running;
    const song: any = (project.audio as any)?.[songId];
    if (!song?.audioUrl || song.reverseOf) return Promise.resolve(false);
    status.set(key, { state: 'making' }); changed();
    const job = (async () => {
        const url = resolveFieldUrl(project.id, song.audioUrl) || song.audioUrl;
        const result = await bakeReversedCopyFromUrl(url);
        if ('reason' in result) { status.set(key, { state: 'failed', reason: result.reason }); return false; }
        const now = current();
        if (now?.id !== project.id || !(now.audio as any)?.[songId]) { status.set(key, { state: 'failed', reason: 'changed' }); return false; }
        if (backwardsCopyOf(now, songId)) { status.delete(key); return true; }
        const newId = `audi-${Math.random().toString(36).substring(2, 9)}`;
        const name = reversedAssetName(song.name, Object.values(now.audio || {}).map((a: any) => a?.name || ''));
        const file = new File([result.bytes], `${name}.${result.ext}`, { type: result.mime });
        const stored = await ingestUpload(project.id, 'audio', newId, file);
        if (current()?.id !== project.id) { status.set(key, { state: 'failed', reason: 'changed' }); return false; }
        projectTransaction(dispatch, 'Backwards copy', d => {
            d({ type: 'ADD_ASSET', payload: { assetType: 'audio', asset: { id: newId, name, audioUrl: stored, path: song.path || '', reverseOf: songId } } });
            d({ type: 'UPDATE_ASSET', payload: { assetType: 'audio', assetId: songId, updates: { reversedAudioId: newId } } });
            return true;
        });
        status.delete(key);
        return true;
    })().catch(() => { status.set(key, { state: 'failed', reason: 'decode-failed' }); return false; })
        .finally(() => { jobs.delete(key); changed(); });
    jobs.set(key, job);
    return job;
}
