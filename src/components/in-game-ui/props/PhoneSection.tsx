import { useTranslation } from 'react-i18next';
import React from 'react';
import PhoneAvailabilityControl from '../../PhoneAvailabilityControl';
import { RangeInput } from '../../ui/Form';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { VNFontSettings, PhoneButtonConfig, PhoneContact, PhoneGroupChat } from '../../../features/ui/types';
import { PHONE_GLYPHS, PHONE_ICON_KEYS } from '../../../features/ui/phoneIcons';
import { PHONE_APP_CHOICES } from '../../live-preview/phone/phoneApps';
import { phoneInk } from '../../live-preview/phone/phoneInk';
import { PhoneCallConversationEditor } from '../../inspector/CommandGroupFields';
import { VNID } from '../../../types';
import FontEditor, { defaultFontSettings } from '../../ui/FontEditor';
import ActionEditor from '../../menu-editor/ActionEditor';
import ConditionsEditor from '../../ui/ConditionsEditor';
import { PhonePortraitPicker } from '../../inspector/CommandGroupFields';
import { UIActionType, VNUIAction } from '../../../types/shared';
import { TrashIcon, PlusIcon } from '../../icons';
import { assetValues } from '../../../utils/assetFolders';
import { PhoneBgSelect, PhoneConversationListEditor } from '../previews';
import { PropsEditorProps, usePropsShared } from './fields';

export default function PhoneSection({ ui, element, project, onUpdate, confirmVariant = 'newGame', onConfirmVariantChange, dialogueTab = 'box' }: PropsEditorProps) {
    const { t } = useTranslation('ui');
    const { allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls } = usePropsShared(project);
    const numberVars = Object.values(project.variables).filter((v: any) => v.type === 'number');
    const buttons = ui.phoneButtons || [];
    const ink = phoneInk(ui, !!ui.phoneWallpaperImage);
    const updateBtn = (i: number, patch: Partial<PhoneButtonConfig>) => onUpdate({ phoneButtons: buttons.map((b, idx) => idx === i ? { ...b, ...patch } : b) });
    const addBtn = () => onUpdate({ phoneButtons: [...buttons, { id: `pb-${Math.random().toString(36).slice(2, 9)}`, label: '', builtinIcon: 'chat', action: { type: UIActionType.ShowPhoneText } as VNUIAction }] });
    const removeBtn = (i: number) => onUpdate({ phoneButtons: buttons.filter((_, idx) => idx !== i) });
    return (
        <div className="p-3 space-y-2">
            <h4 className="text-sm font-bold text-white border-b border-[var(--border-subtle)] pb-1 mb-1">{t('hc.phone', 'Phone')}</h4>
            <PhoneAvailabilityControl disabled={ui.phoneDisabled} onChange={phoneDisabled=>onUpdate({phoneDisabled})}/>

            <CollapsibleSection title={t('hc.shellPosition', 'Shell & position')} defaultOpen>
                <div className="space-y-2">
                    <Field label={t('hc.position', 'Position')}>
                        <select className={inputCls} value={ui.phonePosition || 'bottom-right'} onChange={e => onUpdate({ phonePosition: e.target.value as any })}>
                            <option value="bottom-right">{t('hc.bottomRight', 'Bottom right')}</option>
                            <option value="bottom-left">{t('hc.bottomLeft', 'Bottom left')}</option>
                            <option value="top-right">{t('hc.topRight', 'Top right')}</option>
                            <option value="top-left">{t('hc.topLeft', 'Top left')}</option>
                            <option value="center">{t('hc.center', 'Center')}</option>
                        </select>
                    </Field>
                    <Field label={t('hc.scale2', 'Scale')}>
                        <div className="flex items-center gap-2">
                            <RangeInput min={30} max={200} value={ui.phoneScale ?? 100} onChange={e => onUpdate({ phoneScale: parseInt(e.target.value) })} className="flex-1 accent-sky-500" />
                            <span className="text-xs text-[var(--text-secondary)] w-10 text-right">{ui.phoneScale ?? 100}%</span>
                        </div>
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                        <NumInput label={t('hc.width', 'Width (%)')} value={ui.phoneWidth} fallback={26} min={10} max={100} onChange={v => onUpdate({ phoneWidth: v })} />
                        <NumInput label={t('hc.height', 'Height (%)')} value={ui.phoneHeight} fallback={82} min={20} max={100} onChange={v => onUpdate({ phoneHeight: v })} />
                        <NumInput label={t('hc.xPercent', 'X (%)')} value={ui.phoneX} fallback={72} min={0} max={100} onChange={v => onUpdate({ phoneX: v })} />
                        <NumInput label={t('hc.yPercent', 'Y (%)')} value={ui.phoneY} fallback={16} min={0} max={100} onChange={v => onUpdate({ phoneY: v })} />
                    </div>
                    <ColorField label={t('hc.shellColor', 'Shell color')} value={ui.phoneShellColor ?? '#0b0d12'} onChange={v => onUpdate({ phoneShellColor: v })} />
                    <Field label={t('hc.homeTooltip', 'Home button tooltip')}><input className={inputCls} value={ui.phoneHomeTooltip ?? ''} placeholder={t('hc.home', 'Home')} onChange={e => onUpdate({ phoneHomeTooltip: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.shellImage', 'Shell image')}>
                        <select className={inputCls} value={ui.phoneShellImage?.id || ''} onChange={e => onUpdate({ phoneShellImage: e.target.value ? { type: 'image', id: e.target.value as VNID } : null })}>
                            <option value="">{t('hc.noneSolidColor', 'None (solid color)')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                        <NumInput label={t('hc.cornerRadius', 'Corner radius')} value={ui.phoneBorderRadius} fallback={28} min={0} max={80} onChange={v => onUpdate({ phoneBorderRadius: v })} />
                        <OpacityField label={t('hc.opacity2', 'Opacity')} value={ui.phoneOpacity ?? 100} onChange={v => onUpdate({ phoneOpacity: v })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <NumInput label={t('hc.bezelWidthPx', 'Bezel width (px)')} value={ui.phoneBezelWidth} fallback={8} min={0} max={40} onChange={v => onUpdate({ phoneBezelWidth: v })} />
                        <ColorField label={t('hc.screenColor', 'Screen color')} value={ui.phoneScreenColor ?? '#0b0d12'} onChange={v => onUpdate({ phoneScreenColor: v })} />
                    </div>
                    <ColorField label={t('hc.screenBorder', 'Screen border')} value={ui.phoneScreenBorderColor ?? '#ffffff1f'} onChange={v => onUpdate({ phoneScreenBorderColor: v })} />
                    <Field label={t('hc.homeButton', 'Home button')}>
                        <input type="checkbox" checked={ui.phoneShowHomeButton !== false} onChange={e => onUpdate({ phoneShowHomeButton: e.target.checked })} className="cursor-pointer" />
                        <span className="text-xs text-[var(--text-secondary)] ml-2">{t('hc.aRoundButtonOnThe', 'A round button on the chin (also closes the phone).')}</span>
                    </Field>
                    {ui.phoneShowHomeButton !== false && (
                        <ColorField label={t('hc.homeButtonColor', 'Home button color')} value={ui.phoneHomeButtonColor ?? ink.ring} onChange={v => onUpdate({ phoneHomeButtonColor: v })} />
                    )}
                    <Field label={t('hc.openHotkey', 'Open hotkey')}>
                        <input className={inputCls} maxLength={1} value={ui.phoneOpenHotkey ?? ''} placeholder={t('hc.egP', 'e.g. p')} onChange={e => onUpdate({ phoneOpenHotkey: e.target.value || undefined })} />
                    </Field>
                    <Field label={t('hc.onClose', 'On close')}>
                        <select className={inputCls} aria-label={t('hc.onClose', 'On close')} value={ui.phoneOnCloseBehavior || 'resume'} onChange={e => onUpdate({ phoneOnCloseBehavior: e.target.value === 'resume' ? undefined : e.target.value as any })}>
                            <option value="resume">{t('hc.doNothingPlayerAdvances', 'Do nothing (player advances)')}</option>
                            <option value="advance">{t('hc.advanceTheStoryOneStep', 'Advance the story one step')}</option>
                            <option value="banner">{t('hc.onCloseBanner', 'Put open questions away too')}</option>
                        </select>
                    </Field>
                    <p className="text-[10px] text-[var(--text-muted)] -mt-1">{ui.phoneOnCloseBehavior === 'advance' ? t('hc.onCloseAdvanceHint', 'Closing it is also the click that reads on. A question the story waits for stays unanswered.')
                        : ui.phoneOnCloseBehavior === 'banner' ? t('hc.onCloseBannerHint', 'The story still waits for the answer. A banner leads back to it.')
                        : t('hc.onCloseStayHint', 'The player clicks to read on. While the story waits for an answer, the phone stays open.')}</p>
                    <Field label={t('hc.phoneWhileOpen', 'While it’s open')}>
                        <select className={inputCls} aria-label={t('hc.phoneWhileOpen', 'While it’s open')} value={ui.phoneWhileOpen || 'keep'} onChange={e => onUpdate({ phoneWhileOpen: e.target.value as any })}>
                            <option value="calls">{t('hc.phoneStoryCalls', 'The story waits during calls')}</option>
                            <option value="wait">{t('hc.phoneStoryWaits', 'The story always waits')}</option>
                            <option value="keep">{t('hc.phoneStoryKeeps', 'The story keeps playing')}</option>
                        </select>
                    </Field>
                    <p className="text-[10px] text-[var(--text-muted)] -mt-1">{ui.phoneWhileOpen === 'wait' ? t('hc.phoneStoryWaitsHint', 'It waits when the player opens the phone. A click beside the phone closes it. If the story opens it, the story goes on.')
                        : (ui.phoneWhileOpen ?? 'keep') === 'keep' ? t('hc.phoneStoryKeepsHint', 'The story goes on behind it. Full screen calls and Make Phone Call follow their own setting.')
                        : t('hc.phoneStoryCallsHint', 'Lines, Auto and Skip wait until the call is over. Chats and apps don’t stop them.')}</p>
                    {(ui.phoneWhileOpen ?? 'keep') === 'keep' && <p className="text-[10px] text-amber-400/90 -mt-1">{t('hc.phoneStoryKeepsWarn', 'Lines go on behind an answered corner call, so players may miss them.')}</p>}
                    <Field label={t('hc.phoneAfterCall', 'After a call')}>
                        <select className={inputCls} aria-label={t('hc.phoneAfterCall', 'After a call')} value={ui.phoneAfterCall || 'open'} onChange={e => onUpdate({ phoneAfterCall: e.target.value === 'open' ? undefined : e.target.value as any })}>
                            <option value="before">{t('hc.phoneAfterBefore', 'As it was before the call')}</option>
                            <option value="close">{t('hc.phoneAfterCloses', 'The phone closes')}</option>
                            <option value="open">{t('hc.phoneAfterStays', 'The phone stays open')}</option>
                        </select>
                    </Field>
                    <p className="text-[10px] text-[var(--text-muted)] -mt-1">{ui.phoneAfterCall === 'before' ? t('hc.phoneAfterBeforeHint', 'If it was closed, it closes again. If the player had it open, it stays open.')
                        : ui.phoneAfterCall === 'close' ? t('hc.phoneAfterClosesHint', 'Also when the player had it open before.')
                        : t('hc.phoneAfterStaysHint', 'It shows its home screen, over the story. The player closes it, or Hide Phone does.')}</p>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.statusBar', 'Status bar')}>
                <div className="space-y-2">
                    <Field label={t('hc.showStatusBar', 'Show status bar')}>
                        <input type="checkbox" checked={ui.phoneShowStatusBar !== false} onChange={e => onUpdate({ phoneShowStatusBar: e.target.checked })} className="cursor-pointer" />
                    </Field>
                    <Field label={t('hc.clockText', 'Clock text')}>
                        <input className={inputCls} value={ui.phoneClockText ?? ''} placeholder="08:30 or {time}" onChange={e => onUpdate({ phoneClockText: e.target.value || undefined })} />
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('hc.barColor', 'Bar color')} value={ui.phoneStatusBarColor ?? '#00000000'} onChange={v => onUpdate({ phoneStatusBarColor: v })} />
                        <ColorField label={t('hc.iconTextColor', 'Icon/text color')} value={ui.phoneStatusIconColor ?? ink.status} onChange={v => onUpdate({ phoneStatusIconColor: v })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <Field label={t('hc.signalIcon', 'Signal icon')}><input type="checkbox" checked={!!ui.phoneShowSignal} onChange={e => onUpdate({ phoneShowSignal: e.target.checked })} className="cursor-pointer" /></Field>
                        <Field label={t('hc.batteryIcon', 'Battery icon')}><input type="checkbox" checked={!!ui.phoneShowBattery} onChange={e => onUpdate({ phoneShowBattery: e.target.checked })} className="cursor-pointer" /></Field>
                    </div>
                    {ui.phoneShowSignal && (
                        <div className="pl-2 border-l-2 border-[var(--accent-lavender)]/30 space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                                <NumInput label={t('hc.signalBars', 'Signal bars')} value={ui.phoneSignalBars} fallback={4} min={1} max={8} onChange={v => onUpdate({ phoneSignalBars: v })} />
                                <ColorField label={t('hc.signalColor', 'Signal color')} value={ui.phoneSignalColor ?? (ui.phoneStatusIconColor || ink.status)} onChange={v => onUpdate({ phoneSignalColor: v })} />
                            </div>
                            <Field label={t('hc.barsFilledFromVariable', 'Bars filled from variable')}>
                                <select className={inputCls} value={ui.phoneSignalVariableId || ''} onChange={e => onUpdate({ phoneSignalVariableId: (e.target.value || undefined) as VNID | undefined })}>
                                    <option value="">{t('hc.allBarsFilled', 'All bars filled')}</option>
                                    {numberVars.map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
                                </select>
                            </Field>
                            <p className="text-[10px] text-[var(--text-muted)] -mt-1">{t('hc.theVariableSValueHow', 'The variable’s value is the number of lit bars. Change it with a Set Variable command to raise or drop the signal during the story.')}</p>
                        </div>
                    )}
                    {ui.phoneShowBattery && (
                        <div className="pl-2 border-l-2 border-[var(--accent-lavender)]/30 space-y-2">
                            <ColorField label={t('hc.batteryColor', 'Battery color')} value={ui.phoneBatteryColor ?? (ui.phoneStatusIconColor || ink.status)} onChange={v => onUpdate({ phoneBatteryColor: v })} />
                            <Field label={t('hc.batteryFromVariable', 'Battery % from variable')}>
                                <select className={inputCls} value={ui.phoneBatteryVariableId || ''} onChange={e => onUpdate({ phoneBatteryVariableId: (e.target.value || undefined) as VNID | undefined })}>
                                    <option value="">{t('hc.full100', 'Full (100%)')}</option>
                                    {numberVars.map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
                                </select>
                            </Field>
                        </div>
                    )}
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.headerChatBubbles', 'Header & chat bubbles')}>
                <div className="space-y-2">
                    <Field label={t('hc.headerText', 'Header text')}><input className={inputCls} value={ui.phoneHeaderText ?? ''} placeholder={t('hc.messagesAllCaps', 'MESSAGES')} onChange={e => onUpdate({ phoneHeaderText: e.target.value || undefined })} /></Field>
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('hc.incomingBubble', 'Incoming bubble')} value={ui.phoneIncomingBubbleColor ?? '#2a2f3a'} onChange={v => onUpdate({ phoneIncomingBubbleColor: v })} />
                        <ColorField label={t('hc.yourBubble', 'Your bubble')} value={ui.phoneOutgoingBubbleColor ?? '#2f6bff'} onChange={v => onUpdate({ phoneOutgoingBubbleColor: v })} />
                    </div>
                    <ColorField label={t('hc.bubbleText', 'Bubble text')} value={ui.phoneBubbleTextColor ?? '#ffffff'} onChange={v => onUpdate({ phoneBubbleTextColor: v })} />
                    <Field label={t('hc.showAvatars', 'Show avatars')}><input type="checkbox" checked={ui.phoneShowAvatars !== false} onChange={e => onUpdate({ phoneShowAvatars: e.target.checked })} className="cursor-pointer" /></Field>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.buttons', 'Buttons')}>
                <div className="space-y-2">
                    <Field label={t('hc.layout', 'Layout')}>
                        <select className={inputCls} value={ui.phoneButtonLayout || 'bar'} onChange={e => onUpdate({ phoneButtonLayout: e.target.value === 'bar' ? undefined : e.target.value as any })}>
                            <option value="bar">{t('hc.bottomBarEvenlySpaced', 'Bottom bar (evenly spaced)')}</option>
                            <option value="grid">{t('hc.homeGridFullScreenApp', 'Home grid (full-screen app icons)')}</option>
                            <option value="free">{t('hc.freePlacementAppIconsAnywhere', 'Free placement (app icons anywhere)')}</option>
                        </select>
                    </Field>
                    <p className="text-[10px] text-[var(--text-muted)] -mt-1">{t('hc.homeGridFillsTheHome', 'Home grid fills the home screen with app icons in rows, like a real phone. Free placement positions each button by its own X/Y.')}</p>
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('hc.barColor', 'Bar color')} value={ui.phoneButtonBarColor ?? '#00000059'} onChange={v => onUpdate({ phoneButtonBarColor: v })} />
                        <ColorField label={t('hc.iconColor', 'Icon color')} value={ui.phoneButtonIconColor ?? ink.icon} onChange={v => onUpdate({ phoneButtonIconColor: v })} />
                    </div>
                    {ui.phoneButtonLayout === 'grid' && (
                        <div className="space-y-2 border border-[var(--border-subtle)] rounded p-2">
                            <div className="grid grid-cols-2 gap-2">
                                <NumInput label={t('hc.iconsPerRow', 'Icons per row')} value={ui.phoneHomeGridColumns} fallback={3} min={1} max={6} onChange={v => onUpdate({ phoneHomeGridColumns: v })} />
                                <NumInput label={t('hc.iconSize', 'Icon size %')} value={ui.phoneHomeIconSize} fallback={18} min={6} max={40} onChange={v => onUpdate({ phoneHomeIconSize: v })} />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <ColorField label={t('hc.iconBacking', 'Icon backing')} value={ui.phoneHomeIconBgColor ?? '#00000000'} onChange={v => onUpdate({ phoneHomeIconBgColor: v })} />
                                <NumInput label={t('hc.backingRadius', 'Backing radius')} value={ui.phoneHomeIconRadius} fallback={14} min={0} max={60} onChange={v => onUpdate({ phoneHomeIconRadius: v })} />
                            </div>
                            <label className="flex items-center gap-2 text-xs cursor-pointer">
                                <input type="checkbox" checked={ui.phoneHomeShowLabels !== false} onChange={e => onUpdate({ phoneHomeShowLabels: e.target.checked ? undefined : false })} className="w-3.5 h-3.5" /> {t('hc.showLabelsUnderIcons', 'Show labels under icons')}
                            </label>
                            <FontEditor label={t('hc.labelFont', 'Label font')} font={(ui.phoneHomeLabelFont as VNFontSettings) ?? defaultFontSettings} onFontChange={(prop, value) => onUpdate({ phoneHomeLabelFont: { ...((ui.phoneHomeLabelFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })} />
                        </div>
                    )}
                    {buttons.map((b, i) => (
                        <div key={b.id} className="border border-[var(--border-subtle)] rounded p-2 space-y-1.5">
                            <div className="flex items-center gap-1">
                                <input className={inputCls} value={b.label ?? ''} placeholder={t('hc.labelOptional', 'Label (optional)')} onChange={e => updateBtn(i, { label: e.target.value || undefined })} />
                                <button onClick={() => removeBtn(i)} className="p-1 text-red-400 hover:text-red-300" title={t('hc.remove', 'Remove')}><TrashIcon className="w-4 h-4" /></button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <Field label={t('hc.icon', 'Icon')}>
                                    <select className={inputCls} value={b.builtinIcon || ''} onChange={e => updateBtn(i, { builtinIcon: e.target.value || undefined })}>
                                        {PHONE_ICON_KEYS.map(k => <option key={k} value={k}>{PHONE_GLYPHS[k]} {k}</option>)}
                                    </select>
                                </Field>
                                <Field label={t('hc.customIcon', 'Custom icon')}>
                                    <select className={inputCls} value={b.iconImage?.id || ''} onChange={e => updateBtn(i, { iconImage: e.target.value ? { type: 'image', id: e.target.value as VNID } : null })}>
                                        <option value="">{t('hc.useBuiltIn', 'Use built-in')}</option>
                                        {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                                    </select>
                                </Field>
                            </div>
                            {ui.phoneButtonLayout === 'free' && (
                                <div className="grid grid-cols-4 gap-1">
                                    <NumInput label="X %" value={b.x} fallback={8} min={0} max={100} onChange={v => updateBtn(i, { x: v })} />
                                    <NumInput label="Y %" value={b.y} fallback={12} min={0} max={100} onChange={v => updateBtn(i, { y: v })} />
                                    <NumInput label="W %" value={b.width} fallback={14} min={4} max={100} onChange={v => updateBtn(i, { width: v })} />
                                    <NumInput label="H %" value={b.height} fallback={14} min={4} max={100} onChange={v => updateBtn(i, { height: v })} />
                                </div>
                            )}
                            <Field label={t('hc.opens', 'Opens')}>
                                <select className={inputCls} value={b.appId || '__custom__'} onChange={e => {
                                    const v = e.target.value;
                                    if (v === '__custom__') updateBtn(i, { appId: undefined });
                                    else updateBtn(i, { appId: v, builtinIcon: b.builtinIcon || PHONE_APP_CHOICES.find(a => a.id === v)?.glyph, label: b.label || PHONE_APP_CHOICES.find(a => a.id === v)?.label });
                                }}>
                                    {PHONE_APP_CHOICES.map(a => <option key={a.id} value={a.id}>{PHONE_GLYPHS[a.glyph]} {a.label} app</option>)}
                                    <option value="__custom__">{t('hc.customAction', 'Custom action…')}</option>
                                </select>
                            </Field>
                            {!b.appId && (
                                <div>
                                    <span className="text-[10px] text-[var(--text-secondary)]">{t('hc.actionWhenTapped', 'Action when tapped')}</span>
                                    <ActionEditor action={b.action ?? { type: UIActionType.None } as VNUIAction} onActionChange={(a) => updateBtn(i, { action: a.type === UIActionType.None ? undefined : a })} />
                                </div>
                            )}
                        </div>
                    ))}
                    <button onClick={addBtn} className="w-full p-1.5 text-xs rounded bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] flex items-center justify-center gap-1"><PlusIcon className="w-3 h-3" /> {t('hc.addButton', 'Add button')}</button>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.fonts', 'Fonts')}>
                <div className="space-y-2">
                    <FontEditor label={t('hc.headerFont', 'Header font')} font={(ui.phoneTitleFont as VNFontSettings) ?? defaultFontSettings} onFontChange={(prop, value) => onUpdate({ phoneTitleFont: { ...((ui.phoneTitleFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })} />
                    <FontEditor label={t('hc.chatFont', 'Chat font')} font={(ui.phoneFont as VNFontSettings) ?? defaultFontSettings} onFontChange={(prop, value) => onUpdate({ phoneFont: { ...((ui.phoneFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })} />
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.incomingTextBadge', 'Incoming text & badge')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.usedByTheIncomingText', "Used by the \"Incoming Text\" command. The banner slides in when a text arrives; the badge marks unread.")}</p>
                <Field label={t('hc.bannerPosition', 'Banner position')}>
                    <select className={inputCls} value={ui.phoneNotifPosition || 'top'} onChange={e => onUpdate({ phoneNotifPosition: e.target.value as any })}>
                        <option value="top">{t('hc.top', 'Top')}</option>
                        <option value="bottom">{t('hc.bottom', 'Bottom')}</option>
                    </select>
                </Field>
                <div className="grid grid-cols-2 gap-2">
                    <ColorField label={t('hc.bannerColor', 'Banner color')} value={ui.phoneNotifColor ?? '#12141a'} onChange={v => onUpdate({ phoneNotifColor: v })} />
                    <ColorField label={t('hc.bannerText', 'Banner text')} value={ui.phoneNotifTextColor ?? '#ffffff'} onChange={v => onUpdate({ phoneNotifTextColor: v })} />
                </div>
                <Field label={t('hc.defaultDingSound', 'Default ding sound')}>
                    <select className={inputCls} value={ui.phoneNotifSoundId || ''} onChange={e => onUpdate({ phoneNotifSoundId: (e.target.value || null) as any })}>
                        <option value="">{t('hc.none', 'None')}</option>
                        {(assetValues(project.audio) as any[]).map(a => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                    </select>
                </Field>
                <NumInput label={t('hc.autoDismissMs0Stay', 'Auto-dismiss (ms, 0 = stay)')} value={ui.phoneNotifAutoMs} fallback={6000} min={0} max={60000} onChange={v => onUpdate({ phoneNotifAutoMs: v })} />
                <hr className="border-[var(--border-subtle)] my-2" />
                <div className="grid grid-cols-2 gap-2">
                    <ColorField label={t('hc.badgeColor', 'Badge color')} value={ui.phoneBadgeColor ?? '#ef4444'} onChange={v => onUpdate({ phoneBadgeColor: v })} />
                    <ColorField label={t('hc.badgeText', 'Badge text')} value={ui.phoneBadgeTextColor ?? '#ffffff'} onChange={v => onUpdate({ phoneBadgeTextColor: v })} />
                </div>
                <Field label={t('hc.badgeStyle', 'Badge style')}>
                    <select className={inputCls} value={ui.phoneBadgeShape || 'dot'} onChange={e => onUpdate({ phoneBadgeShape: e.target.value as any })}>
                        <option value="dot">{t('hc.dot', 'Dot')}</option>
                        <option value="count">{t('hc.count', 'Count')}</option>
                        <option value="ring">{t('hc.ringHollow', 'Ring (hollow)')}</option>
                        <option value="square">{t('hc.roundedSquare', 'Rounded square')}</option>
                        <option value="icon">{t('hc.icon', 'Icon')}</option>
                        <option value="pulse">{t('hc.pulsingDot', 'Pulsing dot')}</option>
                    </select>
                </Field>
                {ui.phoneBadgeShape === 'icon' && (
                    <Field label={t('hc.badgeIcon', 'Badge icon')}>
                        <select className={inputCls} value={ui.phoneBadgeIcon || ''} onChange={e => onUpdate({ phoneBadgeIcon: e.target.value || undefined })}>
                            <option value="">{t('hc.default', '💬 default')}</option>
                            {PHONE_ICON_KEYS.map(k => <option key={k} value={k}>{PHONE_GLYPHS[k]} {k}</option>)}
                        </select>
                    </Field>
                )}
                <div className="grid grid-cols-2 gap-2">
                    <Field label={t('hc.captionUnderBadge', 'Caption (under badge)')}><input className={inputCls} value={ui.phoneBadgeLabel ?? ''} placeholder='e.g. "Messages"' onChange={e => onUpdate({ phoneBadgeLabel: e.target.value || undefined })} /></Field>
                    <ColorField label={t('hc.captionColor', 'Caption color')} value={ui.phoneBadgeLabelColor ?? '#ffffff'} onChange={v => onUpdate({ phoneBadgeLabelColor: v })} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                    <NumInput label={t('hc.badgeSizePx', 'Badge size (px)')} value={ui.phoneBadgeSize} fallback={16} min={6} max={48} onChange={v => onUpdate({ phoneBadgeSize: v })} />
                    <NumInput label={t('hc.badgeX', 'Badge X (%)')} value={ui.phoneBadgeX} fallback={95} min={0} max={100} onChange={v => onUpdate({ phoneBadgeX: v })} />
                    <NumInput label={t('hc.badgeY', 'Badge Y (%)')} value={ui.phoneBadgeY} fallback={4} min={0} max={100} onChange={v => onUpdate({ phoneBadgeY: v })} />
                </div>
                <ColorField label={t('hc.typingDotsColor', 'Typing dots color')} value={ui.phoneTypingColor ?? '#ffffff'} onChange={v => onUpdate({ phoneTypingColor: v })} />
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.incomingCall', 'Incoming call')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.usedByTheIncomingCall', 'Used by the "Incoming Call" command (full-screen accept/decline, or a corner ring).')}</p>
                <ColorField label={t('hc.callBackground', 'Call background')} value={ui.phoneCallBgColor ?? '#080a0e'} onChange={v => onUpdate({ phoneCallBgColor: v })} />
                <Field label={t('hc.callBackgroundImage', 'Call background image')}>
                    <select className={inputCls} value={ui.phoneCallBgImage?.id || ''} onChange={e => onUpdate({ phoneCallBgImage: e.target.value ? { type: 'image', id: e.target.value as VNID } : null })}>
                        <option value="">{t('hc.noneSolidColor', 'None (solid color)')}</option>
                        {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                    </select>
                </Field>
                <Field label={t('hc.defaultRingtone', 'Default ringtone')}>
                    <select className={inputCls} value={ui.phoneCallRingtoneId || ''} onChange={e => onUpdate({ phoneCallRingtoneId: (e.target.value || null) as any })}>
                        <option value="">{t('hc.none', 'None')}</option>
                        {(assetValues(project.audio) as any[]).map(a => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                    </select>
                </Field>
                <Field label={t('hc.callerPortraitShape', 'Caller portrait shape')}>
                    <select className={inputCls} value={ui.phoneCallPortraitShape || 'circle'} onChange={e => onUpdate({ phoneCallPortraitShape: e.target.value as any })}>
                        <option value="circle">{t('hc.circle', 'Circle')}</option>
                        <option value="square">{t('hc.roundedSquare', 'Rounded square')}</option>
                    </select>
                </Field>
                <FontEditor label={t('hc.callerNameFont', 'Caller name font')} font={(ui.phoneCallNameFont as VNFontSettings) ?? defaultFontSettings} onFontChange={(prop, value) => onUpdate({ phoneCallNameFont: { ...((ui.phoneCallNameFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })} />
                <hr className="border-[var(--border-subtle)] my-2" />
                <div className="grid grid-cols-2 gap-2">
                    <Field label={t('hc.acceptLabel', 'Accept label')}><input className={inputCls} value={ui.phoneCallAcceptLabel ?? ''} placeholder={t('hc.accept', 'Accept')} onChange={e => onUpdate({ phoneCallAcceptLabel: e.target.value })} /></Field>
                    <ColorField label={t('hc.acceptColor', 'Accept color')} value={ui.phoneCallAcceptColor ?? '#22c55e'} onChange={v => onUpdate({ phoneCallAcceptColor: v })} />
                </div>
                <Field label={t('hc.acceptIcon', 'Accept icon')}>
                    <select className={inputCls} value={ui.phoneCallAcceptIcon || ''} onChange={e => onUpdate({ phoneCallAcceptIcon: e.target.value || undefined })}>
                        <option value="">{t('hc.default2', '📞 default')}</option>
                        {PHONE_ICON_KEYS.map(k => <option key={k} value={k}>{PHONE_GLYPHS[k]} {k}</option>)}
                    </select>
                </Field>
                <div className="grid grid-cols-2 gap-2">
                    <Field label={t('hc.declineLabel', 'Decline label')}><input className={inputCls} value={ui.phoneCallDeclineLabel ?? ''} placeholder={t('hc.decline', 'Decline')} onChange={e => onUpdate({ phoneCallDeclineLabel: e.target.value })} /></Field>
                    <ColorField label={t('hc.declineColor', 'Decline color')} value={ui.phoneCallDeclineColor ?? '#ef4444'} onChange={v => onUpdate({ phoneCallDeclineColor: v })} />
                </div>
                <Field label={t('hc.declineIcon', 'Decline icon')}>
                    <select className={inputCls} value={ui.phoneCallDeclineIcon || ''} onChange={e => onUpdate({ phoneCallDeclineIcon: e.target.value || undefined })}>
                        <option value="">{t('hc.default3', '⊘ default')}</option>
                        {PHONE_ICON_KEYS.map(k => <option key={k} value={k}>{PHONE_GLYPHS[k]} {k}</option>)}
                    </select>
                </Field>
                <hr className="border-[var(--border-subtle)] my-2" />
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.inCallTranscriptScriptedCall', 'In-call transcript (scripted call conversations play on the phone\'s call screen).')}</p>
                <div className="grid grid-cols-2 gap-2">
                    <Field label={t('hc.endCallLabel', 'End Call label')}><input className={inputCls} value={ui.phoneCallEndLabel ?? ''} placeholder={t('hc.endCall', 'End Call')} onChange={e => onUpdate({ phoneCallEndLabel: e.target.value || undefined })} /></Field>
                    <ColorField label={t('hc.endCallColor', 'End Call color')} value={ui.phoneCallEndColor ?? '#ef4444'} onChange={v => onUpdate({ phoneCallEndColor: v })} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <ColorField label={t('hc.callTimer', 'Call timer')} value={ui.phoneCallTimerColor ?? ink.timer} onChange={v => onUpdate({ phoneCallTimerColor: v })} />
                    <Field label={t('hc.callingText', '"Calling…" text')}><input className={inputCls} value={ui.phoneCallDialingText ?? ''} placeholder={t('hc.calling', 'Calling…')} onChange={e => onUpdate({ phoneCallDialingText: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.incomingCallText', '"Incoming call" text')}><input className={inputCls} value={ui.phoneIncomingCallText ?? ''} placeholder={t('hc.incomingCall', 'Incoming call…')} onChange={e => onUpdate({ phoneIncomingCallText: e.target.value || undefined })} /></Field>
                    <div className="grid grid-cols-2 gap-2">
                        <Field label={t('hc.missedCallLabel', 'Missed-call title')}><input className={inputCls} value={ui.phoneMissedCallLabel ?? ''} placeholder={t('hc.missedCall', 'Missed call')} onChange={e => onUpdate({ phoneMissedCallLabel: e.target.value || undefined })} /></Field>
                        <Field label={t('hc.unknownCallerLabel', 'Unknown-caller text')}><input className={inputCls} value={ui.phoneUnknownCallerLabel ?? ''} placeholder={t('hc.unknownCaller', 'Unknown caller')} onChange={e => onUpdate({ phoneUnknownCallerLabel: e.target.value || undefined })} /></Field>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <Field label={t('hc.unknownNameLabel', 'Unknown-name fallback')}><input className={inputCls} value={ui.phoneUnknownNameLabel ?? ''} placeholder={t('hc.unknown', 'Unknown')} onChange={e => onUpdate({ phoneUnknownNameLabel: e.target.value || undefined })} /></Field>
                        <Field label={t('hc.callEndedLabel', '"Call ended" text')}><input className={inputCls} value={ui.phoneCallEndedLabel ?? ''} placeholder={t('hc.callEnded', 'Call ended')} onChange={e => onUpdate({ phoneCallEndedLabel: e.target.value || undefined })} /></Field>
                    </div>
                    <Field label={t('hc.noActiveCallText', 'No-active-call text')}><input className={inputCls} value={ui.phoneNoActiveCallText ?? ''} placeholder={t('hc.noActiveCall', 'No active call')} onChange={e => onUpdate({ phoneNoActiveCallText: e.target.value || undefined })} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <ColorField label={t('hc.theirLineBubble', 'Their line bubble')} value={ui.phoneCallLineIncomingColor ?? '#2a2f3a'} onChange={v => onUpdate({ phoneCallLineIncomingColor: v })} />
                    <ColorField label={t('hc.yourLineBubble', 'Your line bubble')} value={ui.phoneCallLineOutgoingColor ?? '#2f6bff'} onChange={v => onUpdate({ phoneCallLineOutgoingColor: v })} />
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.wallpapersSettingsApp', 'Wallpapers & Settings app')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.givePlayersWallpapersToChoose', 'Give players wallpapers to choose from — a')} <b>{t('hc.settingsApp', 'Settings app')}</b> {t('hc.appearsOnThePhoneAdd', 'appears on the phone (add an app button that opens "Settings"). Their pick is remembered in saves. Wallpapers with conditions unlock over the story.')}</p>
                <Field label={t('hc.settingsHeader', 'Settings header')}><input className={inputCls} value={ui.phoneSettingsHeader ?? ''} placeholder={t('hc.headerOffPlaceholder', 'None — type to show one')} onChange={e => onUpdate({ phoneSettingsHeader: e.target.value || undefined })} /></Field>
                <Field label={t('hc.wallpaperSectionLabel', 'Wallpaper section label')}><input className={inputCls} value={ui.phoneSettingsWallpaperLabel ?? ''} placeholder={t('hc.wallpaper', 'Wallpaper')} onChange={e => onUpdate({ phoneSettingsWallpaperLabel: e.target.value || undefined })} /></Field>
                <Field label={t('hc.defaultWallpaperLabel', 'Default tile label')}><input className={inputCls} value={ui.phoneDefaultWallpaperLabel ?? ''} placeholder={t('hc.defaultLabel', 'Default')} onChange={e => onUpdate({ phoneDefaultWallpaperLabel: e.target.value || undefined })} /></Field>
                {(ui.phoneWallpapers || []).map((w, i) => (
                    <div key={w.id} className="border border-[var(--border-subtle)] rounded p-2 space-y-1.5 mb-1.5">
                        <div className="flex items-center gap-1">
                            <input className={inputCls} value={w.name ?? ''} placeholder={t('hc.nameOptional', 'Name (optional)')} onChange={e => onUpdate({ phoneWallpapers: (ui.phoneWallpapers || []).map((x, xi) => xi === i ? { ...x, name: e.target.value || undefined } : x) })} />
                            <button onClick={() => onUpdate({ phoneWallpapers: (ui.phoneWallpapers || []).filter((_, xi) => xi !== i) })} className="p-1 text-red-400 hover:text-red-300" title={t('hc.remove', 'Remove')}><TrashIcon className="w-4 h-4" /></button>
                        </div>
                        <Field label={t('hc.imageVideo', 'Image / video')}>
                            <PhoneBgSelect project={project} value={w.image} onChange={ref => onUpdate({ phoneWallpapers: (ui.phoneWallpapers || []).map((x, xi) => xi === i ? { ...x, image: ref || x.image } : x) })} />
                        </Field>
                        <ConditionsEditor collapsible title={t('hc.unlockedWhen', 'Unlocked when…')} conditions={w.conditions || []} project={project} onChange={cond => onUpdate({ phoneWallpapers: (ui.phoneWallpapers || []).map((x, xi) => xi === i ? { ...x, conditions: cond && cond.length ? cond : undefined } : x) })} />
                    </div>
                ))}
                <button onClick={() => onUpdate({ phoneWallpapers: [...(ui.phoneWallpapers || []), { id: `wp-${Math.random().toString(36).slice(2, 9)}`, image: { type: 'image', id: '' as VNID } }] })} className="w-full p-1.5 text-xs rounded bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] flex items-center justify-center gap-1"><PlusIcon className="w-3 h-3" /> {t('hc.addWallpaperOption', 'Add wallpaper option')}</button>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.homeWidgets', 'Home widgets')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.decorativePieces', "Add a clock, your own text (it can show {variables}) or an image to the phone’s home screen. Positions are a percentage of the phone screen.")}</p>
                {(ui.phoneHomeWidgets || []).map((w, i) => {
                    const patchW = (patch: any) => onUpdate({ phoneHomeWidgets: (ui.phoneHomeWidgets || []).map((x, xi) => xi === i ? { ...x, ...patch } : x) });
                    return (
                        <div key={w.id} className="border border-[var(--border-subtle)] rounded p-2 space-y-1.5 mb-1.5">
                            <div className="flex items-center gap-1">
                                <select className={inputCls} value={w.type} onChange={e => patchW({ type: e.target.value })}>
                                    <option value="clock">{t('hc.clock', '🕐 Clock')}</option>
                                    <option value="text">{t('hc.text', 'Text')}</option>
                                    <option value="image">{t('hc.image', 'Image')}</option>
                                </select>
                                <button onClick={() => onUpdate({ phoneHomeWidgets: (ui.phoneHomeWidgets || []).filter((_, xi) => xi !== i) })} className="p-1 text-red-400 hover:text-red-300" title={t('hc.remove', 'Remove')}><TrashIcon className="w-4 h-4" /></button>
                            </div>
                            {w.type === 'text' && <input className={inputCls} value={w.text ?? ''} placeholder={t('hc.textVariablesWork', 'Text ({variables} work)')} onChange={e => patchW({ text: e.target.value })} />}
                            {w.type === 'image' && <PhoneBgSelect project={project} value={w.image || null} onChange={ref => patchW({ image: ref })} />}
                            <div className="grid grid-cols-4 gap-1">
                                <NumInput label="X %" value={w.x} fallback={10} min={0} max={100} onChange={v => patchW({ x: v })} />
                                <NumInput label="Y %" value={w.y} fallback={8} min={0} max={100} onChange={v => patchW({ y: v })} />
                                <NumInput label="W %" value={w.width} fallback={80} min={2} max={100} onChange={v => patchW({ width: v })} />
                                <NumInput label="H %" value={w.height} fallback={10} min={2} max={100} onChange={v => patchW({ height: v })} />
                            </div>
                            {w.type !== 'image' && (
                                <div className="grid grid-cols-2 gap-2">
                                    <ColorField label={t('hc.color', 'Color')} value={w.color ?? '#ffffff'} onChange={v => patchW({ color: v })} />
                                    <div><FontEditor label={t('hc.font', 'Font')} font={(w.font as VNFontSettings) ?? defaultFontSettings} onFontChange={(prop, value) => patchW({ font: { ...((w.font as VNFontSettings) ?? defaultFontSettings), [prop]: value } })} /></div>
                                </div>
                            )}
                            <ConditionsEditor collapsible title={t('hc.showWhen', 'Show when…')} conditions={w.conditions || []} project={project} onChange={cond => patchW({ conditions: cond && cond.length ? cond : undefined })} />
                        </div>
                    );
                })}
                <button onClick={() => onUpdate({ phoneHomeWidgets: [...(ui.phoneHomeWidgets || []), { id: `hw-${Math.random().toString(36).slice(2, 9)}`, type: 'clock' as const, x: 10, y: 8, width: 80, height: 12 }] })} className="w-full p-1.5 text-xs rounded bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] flex items-center justify-center gap-1"><PlusIcon className="w-3 h-3" /> {t('hc.addWidget', 'Add widget')}</button>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.mapApp', 'Map app')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.freeRoamTravelFromThe', 'Free-roam travel from the phone: the player opens the Map app and taps a location to go there. Design maps in')} <b>{t('hc.systemsMapsTravel', 'Systems → Maps & Travel')}</b>{t('hc.browsingIsAlwaysAllowed', "; browsing is always allowed, traveling honors the gate below.")}</p>
                <Field label={t('hc.mapShownInTheApp', 'Map shown in the app')}>
                    <select className={inputCls} value={ui.phoneMapId || ''} onChange={e => onUpdate({ phoneMapId: (e.target.value || null) as any })}>
                        <option value="">{t('hc.noneMapAppDisabled', 'None (Map app disabled)')}</option>
                        {(Object.values(project.maps || {}) as any[]).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                </Field>
                <Field label={t('hc.header', 'Header')}><input className={inputCls} value={ui.phoneMapHeader ?? ''} placeholder={t('hc.map', 'Map')} onChange={e => onUpdate({ phoneMapHeader: e.target.value || undefined })} /></Field>
                <ConditionsEditor collapsible title={t('hc.travelAllowedWhen', 'Travel allowed when…')} hint={t('hc.leaveEmptyAlwaysEG', 'Leave empty to always allow travel. Example: require “can_travel is true”, then turn that variable on with Set Variable when the story allows it.')} conditions={ui.phoneMapTravelConditions || []} project={project} onChange={cond => onUpdate({ phoneMapTravelConditions: cond && cond.length ? cond : undefined })} />
                <Field label={t('hc.blockedTravelMessage', 'Blocked-travel message')}><input className={inputCls} value={ui.phoneMapTravelLockedText ?? ''} placeholder={t('hc.youCanTLeaveRight', 'You can\'t leave right now.')} onChange={e => onUpdate({ phoneMapTravelLockedText: e.target.value || undefined })} /></Field>
                <div className="grid grid-cols-3 gap-2">
                    <Field label={t('hc.zoomInTip', 'Zoom-in tip')}><input className={inputCls} value={(ui as any).mapZoomInLabel ?? ''} placeholder={t('hc.zoomIn', 'Zoom in')} onChange={e => onUpdate({ mapZoomInLabel: e.target.value || undefined } as any)} /></Field>
                    <Field label={t('hc.zoomOutTip', 'Zoom-out tip')}><input className={inputCls} value={(ui as any).mapZoomOutLabel ?? ''} placeholder={t('hc.zoomOut', 'Zoom out')} onChange={e => onUpdate({ mapZoomOutLabel: e.target.value || undefined } as any)} /></Field>
                    <Field label={t('hc.zoomResetTip', 'Reset tip')}><input className={inputCls} value={(ui as any).mapZoomResetLabel ?? ''} placeholder={t('hc.resetZoom', 'Reset zoom')} onChange={e => onUpdate({ mapZoomResetLabel: e.target.value || undefined } as any)} /></Field>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.galleryApp', 'Gallery app')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.thePhoneSGallery', 'The phone\'s Gallery:')} <b>{t('hc.photos', "Photos")}</b> {t('hc.collectsEveryPhotoCharactersText', "collects every photo characters text the player;")} <b>{t('hc.collection', 'Collection')}</b> {t('hc.mirrorsTheProjectSCg', 'mirrors the project\'s CG Gallery (same unlocks). Open it with an app button set to "Gallery app".')}</p>
                <Field label={t('hc.header', 'Header')}><input className={inputCls} value={ui.phoneGalleryHeader ?? ''} placeholder={t('hc.headerOffPlaceholder', 'None — type to show one')} onChange={e => onUpdate({ phoneGalleryHeader: e.target.value || undefined })} /></Field>
                <div className="grid grid-cols-2 gap-2">
                    <NumInput label={t('hc.columns', 'Columns')} value={ui.phoneGalleryColumns} fallback={3} min={1} max={6} onChange={v => onUpdate({ phoneGalleryColumns: v })} />
                    <Field label={t('hc.showCgTab', 'Show CG tab')}>
                        <select className={inputCls} value={ui.phoneGalleryShowCG === false ? 'no' : 'yes'} onChange={e => onUpdate({ phoneGalleryShowCG: e.target.value === 'no' ? false : undefined })}>
                            <option value="yes">{t('hc.yesWhenACgGallery', 'Yes (when a CG gallery exists)')}</option>
                            <option value="no">{t('hc.noPhotosOnly', 'No (photos only)')}</option>
                        </select>
                    </Field>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <Field label={t('hc.photosTabLabel', 'Photos tab label')}><input className={inputCls} value={ui.phoneGalleryPhotosLabel ?? ''} placeholder={t('hc.photos', 'Photos')} onChange={e => onUpdate({ phoneGalleryPhotosLabel: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.cgTabLabel', 'CG tab label')}><input className={inputCls} value={ui.phoneGalleryCGLabel ?? ''} placeholder={t('hc.collection', 'Collection')} onChange={e => onUpdate({ phoneGalleryCGLabel: e.target.value || undefined })} /></Field>
                </div>
                <Field label={t('hc.emptyText', 'Empty text')}><input className={inputCls} value={ui.phoneGalleryEmptyText ?? ''} placeholder={t('hc.noPhotosYet', 'No photos yet')} onChange={e => onUpdate({ phoneGalleryEmptyText: e.target.value || undefined })} /></Field>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.messagesAppThreadsInbox', 'Messages app (threads inbox)')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.theMessagesAppOpensTo', "Messages opens to an inbox: one row per conversation, with a preview and an unread badge. Tapping a row opens the chat. Rows use the Contacts colors.")}</p>
                <Field label={t('hc.header', 'Header')}><input className={inputCls} value={ui.phoneMessagesHeader ?? ''} placeholder={t('hc.messages', 'Messages')} onChange={e => onUpdate({ phoneMessagesHeader: e.target.value || undefined })} /></Field>
                <Field label={t('hc.emptyText', 'Empty text')}><input className={inputCls} value={ui.phoneMessagesEmptyText ?? ''} placeholder={t('hc.noMessagesYet', 'No messages yet')} onChange={e => onUpdate({ phoneMessagesEmptyText: e.target.value || undefined })} /></Field>
                <Field label={t('hc.newConversationHint', 'New-conversation hint')}><input className={inputCls} value={ui.phoneMessagesNewHint ?? ''} placeholder={t('hc.newConversation', 'New conversation')} onChange={e => onUpdate({ phoneMessagesNewHint: e.target.value || undefined })} /></Field>
                <div className="grid grid-cols-2 gap-2">
                    <Field label={t('hc.photoPreviewLabel', 'Photo preview label')}><input className={inputCls} value={ui.phonePhotoPreviewLabel ?? ''} placeholder={t('hc.photoPreview', '📷 Photo')} onChange={e => onUpdate({ phonePhotoPreviewLabel: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.newMessageTooltip', 'Badge tooltip')}><input className={inputCls} value={ui.phoneNewMessageTooltip ?? ''} placeholder={t('hc.newMessage', 'New message')} onChange={e => onUpdate({ phoneNewMessageTooltip: e.target.value || undefined })} /></Field>
                </div>
                <Field label={t('hc.backTooltip', 'Back-arrow tooltip')}><input className={inputCls} value={ui.phoneBackTooltip ?? ''} placeholder={t('hc.back', 'Back')} onChange={e => onUpdate({ phoneBackTooltip: e.target.value || undefined })} /></Field>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.recentsHistory', 'Recents (history)')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.theCallLogViewOpened', 'The call log view, opened by a phone button with the "Show Phone History" action.')}</p>
                <Field label={t('hc.header', 'Header')}><input className={inputCls} value={ui.phoneHistoryHeader ?? ''} placeholder={t('hc.headerOffPlaceholder', 'None — type to show one')} onChange={e => onUpdate({ phoneHistoryHeader: e.target.value })} /></Field>
                <div className="grid grid-cols-2 gap-2">
                    <Field label={t('hc.notificationsHeader', 'Notifications header')}><input className={inputCls} value={ui.phoneNotificationsHeader ?? ''} placeholder={t('hc.notifications', 'Notifications')} onChange={e => onUpdate({ phoneNotificationsHeader: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.callsHeader', 'Calls header')}><input className={inputCls} value={ui.phoneCallsHeader ?? ''} placeholder={t('hc.calls', 'Calls')} onChange={e => onUpdate({ phoneCallsHeader: e.target.value || undefined })} /></Field>
                </div>
                <Field label={t('hc.noRecentCallsText', 'Empty-list text')}><input className={inputCls} value={ui.phoneNoRecentCallsText ?? ''} placeholder={t('hc.noRecentCalls', 'No recent calls')} onChange={e => onUpdate({ phoneNoRecentCallsText: e.target.value || undefined })} /></Field>
                <div className="grid grid-cols-3 gap-2">
                    <Field label={t('hc.statusMissed', '"missed"')}><input className={inputCls} value={ui.phoneCallStatusMissed ?? ''} placeholder={t('hc.missedWord', 'missed')} onChange={e => onUpdate({ phoneCallStatusMissed: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.statusAccepted', '"accepted"')}><input className={inputCls} value={ui.phoneCallStatusAccepted ?? ''} placeholder={t('hc.acceptedWord', 'accepted')} onChange={e => onUpdate({ phoneCallStatusAccepted: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.statusDeclined', '"declined"')}><input className={inputCls} value={ui.phoneCallStatusDeclined ?? ''} placeholder={t('hc.declinedWord', 'declined')} onChange={e => onUpdate({ phoneCallStatusDeclined: e.target.value || undefined })} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <ColorField label={t('hc.rowColor', 'Row color')} value={ui.phoneHistoryRowColor ?? '#ffffff10'} onChange={v => onUpdate({ phoneHistoryRowColor: v })} />
                    <ColorField label={t('hc.rowText', 'Row text')} value={ui.phoneHistoryTextColor ?? ink.row(ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)')} onChange={v => onUpdate({ phoneHistoryTextColor: v })} />
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.contacts', 'Contacts')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.theContactsAppOpenIt', 'The Contacts app — open it with a phone button using the "Show Phone Contacts" action. Each contact offers Call + Message. Switch the canvas to the')} <b>{t('hc.contacts', 'Contacts')}</b> {t('hc.viewToDragResizeThe', 'view to drag/resize the list area.')}</p>
                {ui.phoneContactsRegion && (
                    <button className="mb-1 text-[10px] px-2 py-1 rounded bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] hover:bg-white/10" onClick={() => onUpdate({ phoneContactsRegion: undefined })}>{t('hc.resetListToFillThe', 'Reset list to fill the screen')}</button>
                )}
                <Field label={t('hc.header', 'Header')}><input className={inputCls} value={ui.phoneContactsHeader ?? ''} placeholder={t('hc.headerOffPlaceholder', 'None — type to show one')} onChange={e => onUpdate({ phoneContactsHeader: e.target.value || undefined })} /></Field>
                <div className="grid grid-cols-2 gap-2">
                    <ColorField label={t('hc.rowColor', 'Row color')} value={ui.phoneContactRowColor ?? '#ffffff10'} onChange={v => onUpdate({ phoneContactRowColor: v })} />
                    <ColorField label={t('hc.rowText', 'Row text')} value={ui.phoneContactTextColor ?? ui.phoneHistoryTextColor ?? ink.row(ui.phoneContactRowColor || ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)')} onChange={v => onUpdate({ phoneContactTextColor: v })} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <Field label={t('hc.callButtonLabel', 'Call button label')}><input className={inputCls} value={ui.phoneContactCallLabel ?? ''} placeholder={t('hc.call', 'Call')} onChange={e => onUpdate({ phoneContactCallLabel: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.messageButtonLabel', 'Message button label')}><input className={inputCls} value={ui.phoneContactMessageLabel ?? ''} placeholder={t('hc.message', 'Message')} onChange={e => onUpdate({ phoneContactMessageLabel: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.noContactsText', 'Empty-list text')}><input className={inputCls} value={ui.phoneNoContactsText ?? ''} placeholder={t('hc.noContacts', 'No contacts')} onChange={e => onUpdate({ phoneNoContactsText: e.target.value || undefined })} /></Field>
                </div>
                <FontEditor label={t('hc.contactNameFont', 'Contact name font')} font={(ui.phoneContactNameFont as VNFontSettings) ?? defaultFontSettings} onFontChange={(prop, value) => onUpdate({ phoneContactNameFont: { ...((ui.phoneContactNameFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })} />
                <FontEditor label={t('hc.contactStatusFont', 'Contact status font')} font={(ui.phoneContactStatusFont as VNFontSettings) ?? defaultFontSettings} onFontChange={(prop, value) => onUpdate({ phoneContactStatusFont: { ...((ui.phoneContactStatusFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })} />
                <div className="mt-2 flex flex-col gap-2">
                    {(ui.phoneContacts || []).map((c, i) => {
                        const update = (patch: Partial<PhoneContact>) => onUpdate({ phoneContacts: (ui.phoneContacts || []).map((x, idx) => idx === i ? { ...x, ...patch } : x) });
                        return (
                            <div key={c.id} className="rounded border border-[var(--border-subtle)] p-2 flex flex-col gap-2" style={{ background: 'var(--bg-primary)' }}>
                                <div className="flex items-center gap-2">
                                    <select className={inputCls + ' flex-1'} value={c.characterId || ''} onChange={e => update({ characterId: e.target.value as VNID })}>
                                        <option value="">{t('hc.pickACharacter', '— pick a character —')}</option>
                                        {(Object.values(project.characters) as any[]).map(ch => <option key={ch.id} value={ch.id}>{ch.name}</option>)}
                                    </select>
                                    <label className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)]"><input type="checkbox" checked={!!c.pinned} onChange={e => update({ pinned: e.target.checked || undefined })} />{t('hc.pin', 'Pin')}</label>
                                    <button onClick={() => onUpdate({ phoneContacts: (ui.phoneContacts || []).filter((_, idx) => idx !== i) })} className="text-red-400 hover:text-red-300 text-xs px-1" title={t('hc.remove', 'Remove')}>✕</button>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <Field label={t('hc.nameOptional', 'Name (optional)')}><input className={inputCls} value={c.displayName ?? ''} placeholder={t('hc.characterName', '(character name)')} onChange={e => update({ displayName: e.target.value || undefined })} /></Field>
                                    <Field label={t('hc.statusLine', 'Status line')}><input className={inputCls} value={c.statusText ?? ''} placeholder={t('hc.egAffection', 'e.g. Affection: {mia_love}')} onChange={e => update({ statusText: e.target.value || undefined })} /></Field>
                                </div>
                                <div className="flex gap-3 text-[10px] text-[var(--text-secondary)]">
                                    <label className="flex items-center gap-1"><input type="checkbox" checked={!!c.hideCall} onChange={e => update({ hideCall: e.target.checked || undefined })} />{t('hc.hideCall', 'Hide Call')}</label>
                                    <label className="flex items-center gap-1"><input type="checkbox" checked={!!c.hideMessage} onChange={e => update({ hideMessage: e.target.checked || undefined })} />{t('hc.hideMessage', 'Hide Message')}</label>
                                </div>
                                {c.characterId && <PhonePortraitPicker senderId={c.characterId} value={c.avatar} onChange={v => update({ avatar: v })} project={project} t={t} />}
                                <Field label={t('hc.chatBackgroundThisThread', 'Chat background (this thread)')}>
                                    <PhoneBgSelect project={project} cls={inputCls} value={c.chatBackground} onChange={v => update({ chatBackground: v })} />
                                </Field>
                                <CollapsibleSection title={t('hc.callConversations', 'Call conversations')} badge={String((c.callConversations || []).length)}
                                    summary={(c.callConversations || []).length ? undefined : t('hc.noneLower', 'none')}>
                                    <PhoneConversationListEditor entries={c.callConversations} onChange={list => update({ callConversations: list as any })} project={project} t={t} cls={inputCls} kind="call"
                                        studioTitle={t('hc.callConversationsTitle', '{{name}} — Call conversations', { name: c.displayName || (project.characters as any)[c.characterId]?.name || t('hc.contact', 'Contact') })} />
                                </CollapsibleSection>
                                <CollapsibleSection title={t('hc.textConversations', 'Text conversations')} badge={String((c.textConversations || []).length)}
                                    summary={(c.textConversations || []).length ? undefined : t('hc.noneLower', 'none')}>
                                    <PhoneConversationListEditor entries={c.textConversations} onChange={list => update({ textConversations: list as any })} project={project} t={t} cls={inputCls} kind="text"
                                        studioTitle={t('hc.textConversationsTitle', '{{name}} — Text conversations', { name: c.displayName || (project.characters as any)[c.characterId]?.name || t('hc.contact', 'Contact') })} />
                                </CollapsibleSection>
                                {!!c.callConversation?.lines?.length && (
                                    <CollapsibleSection title={t('hc.legacyCallConversation', '(Legacy) Call conversation')} summary={t('hc.nLinesAlwaysFallback', '{{n}} lines · always the fallback', { n: c.callConversation.lines.length })}>
                                        <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.thisSingleConversationPredatesThe', 'This older single conversation plays when nothing in the list above matches. Move it into the list to give it conditions.')}</p>
                                        <button className="mb-1 text-[10px] px-2 py-1 rounded bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] hover:bg-white/10"
                                            onClick={() => update({ callConversations: [...(c.callConversations || []), { id: `pcv-${Date.now()}` as VNID, name: 'Default call', conversation: c.callConversation! }], callConversation: undefined })}>
                                            {t('hc.moveIntoTheList', 'Move into the list ↑')}
                                        </button>
                                        <PhoneCallConversationEditor conversation={c.callConversation} onChange={conv => update({ callConversation: conv?.lines?.length ? conv : undefined })} project={project} t={t} />
                                    </CollapsibleSection>
                                )}
                                {!c.callConversation?.lines?.length && !(c.callConversations || []).length && (
                                    <div>
                                        <div className="text-[10px] text-[var(--text-muted)] mb-0.5">{t('hc.whenCallIsTappedAfter', 'When "Call" is tapped (after the Calling… screen)')}</div>
                                        <ActionEditor action={c.callAction ?? { type: UIActionType.None } as VNUIAction} onActionChange={(a) => update({ callAction: a.type === UIActionType.None ? undefined : a })} />
                                    </div>
                                )}
                                <ConditionsEditor conditions={c.conditions} project={project} onChange={cond => update({ conditions: cond && cond.length ? cond : undefined })} collapsible title={t('hc.unlockConditions', 'Unlock conditions')} />
                            </div>
                        );
                    })}
                    <button onClick={() => onUpdate({ phoneContacts: [...(ui.phoneContacts || []), { id: `pc-${Date.now()}` as VNID, characterId: '' as VNID }] })} className="text-xs px-2 py-1 rounded border border-dashed border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{t('hc.addContact', '+ Add contact')}</button>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.groupChats', 'Group chats')} badge={String((ui.phoneGroups || []).length)}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.groupChatsHint', 'Group chats show in Messages. To post in one, pick it as the Chat on Show Phone Message or Incoming Text, or give it text conversations here.')}</p>
                <div className="flex flex-col gap-2">
                    {(ui.phoneGroups || []).map((g, i) => {
                        const update = (patch: Partial<PhoneGroupChat>) => onUpdate({ phoneGroups: (ui.phoneGroups || []).map((x, idx) => idx === i ? { ...x, ...patch } : x) });
                        const members = g.memberIds || [];
                        return (
                            <div key={g.id} className="rounded border border-[var(--border-subtle)] p-2 flex flex-col gap-2" style={{ background: 'var(--bg-primary)' }}>
                                <div className="flex items-center gap-2">
                                    <input className={inputCls + ' flex-1'} value={g.name} placeholder={t('hc.groupName', 'Group name')} aria-label={t('hc.groupName', 'Group name')} onChange={e => update({ name: e.target.value })} />
                                    <label className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)]"><input type="checkbox" checked={!!g.pinned} onChange={e => update({ pinned: e.target.checked || undefined })} />{t('hc.pin', 'Pin')}</label>
                                    <button onClick={() => onUpdate({ phoneGroups: (ui.phoneGroups || []).filter((_, idx) => idx !== i) })} className="text-red-400 hover:text-red-300 text-xs px-1" title={t('hc.remove', 'Remove')}>✕</button>
                                </div>
                                <div>
                                    <div className="text-[10px] text-[var(--text-muted)] mb-0.5">{t('hc.groupMembers', 'Members (the player is always in)')}</div>
                                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                                        {(Object.values(project.characters) as any[]).map(ch => (
                                            <label key={ch.id} className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)]">
                                                <input type="checkbox" checked={members.includes(ch.id)} onChange={e => update({ memberIds: e.target.checked ? [...members, ch.id] : members.filter(m => m !== ch.id) })} />{ch.name}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                                <Field label={t('hc.groupPicture', 'Group picture')}>
                                    <select className={inputCls} value={g.picture?.id || ''} onChange={e => update({ picture: e.target.value ? { type: 'image', id: e.target.value as VNID } : undefined })}>
                                        <option value="">{t('hc.groupPictureFirst', 'First member’s picture')}</option>
                                        {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                                    </select>
                                </Field>
                                <Field label={t('hc.chatBackgroundThisThread', 'Chat background (this thread)')}>
                                    <PhoneBgSelect project={project} cls={inputCls} value={g.chatBackground} onChange={v => update({ chatBackground: v })} />
                                </Field>
                                <CollapsibleSection title={t('hc.textConversations', 'Text conversations')} badge={String((g.textConversations || []).length)}
                                    summary={(g.textConversations || []).length ? undefined : t('hc.noneLower', 'none')}>
                                    <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.groupConvosHint', 'Plays when the player opens the group. Any member can speak.')}</p>
                                    <PhoneConversationListEditor entries={g.textConversations} onChange={list => update({ textConversations: list as any })} project={project} t={t} cls={inputCls} kind="text"
                                        studioTitle={t('hc.textConversationsTitle', '{{name}} — Text conversations', { name: g.name || t('hc.groupChat', 'Group chat') })} />
                                </CollapsibleSection>
                                <ConditionsEditor conditions={g.conditions} project={project} onChange={cond => update({ conditions: cond && cond.length ? cond : undefined })} collapsible title={t('hc.groupShowWhen', 'Show in Messages when…')} />
                            </div>
                        );
                    })}
                    <button onClick={() => onUpdate({ phoneGroups: [...(ui.phoneGroups || []), { id: `pg-${Date.now()}` as VNID, name: t('hc.newGroupName', 'New group'), memberIds: [] }] })} className="text-xs px-2 py-1 rounded border border-dashed border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{t('hc.addGroupChat', '+ Add group chat')}</button>
                </div>
                <CollapsibleSection title={t('hc.groupLines', 'Group lines')}>
                    <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.groupLinesHint', 'The grey lines from Group Chat Events. [name] = who, [group] = the group’s name.')}</p>
                    <Field label={t('hc.groupJoinedLabel', 'Someone joins')}><input className={inputCls} value={ui.phoneGroupJoinedText ?? ''} placeholder={t('hc.groupJoinedDefault', '[name] joined the group')} onChange={e => onUpdate({ phoneGroupJoinedText: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.groupLeftLabel', 'Someone leaves')}><input className={inputCls} value={ui.phoneGroupLeftText ?? ''} placeholder={t('hc.groupLeftDefault', '[name] left the group')} onChange={e => onUpdate({ phoneGroupLeftText: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.groupRenamedLabel', 'Someone renames it')}><input className={inputCls} value={ui.phoneGroupRenamedText ?? ''} placeholder={t('hc.groupRenamedDefault', '[name] named the group “[group]”')} onChange={e => onUpdate({ phoneGroupRenamedText: e.target.value || undefined })} /></Field>
                    <Field label={t('hc.groupYouLabel', 'The player in member lists')}><input className={inputCls} value={ui.phoneGroupYouLabel ?? ''} placeholder={t('hc.groupYouDefault', 'You')} onChange={e => onUpdate({ phoneGroupYouLabel: e.target.value || undefined })} /></Field>
                </CollapsibleSection>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.soundsBackground', 'Sounds & background')}>
                <Field label={t('hc.openSound', 'Open sound')}>
                    <select className={inputCls} value={ui.phoneOpenSoundId || ''} onChange={e => onUpdate({ phoneOpenSoundId: (e.target.value || undefined) as any })}>
                        <option value="">{t('hc.none', 'None')}</option>
                        {(assetValues(project.audio) as any[]).map(a => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                    </select>
                </Field>
                <Field label={t('hc.closeSound', 'Close sound')}>
                    <select className={inputCls} value={ui.phoneCloseSoundId || ''} onChange={e => onUpdate({ phoneCloseSoundId: (e.target.value || undefined) as any })}>
                        <option value="">{t('hc.none', 'None')}</option>
                        {(assetValues(project.audio) as any[]).map(a => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                    </select>
                </Field>
                <Field label={t('hc.buttonTapSound', 'Button tap sound')}>
                    <select className={inputCls} value={ui.phoneTapSoundId || ''} onChange={e => onUpdate({ phoneTapSoundId: (e.target.value || undefined) as any })}>
                        <option value="">{t('hc.none', 'None')}</option>
                        {(assetValues(project.audio) as any[]).map(a => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                    </select>
                </Field>
                <Field label={t('hc.wallpaperHomeApps', 'Wallpaper (home / apps)')}>
                    <PhoneBgSelect project={project} cls={inputCls} value={ui.phoneWallpaperImage} onChange={v => onUpdate({ phoneWallpaperImage: v })} />
                </Field>
                <Field label={t('hc.chatBackgroundDefaultForAll', 'Chat background (default for all threads)')}>
                    <PhoneBgSelect project={project} cls={inputCls} value={ui.phoneChatBackgroundImage} onChange={v => onUpdate({ phoneChatBackgroundImage: v })} />
                </Field>
                <p className="text-[10px] text-[var(--text-muted)]">{t('hc.backgroundsCanBeAnImage', 'Backgrounds can be an image or a looping video. Videos play muted on a loop.')}</p>
            </CollapsibleSection>

            <CollapsibleSection title={t('hc.portraitsAvatars', 'Portraits & avatars')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('hc.useContainASmallerSize', 'Use "contain" + a smaller size so a tall full-body sprite fits without cropping.')}</p>
                <div className="grid grid-cols-2 gap-2">
                    <Field label={t('hc.contactsAvatarSizeEm', 'Contacts avatar size (em)')}><input type="number" step="0.1" min="1" max="6" className={inputCls} value={ui.phoneContactAvatarSize ?? 2.4} onChange={e => onUpdate({ phoneContactAvatarSize: parseFloat(e.target.value) || undefined })} /></Field>
                    <Field label={t('hc.contactsAvatarFit', 'Contacts avatar fit')}><select className={inputCls} value={ui.phoneContactAvatarFit || 'cover'} onChange={e => onUpdate({ phoneContactAvatarFit: e.target.value as any })}><option value="cover">{t('hc.coverCrop', 'Cover (crop)')}</option><option value="contain">{t('hc.containWhole', 'Contain (whole)')}</option></select></Field>
                    <Field label={t('hc.chatAvatarSizeEm', 'Chat avatar size (em)')}><input type="number" step="0.1" min="1" max="6" className={inputCls} value={ui.phoneChatAvatarSize ?? 2.2} onChange={e => onUpdate({ phoneChatAvatarSize: parseFloat(e.target.value) || undefined })} /></Field>
                    <Field label={t('hc.chatAvatarFit', 'Chat avatar fit')}><select className={inputCls} value={ui.phoneChatAvatarFit || 'cover'} onChange={e => onUpdate({ phoneChatAvatarFit: e.target.value as any })}><option value="cover">{t('hc.coverCrop', 'Cover (crop)')}</option><option value="contain">{t('hc.containWhole', 'Contain (whole)')}</option></select></Field>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-1">
                    <Field label={t('hc.callPortraitSize', 'Call portrait size (%)')}><input type="number" step="1" min="8" max="60" className={inputCls} value={ui.phoneCallPortraitSize ?? 22} onChange={e => onUpdate({ phoneCallPortraitSize: parseFloat(e.target.value) || undefined })} /></Field>
                    <Field label={t('hc.callPortraitFit', 'Call portrait fit')}><select className={inputCls} value={ui.phoneCallPortraitFit || 'cover'} onChange={e => onUpdate({ phoneCallPortraitFit: e.target.value as any })}><option value="cover">{t('hc.coverCrop', 'Cover (crop)')}</option><option value="contain">{t('hc.containWhole', 'Contain (whole)')}</option></select></Field>
                </div>
                <Field label={t('hc.callPortraitFocusCssObject', 'Call portrait focus (CSS object-position)')}><input className={inputCls} value={ui.phoneCallPortraitPosition ?? ''} placeholder={t('hc.cssCenterTop', 'center top')} onChange={e => onUpdate({ phoneCallPortraitPosition: e.target.value || undefined })} /></Field>
            </CollapsibleSection>
        </div>
    );
}
