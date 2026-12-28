import React, { useRef } from 'react';
import type { PlayVideoAction } from '../../types/shared';
import { sceneOverlayZ, screenElementZ } from '../../features/screen/stacking';
import TrimmedVideo, { clipIsOver } from '../ui/TrimmedVideo';

export interface ActionMovieState extends Omit<PlayVideoAction, 'type' | 'videoId'> {
    token: number;
    url: string;
    trimStart?: number;
    trimEnd?: number;
    ownerScreenId?: string;
}

const ActionMovie: React.FC<{
    movie: ActionMovieState; onFinish: () => void; skipHint: string;
}> = ({ movie, onFinish, skipHint }) => {
    const finished = useRef(false);
    const finish = () => { if (!finished.current) { finished.current = true; onFinish(); } };
    const local = movie.placement === 'screen' || movie.placement === 'scene';
    const custom = movie.objectFit === 'custom';
    const zIndex = movie.placement === 'screen' ? screenElementZ(movie.layer)
        : movie.placement === 'scene' ? sceneOverlayZ(movie.layer) : 55;
    const rect = custom && local
        ? { left: `${movie.x ?? 0}%`, top: `${movie.y ?? 0}%`, width: `${movie.width ?? 100}%`, height: `${movie.height ?? 100}%` }
        : { top: 0, right: 0, bottom: 0, left: 0 };
    return <div data-vn-action-movie={movie.placement || 'overlay'} style={{ position: 'absolute', ...rect, zIndex, pointerEvents: 'auto', background: custom ? undefined : '#000' }}
        onClick={e => { e.stopPropagation(); if (!movie.blockInput || movie.loop) finish(); }}>
        <TrimmedVideo src={movie.url} autoPlay playsInline loop={movie.loop} trimStart={movie.trimStart} trimEnd={movie.trimEnd}
            ref={el => { if (el && el.paused && !clipIsOver(el, movie)) el.play().catch(() => { el.muted = true; el.play().catch(() => {}); }); }}
            style={{ ...(custom && !local ? { position: 'absolute', left: `${movie.x ?? 0}%`, top: `${movie.y ?? 0}%`, width: `${movie.width ?? 100}%`, height: `${movie.height ?? 100}%` } : { width: '100%', height: '100%' }), objectFit: custom ? 'contain' : movie.objectFit || 'contain', opacity: movie.opacity ?? 1 }}
            onSegmentEnd={() => { if (!movie.loop) finish(); }} onEnded={() => { if (!movie.loop) finish(); }}
            onError={finish}
            />
        {(!movie.blockInput || movie.loop) && <div className="absolute bottom-4 right-4 text-xs text-white opacity-50 pointer-events-none">{skipHint}</div>}
    </div>;
}

export default ActionMovie;
