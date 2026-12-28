import { characterEffectLabel } from '../../features/dialogue-effects/groups';
import InputBoxContents from '../ui/InputBoxContents';
import React, { useRef, useEffect } from 'react';
import { CollapsibleSection } from '../ui/CollapsibleSection';
import { VNProject } from '../../types/project';
import { VNProjectUI, QuickMenuButtonKey, QuickMenuButtonConfig } from '../../features/ui/types';
import { PHONE_GLYPHS } from '../../features/ui/phoneIcons';
import { PhoneCallConversationEditor } from '../inspector/CommandGroupFields';
import ConversationStudio from '../ConversationStudio';
import { VNID } from '../../types';
import { useTranslation } from 'react-i18next';
import { extractTextGradientStyle } from '../../utils/styleUtils';
import ChoiceButtonsView from '../choice/ChoiceButtonsView';
import { GradientText } from '../ui/GradientText';
import ConditionsEditor from '../ui/ConditionsEditor';
import TrimmedVideo from '../ui/TrimmedVideo';
import { resolveFieldUrl } from '../../utils/assetStore';
import { characterThumbnail } from '../../features/character/thumbnail';
const picOf = (c: any): string | undefined => (c ? characterThumbnail(c)?.imageUrl : undefined) || undefined;
import { useTestPlayActive } from '../../utils/testPlayState';
import { resolveConfirmChrome, resolveInputChrome, makeProjectImageResolver, chromeBgMedia } from '../chrome/uiChromeStyle';
import { resolveQuickMenuPill, quickMenuLabel } from '../quickmenu/quickMenuChrome';
import { resolveHistoryChrome } from '../history/historyChrome';
import { chromeEdgeOverride } from '../../utils/boxFrame';
import { assetValues } from '../../utils/assetFolders';
import { resolveBoxShape, shapeRadius } from '../../features/ui/dialogueBubble';
import DialogueBubbleTail from '../ui/DialogueBubbleTail';
import { phoneInk } from '../live-preview/phone/phoneInk';
import { hexToRgba, fontToStyle, useVideoReloadNonce, buildImageBackgroundStyle, getQuickMenuVisibleButtons } from './layout';


export const DialogueBoxPreview: React.FC<{ ui: VNProjectUI; project: VNProject }> = ({ ui, project }) => {
    const { t } = useTranslation('ui');
    const vReload = useVideoReloadNonce();
    const testPlaying = useTestPlayActive();
    const bgColor = hexToRgba(ui.dialogueBoxColor ?? '#0f172a', ui.dialogueBoxOpacity ?? 90);
    const shape = resolveBoxShape(false, null, ui);
    const br = shapeRadius(shape, ui.dialogueBoxBorderRadius ?? 8);
    const tailSide: 'top' | 'bottom' = (ui.dialogueBoxY ?? 75) < 35 ? 'bottom' : 'top';
    const padding = ui.dialogueBoxPadding ?? 20;
    const textPadTop = ui.dialogueTextPaddingTop ?? 0;
    const textPadBot = ui.dialogueTextPaddingBottom ?? 0;
    const textPadLeft = ui.dialogueTextPaddingLeft ?? 0;
    const textPadRight = ui.dialogueTextPaddingRight ?? 0;
    const sizeMode = ui.dialogueBoxSizeMode ?? 'stretch';
    const slice = ui.dialogueBoxSlice ?? 30;

    const bgMedia = chromeBgMedia(ui.dialogueBoxImage, project);
    const bgUrl = bgMedia.imageUrl;
    const bgVideoUrl = bgMedia.videoUrl;

    const borderImgId = ui.dialogueBoxBorderImage?.id;
    const borderUrl = borderImgId
        ? ((project.images as any)[borderImgId]?.imageUrl || (project.backgrounds as any)[borderImgId]?.imageUrl)
        : null;
    const borderPadding = ui.dialogueBorderPadding ?? 12;

    const hasCustomImage = bgUrl || bgVideoUrl || borderUrl;

    return (
        <div className="w-full h-full relative" style={{
            ...(borderUrl
                ? { ...buildImageBackgroundStyle(borderUrl, sizeMode, slice), padding: `calc(var(--font-scale,1) * ${borderPadding}px)`, borderRadius: `calc(var(--font-scale,1) * ${br}px)` }
                : {}),
        }}>
            {shape !== 'box' && <DialogueBubbleTail shape={shape} color={bgColor} px={n => `calc(var(--font-scale,1) * ${n}px)`} zIndex={0}
                tail={{ side: tailSide, xPct: 30, yPct: tailSide === 'top' ? 0 : 100 }} />}
            <div className="w-full h-full relative" style={{
                borderRadius: `calc(var(--font-scale,1) * ${br}px)`,
                overflow: 'hidden',
                ...(hasCustomImage ? {} : {
                    backgroundColor: bgColor,
                    border: '1px solid rgba(148,163,184,0.25)',
                    boxShadow: '0 4px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.05)',
                    backdropFilter: `blur(${(ui as any).dialogueBoxBlur ?? 8}px)`,
                    WebkitBackdropFilter: `blur(${(ui as any).dialogueBoxBlur ?? 8}px)`,
                }),
                ...(bgUrl
                    ? { ...buildImageBackgroundStyle(bgUrl, sizeMode, slice), backgroundColor: bgColor,
                        ...(sizeMode !== 'nine-slice' ? { padding: `calc(var(--font-scale,1) * ${padding}px)` } : {}) }
                    : { padding: `calc(var(--font-scale,1) * ${padding}px)` }),
                ...chromeEdgeOverride(ui.dialogueBoxFrame, undefined, undefined, !!bgUrl && sizeMode === 'nine-slice'),
            }}>
                {!testPlaying && bgVideoUrl && <TrimmedVideo key={`dlg-${bgVideoUrl}-${vReload}`} ref={(el) => { if (el) el.play().catch(() => {}); }} src={bgVideoUrl} autoPlay loop muted playsInline trimStart={bgMedia.trimStart} trimEnd={bgMedia.trimEnd} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill', zIndex: 0 }} />}
                {!(ui as any).dialogueTextSeparate && (
                <div style={{
                    position: 'relative', zIndex: 1,
                    padding: sizeMode === 'nine-slice' && bgUrl ? `calc(var(--font-scale,1) * ${padding}px)` : undefined,
                    paddingTop: textPadTop ? `calc(var(--font-scale,1) * ${textPadTop}px)` : undefined,
                    paddingBottom: textPadBot ? `calc(var(--font-scale,1) * ${textPadBot}px)` : undefined,
                    paddingLeft: textPadLeft ? `calc(var(--font-scale,1) * ${textPadLeft}px)` : undefined,
                    paddingRight: textPadRight ? `calc(var(--font-scale,1) * ${textPadRight}px)` : undefined,
                }}>
                    <p style={{ ...fontToStyle(ui.dialogueTextFont), wordBreak: 'normal', whiteSpace: 'pre-line' }} className="leading-relaxed">
                        <GradientText style={extractTextGradientStyle(ui.dialogueTextFont)}>{t('inGameUi.sampleDialogue')}</GradientText>
                    </p>
                </div>
                )}
            </div>
        </div>
    );
};

export const DialogueTextPreview: React.FC<{ ui: VNProjectUI }> = ({ ui }) => {
    const { t } = useTranslation('ui');
    const textPadTop = ui.dialogueTextPaddingTop ?? 0;
    const textPadBot = ui.dialogueTextPaddingBottom ?? 0;
    const textPadLeft = ui.dialogueTextPaddingLeft ?? 0;
    const textPadRight = ui.dialogueTextPaddingRight ?? 0;
    return (
        <div className="w-full h-full" style={{ overflow: 'hidden' }}>
            <div style={{
                position: 'relative', zIndex: 1, height: '100%',
                paddingTop: textPadTop ? `calc(var(--font-scale,1) * ${textPadTop}px)` : undefined,
                paddingBottom: textPadBot ? `calc(var(--font-scale,1) * ${textPadBot}px)` : undefined,
                paddingLeft: textPadLeft ? `calc(var(--font-scale,1) * ${textPadLeft}px)` : undefined,
                paddingRight: textPadRight ? `calc(var(--font-scale,1) * ${textPadRight}px)` : undefined,
            }}>
                <p style={{ ...fontToStyle(ui.dialogueTextFont), wordBreak: 'normal', whiteSpace: 'pre-line' }} className="leading-relaxed">
                    <GradientText style={extractTextGradientStyle(ui.dialogueTextFont)}>{t('inGameUi.sampleDialogue')}</GradientText>
                </p>
            </div>
        </div>
    );
};

export const NameBoxPreview: React.FC<{ ui: VNProjectUI; project: VNProject; speakerName?: string }> = ({ ui, project, speakerName }) => {
    const { t } = useTranslation('ui');
    const bgColor = hexToRgba(ui.nameboxColor ?? '#0f172a', ui.nameboxOpacity ?? 92);
    const br = ui.nameboxBorderRadius ?? 6;
    const pad = ui.nameboxPadding ?? 8;
    const hPad = ui.nameboxHorizontalPadding ?? 14;

    const bgUrl = chromeBgMedia(ui.nameboxImage, project).imageUrl;
    const dlgMedia = chromeBgMedia(ui.dialogueBoxImage, project);
    const dialogueHasArt = !!(dlgMedia.imageUrl || dlgMedia.videoUrl || ui.dialogueBoxBorderImage?.id);

    const nameAlign = ui.dialogueNameFont?.align || 'left';
    const justifyMap = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;

    return (
        <div className="w-full h-full flex items-center" style={{
            justifyContent: justifyMap[nameAlign] || 'flex-start',
            borderRadius: `calc(var(--font-scale,1) * ${br}px)`,
            padding: `calc(var(--font-scale,1) * ${pad}px) calc(var(--font-scale,1) * ${hPad}px)`,
            ...(bgUrl
                ? buildImageBackgroundStyle(bgUrl, ui.nameboxSizeMode ?? 'stretch')
                : {
                    backgroundColor: bgColor,
                    ...(dialogueHasArt ? {} : {
                        border: '1px solid rgba(148,163,184,0.35)',
                        backdropFilter: `blur(${(ui as any).nameboxBlur ?? 6}px)`,
                        WebkitBackdropFilter: `blur(${(ui as any).nameboxBlur ?? 6}px)`,
                    }),
                }),
            ...chromeEdgeOverride(ui.nameboxFrame, undefined, undefined, !!bgUrl && ui.nameboxSizeMode === 'nine-slice'),
        }}>
            <span style={{ ...fontToStyle(ui.dialogueNameFont), lineHeight: 1.3 }}>
                <GradientText style={extractTextGradientStyle(ui.dialogueNameFont)}>{speakerName || t('inGameUi.characterName')}</GradientText>
            </span>
        </div>
    );
};

export const ChoiceButtonsPreview: React.FC<{ ui: VNProjectUI; project: VNProject; onMeasureStack?: (px: number, rows?:number) => void }> = ({ ui, project, onMeasureStack }) => {
    const { t } = useTranslation('ui');
    const vReload = useVideoReloadNonce();
    const testPlaying = useTestPlayActive();
    const sampleOptions = ['A', 'B', 'C'].map((label, i) => ({
        id: `sample-choice-${i}`,
        text: `${t('inGameUi.sampleChoice')} ${label}`,
        actions: [],
    })) as any[];
    return (
        <ChoiceButtonsView
            project={project}
            projectUI={ui}
            layout={ui.choiceLayout ?? 'vertical'}
            options={sampleOptions}
            interactive={false}
            suppressVideo={testPlaying}
            videoNonce={vReload}
            fillParent
            onMeasureStack={onMeasureStack}
        />
    );
};

export const InputBoxPreview: React.FC<{ ui: VNProjectUI; project: VNProject }> = ({ ui, project }) => {
    const { t } = useTranslation('ui');
    const vReload = useVideoReloadNonce();
    const testPlaying = useTestPlayActive();
    const c = resolveInputChrome(project, ui);

    return <div key={vReload} className="w-full h-full flex flex-col items-center justify-center"><InputBoxContents chrome={c} prompt={t('inGameUi.whatIsYourName')} placeholder={t('inGameUi.typeHere')} playMedia={!testPlaying} /></div>;
};

export function resolveQmArt(project: VNProject, asset?: { id: string } | null): string | null {
    if (!asset?.id) return null;
    const all = { ...(project.images || {}), ...(project.backgrounds || {}) } as Record<string, any>;
    return all[asset.id]?.imageUrl || all[asset.id]?.videoUrl || null;
}

export const QuickMenuPreview: React.FC<{ ui: VNProjectUI; project: VNProject }> = ({ ui, project }) => {
    const { t } = useTranslation('ui');
    const visibleButtons = getQuickMenuVisibleButtons(ui);
    const cfgs = ui.quickMenuButtons || {};

    const pill = (cfg: any, label: string, key: string) => {
        const art = resolveQmArt(project, cfg?.image as any);
        if (art) {
            return <img key={key} src={art} alt={label} draggable={false}
                style={{ height: '75%', width: 'auto', objectFit: 'contain', display: 'block' }} />;
        }
        return (
            <div key={key} style={{ ...resolveQuickMenuPill(ui, { cfg }), display: 'flex', alignItems: 'center' }}>
                {label}
            </div>
        );
    };

    return (
        <div className="w-full h-full flex items-center justify-center gap-[2%]">
            {visibleButtons.map(btn => pill(cfgs[btn.key], quickMenuLabel(cfgs[btn.key], t('inGameUi.qmLabels.'+btn.key)), btn.key))}
            {(ui.quickMenuCustomButtons || []).filter(c => c.show !== false).map(cb => pill(cb, cb.label, cb.id))}
        </div>
    );
};

export const QuickMenuButtonPreview: React.FC<{ ui: VNProjectUI; project: VNProject; label: string; btnKey?: QuickMenuButtonKey; cfg?: QuickMenuButtonConfig }> = ({ ui, project, btnKey, label, cfg: cfgProp }) => {
    const cfg = cfgProp ?? (btnKey ? (ui.quickMenuButtons || {})[btnKey] || {} : {});
    const art = resolveQmArt(project, cfg.image as any);
    if (art) {
        if (cfg.fitToContent) {
            return <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <img src={art} alt={label} draggable={false}
                    style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit: 'contain', display: 'block' }} />
            </div>;
        }
        return <img src={art} alt={label} draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />;
    }
    return (
        <div style={{
            width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            ...resolveQuickMenuPill(ui, { cfg }),
        }}>
            {quickMenuLabel(cfg, label)}
        </div>
    );
};

export type ConfirmVariant = 'quit' | 'newGame' | 'eraseSave';
export const CONFIRM_VARIANTS: ConfirmVariant[] = ['quit', 'newGame', 'eraseSave'];
export const CONFIRM_TEXT_DEFAULTS: Record<ConfirmVariant, { title: string; message: string; confirm: string; cancel: string }> = {
    quit: { title: 'Quit Game', message: 'Are you sure you want to quit?', confirm: 'Quit', cancel: 'Cancel' },
    newGame: { title: 'Start New Game', message: 'Any unsaved progress will be lost. Are you sure?', confirm: 'New Game', cancel: 'Cancel' },
    eraseSave: { title: 'Erase Save', message: 'Erase this save? This cannot be undone.', confirm: 'Erase', cancel: 'Cancel' },
};
export const confirmVariantLabel = (v: ConfirmVariant, t: any): string =>
    v === 'quit' ? t('inGameUi.quitConfirmation') : v === 'newGame' ? t('inGameUi.newGameConfirmation') : t('inGameUi.eraseSaveConfirmation', 'Erase Save');

export const PhonePreview: React.FC<{ ui: VNProjectUI; project: VNProject; hideFreeButtons?: boolean; view?: 'chat' | 'contacts'; onMeasureInner?: (r: {x:number;y:number;width:number;height:number}) => void }> = ({ ui, project, hideFreeButtons, view, onMeasureInner }) => {
    const { t } = useTranslation('ui');
    const shellRef = useRef<HTMLDivElement>(null);
    const innerRef = useRef<HTMLDivElement>(null);
    React.useLayoutEffect(() => {
        if (!onMeasureInner || !shellRef.current || !innerRef.current) return;
        const measure = () => {
            const shell = shellRef.current!.getBoundingClientRect(), inside = innerRef.current!.getBoundingClientRect();
            if (shell.width && shell.height) onMeasureInner({x: (inside.left-shell.left+1)/shell.width, y: (inside.top-shell.top+1)/shell.height, width:(inside.width-2)/shell.width, height:(inside.height-2)/shell.height});
        };
        const observer = new ResizeObserver(measure); observer.observe(shellRef.current); observer.observe(innerRef.current); measure();
        return () => observer.disconnect();
    }, [onMeasureInner]);
    const allAssets = { ...project.images, ...project.backgrounds } as Record<string, any>;
    const url = (a?: { id: string } | null) => a?.id ? resolveFieldUrl(project.id, allAssets[a.id]?.imageUrl) || null : null;
    const shellImg = url(ui.phoneShellImage as any);
    const wallpaperRef = view === 'chat' ? ui.phoneChatBackgroundImage || ui.phoneWallpaperImage : ui.phoneWallpaperImage;
    const wallpaperImg = url(wallpaperRef);
    const contactAvatarEm = ui.phoneContactAvatarSize ?? 2.4;
    const chatAvatarEm = ui.phoneChatAvatarSize ?? 2.2;
    const sample = (Object.values(project.characters) as any[])[0];
    const buttons = (ui.phoneButtons || []).filter(b => b.show !== false);
    const bezel = ui.phoneBezelWidth ?? 8;
    const casingRadius = ui.phoneBorderRadius ?? 28;
    const screenRadius = Math.max(casingRadius - bezel, 6);
    const showHome = ui.phoneShowHomeButton !== false;
    const chatFontPx = ui.phoneFont?.size ?? 12;
    const chatFontSize = `calc(var(--font-scale,1) * ${chatFontPx}px)`;
    const vidUrl = (a?: { id: string } | null) => a?.id ? resolveFieldUrl(project.id, project.videos?.[a.id]?.videoUrl || allAssets[a.id]?.videoUrl) || null : null;
    const wallpaperVid = wallpaperRef?.type === 'video' ? vidUrl(wallpaperRef) : null;
    const ink = phoneInk(ui, !!(wallpaperImg || wallpaperVid));
    const contactsRegion = ui.phoneContactsRegion;
    const contactRows = (ui.phoneContacts || []).length === 0
        ? <div style={{ opacity: 0.5, fontSize: 'calc(var(--font-scale,1) * 11px)', textAlign: 'center', marginTop: 8 }}>{t('hc.noContactsYet', 'No contacts yet')}</div>
        : (ui.phoneContacts || []).map(c => {
            const ch = (project.characters as any)[c.characterId];
            const av = url(c.avatar?.customImage as any) || picOf(ch);
            return (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 6px', borderRadius: 10, background: ui.phoneContactRowColor || ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)', color: ui.phoneContactTextColor || ui.phoneHistoryTextColor || ink.row(ui.phoneContactRowColor || ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)') }}>
                    {ui.phoneShowAvatars !== false && av && <img src={av} alt="" style={{ width: `${contactAvatarEm}em`, height: `${contactAvatarEm}em`, borderRadius: '9999px', objectFit: ui.phoneContactAvatarFit || 'cover', flexShrink: 0 }} />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: chatFontSize, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...(ui.phoneContactNameFont ? fontToStyle(ui.phoneContactNameFont) : {}) }}>{c.displayName || characterEffectLabel(ch) || 'Unknown'}</div>
                        {c.statusText && <div style={{ fontSize: 'calc(var(--font-scale,1) * 9px)', opacity: 0.7, ...(ui.phoneContactStatusFont ? fontToStyle(ui.phoneContactStatusFont) : {}) }}>{c.statusText}</div>}
                    </div>
                    <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                        {!c.hideCall && <span style={{ padding: '2px 6px', borderRadius: 9999, background: ui.phoneCallAcceptColor || '#22c55e', fontSize: 'calc(var(--font-scale,1) * 9px)' }}>📞</span>}
                        {!c.hideMessage && <span style={{ padding: '2px 6px', borderRadius: 9999, background: ui.phoneOutgoingBubbleColor || '#2f6bff', fontSize: 'calc(var(--font-scale,1) * 9px)' }}>💬</span>}
                    </div>
                </div>
            );
        });
    return (
        <div ref={shellRef} data-vn-phone="shell" style={{
            position: 'relative', width: '100%', height: '100%', pointerEvents: 'none',
            borderRadius: casingRadius, overflow: 'hidden', display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
            padding: bezel,
            background: shellImg ? `url(${shellImg}) center / 100% 100% no-repeat` : (ui.phoneShellColor || '#16181d'),
            opacity: (ui.phoneOpacity ?? 100) / 100, boxShadow: '0 8px 30px rgba(0,0,0,0.5)',
        }}>
        <div ref={innerRef} data-vn-phone="screen" style={{
            flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative',
            borderRadius: screenRadius, border: `1px solid ${ui.phoneScreenBorderColor || 'rgba(255,255,255,0.12)'}`,
            background: ui.phoneScreenColor || '#0b0d12', color: ink.text, ...(ui.phoneFont ? fontToStyle(ui.phoneFont) : {}),
            ...(wallpaperImg && !wallpaperVid ? { backgroundImage: `url(${wallpaperImg})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}),
            ...(wallpaperVid ? { isolation: 'isolate' } : {}),
        }}>
            {wallpaperVid && (
                <TrimmedVideo src={wallpaperVid} autoPlay loop muted playsInline key={wallpaperVid}
                    trimStart={wallpaperRef?.trimStart} trimEnd={wallpaperRef?.trimEnd}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', zIndex: -1, pointerEvents: 'none' }} />
            )}
            {ui.phoneShowStatusBar !== false && (() => {
                const sBars = Math.max(1, Math.min(8, ui.phoneSignalBars ?? 4));
                const sColor = ui.phoneSignalColor || ui.phoneStatusIconColor || ink.status;
                const bColor = ui.phoneBatteryColor || ui.phoneStatusIconColor || ink.status;
                return (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 14px', fontSize: '0.8em', flexShrink:0, color: ui.phoneStatusIconColor || ink.status, background: ui.phoneStatusBarColor || 'transparent' }}>
                    <span>{ui.phoneClockText || ''}</span>
                    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                        {ui.phoneShowSignal && (
                            <span style={{ display: 'inline-flex', alignItems: 'flex-end', gap: '0.1em', height: '0.85em' }}>
                                {Array.from({ length: sBars }).map((_, i) => <span key={i} style={{ width: '0.18em', height: `${30 + (i / (sBars - 1 || 1)) * 70}%`, borderRadius: 1, background: sColor }} />)}
                            </span>
                        )}
                        {ui.phoneShowBattery && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                                <span style={{ display: 'inline-block', width: '1.5em', height: '0.8em', border: `1px solid ${ui.phoneStatusIconColor || ink.status}`, borderRadius: 2, position: 'relative' }}>
                                    <span style={{ position: 'absolute', top: 1, bottom: 1, left: 1, right: '35%', background: bColor, borderRadius: 1 }} />
                                </span>
                                <span style={{ display: 'inline-block', width: 2, height: '0.45em', background: ui.phoneStatusIconColor || ink.status, borderRadius: '0 1px 1px 0' }} />
                            </span>
                        )}
                    </span>
                </div>
                );
            })()}
            {ui.phoneHeaderText && <div style={{ padding: '2px 16px 6px', ...(ui.phoneTitleFont ? fontToStyle(ui.phoneTitleFont) : {}) }}>{ui.phoneHeaderText}</div>}
            <div style={{ flex: 1, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 6, overflow: 'hidden' }}>
                {view === 'contacts' ? (
                    contactsRegion ? null : contactRows
                ) : ui.phoneButtonLayout === 'grid' ? (
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, ui.phoneHomeGridColumns ?? 3)}, 1fr)`, gap: '4%', padding: '4% 2%', alignContent: 'start' }}>
                        {buttons.map(b => { const ci = url(b.iconImage as any); const cols = Math.max(1, ui.phoneHomeGridColumns ?? 3); const iconPct = Math.max(6, Math.min(40, ui.phoneHomeIconSize ?? 18)); return (
                            <div key={b.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, color: ui.phoneButtonIconColor || ink.icon }}>
                                <span style={{ width: `${(iconPct / (100 / cols)) * 100}%`, maxWidth: '86%', aspectRatio: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', background: ui.phoneHomeIconBgColor || 'transparent', borderRadius: ui.phoneHomeIconRadius ?? 14, containerType: 'size' } as React.CSSProperties}>
                                    {ci ? <img src={ci} alt="" style={{ width: '86cqmin', height: '86cqmin', objectFit: 'contain' }} /> : <span style={{ fontSize: '64cqmin', lineHeight: 1 }}>{(b.builtinIcon && PHONE_GLYPHS[b.builtinIcon]) || '●'}</span>}
                                </span>
                                {ui.phoneHomeShowLabels !== false && b.label && <span style={{ fontSize: 'calc(var(--font-scale,1) * 9px)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%', textShadow: '0 1px 3px rgba(0,0,0,0.7)', ...(ui.phoneHomeLabelFont ? fontToStyle(ui.phoneHomeLabelFont) : {}) }}>{b.label}</span>}
                            </div>
                        ); })}
                    </div>
                ) : (
                    <>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
                            {ui.phoneShowAvatars !== false && picOf(sample) && <img src={picOf(sample)} alt="" style={{ width: `${chatAvatarEm}em`, height: `${chatAvatarEm}em`, borderRadius: '9999px', objectFit: ui.phoneChatAvatarFit || 'cover' }} />}
                            <div style={{ padding: '6px 10px', borderRadius: 14, fontSize: chatFontSize, background: ui.phoneIncomingBubbleColor || '#2a2f3a', color: ui.phoneBubbleTextColor || '#fff' }}>{t('hc.sampleChatLine', 'hey, how are you? where are you?')}</div>
                        </div>
                        <div style={{ alignSelf: 'flex-end', padding: '6px 10px', borderRadius: 14, fontSize: chatFontSize, background: ui.phoneOutgoingBubbleColor || '#2f6bff', color: ui.phoneBubbleTextColor || '#fff' }}>a caminho!</div>
                    </>
                )}
            </div>
            {view === 'contacts' && contactsRegion && (
                <div style={{ position: 'absolute', left: `${contactsRegion.x}%`, top: `${contactsRegion.y}%`, width: `${contactsRegion.width}%`, height: `${contactsRegion.height}%`, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, padding: '4px 6px', zIndex: 2 }}>
                    {contactRows}
                </div>
            )}
            {!hideFreeButtons && ui.phoneButtonLayout === 'free' && buttons.map(b => { const ci = url(b.iconImage as any); return (
                <div key={b.id} style={{ position: 'absolute', left: `${b.x ?? 8}%`, top: `${b.y ?? 12}%`, width: `${b.width ?? 14}%`, height: `${b.height ?? 14}%`, containerType: 'size', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1cqmin', color: ui.phoneButtonIconColor || ink.icon, zIndex: 5 } as React.CSSProperties}>
                    {ci ? <img src={ci} alt="" style={{ width: '82cqmin', height: '82cqmin', objectFit: 'contain' }} /> : <span style={{ fontSize: '74cqmin', lineHeight: 1 }}>{(b.builtinIcon && PHONE_GLYPHS[b.builtinIcon]) || '●'}</span>}
                    {b.label && <span style={{ fontSize: '18cqmin', lineHeight: 1, whiteSpace: 'nowrap' }}>{b.label}</span>}
                </div>
            ); })}
            {ui.phoneButtonLayout !== 'free' && ui.phoneButtonLayout !== 'grid' && buttons.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-around', padding: '6px 4px', background: ui.phoneButtonBarColor || 'rgba(0,0,0,0.35)' }}>
                    {buttons.map(b => { const ci = url(b.iconImage as any); return (
                        <div key={b.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, color: ui.phoneButtonIconColor || ink.icon, fontSize: 'calc(var(--font-scale,1) * 9px)' }}>
                            {ci ? <img src={ci} alt="" style={{ width: '1.4em', height: '1.4em', objectFit: 'contain' }} /> : <span style={{ fontSize: 'calc(var(--font-scale,1) * 16px)' }}>{(b.builtinIcon && PHONE_GLYPHS[b.builtinIcon]) || '●'}</span>}
                            {b.label && <span>{b.label}</span>}
                        </div>
                    ); })}
                </div>
            )}
        </div>
        {showHome && (
            <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: bezel * 0.6 }}>
                <div style={{ width: '1.5em', height: '1.5em', borderRadius: '9999px', border: `2px solid ${ui.phoneHomeButtonColor || ink.ring}` }} />
            </div>
        )}
        </div>
    );
};

export const PhoneBannerPreview: React.FC<{ ui: VNProjectUI; project: VNProject; fill?: boolean }> = ({ ui, project, fill }) => {
    const { t } = useTranslation('ui');
    const sample = (Object.values(project.characters) as any[])[0];
    const atTop = (ui.phoneNotifPosition || 'top') === 'top';
    const posStyle: React.CSSProperties = fill
        ? { position: 'relative', width: '100%', height: '100%' }
        : { position: 'absolute', left: '50%', transform: 'translateX(-50%)', [atTop ? 'top' : 'bottom']: '4%', width: '60%' } as React.CSSProperties;
    return (
        <div style={{ ...posStyle, display: 'flex', gap: 10, alignItems: 'center', padding: '10px 14px', borderRadius: 14, pointerEvents: 'none', boxSizing: 'border-box', background: ui.phoneNotifColor || '#12141a', color: ui.phoneNotifTextColor || '#fff', boxShadow: '0 8px 30px rgba(0,0,0,0.5)', ...(ui.phoneNotifFont ? fontToStyle(ui.phoneNotifFont) : {}) }}>
            {picOf(sample) && <img src={picOf(sample)} alt="" style={{ width: '2.4em', height: '2.4em', borderRadius: '9999px', objectFit: 'cover' }} />}
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.9em' }}>{sample?.name || 'Marte'}</div>
                <div style={{ fontSize: '0.85em', opacity: 0.9, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t('hc.sampleChatLine', 'hey, how are you? where are you?')}</div>
            </div>
            <span style={{ fontSize: '1.2em' }}>💬</span>
        </div>
    );
};

export const PhoneBadgePreview: React.FC<{ ui: VNProjectUI; fill?: boolean }> = ({ ui, fill }) => {
    const size = ui.phoneBadgeSize ?? 16;
    const shape = ui.phoneBadgeShape || 'dot';
    const color = ui.phoneBadgeColor || '#ef4444';
    const textColor = ui.phoneBadgeTextColor || '#fff';
    const isCount = shape === 'count';
    const isIcon = shape === 'icon';
    const inner: React.CSSProperties = {
        minWidth: size, width: shape === 'count' ? undefined : size, height: size, padding: isCount ? '0 5px' : 0,
        borderRadius: shape === 'square' ? Math.max(3, size * 0.25) : '9999px',
        background: shape === 'ring' ? 'transparent' : color,
        border: shape === 'ring' ? `${Math.max(2, size * 0.18)}px solid ${color}` : undefined,
        color: textColor, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * (isIcon ? 0.62 : 0.7), fontWeight: 700, boxShadow: shape === 'ring' ? 'none' : '0 2px 8px rgba(0,0,0,0.4)',
    };
    const content = isCount ? '1' : isIcon ? ((ui.phoneBadgeIcon && PHONE_GLYPHS[ui.phoneBadgeIcon]) || '💬') : '';
    const wrap: React.CSSProperties = fill
        ? { position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, pointerEvents: 'none' }
        : { position: 'absolute', left: `${ui.phoneBadgeX ?? 95}%`, top: `${ui.phoneBadgeY ?? 4}%`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, pointerEvents: 'none' };
    return <div style={wrap}><div style={inner}>{content}</div>{ui.phoneBadgeLabel && <div style={{ fontSize: Math.max(9, size * 0.62), fontWeight: 600, color: ui.phoneBadgeLabelColor || textColor, whiteSpace: 'nowrap', textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>{ui.phoneBadgeLabel}</div>}</div>;
};

export const PhoneCallPreview: React.FC<{ ui: VNProjectUI; project: VNProject; hidePortrait?: boolean }> = ({ ui, project, hidePortrait }) => {
    const { t } = useTranslation('ui');
    const sample = (Object.values(project.characters) as any[])[0];
    const allAssets = { ...project.images, ...project.backgrounds } as Record<string, any>;
    const bgImg = ui.phoneCallBgImage?.id ? (allAssets[ui.phoneCallBgImage.id]?.imageUrl || null) : null;
    const shape = ui.phoneCallPortraitShape || 'circle';
    const circle = (color: string) => ({ width: '3em', height: '3em', borderRadius: '9999px', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3em' } as React.CSSProperties);
    return (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, pointerEvents: 'none', color: '#fff', background: bgImg ? `url(${bgImg}) center/cover no-repeat` : (ui.phoneCallBgColor || 'rgba(8,10,14,0.96)') }}>
            {!hidePortrait && (
            <div style={{ width: `${ui.phoneCallPortraitSize ?? 22}%`, aspectRatio: '1', borderRadius: shape === 'circle' ? '9999px' : '16px', overflow: 'hidden', background: 'rgba(255,255,255,0.06)' }}>
                {picOf(sample) && <img src={picOf(sample)} alt="" style={{ width: '100%', height: '100%', objectFit: ui.phoneCallPortraitFit || 'cover', objectPosition: ui.phoneCallPortraitPosition || 'center' }} />}
            </div>
            )}
            <div style={{ ...(ui.phoneCallNameFont ? fontToStyle(ui.phoneCallNameFont) : { fontSize: '1.5em', fontWeight: 700 }) }}>{sample?.name || 'Marte'}</div>
            <div style={{ opacity: 0.7, fontSize: '0.9em' }}>{t('hc.incomingCall2', 'Incoming call…')}</div>
            <div style={{ display: 'flex', gap: 48 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}><span style={circle(ui.phoneCallDeclineColor || '#ef4444')}>{(ui.phoneCallDeclineIcon && PHONE_GLYPHS[ui.phoneCallDeclineIcon]) || '⊘'}</span><span style={{ fontSize: '0.8em' }}>{ui.phoneCallDeclineLabel || 'Decline'}</span></div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}><span style={circle(ui.phoneCallAcceptColor || '#22c55e')}>{(ui.phoneCallAcceptIcon && PHONE_GLYPHS[ui.phoneCallAcceptIcon]) || '📞'}</span><span style={{ fontSize: '0.8em' }}>{ui.phoneCallAcceptLabel || 'Accept'}</span></div>
            </div>
        </div>
    );
};

export const PhoneBgSelect: React.FC<{ project: VNProject; cls: string; value?: { type: 'image' | 'video'; id: VNID } | null; onChange: (v: { type: 'image' | 'video'; id: VNID } | null) => void }> = ({ project, cls, value, onChange }) => {
    const { t } = useTranslation('ui');
    return (
    <select className={cls} value={value?.id || ''} onChange={e => {
        const id = e.target.value;
        if (!id) { onChange(null); return; }
        const isVid = !!(project.videos as any)?.[id];
        onChange({ type: isVid ? 'video' : 'image', id: id as VNID });
    }}>
        <option value="">{t('hc.none', 'None')}</option>
        <optgroup label={t('hc.images', 'Images')}>
            {(assetValues(project.images) as any[]).map(im => <option key={im.id} value={im.id}>{im.name || im.id}</option>)}
        </optgroup>
        <optgroup label={t('hc.videos', 'Videos')}>
            {(Object.values((project as any).videos || {}) as any[]).map(v => <option key={v.id} value={v.id}>{v.name || v.id}</option>)}
        </optgroup>
    </select>
    );
};

export const PhoneConversationListEditor: React.FC<{ entries: any[] | undefined; onChange: (e: any[] | undefined) => void; project: VNProject; t: any; cls: string; kind: 'call' | 'text'; studioTitle?: string }> = ({ entries, onChange, project, t, cls, kind, studioTitle }) => {
    const list = entries || [];
    const [studioOpen, setStudioOpen] = (React as any).useState(false);
    const upd = (i: number, patch: any) => onChange(list.map((x, idx) => idx === i ? { ...x, ...patch } : x));
    const move = (i: number, dir: -1 | 1) => { const j = i + dir; if (j < 0 || j >= list.length) return; const next = [...list]; [next[i], next[j]] = [next[j], next[i]]; onChange(next); };
    const remove = (i: number) => { const next = list.filter((_: any, idx: number) => idx !== i); onChange(next.length ? next : undefined); };
    return (
        <div className="space-y-1.5">
            <button onClick={() => setStudioOpen(true)} className="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-xs rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/40 hover:bg-purple-500/30" title={t('hc.theBigChatStyleEditor', 'The big chat-style editor — see the conversation as real bubbles')}>
                {t('hc.openConversationStudio', '⛶ Open Conversation Studio')}
            </button>
            {studioOpen && <ConversationStudio isOpen onClose={() => setStudioOpen(false)} project={project} kind={kind}
                title={studioTitle} entries={list} onChangeEntries={next => onChange(next.length ? next : undefined)} />}
            <p className="text-[10px] text-[var(--text-muted)]">{kind === 'text'
                ? t('hc.textConversationExplainer', 'Plays the first conversation whose conditions are met. Ones marked “Once” play a single time; the rest replay on every visit.')
                : t('hc.callConversationExplainer', 'When the player calls, the first conversation whose conditions are met plays. Ones marked “Once” play a single time.')}</p>
            {list.map((e: any, i: number) => (
                <CollapsibleSection key={e.id} title={e.name || t('hc.conversationN', 'Conversation {{n}}', { n: i + 1 })}
                    summary={t('hc.nLines', '{{n}} lines', { n: e.conversation?.lines?.length || 0 }) + (e.once ? t('hc.sepOnce', ' · once') : '') + (e.conditions?.length ? t('hc.sepGated', ' · gated') : '')}
                    defaultOpen={!e.conversation?.lines?.length}
                    action={<div className="flex items-center gap-0.5">
                        <button onClick={() => move(i, -1)} disabled={i === 0} className="p-0.5 text-[var(--text-muted)] hover:text-white disabled:opacity-30 text-xs" title={t('hc.moveUp', 'Move up')}>↑</button>
                        <button onClick={() => move(i, 1)} disabled={i === list.length - 1} className="p-0.5 text-[var(--text-muted)] hover:text-white disabled:opacity-30 text-xs" title={t('hc.moveDown', 'Move down')}>↓</button>
                        <button onClick={() => remove(i)} className="p-1 text-red-400 hover:text-red-300 text-xs" title={t('hc.remove', 'Remove')}>✕</button>
                    </div>}>
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <input className={cls + ' flex-1 min-w-0'} value={e.name ?? ''} placeholder={t('hc.nameEGAfterThe', 'Name (e.g. After the party)')} onChange={ev => upd(i, { name: ev.target.value || undefined })} />
                            <label className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)] flex-shrink-0" title={t('hc.playAtMostOncePer', 'Play at most once per playthrough')}><input type="checkbox" checked={!!e.once} onChange={ev => upd(i, { once: ev.target.checked || undefined })} />{t('hc.once', 'Once')}</label>
                        </div>
                        <ConditionsEditor collapsible title={t('hc.playsWhen', 'Plays when…')} conditions={e.conditions || []} project={project} onChange={(cs: any) => upd(i, { conditions: cs && cs.length ? cs : undefined })} />
                        <PhoneCallConversationEditor conversation={e.conversation} onChange={(conv: any) => upd(i, { conversation: conv || { lines: [] } })} project={project} t={t} />
                    </div>
                </CollapsibleSection>
            ))}
            <button onClick={() => onChange([...list, { id: `pcv-${Date.now()}-${list.length}`, conversation: { lines: [] } }])} className="text-xs px-2 py-1 rounded border border-dashed border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{t('hc.addConversation', '+ Add conversation')}</button>
        </div>
    );
};

export const HistoryPreview: React.FC<{ ui: VNProjectUI; project: VNProject }> = ({ ui, project }) => {
    const { t } = useTranslation('ui');
    const hc = resolveHistoryChrome(project, ui);
    const rows: Array<{ kind: 'dialogue' | 'choice' | 'textInput'; name?: string; text: string; tag?: string }> = [
        { kind: 'dialogue', name: t('inGameUi.sampleSpeaker', 'Alex'), text: t('inGameUi.sampleHistoryLine', 'This is what a spoken line looks like in the log.') },
        { kind: 'choice', text: t('inGameUi.sampleHistoryChoice', 'The option the player picked'), tag: t('inGameUi.sampleSelectedChoice', 'Selected choice') },
        { kind: 'textInput', text: '"' + t('inGameUi.sampleHistoryInput', 'What the player typed') + '"', tag: t('inGameUi.sampleTextInput', 'Text input') },
    ];
    return (
        <div className={`absolute inset-0 ${hc.rootStyle ? '' : 'bg-black'} flex flex-col pointer-events-none`} style={hc.rootStyle || undefined}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/60"
                style={{ background: 'linear-gradient(180deg, rgb(15,23,42) 0%, rgb(15,23,42) 100%)' }}>
                <div className="flex items-center gap-3">
                    <h2 className="text-white text-xl font-bold tracking-wide" style={hc.titleStyle || undefined}><span style={(extractTextGradientStyle(ui.historyTitleFont)||undefined)}>{hc.title}</span></h2>
                    {hc.showEntryCount && <span className="text-slate-500 text-sm">(3 entries)</span>}
                </div>
                <div className="text-slate-300 text-sm px-4 py-2 bg-slate-800/60 border border-slate-600/40 rounded-lg" style={hc.closeStyle || undefined}>
                    <span style={(extractTextGradientStyle(ui.historyCloseFont)||undefined)}>{hc.closeLabel}</span>
                </div>
            </div>
            <div className="flex-1 overflow-hidden px-6 py-4 space-y-2">
                {rows.map((r, i) => (
                    <div key={i}
                        className={`p-3 rounded-lg ${
                            r.kind === 'choice' ? `${hc.rowStyle('choice') ? '' : 'bg-blue-900/40'} border-l-3 border-blue-500/60`
                            : r.kind === 'textInput' ? `${hc.rowStyle('textInput') ? '' : 'bg-emerald-900/40'} border-l-3 border-emerald-500/60`
                            : (hc.rowStyle('dialogue') ? '' : 'bg-slate-800/50')
                        }`}
                        style={hc.rowStyle(r.kind) || undefined}>
                        {r.name && <div className="font-semibold text-sm mb-0.5" style={{ color: '#94a3b8' }}>{r.name}</div>}
                        <div className="text-white/90 text-sm leading-relaxed" style={{ whiteSpace: 'pre-line', ...(hc.entryFontStyle || {}) }}><span style={(extractTextGradientStyle(ui.historyEntryFont)||undefined)}>{r.text}</span></div>
                        {r.tag && <div className={`text-xs mt-1 font-medium ${r.kind === 'choice' ? 'text-blue-400/70' : 'text-emerald-400/70'}`}>{r.tag}</div>}
                    </div>
                ))}
            </div>
        </div>
    );
};

export const ConfirmDialogPreview: React.FC<{ ui: VNProjectUI; project: VNProject; variant?: ConfirmVariant; onMeasureBox?: (r: { x: number; y: number; width: number; height: number } | null) => void }> = ({ ui, project, variant, onMeasureBox }) => {
    const c = resolveConfirmChrome(ui.confirmDialogs, variant ?? 'quit', makeProjectImageResolver(project));

    const rootRef = useRef<HTMLDivElement>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const reported = useRef<{ to: typeof onMeasureBox; box: string } | null>(null);
    useEffect(() => {
        if (!onMeasureBox) return;
        const tell = (r: { x: number; y: number; width: number; height: number } | null) => {
            const box = r ? [r.x, r.y, r.width, r.height].map(v => v.toFixed(3)).join(',') : '';
            if (reported.current?.to === onMeasureBox && reported.current.box === box) return;
            reported.current = { to: onMeasureBox, box };
            onMeasureBox(r);
        };
        const measure = () => {
            const root = rootRef.current, box = boxRef.current;
            if (!root || !box) { tell(null); return; }
            const rr = root.getBoundingClientRect(), br = box.getBoundingClientRect();
            if (rr.width < 1 || rr.height < 1) return;
            tell({
                x: (br.x - rr.x) / rr.width * 100,
                y: (br.y - rr.y) / rr.height * 100,
                width: br.width / rr.width * 100,
                height: br.height / rr.height * 100,
            });
        };
        measure();
        const ro = new ResizeObserver(measure);
        if (boxRef.current) ro.observe(boxRef.current);
        if (rootRef.current) ro.observe(rootRef.current);
        return () => ro.disconnect();
    });

    return (
        <div ref={rootRef} className="absolute inset-0 flex items-center justify-center pointer-events-none" style={c.overlayStyle}>
            <div style={c.borderWrapperStyle}>
                <div ref={boxRef} style={{ ...c.boxStyle, ...c.boxSizingStyle }}>
                    <div style={{ ...c.titleStyle, marginBottom: 'calc(var(--font-scale,1) * 12px)', ...(c.hasFixedHeight ? { flexShrink: 0 } : {}) }}>
                        <span style={(extractTextGradientStyle(c.effective.titleFont)||undefined)}>{c.title}</span>
                    </div>
                    <div style={{ ...c.messageStyle, marginBottom: 'calc(var(--font-scale,1) * 24px)', ...(c.hasFixedHeight ? { flexShrink: 0 } : {}) }}>
                        <span style={(extractTextGradientStyle(c.effective.messageFont)||undefined)}>{c.message}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 'calc(var(--font-scale,1) * 12px)', justifyContent: 'center' }}>
                        <div style={{ ...c.buttonFontStyle, ...c.buttonBase('cancel') }}><span style={(extractTextGradientStyle(c.effective.buttonFont)||undefined)}>{c.cancelLabel}</span></div>
                        <div style={{ ...c.buttonFontStyle, ...c.buttonBase('confirm') }}><span style={(extractTextGradientStyle(c.effective.buttonFont)||undefined)}>{c.confirmLabel}</span></div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export const ConfirmFreePart: React.FC<{ ui: VNProjectUI; project: VNProject; variant: ConfirmVariant; part: 'box' | 'confirm' | 'cancel' }> = ({ ui, project, variant, part }) => {
    const c = resolveConfirmChrome(ui.confirmDialogs, variant, makeProjectImageResolver(project));

    if (part === 'box') {
        return (
            <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', ...c.boxStyle, padding: c.boxSizingStyle.padding, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 'calc(var(--font-scale,1) * 8px)', overflow: 'hidden' }}>
                <div style={c.titleStyle}><span style={(extractTextGradientStyle(c.effective.titleFont)||undefined)}>{c.title}</span></div>
                <div style={c.messageStyle}><span style={(extractTextGradientStyle(c.effective.messageFont)||undefined)}>{c.message}</span></div>
            </div>
        );
    }
    const isConfirm = part === 'confirm';
    const label = isConfirm ? c.confirmLabel : c.cancelLabel;
    return (
        <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', ...c.buttonFontStyle, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...c.buttonBase(isConfirm ? 'confirm' : 'cancel'), padding: undefined }}>
            <span style={(extractTextGradientStyle(c.effective.buttonFont)||undefined)}>{label}</span>
        </div>
    );
};
