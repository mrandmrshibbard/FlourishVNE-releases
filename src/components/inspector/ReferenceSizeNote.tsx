import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';

export const OVERLAY_REFERENCE = { width: 1280, height: 720 } as const;

export default function ReferenceSizeNote() {
    const { t } = useTranslation('properties');
    const { project } = useProject();
    const w = project.gameResolution?.width || 1920;
    const h = project.gameResolution?.height || 1080;
    const shown = Math.round((100 * w) / OVERLAY_REFERENCE.width);
    return (
        <p data-reference-size-note className="text-[10px] text-[var(--text-muted)] mt-1">
            {shown === 100
                ? t('overlaySize.same', 'Sizes are in pixels on a 1280 × 720 screen, the same as your game.')
                : t('overlaySize.scaled', 'Sizes are measured on a 1280 × 720 screen, then scaled to your {{w}} × {{h}} game: 100 here shows as {{n}}.', { w, h, n: shown })}
        </p>
    );
}
