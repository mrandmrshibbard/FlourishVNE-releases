import React from 'react';
import { VNHiddenObjectStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { withAlpha } from './colors';

export const FindList: React.FC<{
    ctx: MiniGameRenderCtx; spots: VNHiddenObjectStage['hotspots']; found: Set<string>; names?: boolean;
    right: number; foundColor?: string; background: string; color: string;
}> = ({ ctx, spots, found, names = true, right, foundColor, background, color }) => (
    <div data-find-list style={{ position: 'absolute', top: 8, left: 10, right, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', pointerEvents: 'none' }}>
        <span aria-hidden style={{ fontSize: 16 }}>🔍</span>
        {spots.map((h, i) => {
            const done = found.has(h.id), label = (names && h.name?.trim()) || String(i + 1);
            const picture = h.listImageId ? ctx.assetResolver(h.listImageId, 'image') : null;
            return (
                <span key={h.id} data-find={done ? 'found' : 'open'} style={{ padding: '2px 10px', borderRadius: 999, background: done ? withAlpha(foundColor || '#10b981', 0.35) : background, color, opacity: done ? 0.7 : 1, fontSize: 14, fontWeight: 600, textDecoration: done ? 'line-through' : 'none' }}>
                    {picture ? <img src={picture} alt={label} draggable={false} style={{ height: 22, verticalAlign: 'middle' }} /> : label}
                </span>
            );
        })}
    </div>
);

export default FindList;
