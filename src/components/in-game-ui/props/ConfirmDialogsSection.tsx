import { useTranslation } from 'react-i18next';
import React from 'react';
import { CONFIRM_STYLE_KEYS, resetConfirmStyleField } from '../../../utils/confirmStyleOverrides';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { VNConfirmDialogSettings, VNConfirmVariantStyle } from '../../../features/ui/types';
import FontEditor, { defaultFontSettings } from '../../ui/FontEditor';
import BoxFrameFields from '../../inspector/BoxFrameFields';

const CONFIRM_BOX_FRAME = { shadow: { x: 0, y: 12, blur: 40, color: 'rgba(0, 0, 0, 0.5)' } };
const CONFIRM_BUTTON_FRAME = { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)', borderStyle: 'solid' as const };
import { ConfirmVariant, CONFIRM_VARIANTS, CONFIRM_TEXT_DEFAULTS, confirmVariantLabel } from '../previews';
import { PropsEditorProps, usePropsShared } from './fields';

export default function ConfirmDialogsSection({ ui, element, project, onUpdate, confirmVariant = 'newGame', onConfirmVariantChange, dialogueTab = 'box' }: PropsEditorProps) {
    const { t } = useTranslation('ui');
    const { allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls } = usePropsShared(project);
    const cd = ui.confirmDialogs || {} as VNConfirmDialogSettings;
    const updateCD = (patch: Partial<VNConfirmDialogSettings>) => onUpdate({ confirmDialogs: { ...cd, ...patch } });

    const variantKey = (confirmVariant || 'newGame') as ConfirmVariant;
    const vDefaults = CONFIRM_TEXT_DEFAULTS[variantKey];
    const titleVal = ((cd as any)[variantKey + 'Title'] as string) ?? '';
    const msgVal = ((cd as any)[variantKey + 'Message'] as string) ?? '';
    const confirmVal = ((cd as any)[variantKey + 'ConfirmLabel'] as string) ?? '';
    const cancelVal = ((cd as any)[variantKey + 'CancelLabel'] as string) ?? '';
    const setText = (field: 'Title' | 'Message' | 'ConfirmLabel' | 'CancelLabel', val: string) => {
        const key = (variantKey + field) as keyof VNConfirmDialogSettings;
        updateCD({ [key]: val || undefined } as Partial<VNConfirmDialogSettings>);
    };
    const eff = { ...cd, ...(cd.variants?.[variantKey] || {}) } as VNConfirmVariantStyle & VNConfirmDialogSettings;
    const updateCDStyle = (patch: Partial<VNConfirmVariantStyle>) => updateCD({
        variants: { ...(cd.variants || {}), [variantKey]: { ...(cd.variants?.[variantKey] || {}), ...patch } },
    });
    return (
        <div className="p-3 space-y-2">
            <h4 className="text-sm font-bold text-white border-b border-[var(--border-subtle)] pb-1 mb-1">{t('inGameUi.confirmationDialogs')}</h4>
            <p className="text-xs text-[var(--text-secondary)]">
                {t('hc.shownWhenThePlayerQuits', 'Shown when the player quits to title or starts a new game while a game is in progress.')}
            </p>

            <div className="flex gap-1 bg-[var(--bg-tertiary)] rounded-lg p-1">
                {CONFIRM_VARIANTS.map(v => (
                    <button key={v} onClick={() => onConfirmVariantChange?.(v)}
                        className={`flex-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors ${confirmVariant === v ? 'bg-[var(--accent-lavender)] text-white shadow' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                        {confirmVariantLabel(v, t)}
                    </button>
                ))}
            </div>

            <details className="text-sm"><summary>{t('f10.sharedStyle','Use a shared style value again')}</summary>
                <p>{t('f10.sharedStyleHelp','Each property listed here changes the shared style for this confirmation only. Reset undoes just that one change.')}</p>
                {CONFIRM_STYLE_KEYS.filter(key=>Object.prototype.hasOwnProperty.call(cd.variants?.[variantKey] ?? {},key)).map(key=><div key={key} className="flex justify-between gap-2 py-1"><span>{t('f10.confirmStyle.'+key,key.replace(/([a-z])([A-Z])/g,'$1 $2'))}</span><button className="underline" onClick={()=>updateCD({variants:{...cd.variants,[variantKey]:resetConfirmStyleField(cd.variants?.[variantKey] as any,key)}})}>{t('common:reset','Reset')}</button></div>)}
            </details>
            <CollapsibleSection title={t('inGameUi.freeLayout', 'Free layout (drag & resize)')}>
                <Field label={t('inGameUi.independentLayout')}>
                    <input
                        type="checkbox"
                        checked={eff.independentLayout ?? false}
                        onChange={e => {
                            const on = e.target.checked;
                            if (on && !eff.boxRect) {
                                updateCDStyle({
                                    independentLayout: true,
                                    boxRect: { x: 32, y: 26, width: 36, height: 34 },
                                    cancelRect: { x: 34, y: 50, width: 14, height: 8 },
                                    confirmRect: { x: 52, y: 50, width: 14, height: 8 },
                                });
                            } else {
                                updateCDStyle({ independentLayout: on });
                            }
                        }}
                        className="cursor-pointer"
                    />
                    <span className="text-xs text-[var(--text-secondary)] ml-2">{t('inGameUi.confirmFreeHint', 'Drag & resize the box and each button on the canvas (applies to the selected confirmation).')}</span>
                </Field>
            </CollapsibleSection>

            <CollapsibleSection title={`${confirmVariantLabel(variantKey, t)} — ${t('inGameUi.textAndButtons', 'text & buttons')}`} defaultOpen>
                <div className="space-y-2">
                    <Field label={t('inGameUi.title')}>
                        <input className={inputCls} value={titleVal} placeholder={vDefaults.title}
                            onChange={e => setText('Title', e.target.value)} />
                    </Field>
                    <Field label={t('inGameUi.message')}>
                        <textarea className={inputCls} rows={2} value={msgVal} placeholder={vDefaults.message}
                            onChange={e => setText('Message', e.target.value)} />
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                        <Field label={t('inGameUi.confirmButton')}>
                            <input className={inputCls} value={confirmVal} placeholder={vDefaults.confirm}
                                onChange={e => setText('ConfirmLabel', e.target.value)} />
                        </Field>
                        <Field label={t('inGameUi.cancelButton')}>
                            <input className={inputCls} value={cancelVal} placeholder={vDefaults.cancel}
                                onChange={e => setText('CancelLabel', e.target.value)} />
                        </Field>
                    </div>
                    <p className="text-[10px] text-[var(--text-muted)]">{t('inGameUi.confirmPerVariantStyleHint', 'The settings below style only the selected confirmation. Quit, New Game and Erase Save each have their own look.')}</p>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.dialogBoxAppearance')}>
                <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                    <ColorField label={t('inGameUi.colorBackground')} value={eff.backgroundColor ?? '#0f172a'} onChange={v => updateCDStyle({ backgroundColor: v })} />
                    <OpacityField label={t('inGameUi.opacity')} value={eff.backgroundOpacity ?? 92} onChange={v => updateCDStyle({ backgroundOpacity: v })} />
                </div>
                <NumInput label={t('inGameUi.borderRadius')} value={eff.borderRadius} fallback={12} min={0} onChange={v => updateCDStyle({ borderRadius: v })} />
                <NumInput label={t('inGameUi.dialogWidth')} value={eff.dialogWidth} fallback={0} min={0} max={1200} onChange={v => updateCDStyle({ dialogWidth: v || undefined })} />
                <div className="grid grid-cols-2 gap-2">
                    <NumInput label={t('inGameUi.dialogWidthPct', 'Width (% of screen, 0 = auto)')} value={eff.dialogWidthPct} fallback={0} min={0} max={100} onChange={v => updateCDStyle({ dialogWidthPct: v || undefined })} />
                    <NumInput label={t('inGameUi.dialogHeightPct', 'Height (% of screen, 0 = auto)')} value={eff.dialogHeightPct} fallback={0} min={0} max={100} onChange={v => updateCDStyle({ dialogHeightPct: v || undefined })} />
                </div>
                <NumInput label={t('inGameUi.innerPadding')} value={eff.dialogPadding} fallback={32} min={0} max={100} onChange={v => updateCDStyle({ dialogPadding: v })} />
                <h5 className="text-xs font-semibold text-[var(--text-secondary)] pt-1">{t('boxFrame.heading', 'Border & shadow')}</h5>
                <BoxFrameFields value={eff.frame} onChange={frame => updateCDStyle({ frame })} builtInDefault={CONFIRM_BOX_FRAME} />
                <ColorField label={t('inGameUi.overlayColor')} value={eff.overlayColor ?? '#000000'} onChange={v => updateCDStyle({ overlayColor: `${v}bf` })} />
                <Field label={t('inGameUi.backdropImage', 'Backdrop picture (behind the box)')}>
                    <select className={inputCls} value={eff.overlayImage?.id || ''}
                        onChange={e => updateCDStyle({ overlayImage: e.target.value ? { type: 'image', id: e.target.value as any } : null })}>
                        <option value="">{t('inGameUi.none')}</option>
                        {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                    </select>
                </Field>
                {eff.overlayImage && (
                    <Field label={t('inGameUi.imageFitMode')}>
                        <select className={inputCls} value={eff.overlayImageSizeMode ?? 'cover'}
                            onChange={e => updateCDStyle({ overlayImageSizeMode: e.target.value as any })}>
                            <option value="cover">{t('inGameUi.fitCover')}</option>
                            <option value="contain">{t('inGameUi.fitContain')}</option>
                            <option value="stretch">{t('inGameUi.fitStretch')}</option>
                            <option value="tile">{t('inGameUi.fitTile')}</option>
                        </select>
                    </Field>
                )}
                <NumInput label={t('inGameUi.backdropBlur', 'Blur the game behind (px)')} value={eff.overlayBlur} fallback={0} min={0} max={40} onChange={v => updateCDStyle({ overlayBlur: v || undefined })} />

                <Field label={t('inGameUi.backgroundImage')}>
                    <select className={inputCls} value={eff.backgroundImage?.id || ''}
                        onChange={e => {
                            if (!e.target.value) { updateCDStyle({ backgroundImage: null }); return; }
                            updateCDStyle({ backgroundImage: { type: 'image', id: e.target.value as any } });
                        }}>
                        <option value="">{t('inGameUi.none')}</option>
                        {allImages.map((img: any) => (
                            <option key={img.id} value={img.id}>{img.name || img.id}</option>
                        ))}
                    </select>
                </Field>
                {eff.backgroundImage && (
                    <Field label={t('inGameUi.imageSizing')}>
                        <select className={inputCls} value={eff.backgroundSizeMode ?? 'stretch'}
                            onChange={e => updateCDStyle({ backgroundSizeMode: e.target.value as any })}>
                            <option value="stretch">{t('inGameUi.sizeStretch')}</option>
                            <option value="contain">{t('inGameUi.sizeContain')}</option>
                            <option value="cover">{t('inGameUi.sizeCover')}</option>
                            <option value="tile">{t('inGameUi.fitTile')}</option>
                            <option value="nine-slice">{t('inGameUi.sizeNineSlice')}</option>
                        </select>
                    </Field>
                )}
                {eff.backgroundImage && eff.backgroundSizeMode === 'nine-slice' && (
                    <NumInput label={t('inGameUi.sliceSize')} value={eff.backgroundSlice} fallback={20} min={1} onChange={v => updateCDStyle({ backgroundSlice: v })} />
                )}

                <Field label={t('inGameUi.borderImage')}>
                    <select className={inputCls} value={eff.borderImage?.id || ''}
                        onChange={e => {
                            if (!e.target.value) { updateCDStyle({ borderImage: null }); return; }
                            updateCDStyle({ borderImage: { type: 'image', id: e.target.value as any } });
                        }}>
                        <option value="">{t('inGameUi.none')}</option>
                        {allImages.map((img: any) => (
                            <option key={img.id} value={img.id}>{img.name || img.id}</option>
                        ))}
                    </select>
                </Field>
                {eff.borderImage && (
                    <NumInput label={t('inGameUi.borderPadding')} value={eff.borderPadding} fallback={12} min={0} onChange={v => updateCDStyle({ borderPadding: v })} />
                )}
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.buttonStyling')}>
                <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                    <ColorField label={t('inGameUi.confirmBtnColor')} value={eff.confirmButtonColor ?? '#ec4899'} onChange={v => updateCDStyle({ confirmButtonColor: v })} />
                    <ColorField label={t('inGameUi.cancelBtnColor')} value={eff.cancelButtonColor ?? '#1e293b'} onChange={v => updateCDStyle({ cancelButtonColor: v })} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <ColorField label={t('inGameUi.confirmHoverColor')} value={eff.confirmHoverColor ?? ''} onChange={v => updateCDStyle({ confirmHoverColor: v || undefined })} />
                    <ColorField label={t('inGameUi.cancelHoverColor')} value={eff.cancelHoverColor ?? '#334155'} onChange={v => updateCDStyle({ cancelHoverColor: v })} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <NumInput label={t('inGameUi.buttonPadding')} value={eff.buttonPadding} fallback={8} min={0} max={60} onChange={v => updateCDStyle({ buttonPadding: v })} />
                    <NumInput label={t('inGameUi.buttonRadius')} value={eff.buttonBorderRadius} fallback={8} min={0} onChange={v => updateCDStyle({ buttonBorderRadius: v })} />
                </div>
                <ColorField label={t('inGameUi.hoverTextColor', 'Hover text color')} value={eff.buttonHoverTextColor ?? ''} onChange={v => updateCDStyle({ buttonHoverTextColor: v || undefined })} />
                <h5 className="text-xs font-semibold text-[var(--text-secondary)] pt-1">{t('inGameUi.buttonFrameHeading', 'Button border & shadow')}</h5>
                <BoxFrameFields value={eff.buttonFrame} onChange={buttonFrame => updateCDStyle({ buttonFrame })} builtInDefault={CONFIRM_BUTTON_FRAME} />

                <Field label={t('inGameUi.confirmButtonImage')}>
                    <select className={inputCls} value={eff.confirmButtonImage?.id || ''}
                        onChange={e => {
                            if (!e.target.value) { updateCDStyle({ confirmButtonImage: null }); return; }
                            updateCDStyle({ confirmButtonImage: { type: 'image', id: e.target.value as any } });
                        }}>
                        <option value="">{t('inGameUi.noneSolidColor')}</option>
                        {allImages.map((img: any) => (
                            <option key={img.id} value={img.id}>{img.name || img.id}</option>
                        ))}
                    </select>
                </Field>
                <Field label={t('inGameUi.cancelButtonImage')}>
                    <select className={inputCls} value={eff.cancelButtonImage?.id || ''}
                        onChange={e => {
                            if (!e.target.value) { updateCDStyle({ cancelButtonImage: null }); return; }
                            updateCDStyle({ cancelButtonImage: { type: 'image', id: e.target.value as any } });
                        }}>
                        <option value="">{t('inGameUi.noneSolidColor')}</option>
                        {allImages.map((img: any) => (
                            <option key={img.id} value={img.id}>{img.name || img.id}</option>
                        ))}
                    </select>
                </Field>
                <Field label={t('inGameUi.confirmHoverImage')}>
                    <select className={inputCls} value={eff.confirmHoverImage?.id || ''}
                        onChange={e => {
                            if (!e.target.value) { updateCDStyle({ confirmHoverImage: null }); return; }
                            updateCDStyle({ confirmHoverImage: { type: 'image', id: e.target.value as any } });
                        }}>
                        <option value="">{t('inGameUi.none')}</option>
                        {allImages.map((img: any) => (
                            <option key={img.id} value={img.id}>{img.name || img.id}</option>
                        ))}
                    </select>
                </Field>
                <Field label={t('inGameUi.cancelHoverImage')}>
                    <select className={inputCls} value={eff.cancelHoverImage?.id || ''}
                        onChange={e => {
                            if (!e.target.value) { updateCDStyle({ cancelHoverImage: null }); return; }
                            updateCDStyle({ cancelHoverImage: { type: 'image', id: e.target.value as any } });
                        }}>
                        <option value="">{t('inGameUi.none')}</option>
                        {allImages.map((img: any) => (
                            <option key={img.id} value={img.id}>{img.name || img.id}</option>
                        ))}
                    </select>
                </Field>
                {(eff.confirmButtonImage || eff.cancelButtonImage) && (
                    <>
                        <Field label={t('inGameUi.buttonImageSizing')}>
                            <select className={inputCls} value={eff.buttonSizeMode ?? 'stretch'}
                                onChange={e => updateCDStyle({ buttonSizeMode: e.target.value as any })}>
                                <option value="stretch">{t('inGameUi.sizeStretch')}</option>
                                <option value="contain">{t('inGameUi.sizeContain')}</option>
                                <option value="cover">{t('inGameUi.sizeCover')}</option>
                                <option value="tile">{t('inGameUi.fitTile')}</option>
                                <option value="nine-slice">{t('inGameUi.sizeNineSlice')}</option>
                            </select>
                        </Field>
                        {eff.buttonSizeMode === 'nine-slice' && (
                            <NumInput label={t('inGameUi.buttonSlice')} value={eff.buttonSlice} fallback={10} min={1} onChange={v => updateCDStyle({ buttonSlice: v })} />
                        )}
                    </>
                )}
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupFonts', 'Fonts')}>
                <div className="space-y-2">
                    <FontEditor
                        label={t('inGameUi.titleFont')}
                        font={eff.titleFont ?? defaultFontSettings}
                        onFontChange={(prop, value) => updateCDStyle({ titleFont: { ...(eff.titleFont ?? defaultFontSettings), [prop]: value } })}
                        defaultAlign="center"
                    />
                    <FontEditor
                        label={t('inGameUi.messageFont')}
                        font={eff.messageFont ?? defaultFontSettings}
                        onFontChange={(prop, value) => updateCDStyle({ messageFont: { ...(eff.messageFont ?? defaultFontSettings), [prop]: value } })}
                        defaultAlign="center"
                    />
                    <FontEditor
                        label={t('inGameUi.buttonFont')}
                        font={eff.buttonFont ?? defaultFontSettings}
                        onFontChange={(prop, value) => updateCDStyle({ buttonFont: { ...(eff.buttonFont ?? defaultFontSettings), [prop]: value } })}
                        defaultAlign="center"
                    />
                </div>
            </CollapsibleSection>
        </div>
    );
}
