import React from 'react';
import type { ClipGroup } from '../../features/character/clipping';
import type { VNLayerBox } from '../../features/character/types';
import { layerBoxStyle } from '../../features/character/layout';

const maskStyle = (urls: string[], position: string): React.CSSProperties => {
    const image = urls.map(u => `url("${u.replace(/"/g, '%22')}")`).join(', ');
    return {
        WebkitMaskImage: image, maskImage: image,
        WebkitMaskSize: 'contain', maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
        WebkitMaskPosition: position, maskPosition: position,
    };
};

const undoBoxTransform = (b: VNLayerBox) =>
    [b.flipH ? 'scaleX(-1)' : '', b.rotation ? `rotate(${-b.rotation}deg)` : ''].filter(Boolean).join(' ');

export const ClipMask: React.FC<{
    groups: ClipGroup[] | null | undefined;
    zIndex?: number;
    maskPosition?: string;
    children: React.ReactNode;
}> = ({ groups, zIndex, maskPosition = 'center', children }) => {
    if (!groups) return <>{children}</>;
    return <>{groups.map((group, i) => {
        const box = group.box;
        const undo = box ? undoBoxTransform(box) : '';
        const content = box ? (
            <div style={{
                position: 'absolute',
                left: `${(-box.x / box.width) * 100}%`, top: `${(-box.y / box.height) * 100}%`,
                width: `${10000 / box.width}%`, height: `${10000 / box.height}%`,
                ...(undo ? { transform: undo, transformOrigin: `${box.x + box.width / 2}% ${box.y + box.height / 2}%` } : {}),
            }}>{children}</div>
        ) : children;
        return (
            <div key={i} data-clip-mask="" style={{ position: 'absolute', inset: 0, ...(zIndex !== undefined ? { zIndex } : {}) }}>
                <div style={{ position: 'absolute', ...(box ? layerBoxStyle(box) : { inset: 0 }), ...maskStyle(group.urls, maskPosition) }}>
                    {content}
                </div>
            </div>
        );
    })}</>;
};

export default ClipMask;
