import type { QueuedUIAction } from './closeScreenTarget';


type Queue = QueuedUIAction[] | null | undefined;

export const sameQueue = (a: Queue, b: Queue): boolean => a === b || !!a && !!b && a.length === b.length && a.every((item, i) => item === b[i]);

export const withoutDone = (queue: Queue, done: QueuedUIAction[]): QueuedUIAction[] | undefined => {
    if (!queue?.some(item => done.includes(item))) return queue ?? undefined;
    const left = queue.filter(item => !done.includes(item));
    return left.length ? left : undefined;
};
