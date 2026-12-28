import React from 'react';
import { useTranslation } from 'react-i18next';
import { CanvasZoom } from '../../hooks/useCanvasZoom';

const CanvasZoomControls: React.FC<{ zoom: CanvasZoom; className?: string; realPercent?: number }> = ({ zoom, className, realPercent }) => {
    const { t } = useTranslation('staging');
    return (
        <div className={`editor-canvas-panel absolute bottom-2 right-2 flex items-center gap-1 z-[8000] rounded-lg p-1 ${className || ''}`}>
            <button data-editor-canvas-button
                onClick={zoom.zoomOut}
                className="flex items-center justify-center rounded text-sm"
                title={t('staging:zoomOut', 'Zoom out (Ctrl+scroll)')}
            >−</button>
            <button data-editor-canvas-button
                onClick={zoom.reset}
                className="px-2 rounded tabular-nums"
                title={realPercent !== undefined ? t('staging:zoomRealTip', 'Shown at {{pct}}% of the real game size. Click to fit.', { pct: realPercent }) : t('staging:zoomReset', 'Back to fit')}
            >{realPercent === undefined ? `${zoom.percent}%` : zoom.zoom === 1 ? t('staging:zoomFit', 'Fit · {{pct}}%', { pct: realPercent }) : `${realPercent}%`}</button>
            <button data-editor-canvas-button
                onClick={zoom.zoomIn}
                className="flex items-center justify-center rounded text-sm"
                title={t('staging:zoomIn', 'Zoom in (Ctrl+scroll)')}
            >+</button>
        </div>
    );
};

export default CanvasZoomControls;
