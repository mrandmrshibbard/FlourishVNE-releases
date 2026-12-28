import React from 'react';
import { useTranslation } from 'react-i18next';
import { isPixelArt } from './pixelArt';

export function PixelArtSetting({ project, onChange }: { project: { pixelArt?: boolean }; onChange: (pixelArt: boolean | undefined) => void }) {
    const { t } = useTranslation('settings');
    const { t: tb } = useTranslation('gameBuilder');
    const on = isPixelArt(project);
    return (
        <div className="pt-4 border-t border-[var(--border-subtle)]" data-testid="pixel-art-setting">
            <h4 className="text-lg font-semibold text-white mb-4">{t('general.pixelArtTitle', 'Pixel art')}</h4>
            <div className="flex items-center justify-between gap-4">
                <div>
                    <label id="pixel-art-label" className="text-sm font-medium text-[var(--text-primary)]">{t('general.pixelArt', 'This is a pixel art game')}</label>
                    <p className="text-xs text-[var(--text-secondary)]">{t('general.pixelArtDesc', 'Pictures keep their hard edges when the game is made bigger or smaller, instead of being smoothed. Leave it off for painted or drawn art.')}</p>
                </div>
                <button type="button" role="switch" aria-checked={on} aria-labelledby="pixel-art-label" data-testid="pixel-art-switch"
                    onClick={() => onChange(on ? undefined : true)}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${on ? 'bg-sky-500' : 'bg-[var(--bg-tertiary)]'}`}>
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${on ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
            </div>
            {on && <p className="text-xs text-[var(--text-secondary)] mt-2" data-testid="pixel-art-on-note">{t('general.pixelArtOnNote', 'It shows here in the editor too. Built games keep every pixel: “{{shrink}}” saves pictures with no quality loss.', { shrink: tb('shrink.title', 'Make the game smaller') })}</p>}
        </div>
    );
}
