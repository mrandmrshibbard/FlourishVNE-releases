import { useTranslation } from 'react-i18next';
import React from 'react';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { VNFontSettings } from '../../../features/ui/types';
import FontEditor, { defaultFontSettings } from '../../ui/FontEditor';
import VideoTrimFields from '../../ui/VideoTrimFields';
import BoxFrameFields from '../../inspector/BoxFrameFields';
import { DEFAULT_INPUT_FRAME } from '../../../utils/boxFrame';
import { PropsEditorProps, usePropsShared } from './fields';

export default function InputBoxSection({ ui, element, project, onUpdate, confirmVariant = 'newGame', onConfirmVariantChange, dialogueTab = 'box' }: PropsEditorProps) {
    const { t } = useTranslation('ui');
    const { allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls } = usePropsShared(project);
    return (
        <div className="p-3 space-y-2">
            <h4 className="text-sm font-bold text-white border-b border-[var(--border-subtle)] pb-1 mb-1">{t('inGameUi.textInputBox')}</h4>
            {(ui.inputBoxX!==undefined || ui.inputBoxY!==undefined) && <div className="rounded border border-[var(--border-subtle)] p-2 space-y-1"><p className="text-xs text-[var(--text-secondary)]">{t('f10.positionHelp','Dragging sets a fixed position. Automatic placement follows the margins and related boxes; your size settings stay the same.')}</p><button type="button" className="underline text-sm" onClick={()=>onUpdate({inputBoxX:undefined,inputBoxY:undefined})}>{t('f10.automaticPosition','Use automatic placement again')}</button></div>}
            <CollapsibleSection title={t('inGameUi.groupBoxAppearance', 'Box appearance')} defaultOpen>
                <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.colorBackground')} value={ui.inputBoxColor ?? '#0f172a'} onChange={v => onUpdate({ inputBoxColor: v })} />
                        <OpacityField label={t('inGameUi.opacity')} value={ui.inputBoxOpacity ?? 92} onChange={v => onUpdate({ inputBoxOpacity: v })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <NumInput label={t('inGameUi.borderRadius')} value={ui.inputBoxBorderRadius} fallback={8} min={0} onChange={v => onUpdate({ inputBoxBorderRadius: v })} />
                        <NumInput label={t('inGameUi.padding')} value={ui.inputBoxPadding} fallback={24} min={0} onChange={v => onUpdate({ inputBoxPadding: v })} />
                    </div>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('boxFrame.heading', 'Border & shadow')}>
                <BoxFrameFields value={ui.inputBoxFrame} onChange={frame => onUpdate({ inputBoxFrame: frame })} builtInDefault={DEFAULT_INPUT_FRAME} />
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupBackgroundBorder', 'Background & border image')}>
                <div className="space-y-2">
                    <Field label={t('inGameUi.backgroundImage')}>
                        <select className={inputCls} value={ui.inputBoxImage?.id || ''}
                            onChange={e => onUpdate({ inputBoxImage: bgRefFor(e.target.value) })}>
                            <option value="">{t('inGameUi.noneUseColor')}</option>
                            {allBgMedia.map((a: any) => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                        </select>
                    </Field>
                    {ui.inputBoxImage?.type === 'video' && (
                        <VideoTrimFields className="mt-1" start={ui.inputBoxImage.trimStart} end={ui.inputBoxImage.trimEnd}
                            onChange={patch => onUpdate({ inputBoxImage: { ...(ui.inputBoxImage as any), ...patch } })} />
                    )}
                    {ui.inputBoxImage && (
                        <Field label={t('inGameUi.imageFitMode')}>
                            <select className={inputCls} value={ui.inputBoxSizeMode ?? 'stretch'}
                                onChange={e => onUpdate({ inputBoxSizeMode: e.target.value as any })}>
                                <option value="stretch">{t('inGameUi.fitStretch')}</option>
                                <option value="contain">{t('inGameUi.fitContain')}</option>
                                <option value="cover">{t('inGameUi.fitCover')}</option>
                                <option value="tile">{t('inGameUi.fitTile')}</option>
                                <option value="nine-slice">{t('inGameUi.fitNineSlice')}</option>
                            </select>
                        </Field>
                    )}
                    {ui.inputBoxImage && (ui.inputBoxSizeMode ?? 'stretch') === 'nine-slice' && (
                        <NumInput label={t('inGameUi.slice')} value={ui.inputBoxSlice} fallback={20} min={1} onChange={v => onUpdate({ inputBoxSlice: v })} />
                    )}
                    <Field label={t('inGameUi.borderImage')}>
                        <select className={inputCls} value={ui.inputBoxBorderImage?.id || ''}
                            onChange={e => {
                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                onUpdate({ inputBoxBorderImage: asset ? { type: 'image', id: asset.id } : null });
                            }}>
                            <option value="">{t('inGameUi.none')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    {ui.inputBoxBorderImage && (
                        <NumInput label={t('inGameUi.borderPadding')} value={ui.inputBorderPadding} fallback={8} min={0} onChange={v => onUpdate({ inputBorderPadding: v })} />
                    )}
                    <Field label={t('inGameUi.inputHeightMode', 'Box height')}>
                        <select className={inputCls} value={ui.inputBoxHeightMode ?? 'auto'}
                            onChange={e => onUpdate({ inputBoxHeightMode: e.target.value === 'fixed' ? 'fixed' : undefined })}>
                            <option value="auto">{t('inGameUi.inputHeightAuto', 'Grows to fit the text')}</option>
                            <option value="fixed">{t('inGameUi.inputHeightFixed', 'Fills the box you drew')}</option>
                        </select>
                    </Field>
                    <NumInput label={t('inGameUi.glassBlur', 'Frosted-glass blur (px)')} value={ui.inputBoxBlur} fallback={8} min={0} max={40} onChange={v => onUpdate({ inputBoxBlur: v })} />
                    <h5 className="text-xs font-bold text-[var(--text-secondary)] pt-1">{t('inGameUi.behindTheBox', 'Behind the box')}</h5>
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.overlayColor')} value={ui.inputOverlayColor ?? '#000000'} onChange={v => onUpdate({ inputOverlayColor: v })} />
                        <OpacityField label={t('inGameUi.opacity')} value={ui.inputOverlayOpacity ?? 60} onChange={v => onUpdate({ inputOverlayOpacity: v })} />
                    </div>
                    <Field label={t('inGameUi.backdropImage', 'Backdrop picture (behind the box)')}>
                        <select className={inputCls} value={ui.inputOverlayImage?.id || ''}
                            onChange={e => {
                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                onUpdate({ inputOverlayImage: asset ? { type: 'image', id: asset.id } : null });
                            }}>
                            <option value="">{t('inGameUi.none')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    <NumInput label={t('inGameUi.backdropBlur', 'Blur the game behind (px)')} value={ui.inputOverlayBlur} fallback={0} min={0} max={40} onChange={v => onUpdate({ inputOverlayBlur: v || undefined })} />
                    <h5 className="text-xs font-bold text-[var(--text-secondary)] pt-1">{t('inGameUi.typingField', 'Typing field')}</h5>
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.colorBackground')} value={ui.inputFieldBgColor ?? '#0f172a'} onChange={v => onUpdate({ inputFieldBgColor: v })} />
                        <OpacityField label={t('inGameUi.opacity')} value={ui.inputFieldBgOpacity ?? 60} onChange={v => onUpdate({ inputFieldBgOpacity: v })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.fieldBorderColor', 'Outline color')} value={ui.inputFieldBorderColor ?? 'rgba(148,163,184,0.3)'} onChange={v => onUpdate({ inputFieldBorderColor: v })} />
                        <NumInput label={t('inGameUi.borderRadius')} value={ui.inputFieldBorderRadius} fallback={4} min={0} onChange={v => onUpdate({ inputFieldBorderRadius: v })} />
                    </div>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupFonts', 'Fonts')}>
                <div className="space-y-2">
                    <FontEditor
                        label={t('inGameUi.promptFont')}
                        font={(ui.inputPromptFont as VNFontSettings) ?? defaultFontSettings}
                        onFontChange={(prop, value) => onUpdate({ inputPromptFont: { ...((ui.inputPromptFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })}
                    />
                    <FontEditor
                        label={t('inGameUi.inputFieldFont')}
                        font={(ui.inputFieldFont as VNFontSettings) ?? defaultFontSettings}
                        onFontChange={(prop, value) => onUpdate({ inputFieldFont: { ...((ui.inputFieldFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })}
                    />
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.submitButton', 'Submit Button')}>
                <div className="space-y-2">
                    <Field label={t('inGameUi.buttonLabel', 'Button text')}>
                        <input className={inputCls} value={ui.inputSubmitLabel ?? ''} placeholder={t('inGameUi.submit')}
                            onChange={e => onUpdate({ inputSubmitLabel: e.target.value || undefined })} />
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.colorBackground')} value={ui.inputSubmitColor ?? '#334155'} onChange={v => onUpdate({ inputSubmitColor: v })} />
                        <NumInput label={t('inGameUi.borderRadius')} value={ui.inputSubmitBorderRadius} fallback={Math.max((ui.inputBoxBorderRadius ?? 8) - 4, 4)} min={0} onChange={v => onUpdate({ inputSubmitBorderRadius: v })} />
                    </div>
                    <Field label={t('inGameUi.backgroundImage')}>
                        <select className={inputCls} value={ui.inputSubmitImage?.id || ''}
                            onChange={e => {
                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                onUpdate({ inputSubmitImage: asset ? { type: 'image', id: asset.id } : null });
                            }}>
                            <option value="">{t('inGameUi.noneUseColor')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    {ui.inputSubmitImage && (
                        <Field label={t('inGameUi.imageFitMode')}>
                            <select className={inputCls} value={ui.inputSubmitSizeMode ?? 'stretch'}
                                onChange={e => onUpdate({ inputSubmitSizeMode: e.target.value as any })}>
                                <option value="stretch">{t('inGameUi.fitStretch')}</option>
                                <option value="contain">{t('inGameUi.fitContain')}</option>
                                <option value="cover">{t('inGameUi.fitCover')}</option>
                                <option value="tile">{t('inGameUi.fitTile')}</option>
                                <option value="nine-slice">{t('inGameUi.fitNineSlice')}</option>
                            </select>
                        </Field>
                    )}
                    {ui.inputSubmitImage && (ui.inputSubmitSizeMode ?? 'stretch') === 'nine-slice' && (
                        <NumInput label={t('inGameUi.slice')} value={ui.inputSubmitSlice} fallback={10} min={1} onChange={v => onUpdate({ inputSubmitSlice: v })} />
                    )}
                    <Field label={t('inGameUi.submitHoverImage', 'Picture while hovered')}>
                        <select className={inputCls} value={ui.inputSubmitHoverImage?.id || ''}
                            onChange={e => {
                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                onUpdate({ inputSubmitHoverImage: asset ? { type: 'image', id: asset.id } : null });
                            }}>
                            <option value="">{t('inGameUi.none')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    <ColorField label={t('inGameUi.submitHoverColor', 'Color while hovered')} value={ui.inputSubmitHoverColor ?? '#475569'} onChange={v => onUpdate({ inputSubmitHoverColor: v })} />
                    <ColorField label={t('inGameUi.hoverTextColor', 'Hover text color')} value={ui.inputSubmitHoverTextColor ?? ''} onChange={v => onUpdate({ inputSubmitHoverTextColor: v || undefined })} />
                    <FontEditor
                        label={t('inGameUi.submitButtonFont')}
                        font={(ui.inputSubmitFont as VNFontSettings) ?? defaultFontSettings}
                        onFontChange={(prop, value) => onUpdate({ inputSubmitFont: { ...((ui.inputSubmitFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })}
                    />
                </div>
            </CollapsibleSection>
        </div>
    );
}
