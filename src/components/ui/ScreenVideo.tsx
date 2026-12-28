import React, { useEffect, useRef } from 'react';
import TrimmedVideo, { TrimmedVideoProps } from './TrimmedVideo';

const ScreenVideo: React.FC<TrimmedVideoProps & { src: string; hidden: boolean; label?: string }> = ({ src, hidden, label, children, ...rest }) => {
    const ref = useRef<HTMLVideoElement | null>(null);
    const timer = useRef<number | undefined>(undefined);
    const stop = () => { window.clearTimeout(timer.current); timer.current = undefined; };

    useEffect(() => {
        const video = ref.current;
        if (!video) return;
        if (hidden) { stop(); video.pause(); return; }
        if (!video.src || video.src === 'http://localhost:3000/' || video.src === window.location.href) video.src = src;
        const atEnd = video.ended || !rest.loop && rest.trimEnd != null && video.currentTime >= rest.trimEnd - 0.05;
        if (timer.current !== undefined || !video.paused || atEnd) return;
        const play = () => {
            timer.current = undefined;
            if (video.isConnected) video.play().catch(error => console.error('[Video Play Error]', label, error));
        };
        timer.current = window.setTimeout(() => { if (video.readyState >= 2) play(); else timer.current = window.setTimeout(play, 500); }, 100);
    });
    useEffect(() => {
        const video = ref.current;
        return () => { stop(); video?.pause(); };
    }, []);

    return <TrimmedVideo ref={ref} src={src} autoPlay={!hidden} {...rest}>{children}</TrimmedVideo>;
};
export default ScreenVideo;
