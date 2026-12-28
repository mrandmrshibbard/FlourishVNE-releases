import { useEffect, useState } from 'react';

export function useStoreRevision(store: { subscribe: (changed: () => void) => () => void; revision: () => number }): number {
    const [revision, setRevision] = useState(store.revision);
    useEffect(() => {
        const update = () => setRevision(store.revision());
        update();
        return store.subscribe(update);
    }, [store]);
    return revision;
}
