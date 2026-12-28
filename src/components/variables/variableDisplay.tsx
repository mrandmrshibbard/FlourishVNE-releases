import React from 'react';
import type { VNVariable, VNVariableScope } from '../../features/variables/types';
import type { VNProject } from '../../types/project';

export const KIND_LOOK: Record<VNVariable['type'], { glyph: string; colour: string }> = {
    number: { glyph: '#', colour: 'var(--accent-sky)' },
    boolean: { glyph: '✓', colour: 'var(--accent-mint)' },
    string: { glyph: 'Aa', colour: 'var(--accent-peach)' },
};

export const SCOPE_COLOUR: Record<VNVariableScope, string> = {
    local: 'var(--accent-mint)',
    global: 'var(--accent-sky)',
    persistent: 'var(--accent-yellow)',
};

export const KindBadge: React.FC<{ type: VNVariable['type']; size?: number; title?: string }> = ({ type, size = 26, title }) => {
    const look = KIND_LOOK[type] ?? KIND_LOOK.number;
    return (
        <span
            title={title}
            aria-hidden={title ? undefined : true}
            className="inline-grid place-items-center font-bold leading-none flex-shrink-0 select-none"
            style={{
                width: size, height: size, borderRadius: Math.round(size * 0.27), fontSize: Math.round(size * 0.46),
                color: look.colour, background: `color-mix(in srgb, ${look.colour} 18%, transparent)`,
            }}
        >
            {look.glyph}
        </span>
    );
};

export function startValueText(variable: VNVariable, project: VNProject, yes: string, no: string): string {
    if (variable.type === 'boolean') return variable.defaultValue ? yes : no;
    if (variable.type === 'number') return String(Number(variable.defaultValue ?? 0));
    const text = String(variable.defaultValue ?? '');
    if (!text) return '';
    const asset = (project.images?.[text] ?? project.backgrounds?.[text] ?? project.videos?.[text] ?? project.audio?.[text]) as { name?: string } | undefined;
    return asset?.name || text;
}
