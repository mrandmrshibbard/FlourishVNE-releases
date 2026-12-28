import type React from 'react';

export const pressedByKey = (run: (e: React.KeyboardEvent) => void) => (e: React.KeyboardEvent) => {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) run(e);
};
