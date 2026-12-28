import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ThemeLook, ThemeFont } from '../../features/themes/types';
import { frameDropShadow, frameFillStyle, chromeEdgeOverride, isPictureEdge } from '../../utils/boxFrame';
import { buildImageBackgroundStyle } from '../in-game-ui/layout';
import { withOpacity } from '../../features/themes/palette';
import { withFirstLetter } from '../../utils/firstLetter';

export default function ThemePreview({ look, pictureUrl, fonts = [] }: {
    look: ThemeLook;
    pictureUrl: (id: string | undefined | null) => string | null;
    fonts?: ThemeFont[];
}) {
    const { t } = useTranslation('ui');
    const s = look.styles as Record<string, any>;
    const ui = look.inGame as Record<string, any>;
    const bg = look.background as any;
    const bgUrl = bg?.type === 'image' ? pictureUrl(bg.assetId) : null;
    const px = (n: number) => `calc(var(--font-scale,1) * ${n}px)`;
    const fontCss = (f: any, size: number): React.CSSProperties => ({
        fontFamily: f?.family, color: f?.color, fontSize: px(size), fontWeight: f?.weight === 'bold' ? 700 : 400,
        textShadow: f?.textShadow?.enabled ? `${f.textShadow.offsetX}px ${f.textShadow.offsetY}px ${f.textShadow.blur}px ${f.textShadow.color}` : undefined,
    });
    const button = (label: string, hover = false) => {
        const b = s.button || {};
        const img = pictureUrl((hover ? b.hoverImage : b.image)?.id) || pictureUrl(b.image?.id);
        return (
            <div style={{ position: 'relative', height: px(46), display: 'flex', alignItems: 'center', justifyContent: 'center', filter: frameDropShadow(b.frame, px) }}>
                {img
                    ? <img src={img} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill' }} />
                    : <div style={{ position: 'absolute', inset: 0, borderRadius: px(b.borderRadius ?? 4), backgroundColor: hover ? b.hoverBackgroundColor : b.backgroundColor, ...frameFillStyle(b.frame, { radius: false, scale: px }) }} />}
                <span style={{ position: 'relative', ...fontCss(b.font, 20), ...(hover && b.hoverTextColor ? { color: b.hoverTextColor } : {}) }}>{label}</span>
            </div>
        );
    };
    const sl = s.slider || {};
    const thumb = pictureUrl(sl.thumbImage?.id);
    const track = pictureUrl(sl.trackImage?.id);
    const tg = s.toggle || {};
    const tgOn = pictureUrl(tg.checkedImage?.id);
    const tgOff = pictureUrl(tg.uncheckedImage?.id);
    const panel = s.panel || {};
    const dlgImg = pictureUrl(ui.dialogueBoxImage?.id);
    const dlgStyle: React.CSSProperties = dlgImg ? buildImageBackgroundStyle(dlgImg, ui.dialogueBoxSizeMode ?? 'stretch', ui.dialogueBoxSlice) : {};
    const nameImg = pictureUrl(ui.nameboxImage?.id);
    const nameStyle: React.CSSProperties = nameImg ? buildImageBackgroundStyle(nameImg, ui.nameboxSizeMode ?? 'stretch', ui.nameboxSlice) : {};

    return (
        <div data-theme-preview className="relative w-full overflow-hidden rounded-md" style={{
            aspectRatio: '16 / 9', ['--font-scale' as any]: 0.5,
            backgroundColor: bg?.type === 'color' ? bg.value : '#000', backgroundImage: bgUrl ? `url(${bgUrl})` : undefined, backgroundSize: 'cover', backgroundPosition: 'center',
        }}>
            {fonts.length > 0 && <style>{fonts.map(f => `@font-face{font-family:'${f.family}';src:url(${f.dataUrl});}`).join('\n')}</style>}
            <div style={{
                position: 'absolute', left: '8%', top: '8%', width: '40%', height: '62%', padding: px(28), display: 'flex', flexDirection: 'column', gap: px(14),
                background: panel.background?.value, ...frameFillStyle(panel.frame, { fillColor: panel.background?.value, scale: px }), filter: frameDropShadow(panel.frame, px),
            }}>
                <div style={{ ...fontCss(s.heading?.font, 54), lineHeight: 1.1 }}>{withFirstLetter(t('themes.previewHeading', 'Settings'), s.heading?.firstLetter, s.heading?.font?.family)}</div>
                {button(t('themes.previewButton', 'Continue'))}
                {button(t('themes.previewHover', 'Hovered'), true)}
                <div style={{ display: 'flex', alignItems: 'center', gap: px(12) }}>
                    <span style={fontCss(s.label?.font, 18)}>{t('themes.previewMusic', 'Music')}</span>
                    <div style={{ position: 'relative', flex: 1, height: px(sl.trackHeight ?? 8), borderRadius: 99, background: track ? `url(${track}) center / 100% 100% no-repeat` : sl.trackColor }}>
                        {!track && <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '60%', borderRadius: 99, background: sl.fillColor }} />}
                        <div style={{ position: 'absolute', left: '60%', top: '50%', width: px(sl.thumbSize ?? 20), height: px(sl.thumbSize ?? 20), transform: 'translate(-50%, -50%)', borderRadius: thumb ? 0 : 99, background: thumb ? `url(${thumb}) center / contain no-repeat` : sl.thumbColor }} />
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: px(12) }}>
                    {tgOn ? <img src={tgOn} alt="" style={{ width: px(tg.size ?? 22), height: px(tg.size ?? 22) }} />
                        : <span style={{ width: px(20), height: px(20), borderRadius: 4, background: tg.checkboxColor, display: 'inline-block' }} />}
                    {tgOff && <img src={tgOff} alt="" style={{ width: px(tg.size ?? 22), height: px(tg.size ?? 22) }} />}
                    <span style={fontCss(tg.font, 18)}>{t('themes.previewToggle', 'Skip')}</span>
                </div>
            </div>
            <div style={{ position: 'absolute', left: '6%', right: '6%', bottom: '5%', height: '24%' }}>
                <div style={{
                    position: 'absolute', left: '3%', top: px(-30), padding: `${px(4)} ${px(16)}`, borderRadius: px(ui.nameboxBorderRadius ?? 6),
                    backgroundColor: withOpacityOr(ui.nameboxColor, ui.nameboxOpacity), ...nameStyle, ...chromeEdgeOverride(ui.nameboxFrame, px, undefined, isPictureEdge(nameStyle)), zIndex: 1,
                }}>
                    <span style={fontCss(ui.dialogueNameFont, 22)}>{t('themes.previewName', 'June')}</span>
                </div>
                <div style={{
                    position: 'absolute', inset: 0, padding: `${px(22)} ${px(28)}`, borderRadius: px(ui.dialogueBoxBorderRadius ?? 8),
                    backgroundColor: withOpacityOr(ui.dialogueBoxColor, ui.dialogueBoxOpacity),
                    ...dlgStyle,
                    ...chromeEdgeOverride(ui.dialogueBoxFrame, px, undefined, isPictureEdge(dlgStyle)),
                }}>
                    <span style={fontCss(ui.dialogueTextFont, 22)}>{t('themes.previewLine', 'The deadline is at dawn. Let’s see what this looks like.')}</span>
                </div>
            </div>
        </div>
    );
}

const withOpacityOr = (color: string | undefined, opacity: number | undefined) =>
    color && /^#[0-9a-f]{3,6}$/i.test(color) ? withOpacity(color, opacity ?? 100) : color;
