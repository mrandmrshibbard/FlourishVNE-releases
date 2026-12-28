import React from 'react';

const CanvasEdgeFrame: React.FC<{ zIndex?: number }> = ({ zIndex = 8000 }) => (
    <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{
            zIndex,
            boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.6), inset 0 0 0 2px rgba(255,255,255,0.38)',
            borderRadius: 'inherit',
        }}
    />
);

export default CanvasEdgeFrame;
