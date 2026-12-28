import React, { useState, useRef, useCallback, useEffect } from 'react';
import { releaseFieldFocus } from '../../utils/editorShortcuts';
import { useTranslation } from 'react-i18next';
import { snapRect, insetRect, SnapRect, SnapGuide } from '../../utils/canvasSnap';

function snapToGrid(value: number, gridSize: number, shiftHeld: boolean): number {
    if (!shiftHeld) return value;
    return Math.round(value / gridSize) * gridSize;
}

export interface ResizableDraggableProps {
    x: number; y: number; width: number; height: number;
    anchorX: number; anchorY: number;
    parentSize: { width: number; height: number };
    isSelected: boolean;
    onSelect: (e: React.MouseEvent) => void;
    onUpdate: (updates: { x: number; y: number; width: number; height: number }) => void;
    children: React.ReactNode;
    snapGrid?: number;
    showSnapGuides?: boolean;
    label?: string;
    locked?: boolean;
    allowChildInteraction?: boolean;
    onContextMenu?: (e: React.MouseEvent) => void;
    zIndex?: number;
    siblings?: SnapRect[];
    snapEnabled?: boolean;
    onGuides?: (guides: SnapGuide[]) => void;
    contentBox?: { left: number; top: number; right: number; bottom: number };
    overlay?: React.ReactNode;
    contentTransform?: string;
    rotationDeg?: number;
    onPlainClick?: () => void;
    onDragDelta?: (delta: { dx: number; dy: number } | null) => void;
    followDrag?: boolean;
}

const ResizableDraggable: React.FC<ResizableDraggableProps> = ({
    x, y, width, height, anchorX, anchorY, parentSize, isSelected, onSelect, onUpdate, children,
    snapGrid = 1, showSnapGuides, label, locked, allowChildInteraction, onContextMenu, zIndex,
    siblings, snapEnabled = true, onGuides, contentBox, overlay, contentTransform, rotationDeg,
    onPlainClick, onDragDelta, followDrag,
}) => {
    const { t } = useTranslation('ui');
    const ref = useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState<string | null>(null);
    const [shiftHeld, setShiftHeld] = useState(false);
    const startPos = useRef({ x: 0, y: 0, width: 0, height: 0, mouseX: 0, mouseY: 0 });
    const modifierPress = useRef(false);
    const [liveRect, setLiveRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
    const liveRectRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);

    useEffect(() => {
        if (!isDragging && !isResizing) return;
        const onKey = (e: KeyboardEvent) => setShiftHeld(e.shiftKey);
        window.addEventListener('keydown', onKey);
        window.addEventListener('keyup', onKey);
        return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); };
    }, [isDragging, isResizing]);

    const handleMouseDown = useCallback((e: React.MouseEvent, action: 'drag' | string) => {
        if (locked) return;
        e.preventDefault();
        e.stopPropagation();
        releaseFieldFocus();
        onSelect(e);
        modifierPress.current = e.ctrlKey || e.metaKey;
        setShiftHeld(e.shiftKey);
        
        startPos.current = {
            x, y, width, height,
            mouseX: e.clientX,
            mouseY: e.clientY,
        };

        if (action === 'drag') {
            setIsDragging(true);
        } else {
            setIsResizing(action);
        }
    }, [x, y, width, height, onSelect, locked]);

    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (!isDragging && !isResizing) return;
        if (!parentSize.width || !parentSize.height) return;
        
        const isSnapping = e.shiftKey;
        const grid = snapGrid;
        let dx = (e.clientX - startPos.current.mouseX) / parentSize.width * 100;
        let dy = (e.clientY - startPos.current.mouseY) / parentSize.height * 100;
        if (isResizing && rotationDeg) {
            const rad = (-rotationDeg * Math.PI) / 180;
            const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
            const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
            dx = rx; dy = ry;
        }
        
        let newX = startPos.current.x;
        let newY = startPos.current.y;
        let newWidth = startPos.current.width;
        let newHeight = startPos.current.height;

        if (isDragging) {
            newX = startPos.current.x + dx;
            newY = startPos.current.y + dy;
            newX = snapToGrid(newX, grid, isSnapping);
            newY = snapToGrid(newY, grid, isSnapping);
        }

        if (isResizing) {
            if (isResizing.includes('r')) newWidth = startPos.current.width + dx;
            if (isResizing.includes('l')) { newWidth = startPos.current.width - dx; newX = startPos.current.x + dx; }
            if (isResizing.includes('b')) newHeight = startPos.current.height + dy;
            if (isResizing.includes('t')) { newHeight = startPos.current.height - dy; newY = startPos.current.y + dy; }
            newWidth = snapToGrid(newWidth, grid, isSnapping);
            newHeight = snapToGrid(newHeight, grid, isSnapping);
            if (isSnapping) {
                if (isResizing.includes('l')) newX = startPos.current.x + startPos.current.width - newWidth;
                if (isResizing.includes('t')) newY = startPos.current.y + startPos.current.height - newHeight;
            }
        }

        let next = { x: newX, y: newY, width: isResizing ? Math.max(0.01, newWidth) : startPos.current.width, height: isResizing ? Math.max(0.01, newHeight) : startPos.current.height };

        if (!isSnapping && snapEnabled && !e.altKey) {
            const aX = Number.isFinite(anchorX) ? anchorX : 0;
            const aY = Number.isFinite(anchorY) ? anchorY : 0;
            const vx = next.x - aX * next.width;
            const vy = next.y - aY * next.height;
            if (isDragging && contentBox) {
                const full = { x: vx, y: vy, width: next.width, height: next.height };
                const content = insetRect(full, contentBox);
                const res = snapRect(content, siblings || [], { mode: 'move' });
                next = { ...next, x: next.x + (res.rect.x - content.x), y: next.y + (res.rect.y - content.y) };
                onGuides?.(res.guides);
            } else {
                const res = snapRect(
                    { x: vx, y: vy, width: next.width, height: next.height },
                    siblings || [],
                    { mode: isDragging ? 'move' : 'resize', activeEdges: typeof isResizing === 'string' ? isResizing : '' },
                );
                next = {
                    x: res.rect.x + aX * res.rect.width,
                    y: res.rect.y + aY * res.rect.height,
                    width: res.rect.width,
                    height: res.rect.height,
                };
                onGuides?.(res.guides);
            }
        } else {
            onGuides?.([]);
        }

        liveRectRef.current = next;
        setLiveRect(next);
        if (isDragging) onDragDelta?.({ dx: next.x - startPos.current.x, dy: next.y - startPos.current.y });

    }, [isDragging, isResizing, parentSize, snapGrid, snapEnabled, siblings, anchorX, anchorY, onGuides, contentBox, onDragDelta]);

    const handleMouseUp = useCallback(() => {
        const wasDragging = isDragging;
        setIsDragging(false);
        setIsResizing(null);
        onGuides?.([]);
        const final = liveRectRef.current;
        liveRectRef.current = null;
        setLiveRect(null);
        if (final) onUpdate(final);
        else if (wasDragging && !modifierPress.current) onPlainClick?.();
        if (wasDragging) onDragDelta?.(null);
    }, [onUpdate, onGuides, isDragging, onPlainClick, onDragDelta]);

    useEffect(() => {
        if (isDragging || isResizing) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, isResizing, handleMouseMove, handleMouseUp]);

    const eff = liveRect ?? { x, y, width, height };
    const safeX = Number.isFinite(eff.x) ? eff.x : 0;
    const safeY = Number.isFinite(eff.y) ? eff.y : 0;
    const safeWidth = Number.isFinite(eff.width) && eff.width > 0 ? eff.width : 10;
    const safeHeight = Number.isFinite(eff.height) && eff.height > 0 ? eff.height : 10;
    const safeAnchorX = Number.isFinite(anchorX) ? anchorX : 0;
    const safeAnchorY = Number.isFinite(anchorY) ? anchorY : 0;

    const follow = followDrag && !isDragging && !isResizing;
    const style: React.CSSProperties = {
        position: 'absolute',
        left: follow ? `calc(${safeX}% + var(--vn-follow-dx, 0px))` : `${safeX}%`,
        top: follow ? `calc(${safeY}% + var(--vn-follow-dy, 0px))` : `${safeY}%`,
        width: `${safeWidth}%`, height: `${safeHeight}%`,
        transform: `translate(-${safeAnchorX * 100}%, -${safeAnchorY * 100}%)${rotationDeg ? ` rotate(${rotationDeg}deg)` : ''}`,
        cursor: locked ? 'default' : isDragging ? 'grabbing' : 'grab',
        zIndex,
    };

    const handleClasses = "absolute bg-sky-400 border border-slate-900 rounded-full";
    const resizeHandles = [
        { pos: 't', cursor: 'ns-resize', style: { top: -4, left: '50%', transform: 'translateX(-50%)', width: 8, height: 8, cursor: 'ns-resize' } },
        { pos: 'b', cursor: 'ns-resize', style: { bottom: -4, left: '50%', transform: 'translateX(-50%)', width: 8, height: 8, cursor: 'ns-resize' } },
        { pos: 'l', cursor: 'ew-resize', style: { left: -4, top: '50%', transform: 'translateY(-50%)', width: 8, height: 8, cursor: 'ew-resize' } },
        { pos: 'r', cursor: 'ew-resize', style: { right: -4, top: '50%', transform: 'translateY(-50%)', width: 8, height: 8, cursor: 'ew-resize' } },
        { pos: 'tl', cursor: 'nwse-resize', style: { top: -4, left: -4, width: 8, height: 8, cursor: 'nwse-resize' } },
        { pos: 'tr', cursor: 'nesw-resize', style: { top: -4, right: -4, width: 8, height: 8, cursor: 'nesw-resize' } },
        { pos: 'bl', cursor: 'nesw-resize', style: { bottom: -4, left: -4, width: 8, height: 8, cursor: 'nesw-resize' } },
        { pos: 'br', cursor: 'nwse-resize', style: { bottom: -4, right: -4, width: 8, height: 8, cursor: 'nwse-resize' } },
    ];

    const isInteracting = isDragging || !!isResizing;

    return (
        <div ref={ref} style={style} data-editor-canvas-control tabIndex={0} role="group"
            aria-label={label || t('f09.canvas.element', 'Canvas element')}
            title={t('f09.canvas.help', 'Press Enter to select. Arrow keys move; Alt + arrow keys resize; Shift makes larger steps. You can also enter measurements in Properties.')}
            onKeyDown={event => {
                if (event.target !== event.currentTarget || event.nativeEvent.isComposing) return;
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault(); event.stopPropagation(); onSelect(event as unknown as React.MouseEvent); return;
                }
                if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
                event.preventDefault(); event.stopPropagation();
                if (locked) return;
                onSelect(event as unknown as React.MouseEvent);
                const step = event.shiftKey ? 2 : 0.5;
                const dx = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
                const dy = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
                onUpdate(event.altKey
                    ? { x, y, width: Math.max(0.01, width + dx), height: Math.max(0.01, height + dy) }
                    : { x: x + dx, y: y + dy, width, height });
            }}
            onMouseDown={(e) => handleMouseDown(e, 'drag')} onContextMenu={onContextMenu}>
            <div className={`relative w-full h-full ${isSelected ? 'outline outline-2 outline-sky-400 outline-offset-2' : ''}`}>
                <div style={{ pointerEvents: allowChildInteraction ? 'auto' : 'none', width: '100%', height: '100%', ...(contentTransform ? { transform: contentTransform } : {}) }}>
                    {children}
                </div>
                {isSelected && isInteracting && (
                    <div className="absolute -top-6 left-0 text-[10px] text-sky-300 bg-slate-900/80 px-1.5 py-0.5 rounded whitespace-nowrap z-50 pointer-events-none">
                        {Math.round(eff.x * 10) / 10}%, {Math.round(eff.y * 10) / 10}% &mdash; {Math.round(eff.width * 10) / 10}% × {Math.round(eff.height * 10) / 10}%
                        {shiftHeld && <span className="ml-1 text-amber-300">[SNAP]</span>}
                    </div>
                )}
                {isSelected && !isInteracting && label && (
                    <div className="absolute -top-5 left-0 text-[10px] text-sky-300 bg-slate-900/80 px-1.5 py-0.5 rounded whitespace-nowrap z-50 pointer-events-none">
                        {label}
                    </div>
                )}
                {isSelected && !locked && (
                    <>
                        {resizeHandles.map(handle => (
                            <div
                                key={handle.pos}
                                className={handleClasses}
                                style={handle.style as React.CSSProperties}
                                onMouseDown={(e) => handleMouseDown(e, handle.pos)}
                            />
                        ))}
                    </>
                )}
                {overlay}
            </div>
        </div>
    );
};

export default ResizableDraggable;
