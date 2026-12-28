import React, { createContext, useRef } from 'react';
export interface TextPlayback { elapsed: number; births: Map<number, { text: string; at: number }>; }
export const TextPlaybackContext = createContext<Map<string | number, TextPlayback> | null>(null);
export function TextEffectSession({ children }: { children: React.ReactNode; key?: string }) {
    const cache = useRef(new Map<string | number, TextPlayback>());
    return <TextPlaybackContext.Provider value={cache.current}>{children}</TextPlaybackContext.Provider>;
}
