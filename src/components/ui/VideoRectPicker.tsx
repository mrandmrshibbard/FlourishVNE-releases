import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { FormField } from './Form';
import { NumberField } from './NumberField';


const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, isNaN(v) ? lo : v));

export interface VideoRect { x: number; y: number; width: number; height: number }

export const VideoRectPicker: React.FC<{
    videoUrl: string | null;
    initial: VideoRect;
    onApply: (r: VideoRect) => void;
    onClose: () => void;
}> = ({ videoUrl, initial, onApply, onClose }) => {
    const { t } = useTranslation('ui');
    const [rect, setRect] = useState<VideoRect>({
        x: clamp(initial.x, 0, 99), y: clamp(initial.y, 0, 99),
        width: clamp(initial.width, 5, 100), height: clamp(initial.height, 5, 100),
    });
    const stageRef = useRef<HTMLDivElement | null>(null);
    const dragRef = useRef<null | { mode: 'move' | 'resize'; px: number; py: number; orig: VideoRect }>(null);

    const pct = (e: React.PointerEvent) => {
        const r = stageRef.current!.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
    };
    const startDrag = (mode: 'move' | 'resize') => (e: React.PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const p = pct(e);
        dragRef.current = { mode, px: p.x, py: p.y, orig: { ...rect } };
        stageRef.current?.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: React.PointerEvent) => {
        const d = dragRef.current;
        if (!d) return;
        const p = pct(e);
        const dx = p.x - d.px, dy = p.y - d.py;
        if (d.mode === 'move') {
            setRect(r => ({ ...r, x: clamp(d.orig.x + dx, 0, 100 - r.width), y: clamp(d.orig.y + dy, 0, 100 - r.height) }));
        } else {
            setRect(r => ({
                ...r,
                width: clamp(d.orig.width + dx, 5, 100 - r.x),
                height: clamp(d.orig.height + dy, 5, 100 - r.y),
            }));
        }
    };
    const endDrag = () => { dragRef.current = null; };

    return createPortal(
        <div className="fixed inset-0 z-[100000] bg-black/70 flex items-center justify-center p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl p-4 w-full max-w-2xl" onClick={e => e.stopPropagation()}>
                <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">{t('actionEditor.placeVideoTitle', 'Place the video')}</h3>
                <p className="text-xs text-[var(--text-secondary)] mb-2">{t('actionEditor.placeVideoHint', 'Drag the video to move it; drag the corner dot to resize. The numbers below follow along.')}</p>
                <div ref={stageRef} onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={endDrag}
                    className="relative w-full rounded-lg overflow-hidden select-none"
                    style={{ aspectRatio: '16 / 9', background: '#11141c', backgroundImage: 'linear-gradient(rgba(255,255,255,0.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.06) 1px,transparent 1px)', backgroundSize: '10% 10%', touchAction: 'none' }}>
                    <div
                        onPointerDown={startDrag('move')}
                        className="absolute cursor-move"
                        style={{ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.width}%`, height: `${rect.height}%`, outline: '1px solid rgba(167,139,250,0.9)', boxShadow: '0 0 0 9999px rgba(0,0,0,0.25)' }}>
                        {videoUrl ? (
                            <video src={videoUrl} muted autoPlay loop playsInline
                                className="pointer-events-none"
                                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-white/50 pointer-events-none">🎬</div>
                        )}
                        <div
                            onPointerDown={startDrag('resize')}
                            className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-[var(--accent-lavender,#a78bfa)] border border-black/60 cursor-nwse-resize" />
                    </div>
                </div>
                <div className="grid grid-cols-4 gap-2 mt-2">
                    <FormField label={t('actionEditor.videoX', 'X (%)')}><NumberField mode="required" value={Math.round(rect.x)} default={0} min={0} max={100} onChange={n => { if (n !== undefined) setRect(r => ({ ...r, x: clamp(n, 0, 100 - r.width) })); }} /></FormField>
                    <FormField label={t('actionEditor.videoY', 'Y (%)')}><NumberField mode="required" value={Math.round(rect.y)} default={0} min={0} max={100} onChange={n => { if (n !== undefined) setRect(r => ({ ...r, y: clamp(n, 0, 100 - r.height) })); }} /></FormField>
                    <FormField label={t('actionEditor.videoW', 'Width (%)')}><NumberField mode="required" value={Math.round(rect.width)} default={100} min={5} max={100} onChange={n => { if (n !== undefined) setRect(r => ({ ...r, width: clamp(n, 5, 100 - r.x) })); }} /></FormField>
                    <FormField label={t('actionEditor.videoH', 'Height (%)')}><NumberField mode="required" value={Math.round(rect.height)} default={100} min={5} max={100} onChange={n => { if (n !== undefined) setRect(r => ({ ...r, height: clamp(n, 5, 100 - r.y) })); }} /></FormField>
                </div>
                <div className="flex justify-end gap-2 mt-3">
                    <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-md text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)]">{t('common.cancel', 'Cancel')}</button>
                    <button type="button" onClick={() => onApply({ x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) })}
                        className="px-3 py-1.5 rounded-md text-xs bg-[var(--accent-purple)] text-white font-semibold">{t('common.apply', 'Apply')}</button>
                </div>
            </div>
        </div>, document.body);
};

export const VideoPlacementFields: React.FC<{
    a: { videoId?: string | null; objectFit?: string; x?: number; y?: number; width?: number; height?: number };
    set: (patch: any) => void;
    project: any;
}> = ({ a, set, project }) => {
    const { t } = useTranslation('ui');
    const [open, setOpen] = useState(false);
    const asset: any = a.videoId ? (project.videos?.[a.videoId] || project.backgrounds?.[a.videoId] || project.images?.[a.videoId]) : null;
    const url: string | null = asset?.videoUrl || asset?.imageUrl || null;
    const isCustom = a.objectFit === 'custom';
    return <>
        {isCustom && <div className="grid grid-cols-2 gap-1">
            <FormField label={t('actionEditor.videoX', 'X (%)')}><NumberField mode="optional" value={a.x} default={0} min={0} max={100} onChange={n => set({ x: n })} /></FormField>
            <FormField label={t('actionEditor.videoY', 'Y (%)')}><NumberField mode="optional" value={a.y} default={0} min={0} max={100} onChange={n => set({ y: n })} /></FormField>
            <FormField label={t('actionEditor.videoW', 'Width (%)')}><NumberField mode="optional" value={a.width} default={100} min={1} max={100} onChange={n => set({ width: n })} /></FormField>
            <FormField label={t('actionEditor.videoH', 'Height (%)')}><NumberField mode="optional" value={a.height} default={100} min={1} max={100} onChange={n => set({ height: n })} /></FormField>
        </div>}
        <button type="button" onClick={() => setOpen(true)}
            className="mt-1 px-2 py-1 rounded-md text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            🎯 {t('actionEditor.placeVideo', 'Place on canvas…')}
        </button>
        {isCustom && <p className="text-[10px] text-[var(--text-muted)]">{t('actionEditor.videoCustomHint', 'A placed video floats over the screen — no black backdrop.')}</p>}
        {open && (
            <VideoRectPicker
                videoUrl={url}
                initial={{ x: a.x ?? 0, y: a.y ?? 0, width: a.width ?? 100, height: a.height ?? 100 }}
                onApply={r => { set({ objectFit: 'custom', ...r }); setOpen(false); }}
                onClose={() => setOpen(false)}
            />
        )}
    </>;
};
