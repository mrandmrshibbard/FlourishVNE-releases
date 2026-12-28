import type { VNProject } from '../../types/project';
import type { VNUIAction } from '../../types/shared';
import { UIActionType } from '../../types/shared';
import type { RuntimeOwner, RuntimeMediaOperation, RuntimeVisual, ControlVisual } from './types';
import { InteractionStore } from './runtimeStore';
import { resolveVideoTrim } from '../../utils/videoTrim';
import { validControlVisual } from './model';

export const isVisualAction = (a: VNUIAction) => a.type === UIActionType.ChangeBackground || a.type === UIActionType.ShowImage
    || (a.type === UIActionType.HideImage || a.type === UIActionType.PlayVideo) && !!(a as any).visualId;
export function visualAllowed(def: ControlVisual, owner: RuntimeOwner, eventIds: string[] = []) {
    const scope = def.owner;
    return scope.kind === 'project' || scope.kind === 'scene' && owner.kind === 'scene' && scope.sceneId === owner.id
        || scope.kind === 'screen' && owner.kind === 'screen' && scope.screenId === owner.id
        || scope.kind === 'event' && eventIds.includes(scope.commonEventId);
}
export function planVisualOperation(action: VNUIAction, owner: RuntimeOwner, project: VNProject, eventIds: string[] = [], existing?: RuntimeVisual): RuntimeMediaOperation {
    const a = action as any;
    if (owner.phase) throw Error('This screen has closed. Choose an open screen or the scene.');
    const durationMs = a.transition === 'fade' ? Math.max(0, Math.min(60, Number(a.duration ?? .3) || 0)) * 1000 : 0;
    const id = crypto.randomUUID();
    const base = { id, owner, ...(a.resetCamera ? { resetCamera: true } : {}), durationMs, remainingMs: durationMs, phase: 'loading' as const };
    if (action.type === UIActionType.ChangeBackground) {
        if (a.reset) return { ...base, target: 'background' };
        if (a.backgroundId && !project.backgrounds[a.backgroundId] && !project.images[a.backgroundId] && !project.videos[a.backgroundId]
            || a.videoId && !project.videos[a.videoId]) throw Error('Choose an available background.');
        if (!a.backgroundId && !a.videoId && !a.color) throw Error('Choose a background or color.');
        const asset: any = project.backgrounds[a.backgroundId] || project.images[a.backgroundId] || project.videos[a.videoId || a.backgroundId];
        const trim = resolveVideoTrim(a, asset);
        return { ...base, target: 'background', background: { operationId: id, backgroundId: a.backgroundId, videoId: a.videoId,
            color: a.color, replaceLayers: a.replaceLayers === true, objectFit: a.objectFit ?? 'cover', layer: a.layer ?? -1000,
            loop: a.loop ?? true, trimStart: trim.start, trimEnd: trim.end, elapsedMs: 0 } };
    }
    const def = project.controlVisuals?.[a.visualId];
    const canHideExisting = action.type === UIActionType.HideImage && def?.owner.kind === 'event' && existing?.visualId === def.id
        && existing.owner.kind === owner.kind && existing.owner.id === owner.id && existing.owner.visitId === owner.visitId;
    if (!def || !validControlVisual(def) || !visualAllowed(def, owner, eventIds) && !canHideExisting) throw Error('Choose a picture available on this scene or screen.');
    if (action.type === UIActionType.HideImage) return { ...base, target: 'picture', visualId: def.id };
    const media = def.kind === 'movie' ? project.videos[def.videoId ?? ''] : project.images[def.imageId ?? ''] || project.backgrounds[def.imageId ?? ''];
    if (!media) throw Error('Choose an available image or video for this picture.');
    return { ...base, target: 'picture', visualId: def.id, visual: { visualId: def.id, instanceId: id, owner,
        x: def.x, y: def.y, visible: true, opacity: def.opacity ?? 1, elapsedMs: 0, definition: { ...structuredClone(def), ...(() => { const trim = resolveVideoTrim(def, media); return { trimStart: trim.start, trimEnd: trim.end }; })() },
        ...(action.type === UIActionType.PlayVideo ? { onEndActions: structuredClone(a.onEndActions ?? []) } : {}) } };
}
export function operationMedia(op: RuntimeMediaOperation, project: VNProject): { id?: string; video: boolean } {
    const b = op.background, d = op.visual?.definition;
    const id = b?.videoId || b?.backgroundId || (d?.kind === 'movie' ? d.videoId : d?.imageId);
    const asset: any = id && (project.backgrounds[id] || project.images[id] || project.videos[id]);
    return { id, video: !!b?.videoId || d?.kind === 'movie' || !!asset?.isVideo || !!asset?.videoUrl };
}
export function prepareActionMedia(url: string | null | undefined, video: boolean, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        if (!url) { reject(Error('This image or video is unavailable.')); return; }
        const element = video ? document.createElement('video') : new Image();
        const event = video ? 'loadeddata' : 'load';
        const clean = () => { clearTimeout(timer); element.removeEventListener(event, ready); element.removeEventListener('error', failed); signal.removeEventListener('abort', abort); if (video) { (element as HTMLVideoElement).pause(); element.removeAttribute('src'); (element as HTMLVideoElement).load(); } };
        const ready = () => { clean(); resolve(); }, failed = () => { clean(); reject(Error('This image or video could not be opened.')); };
        const abort = () => { clean(); reject(new DOMException('Cancelled', 'AbortError')); };
        const timer = setTimeout(failed, 15000);
        element.addEventListener(event, ready); element.addEventListener('error', failed); signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) { abort(); return; }
        if (video) { (element as HTMLVideoElement).muted = true; (element as HTMLVideoElement).preload = 'auto'; }
        element.src = url;
    });
}
export function settleMediaWaits(store: InteractionStore, runner: { snapshot(): any[]; resume(id: string, kind: 'transition'): void; cancel(id: string): void }) {
    for (const run of runner.snapshot()) if (run.waiting?.kind === 'transition' && run.waiting.operationId) {
        const status = store.operationStatus(run.waiting.operationId);
        if (status === 'complete') runner.resume(run.id, 'transition');
        else if (status !== 'pending') runner.cancel(run.id);
    }
}
