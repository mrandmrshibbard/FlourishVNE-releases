
export type TraceTarget =
    | { kind: 'screen-element'; screenId: string; elementId: string }
    | { kind: 'scene-command'; commandId: string };

type TraceCallback = (target: TraceTarget) => void;

const subscribers = new Set<TraceCallback>();

export function requestTrace(target: TraceTarget): void {
    subscribers.forEach(cb => {
        try { cb(target); } catch {  }
    });
}

export function subscribeTrace(cb: TraceCallback): () => void {
    subscribers.add(cb);
    return () => { subscribers.delete(cb); };
}
