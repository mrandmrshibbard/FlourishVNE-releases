import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { ShrinkStats, ShrinkTally } from '../../utils/buildShrink';
import { formatBytes } from '../../utils/projectAssetSize';
import { isPixelArt } from '../pixel-art/pixelArt';

const box: React.CSSProperties = { margin: '12px 0', padding: '12px 16px', borderRadius: '8px', background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(100,116,139,0.3)', textAlign: 'left', color: '#e2e8f0' };
const field: React.CSSProperties = { background: 'rgba(15,23,42,0.8)', color: '#e2e8f0', border: '1px solid rgba(100,116,139,0.4)', borderRadius: '6px', padding: '4px 8px', fontSize: '12px', marginTop: '6px' };
const hint: React.CSSProperties = { display: 'block', fontSize: '11px', opacity: 0.7, marginTop: '2px' };
const tick: React.CSSProperties = { display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontSize: '13px', marginTop: '8px' };

type Options = NonNullable<VNProject['buildOptions']>;

export function ShrinkBuildFields({ project, buildType, onChange }: {
    project: VNProject; buildType: 'web' | 'desktop' | 'android'; onChange: (patch: Partial<Options>) => void;
}) {
    const { t } = useTranslation('gameBuilder');
    const audio = project.buildOptions?.shrinkAudio, images = project.buildOptions?.shrinkImages;
    const pixelArt = isPixelArt(project);
    return <div style={box} data-testid="shrink-build">
        <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{t('shrink.title', 'Make the game smaller')}</div>
        <span style={hint}>{t('shrink.intro', 'Only the built game changes. Your project stays as it is.')}</span>
        <label style={tick}>
            <input type="checkbox" checked={!!audio} onChange={e => onChange({ shrinkAudio: e.target.checked ? 'best' : undefined })} style={{ marginTop: '2px', accentColor: '#8b5cf6' }} data-testid="shrink-audio" />
            <span>
                <span style={{ fontWeight: 'bold' }}>{t('shrink.audio', 'Make music and sounds smaller')}</span>
                <span style={hint}>{t('shrink.audioHint', 'Saves them in a smaller format. Each sound keeps its exact length. They can lose a little quality, so listen to your game after building.')}</span>
                {buildType === 'web' && <span style={hint}>{t('shrink.audioWeb', 'Web games use a format every browser can play, so they shrink less.')}</span>}
            </span>
        </label>
        {audio && <div style={{ marginLeft: '24px' }}>
            <select aria-label={t('shrink.audioLevel', 'How small')} style={field} value={audio} onChange={e => onChange({ shrinkAudio: e.target.value as Options['shrinkAudio'] })} data-testid="shrink-audio-level">
                <option value="best">{t('shrink.audioBest', 'Best sound (a bit smaller)')}</option>
                <option value="smallest">{t('shrink.audioSmallest', 'Smallest (still good sound)')}</option>
            </select>
        </div>}
        <label style={tick}>
            <input type="checkbox" checked={!!images} onChange={e => onChange({ shrinkImages: e.target.checked ? 'lossless' : undefined })} style={{ marginTop: '2px', accentColor: '#8b5cf6' }} data-testid="shrink-images" />
            <span>
                <span style={{ fontWeight: 'bold' }}>{t('shrink.images', 'Make pictures smaller')}</span>
                <span style={hint}>{t('shrink.imagesHint', 'Saves still PNG pictures as WebP. Animated pictures stay as they are.')}</span>
            </span>
        </label>
        {images && <div style={{ marginLeft: '24px' }}>
            <select aria-label={t('shrink.imagesLevel', 'Picture quality')} style={field} value={pixelArt ? 'lossless' : images} onChange={e => onChange({ shrinkImages: e.target.value as Options['shrinkImages'] })} data-testid="shrink-images-level">
                <option value="lossless">{t('shrink.imagesLossless', 'No quality loss')}</option>
                <option value="smallest" disabled={pixelArt}>{t('shrink.imagesSmallest', 'Smallest (tiny quality loss)')}</option>
            </select>
            {pixelArt && <span style={hint} data-testid="shrink-pixel-art">{t('shrink.imagesPixelArt', 'This is a pixel art game, so pictures keep every pixel.')}</span>}
        </div>}
        {(audio || images) && <span style={{ ...hint, marginTop: '8px' }}>{t('shrink.slowFirst', 'The first build takes longer. Later builds reuse the work.')}</span>}
    </div>;
}

export function ShrinkResult({ stats }: { stats: ShrinkStats }) {
    const { t } = useTranslation('gameBuilder');
    const row = (label: string, s: ShrinkTally) => s.files > 0 && <div style={{ fontSize: '13px', margin: '2px 0' }}>
        <strong>{label}</strong> {s.converted ? t('shrink.resultRow', '{{before}} → {{after}}', { before: formatBytes(s.before), after: formatBytes(s.after) }) : t('shrink.resultNone', 'already small, kept as they were')}
    </div>;
    if (!stats.audio.files && !stats.images.files) return null;
    return <div style={{ ...box, textAlign: 'center' }} data-testid="shrink-result">
        <div style={{ fontWeight: 'bold', fontSize: '13px', marginBottom: '4px' }}>{t('shrink.resultTitle', 'Made smaller')}</div>
        {row(t('shrink.resultAudio', 'Music and sounds:'), stats.audio)}
        {row(t('shrink.resultImages', 'Pictures:'), stats.images)}
    </div>;
}
