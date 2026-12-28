
import { applyEasing, lerp, lerpColor, EasingType } from './easingFunctions';

export interface TweenableProperties {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    opacity?: number;
    rotation?: number;
    scaleX?: number;
    scaleY?: number;
    fontSize?: number;
    borderRadius?: number;
    scale?: number;
    shift?: number;
    color?: string;
    backgroundColor?: string;
    tintColor?: string;
}

export type TweenTargetType = 'character' | 'image' | 'text' | 'button' | 'screen' | 'movie';

export interface ActiveTween {
    id: string;
    targetId: string;
    targetType: TweenTargetType;
    from: TweenableProperties;
    to: TweenableProperties;
    easing: EasingType;
    duration: number;
    startTime: number;
    current: TweenableProperties;
    onComplete?: () => void;
    finished: boolean;
    moves?: boolean;
    restoredWaiting?: boolean;
}

type TweenUpdateCallback = (tweens: Map<string, ActiveTween>) => void;

let nextTweenId = 0;

class TweenManagerImpl {
    private tweens = new Map<string, ActiveTween>();
    private restingValues = new Map<string, TweenableProperties>();
    private movementRevisions = new Map<string, number>();
    movementRevision(targetId: string, targetType: TweenTargetType): number { return this.movementRevisions.get(TweenManagerImpl.restingKey(targetId,targetType)) ?? 0; }
    private rafId: number | null = null;
    private listeners = new Set<TweenUpdateCallback>();
    private lastFrameTime = 0;
    private pausedAt: number | null = null;

    setPaused(paused: boolean): void {
        if (paused && this.pausedAt === null) this.pausedAt = performance.now();
        else if (!paused && this.pausedAt !== null) {
            const delta = performance.now() - this.pausedAt;
            for (const t of this.tweens.values()) t.startTime += delta;
            this.pausedAt = null;
        }
    }

    snapshot() {
        const now = this.pausedAt ?? performance.now();
        return { resting: Object.fromEntries(this.restingValues), active: [...this.tweens.values()].map(({ onComplete, ...t }) => ({ ...t, waitsForCompletion: !!onComplete || !!t.restoredWaiting, elapsedMs: Math.max(0, now - t.startTime) })) };
    }

    restore(snapshot: ReturnType<TweenManagerImpl['snapshot']> | undefined): void {
        this.cancelAll(); this.pausedAt = null;
        if (!snapshot) return;
        this.restingValues = new Map(Object.entries(snapshot.resting ?? {}));
        for (const saved of snapshot.active ?? []) {
            if (!Number.isFinite(saved.duration) || !Number.isFinite(saved.elapsedMs)) continue;
            const { elapsedMs, ...t } = saved;
            const id = `tween_${++nextTweenId}`;
            this.tweens.set(id, { ...t, id, startTime: performance.now() - elapsedMs, restoredWaiting: saved.waitsForCompletion, onComplete: undefined });
        }
        this.notifyListeners();
        if (this.tweens.size) this.ensureRunning();
    }

    private static restingKey(targetId: string, targetType: TweenTargetType): string {
        return `${targetType}:${targetId}`;
    }

    start(config: {
        targetId: string;
        targetType: TweenTargetType;
        from: TweenableProperties;
        to: TweenableProperties;
        easing?: EasingType;
        duration: number;
        onComplete?: () => void;
    }): string {
        for (const tween of this.tweens.values()) if (tween.restoredWaiting && tween.targetId === config.targetId && tween.targetType === config.targetType) {
            tween.restoredWaiting = false; tween.onComplete = config.onComplete; return tween.id;
        }
        const id = `tween_${++nextTweenId}`;

        const rkey = TweenManagerImpl.restingKey(config.targetId, config.targetType);
        const moves = config.to.x !== undefined || config.to.y !== undefined;
        if (moves) this.movementRevisions.set(rkey,(this.movementRevisions.get(rkey) ?? 0)+1);
        const previous = this.getCurrentValues(config.targetId, config.targetType) ?? {};
        const replaced = this.takeOut(t => t.targetId === config.targetId && t.targetType === config.targetType);
        this.restingValues.delete(rkey);

        const tween: ActiveTween = {
            id,
            targetId: config.targetId,
            targetType: config.targetType,
            from: { ...previous, ...config.from },
            to: { ...previous, ...config.to },
            easing: config.easing || 'easeInOutCubic',
            duration: config.duration * 1000,
            startTime: performance.now(),
            current: { ...previous, ...config.from },
            onComplete: config.onComplete,
            finished: false,
            ...(moves ? {} : { moves }),
        };

        this.tweens.set(id, tween);
        this.ensureRunning();
        for (const t of replaced) t.onComplete?.();
        return id;
    }

    private takeOut(which: (tween: ActiveTween) => boolean): ActiveTween[] {
        const out: ActiveTween[] = [];
        for (const [id, tween] of this.tweens) if (which(tween)) { tween.finished = true; this.tweens.delete(id); out.push(tween); }
        return out;
    }

    cancel(tweenId: string): void {
        this.tweens.delete(tweenId);
        if (this.tweens.size === 0) this.stop();
    }

    cancelForTarget(targetId: string, targetType?: TweenTargetType): void {
        const ended = this.takeOut(t => t.targetId === targetId && (!targetType || t.targetType === targetType));
        if (targetType) {
            this.restingValues.delete(TweenManagerImpl.restingKey(targetId, targetType));
        } else {
            for (const key of this.restingValues.keys()) {
                if (key.endsWith(`:${targetId}`)) this.restingValues.delete(key);
            }
        }
        if (this.tweens.size === 0) this.stop();
        for (const t of ended) t.onComplete?.();
    }

    holdStill(targetId: string, targetType: TweenTargetType): () => void {
        const key = TweenManagerImpl.restingKey(targetId, targetType);
        const now = this.getCurrentValues(targetId, targetType), held = now ? { ...now } : undefined;
        const ended = this.takeOut(t => t.targetId === targetId && t.targetType === targetType);
        if (held) this.restingValues.set(key, held);
        if (this.tweens.size === 0) this.stop();
        for (const t of ended) t.onComplete?.();
        return () => { if (held && this.restingValues.get(key) === held) this.restingValues.delete(key); };
    }

    retarget(fromId: string, toId: string, targetType: TweenTargetType): void {
        if (fromId === toId) return;
        const fromKey = TweenManagerImpl.restingKey(fromId, targetType), toKey = TweenManagerImpl.restingKey(toId, targetType);
        const replaced = this.takeOut(t => t.targetId === toId && t.targetType === targetType);
        for (const tween of this.tweens.values()) if (tween.targetId === fromId && tween.targetType === targetType) tween.targetId = toId;
        const resting = this.restingValues.get(fromKey);
        if (resting) this.restingValues.set(toKey, resting); else this.restingValues.delete(toKey);
        this.restingValues.delete(fromKey);
        this.movementRevisions.set(toKey, this.movementRevisions.get(fromKey) ?? 0);
        if (this.tweens.size === 0) this.stop();
        for (const tween of replaced) tween.onComplete?.();
    }

    cancelAll(): void {
        this.pausedAt = null;
        this.tweens.clear();
        this.restingValues.clear();
        this.stop();
    }

    getCurrentValues(targetId: string, targetType: TweenTargetType): TweenableProperties | null {
        for (const tween of this.tweens.values()) {
            if (tween.targetId === targetId && tween.targetType === targetType && !tween.finished) {
                return tween.current;
            }
        }
        return this.restingValues.get(TweenManagerImpl.restingKey(targetId, targetType)) ?? null;
    }

    getRestingValues(targetId: string, targetType: TweenTargetType): TweenableProperties | null {
        return this.restingValues.get(TweenManagerImpl.restingKey(targetId, targetType)) ?? null;
    }

    hasTween(targetId: string, targetType?: TweenTargetType): boolean {
        for (const tween of this.tweens.values()) {
            if (tween.targetId === targetId && (!targetType || tween.targetType === targetType) && !tween.finished) {
                return true;
            }
        }
        return false;
    }

    isMoving(targetId: string, targetType: TweenTargetType): boolean {
        for (const tween of this.tweens.values()) if (tween.targetId === targetId && tween.targetType === targetType && !tween.finished && tween.moves !== false) return true;
        return false;
    }

    subscribe(callback: TweenUpdateCallback): () => void {
        this.listeners.add(callback);
        return () => this.listeners.delete(callback);
    }

    get activeCount(): number {
        return this.tweens.size;
    }

    private ensureRunning(): void {
        if (this.rafId !== null) return;
        this.lastFrameTime = performance.now();
        this.tick();
    }

    private stop(): void {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    private tick = (): void => {
        this.rafId = requestAnimationFrame(this.tick);
        const now = performance.now();
        if (this.pausedAt !== null) return;
        this.lastFrameTime = now;

        let hasChanges = false;
        const completed: ActiveTween[] = [];

        for (const [id, tween] of this.tweens) {
            if (tween.restoredWaiting) continue;
            const elapsed = now - tween.startTime;
            const rawProgress = Math.min(elapsed / tween.duration, 1);
            const easedProgress = applyEasing(rawProgress, tween.easing);

            const newCurrent: TweenableProperties = {};

            for (const key of Object.keys(tween.to) as (keyof TweenableProperties)[]) {
                const fromVal = tween.from[key];
                const toVal = tween.to[key];

                if (fromVal === undefined || toVal === undefined) continue;

                if (typeof fromVal === 'number' && typeof toVal === 'number') {
                    (newCurrent as any)[key] = lerp(fromVal, toVal, easedProgress);
                } else if (typeof fromVal === 'string' && typeof toVal === 'string') {
                    (newCurrent as any)[key] = lerpColor(fromVal, toVal, easedProgress);
                }
            }

            tween.current = newCurrent;
            hasChanges = true;

            if (rawProgress >= 1) {
                tween.finished = true;
                this.restingValues.set(
                    TweenManagerImpl.restingKey(tween.targetId, tween.targetType),
                    { ...tween.to }
                );
                completed.push(tween);
                this.tweens.delete(id);
            }
        }

        if (hasChanges) {
            this.notifyListeners();
        }

        for (const tween of completed) {
            tween.onComplete?.();
        }

        if (this.tweens.size === 0) {
            this.stop();
        }
    };

    private notifyListeners(): void {
        for (const listener of this.listeners) {
            listener(this.tweens);
        }
    }
}

export const TweenManager = new TweenManagerImpl();
