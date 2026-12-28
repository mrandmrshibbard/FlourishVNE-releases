import React from 'react';
import type { CharacterClickArea, CharacterShowContent } from './contracts';
import { characterAreaBox } from './geometry';
export function CharacterAreaOutline({ area, contentBox }: { area?: CharacterClickArea; contentBox?: CharacterShowContent['contentBox'] }) {
    const box = characterAreaBox(area, contentBox);
    return <div data-character-click-outline style={{ position: 'absolute', left: box.x + '%', top: box.y + '%', width: box.width + '%', height: box.height + '%', pointerEvents: 'none', zIndex: 100 }}>
        {box.shape === 'poly' ? <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%"><polygon
            points={box.points.join(' ')} fill="#2dd4bf25" stroke="#5eead4" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
            : <div style={{ width: '100%', height: '100%', border: '2px solid #5eead4', background: '#2dd4bf25', borderRadius: box.shape === 'circle' ? '50%' : 0, boxSizing: 'border-box' }} />}
    </div>;
}
