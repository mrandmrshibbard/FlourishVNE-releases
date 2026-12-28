
type OpenCallback = (elementId: string) => void;

const subscribers = new Set<OpenCallback>();

export function requestImageMapStudio(elementId: string): void {
    subscribers.forEach(cb => {
        try { cb(elementId); } catch {  }
    });
}

export function subscribeImageMapStudio(cb: OpenCallback): () => void {
    subscribers.add(cb);
    return () => { subscribers.delete(cb); };
}
