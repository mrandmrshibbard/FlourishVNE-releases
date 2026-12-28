import React, { useRef, useEffect } from 'react';

export interface TrimmedVideoProps extends React.VideoHTMLAttributes<HTMLVideoElement> {
    src?: string;
    trimStart?: number | null;
    trimEnd?: number | null;
    onSegmentEnd?: () => void;
}

export const clipIsOver = (el: HTMLVideoElement, clip: { trimStart?: number | null; trimEnd?: number | null; loop?: boolean }) =>
    el.ended || (!clip.loop && clip.trimEnd != null && clip.trimEnd > (clip.trimStart ?? 0) && el.currentTime >= clip.trimEnd - 0.05);

const TrimmedVideo = React.forwardRef<HTMLVideoElement, TrimmedVideoProps>(
    ({ src, trimStart, trimEnd, loop, onSegmentEnd, children, ...rest }, externalRef) => {
        const innerRef = useRef<HTMLVideoElement | null>(null);
        const segmentEndRef = useRef(onSegmentEnd); segmentEndRef.current = onSegmentEnd;
        const setRefs = (el: HTMLVideoElement | null) => {
            innerRef.current = el;
            if (typeof externalRef === 'function') externalRef(el);
            else if (externalRef) (externalRef as React.MutableRefObject<HTMLVideoElement | null>).current = el;
        };

        const start = (trimStart != null && trimStart > 0) ? trimStart : 0;
        const end = (trimEnd != null && trimEnd > start) ? trimEnd : undefined;
        const trimmed = start > 0 || end != null;

        useEffect(() => {
            const el = innerRef.current;
            if (!el || !trimmed) return;
            const seekToStart = () => { try { el.currentTime = start; } catch {  } };
            const onMeta = () => seekToStart();
            let firedSegmentEnd = false;
            const onTime = () => {
                if (end != null && el.currentTime < end - 0.3) firedSegmentEnd = false;
                if (end != null && el.currentTime >= end) {
                    if (loop) { try { el.currentTime = start; const p = el.play(); if (p && p.catch) p.catch(() => {}); } catch {  } }
                    else { try { el.pause(); el.currentTime = end; } catch {  } if (!firedSegmentEnd) { firedSegmentEnd = true; segmentEndRef.current?.(); } }
                } else if (start > 0 && el.currentTime < start - 0.3) {
                    seekToStart();
                }
            };
            const onEnded = () => { if (loop) { seekToStart(); const p = el.play(); if (p && p.catch) p.catch(() => {}); } };
            if (el.readyState >= 1) seekToStart();
            el.addEventListener('loadedmetadata', onMeta);
            el.addEventListener('timeupdate', onTime);
            el.addEventListener('ended', onEnded);
            return () => {
                el.removeEventListener('loadedmetadata', onMeta);
                el.removeEventListener('timeupdate', onTime);
                el.removeEventListener('ended', onEnded);
            };
        }, [src, start, end, loop, trimmed]);

        const nativeLoop = trimmed ? false : loop;

        return <video ref={setRefs} src={src} loop={nativeLoop} {...rest}>{children}</video>;
    }
);

TrimmedVideo.displayName = 'TrimmedVideo';
export default TrimmedVideo;
