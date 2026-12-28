import React from 'react';
import type { VNFirstLetter } from '../features/ui/types';
import { cssFontFamily } from './styleUtils';


export const FIRST_LETTER_SCALE = 1.6;

export function splitFirstLetter(text: string | null | undefined): [string, string, string] | null {
    const m = /^(\s*)(\p{L}\p{M}*)([\s\S]*)$/u.exec(String(text ?? ''));
    return m ? [m[1], m[2], m[3]] : null;
}

export function withFirstLetter(text: string, firstLetter: VNFirstLetter | null | undefined, baseFamily?: string): React.ReactNode {
    if (!firstLetter?.family) return text;
    const parts = splitFirstLetter(text);
    if (!parts) return text;
    const [lead, letter, rest] = parts;
    const family = [cssFontFamily(firstLetter.family), cssFontFamily(baseFamily)].filter(Boolean).join(', ');
    return <>{lead}<span data-first-letter="" style={{
        fontFamily: family,
        fontSize: `${firstLetter.scale ?? FIRST_LETTER_SCALE}em`,
        lineHeight: 1,
        color: firstLetter.color || undefined,
        textTransform: 'uppercase',
        marginRight: '0.04em',
    }}>{letter}</span>{rest}</>;
}
