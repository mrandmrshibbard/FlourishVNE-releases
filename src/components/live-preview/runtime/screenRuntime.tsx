import React, { createContext, useContext, useState } from 'react';
import { ScreenRuntimeStore } from './saveRestoration';

export const ScreenRuntimeContext = createContext<{ store: ScreenRuntimeStore; id: string; active: boolean } | null>(null);

export function useScreenRuntimeState<T>(key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>] {
    const scope = useContext(ScreenRuntimeContext);
    const [value, setValue] = useState<T>(() => scope ? scope.store.read(scope.id, key, initial) : initial);
    const update: React.Dispatch<React.SetStateAction<T>> = next => {
        setValue(previous => {
            const result = typeof next === 'function' ? (next as (p: T) => T)(previous) : next;
            scope?.store.write(scope.id, key, result);
            return result;
        });
    };
    return [value, update];
}
