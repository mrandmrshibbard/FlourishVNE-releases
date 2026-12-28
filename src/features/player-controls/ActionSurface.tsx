import { MovementTarget } from './MovementTarget';
import React, { createContext, useContext, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import type { VNProject } from '../../types/project';
import type { RuntimeBackground, RuntimeOwner, RuntimeVisual } from './types';
import { InteractionStore } from './runtimeStore';
import TrimmedVideo from '../../components/ui/TrimmedVideo';
import { sceneOverlayZ } from '../screen/stacking';

export interface ActionMediaContextValue {
    store: InteractionStore; project: VNProject; language?: string;
    resolve: (id: string, kind: 'image' | 'video') => string | null | undefined;
    active: (owner: RuntimeOwner) => boolean; ended: (visual: RuntimeVisual) => void;
}
export const ActionMediaContext = createContext<ActionMediaContextValue | null>(null);
const noop = () => () => {}, zero = () => 0;
export function useActionSurface(kind: RuntimeOwner['kind'], id: string) {
    const context = useContext(ActionMediaContext);
    useSyncExternalStore(context?.store.subscribe ?? noop, context?.store.revision ?? zero);
    const background = context?.store.background(kind, id);
    const operations = context?.store.operations().filter(op => op.owner.kind === kind && op.owner.id === id) ?? [];
    const changing = operations.find(op => op.target === 'background' && op.phase === 'transition');
    const effective = changing?.background ?? background;
    return { context, background, operations, effective,
        hideAuthored: !!background && !(changing && !changing.background),
        replaceLayers: !!effective?.replaceLayers,
        imageUrl: effective?.backgroundId ? context?.resolve(effective.backgroundId, 'image') : undefined };
}
function Video({ src, value, active, style, onTime, onEnd, store, instanceId }: { src: string; value: { muted?: boolean; loop?: boolean; trimStart?: number; trimEnd?: number; elapsedMs?: number }; active: boolean; style: React.CSSProperties; onTime: (ms: number) => void; onEnd: () => void; store: InteractionStore; instanceId: string }) {
    const ref = useRef<HTMLVideoElement>(null), restored = useRef(false);
    const timeRef = useRef(onTime); timeRef.current = onTime;
    useEffect(() => store.trackPlayback(instanceId, () => { if (restored.current && ref.current && ref.current.readyState >= 2 && Number.isFinite(ref.current.currentTime)) timeRef.current(ref.current.currentTime * 1000); }), [store, instanceId]);
    const endRef = useRef(onEnd); endRef.current = onEnd;
    const handleEnd = useCallback(() => endRef.current(), []);
    const sync = () => { const el = ref.current; if (!el) return; if (active && !el.ended) void el.play().catch(() => { el.muted = true; void el.play().catch(() => {}); }); else el.pause(); };
    useEffect(sync, [active, src]);
    return <TrimmedVideo ref={ref} src={src} muted={value.muted ?? false} autoPlay={active} playsInline loop={value.loop ?? false} trimStart={value.trimStart} trimEnd={value.trimEnd}
        style={style} onLoadedData={() => { const el = ref.current; if (el && !restored.current) { restored.current = true; el.currentTime = Math.max(value.trimStart ?? 0, (value.elapsedMs ?? 0) / 1000); } sync(); }}
        onTimeUpdate={e => { if (restored.current) onTime(e.currentTarget.currentTime * 1000); }} onEnded={handleEnd} onSegmentEnd={handleEnd} />;
}
function Media({ background, visual, context, owner, opacity }: { key?: string; background?: RuntimeBackground; visual?: RuntimeVisual; context: ActionMediaContextValue; owner: RuntimeOwner; opacity: number }) {
    const def = visual?.definition ?? (visual ? context.project.controlVisuals?.[visual.visualId] : undefined);
    const id = background?.videoId || background?.backgroundId || (def?.kind === 'movie' ? def.videoId : def?.imageId);
    const asset: any = id && (context.project.backgrounds[id] || context.project.images[id] || context.project.videos[id]);
    const video = !!background?.videoId || def?.kind === 'movie' || !!asset?.videoUrl || !!asset?.isVideo;
    const url = id ? context.resolve(id, video ? 'video' : 'image') : null;
    const layer = background ? background.layer ?? -1000 : def?.layer ?? 0;
    const style: React.CSSProperties = { position: 'absolute', pointerEvents: 'none', overflow: 'hidden',
        zIndex: visual && owner.kind === 'scene' ? sceneOverlayZ(layer) : layer,
        opacity: opacity * (visual?.opacity ?? 1),
        ...(visual && def ? { left: `${visual.x}%`, top: `${visual.y}%`, width: `${def.width}%`, height: `${def.height}%`, transform: `translate(${-100 * (def.anchorX ?? .5)}%, ${-100 * (def.anchorY ?? .5)}%)` } : { inset: 0 }),
        background: background?.color };
    const mediaStyle: React.CSSProperties = { width: '100%', height: '100%', objectFit: background?.objectFit ?? def?.objectFit ?? 'contain' };
    const playback = background ? { ...background, muted: true } : { muted: def?.muted, loop: def?.loop, trimStart: def?.trimStart, trimEnd: def?.trimEnd, elapsedMs: visual?.elapsedMs };
    const content = <div data-vn-action-picture={visual?.visualId} data-vn-action-background={background ? owner.id : undefined} style={style}>
        {url && (video ? <Video store={context.store} instanceId={background?.operationId ?? visual!.instanceId} src={url} value={playback} active={context.active(owner) && !visual?.ended} style={mediaStyle} onTime={ms => { (background ?? visual!).elapsedMs = ms; }} onEnd={() => { if (visual && !playback.loop) context.ended(visual); }} /> : <img src={url} alt={def?.name ?? ''} style={mediaStyle} />)}
    </div>;
    return visual ? <MovementTarget owner={owner} targets={[{kind:'visual',visualId:visual.visualId}]} instance={visual.instanceId} placement={JSON.stringify([visual.x,visual.y])} active={visual.visible && context.active(owner)}>{content}</MovementTarget> : content;
}
export default function ActionSurface({ kind, id, part = 'all' }: { kind: RuntimeOwner['kind']; id: string; part?: 'all' | 'background' | 'pictures' }) {
    const { context, background, operations } = useActionSurface(kind, id);
    if (!context) return null;
    const owner = context.store.findOwner(kind, id); if (!owner) return null;
    const entries: Array<{ key: string; background?: RuntimeBackground; visual?: RuntimeVisual; opacity: number }> = [];
    const progress = (op: typeof operations[number]) => op.durationMs ? 1 - op.remainingMs / op.durationMs : 1;
    if (part !== 'pictures') {
        const op = operations.find(o => o.target === 'background' && o.phase === 'transition');
        if (background) entries.push({ key: background.operationId, background, opacity: op ? 1 - progress(op) : 1 });
        if (op?.background) entries.push({ key: op.id, background: op.background, opacity: progress(op) });
    }
    if (part !== 'background') {
        for (const visual of context.store.forOwner(kind, id)) {
            const op = operations.find(o => o.target === 'picture' && o.visualId === visual.visualId && o.phase === 'transition');
            entries.push({ key: visual.instanceId, visual, opacity: op ? 1 - progress(op) : 1 });
        }
        for (const op of operations) if (op.phase === 'transition' && op.visual) entries.push({ key: op.visual.instanceId, visual: op.visual, opacity: progress(op) });
    }
    return <>{entries.map(entry => <Media key={context.store.epoch + ':' + entry.key} background={entry.background} visual={entry.visual} opacity={entry.opacity} context={context} owner={owner} />)}</>;
}
