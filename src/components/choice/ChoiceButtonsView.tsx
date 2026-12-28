import { usePromptCountdown } from '../live-preview/runtime/promptClock';
import React, { useState, useEffect, useRef } from 'react';
import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { ChoiceOption } from '../../features/scene/types';
import { interpolateVariables } from '../../utils/variableInterpolation';
import { fontSettingsToStyle, extractTextGradientStyle, withStoryTextSize } from '../../utils/styleUtils';
import { resolveVideoTrim } from '../../utils/videoTrim';
import TrimmedVideo from '../ui/TrimmedVideo';
import { scalePx, hexToRgba, buildImageBackgroundStyle, resolveChoiceChrome, resolveChoiceOptionImg, ChoiceChrome } from './choiceButtonStyle';
import { getImageContentInsets, ImageContentInsets } from '../../utils/imageInsets';
import { chromeEdgeOverride } from '../../utils/boxFrame';

function useImageContentInsets(url: string | null | undefined): ImageContentInsets | null | undefined {
    const [, bump] = useState(0);
    if (!url) return null;
    return getImageContentInsets(url, () => bump(n => n + 1));
}

export interface ChoiceButtonsViewProps {
    project: VNProject;
    projectUI: any;
    options: ChoiceOption[];
    variables?: Record<VNID, string | number | boolean>;
    layout?: 'vertical' | 'horizontal' | 'free';
    uiPalette?: Record<string, string> | null;
    interactive?: boolean;
    onSelect?: (choice: ChoiceOption) => void;
    timeLimit?: number;
    showTimer?: boolean;
    onTimeout?: () => boolean | void;
    suspended?: boolean;
    onlyId?: VNID;
    onMeasureStack?: (px: number, rows?: number) => void;
    suppressVideo?: boolean;
    videoNonce?: string | number;
    fillParent?: boolean;
}

const ChoiceButtonInner: React.FC<{
    project: VNProject;
    projectUI: any;
    chrome: ChoiceChrome;
    choice: ChoiceOption;
    fill: boolean;
    interactive: boolean;
    variables: Record<VNID, string | number | boolean>;
    uiPalette?: Record<string, string> | null;
    onSelect?: (choice: ChoiceOption) => void;
    suppressVideo?: boolean;
    videoNonce?: string | number;
    locked?: boolean;
}> = ({ project, projectUI, chrome, choice, fill, interactive, variables, uiPalette, onSelect, suppressVideo, videoNonce, locked }) => {
    const [hovered, setIsHovered] = useState(false);
    const isHovered = hovered && !locked;
    const interpolatedText = interpolateVariables(choice.text, variables, project);
    const optImg = resolveChoiceOptionImg(project, choice.image);
    const optHoverImg = resolveChoiceOptionImg(project, choice.hoverImage);
    const baseImg = optImg ?? chrome.choiceButtonUrl;
    const baseIsVideo = optImg ? choice.image?.type === 'video' : chrome.isChoiceButtonVideo;
    const baseTrimRef: any = optImg ? choice.image : projectUI.choiceButtonImage;
    const baseTrimAsset: any = baseTrimRef?.id ? ((project.videos as any)[baseTrimRef.id] || (project.images as any)[baseTrimRef.id] || (project.backgrounds as any)[baseTrimRef.id]) : undefined;
    const baseTrim = resolveVideoTrim(baseTrimRef, baseTrimAsset);
    const hoverImg = optHoverImg ?? chrome.choiceHoverUrl;
    const activeButtonUrl = (isHovered && hoverImg) ? hoverImg : baseImg;
    const optBg = choice.backgroundColor ? hexToRgba(choice.backgroundColor, chrome.choiceOpacity) : chrome.choiceBgColor;
    const optHoverBg = choice.hoverBackgroundColor ? hexToRgba(choice.hoverBackgroundColor, chrome.choiceOpacity) : chrome.choiceHoverBgColor;
    const optRadius = choice.borderRadius ?? chrome.choiceBorderRadius;
    const hasImg = !!(baseImg || chrome.choiceBorderUrl);
    const wantInsets = chrome.choiceSizeMode === 'stretch' && !!activeButtonUrl && !baseIsVideo;
    const artInsets = useImageContentInsets(wantInsets ? activeButtonUrl : null);
    return (
        <button
            {...(interactive ? {} : { type: 'button' as const, tabIndex: -1 })}
            disabled={locked || undefined}
            onClick={interactive && !locked ? () => onSelect?.(choice) : undefined}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            style={{
                margin: 0,
                border: 0,
                background: 'transparent',
                fontFamily: 'inherit',
                lineHeight: 1.6,
                position: 'relative',
                overflow: 'hidden',
                width: '100%',
                transition: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
                transform: isHovered ? 'scale(1.03)' : undefined,
                borderRadius: scalePx(optRadius),
                ...(fill ? { height: '100%' } : {}),
                ...(activeButtonUrl && !baseIsVideo
                    ? {
                        ...buildImageBackgroundStyle(activeButtonUrl, chrome.choiceSizeMode, chrome.choiceSlice),
                        backgroundColor: isHovered ? optHoverBg : optBg,
                      }
                    : !hasImg
                        ? {
                            backgroundColor: isHovered ? optHoverBg : optBg,
                            border: uiPalette?.choiceBorder ? `2px solid ${uiPalette.choiceBorder}` : '1px solid rgba(148,163,184,0.3)',
                            boxShadow: '0 2px 12px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.06)',
                            backdropFilter: 'blur(6px)',
                            WebkitBackdropFilter: 'blur(6px)',
                          }
                        : { backgroundColor: isHovered ? optHoverBg : 'transparent' }),
                ...chromeEdgeOverride(chrome.choiceFrame, scalePx, uiPalette?.choiceBorder, !!activeButtonUrl && !baseIsVideo && chrome.choiceSizeMode === 'nine-slice'),
                padding: `${scalePx(chrome.choicePadding)} ${scalePx(chrome.choicePadding * 2)}`,
                ...(!fill && chrome.choiceHeight ? { height: scalePx(chrome.choiceHeight) } : {}),
                ...withStoryTextSize(fontSettingsToStyle(projectUI.choiceTextFont)),
                ...(uiPalette?.choiceText ? { color: uiPalette.choiceText } : {}),
                ...(choice.fontSize ? withStoryTextSize({ fontSize: scalePx(choice.fontSize) }) : {}),
                ...(choice.textColor ? { color: choice.textColor } : {}),
                ...(isHovered && projectUI.choiceHoverTextColor && !choice.textColor && !uiPalette?.choiceText ? { color: projectUI.choiceHoverTextColor } : {}),
                textAlign: (projectUI.choiceTextFont?.align || 'center') as any,
                wordBreak: 'normal' as const,
                overflowWrap: 'break-word' as const,
                cursor: locked || (projectUI as any)?.cursors?.choices === 'arrow' ? 'var(--vn-cursor-normal, default)' : 'var(--vn-cursor-hand, pointer)',
                ...(locked ? { opacity: 0.45 } : {}),
            }}
        >
            {baseIsVideo && baseImg && !suppressVideo && (
                <TrimmedVideo key={videoNonce !== undefined ? `chv-${baseImg}-${videoNonce}` : undefined}
                    src={baseImg} autoPlay loop muted trimStart={baseTrim.start} trimEnd={baseTrim.end}
                    style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', zIndex: -10, pointerEvents: 'none', objectFit: 'fill', borderRadius: scalePx(optRadius) }} />
            )}
            <span style={{
                position: 'relative', zIndex: 10,
                ...(artInsets ? {
                    display: 'block',
                    marginLeft: `calc(${(artInsets.left * 100).toFixed(2)}% + ${scalePx(4 * chrome.choicePadding * artInsets.left)})`,
                    marginRight: `calc(${(artInsets.right * 100).toFixed(2)}% + ${scalePx(4 * chrome.choicePadding * artInsets.right)})`,
                } : {}),
                ...(extractTextGradientStyle(projectUI.choiceTextFont) || {}),
                ...(uiPalette?.choiceText && !choice.textColor ? { color: uiPalette.choiceText, background: 'none', WebkitTextFillColor: uiPalette.choiceText } : {}),
                ...(choice.textColor ? { color: choice.textColor } : {}),
            }}>{interpolatedText}</span>
        </button>
    );
};

export const SingleChoiceButton: React.FC<{
    project: VNProject;
    projectUI: any;
    option: ChoiceOption;
    fill?: boolean;
    variables?: Record<VNID, string | number | boolean>;
    uiPalette?: Record<string, string> | null;
}> = ({ project, projectUI, option, fill = true, variables = {}, uiPalette }) => {
    const chrome = resolveChoiceChrome(project, projectUI, uiPalette);
    return <ChoiceButtonInner project={project} projectUI={projectUI} chrome={chrome} choice={option}
        fill={fill} interactive={false} variables={variables} uiPalette={uiPalette} />;
};

export const ChoiceButtonsView: React.FC<ChoiceButtonsViewProps> = ({
    project, projectUI, options, variables = {}, layout, uiPalette,
    interactive = true, onSelect, timeLimit, showTimer, onTimeout, suspended, onlyId,
    onMeasureStack, suppressVideo, videoNonce, fillParent,
}) => {
    const chrome = resolveChoiceChrome(project, projectUI, uiPalette);

    const [legacyRemaining, setRemaining] = useState<number>(timeLimit ?? 0);
    const restoredRemaining = usePromptCountdown('choice', timeLimit ?? 0, interactive && !suspended, onTimeout);
    const suspendedRef = useRef(suspended); suspendedRef.current = suspended;
    const remaining = restoredRemaining ?? legacyRemaining;
    useEffect(() => {
        if (restoredRemaining !== undefined || !timeLimit || timeLimit <= 0) return;
        setRemaining(timeLimit);
        let last = performance.now(), elapsed = 0;
        let raf = 0;
        let fired = false;
        const tick = () => {
            const now = performance.now();
            if (!suspendedRef.current) elapsed += now - last;
            last = now;
            const left = Math.max(0, timeLimit - elapsed / 1000);
            setRemaining(left);
            if (left <= 0 && !fired) fired = onTimeout?.() !== false;
            if (fired) return;
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [timeLimit, options]);
    const showCountdown = !!(timeLimit && timeLimit > 0 && showTimer);
    const countdownFrac = timeLimit && timeLimit > 0 ? Math.max(0, Math.min(1, remaining / timeLimit)) : 0;
    const countdownOverlay = showCountdown ? (
        <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 40, pointerEvents: 'none' }}>
            <div style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: '3%', width: '40%', height: scalePx(8), background: 'rgba(0,0,0,0.45)', borderRadius: 999, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.4)' }}>
                <div style={{ height: '100%', width: `${countdownFrac * 100}%`, background: projectUI.choiceHoverColor || '#6B4C9A', transition: 'width 0.12s linear' }} />
            </div>
        </div>
    ) : null;

    const stackRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!onMeasureStack) return;
        const el = stackRef.current;
        if (!el) return;
        const measure = () => {
            if (layout === 'horizontal') {
                const children = (Array.from(el.children) as HTMLElement[]).filter(c => c.tagName !== 'STYLE');
                if (children.length) {
                    const top = Math.min(...children.map(c => c.offsetTop));
                    const bottom = Math.max(...children.map(c => c.offsetTop + c.offsetHeight));
                    onMeasureStack(bottom-top, new Set(children.map(c => c.offsetTop)).size);
                }
                return;
            }
            let sum = 0;
            Array.from(el.children).forEach(c => {
                const h = (c as HTMLElement).offsetHeight;
                const mb = parseFloat(getComputedStyle(c as HTMLElement).marginBottom) || 0;
                if ((c as HTMLElement).tagName !== 'STYLE') sum += h + mb;
            });
            if (sum > 0) onMeasureStack(sum);
        };
        measure();
        const ro = new ResizeObserver(measure);
        Array.from(el.children).forEach(c => { if ((c as HTMLElement).tagName !== 'STYLE') ro.observe(c as Element); });
        return () => ro.disconnect();
    });

    const choiceKeyframes = (
        <style>{`
            @keyframes vnChoiceOverlayIn { from { opacity: 0; } to { opacity: 1; } }
            @keyframes vnChoiceSlideIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        `}</style>
    );

    if (layout === 'free') {
        return (
            <>
            {countdownOverlay}
            <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 30, pointerEvents: 'none', animation: 'vnChoiceOverlayIn 0.3s ease-out' }}>
                {options.map((choice, index) => {
                    const g = (projectUI as any).choiceOptionRects?.[index];
                    const bx = choice.x ?? g?.x ?? (34 + index * 2);
                    const by = choice.y ?? g?.y ?? (40 + index * 12);
                    const bw = choice.width ?? g?.width ?? 25;
                    const bh = choice.height ?? g?.height ?? 9;
                    return (
                        <div key={index} style={{
                            position: 'absolute', left: `${bx}%`, top: `${by}%`, width: `${bw}%`, height: `${bh}%`, pointerEvents: 'auto',
                            animation: `vnChoiceSlideIn 0.35s ease-out ${index * 0.08}s both`,
                            ...(chrome.choiceBorderUrl ? { ...buildImageBackgroundStyle(chrome.choiceBorderUrl, chrome.choiceSizeMode, chrome.choiceSlice), padding: scalePx(chrome.choiceBorderPadding), borderRadius: scalePx(chrome.choiceBorderRadius) } : {}),
                        }}>
                            <ChoiceButtonInner project={project} projectUI={projectUI} chrome={chrome} choice={choice}
                                fill={true} interactive={interactive} variables={variables} uiPalette={uiPalette}
                                onSelect={onSelect} suppressVideo={suppressVideo} videoNonce={videoNonce} locked={!!onlyId && choice.id !== onlyId} />
                        </div>
                    );
                })}
                {choiceKeyframes}
            </div>
            </>
        );
    }

    const horizontal = layout === 'horizontal';
    return (
        <>
        {countdownOverlay}
        <div ref={stackRef}
             style={{
                 display: 'flex',
                 flexDirection: horizontal ? 'row' : 'column',
                 ...(horizontal ? { flexWrap: 'wrap' as const, gap: scalePx(12) } : {}),
                 alignItems: 'center',
                 justifyContent: 'center',
                 ...(fillParent
                     ? { width: '100%', height: '100%' }
                     : {
                         position: 'absolute' as const,
                         zIndex: 30,
                         left: `${chrome.rect.xPct}%`,
                         top: `${chrome.rect.yPct}%`,
                         width: `${chrome.rect.wPct}%`,
                         height: `${chrome.rect.hPct}%`,
                       }),
                 animation: 'vnChoiceOverlayIn 0.3s ease-out',
             }}>
            {options.map((choice, index) => (
                <div
                    key={index}
                    style={{
                        animation: `vnChoiceSlideIn 0.35s ease-out ${index * 0.08}s both`,
                        ...(projectUI.choiceButtonsFullSize ? { flexShrink: 0 } : {}),
                        ...(horizontal ? {} : { width: '100%', marginBottom: scalePx(12) }),
                        ...(chrome.choiceBorderUrl
                            ? { ...buildImageBackgroundStyle(chrome.choiceBorderUrl, chrome.choiceSizeMode, chrome.choiceSlice), padding: scalePx(chrome.choiceBorderPadding), borderRadius: scalePx(chrome.choiceBorderRadius) }
                            : {})
                    }}
                >
                    <ChoiceButtonInner project={project} projectUI={projectUI} chrome={chrome} choice={choice}
                        fill={false} interactive={interactive} variables={variables} uiPalette={uiPalette}
                        onSelect={onSelect} suppressVideo={suppressVideo} videoNonce={videoNonce} locked={!!onlyId && choice.id !== onlyId} />
                </div>
            ))}
            {choiceKeyframes}
        </div>
        </>
    );
};

export default ChoiceButtonsView;
