import React from 'react';
import { useTranslation } from 'react-i18next';

export function moveListEntry<T>(values: T[], index: number, direction: -1 | 1): T[] {
    const target = index + direction;
    if (index < 0 || index >= values.length || target < 0 || target >= values.length) return values;
    const next = values.slice();
    [next[index], next[target]] = [next[target], next[index]];
    return next;
}
export default function ActionOrderButtons<T>({ values, index, onChange }: { values: T[]; index: number; onChange: (values: T[]) => void }) {
    const { t } = useTranslation('ui');
    return <span className="inline-flex gap-1">
        {([-1, 1] as const).map(direction => <button key={direction} type="button"
            disabled={index + direction < 0 || index + direction >= values.length}
            aria-label={t(direction === -1 ? 'f10.moveUp' : 'f10.moveDown', direction === -1 ? 'Move action {{number}} earlier' : 'Move action {{number}} later', { number: index + 1 })}
            className="p-1 min-w-8 disabled:opacity-40" onClick={() => onChange(moveListEntry(values, index, direction))}>{direction === -1 ? '↑' : '↓'}</button>)}
    </span>;
}
