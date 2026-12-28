import { useTranslation } from 'react-i18next';
import React from 'react';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { VNFontSettings } from '../../../features/ui/types';
import FontEditor, { defaultFontSettings } from '../../ui/FontEditor';
import { DEFAULT_NAMEBOX_FRAME } from '../../../utils/boxFrame';
import BoxFrameFields from '../../inspector/BoxFrameFields';
import { PropsEditorProps, usePropsShared } from './fields';

export default function NameBoxSection({ ui, element, project, onUpdate, confirmVariant = 'newGame', onConfirmVariantChange, dialogueTab = 'box' }: PropsEditorProps) {
    const { t } = useTranslation('ui');
    const { allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls } = usePropsShared(project);
    return (
        <div className="p-3 space-y-2">
            <h4 className="text-sm font-bold text-white border-b border-[var(--border-subtle)] pb-1 mb-1">{t('inGameUi.nameBox')}</h4>
            {(ui.nameboxX!==undefined || ui.nameboxY!==undefined) && <div className="rounded border border-[var(--border-subtle)] p-2 space-y-1"><p className="text-xs text-[var(--text-secondary)]">{t('f10.positionHelp','Dragging sets a fixed position. Automatic placement follows the margins and related boxes; your size settings stay the same.')}</p><button type="button" className="underline text-sm" onClick={()=>onUpdate({nameboxX:undefined,nameboxY:undefined})}>{t('f10.automaticPosition','Use automatic placement again')}</button></div>}
            <CollapsibleSection title={t('inGameUi.groupBoxAppearance', 'Box appearance')} defaultOpen>
                <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.colorBackground')} value={ui.nameboxColor ?? '#0f172a'} onChange={v => onUpdate({ nameboxColor: v })} />
                        <OpacityField label={t('inGameUi.opacity')} value={ui.nameboxOpacity ?? 92} onChange={v => onUpdate({ nameboxOpacity: v })} />
                        <NumInput label={t('inGameUi.glassBlur', 'Frosted-glass blur (px)')} value={(ui as any).nameboxBlur} fallback={6} min={0} max={40} onChange={v => onUpdate({ nameboxBlur: v } as any)} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <NumInput label={t('inGameUi.borderRadius')} value={ui.nameboxBorderRadius} fallback={6} min={0} onChange={v => onUpdate({ nameboxBorderRadius: v })} />
                        <NumInput label={t('inGameUi.padding')} value={ui.nameboxPadding} fallback={8} min={0} onChange={v => onUpdate({ nameboxPadding: v })} />
                        <NumInput label={t('inGameUi.hPadding')} value={ui.nameboxHorizontalPadding} fallback={14} min={0} onChange={v => onUpdate({ nameboxHorizontalPadding: v })} />
                    </div>
                </div>
            </CollapsibleSection>
            <CollapsibleSection title={t('boxFrame.heading', 'Border & shadow')}>
                <BoxFrameFields value={ui.nameboxFrame} onChange={frame => onUpdate({ nameboxFrame: frame })} builtInDefault={DEFAULT_NAMEBOX_FRAME} />
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupBackgroundImage', 'Background image')}>
                <div className="space-y-2">
                    <Field label={t('inGameUi.backgroundImage')}>
                        <select className={inputCls} value={ui.nameboxImage?.id || ''}
                            onChange={e => {
                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                onUpdate({ nameboxImage: asset ? { type: 'image', id: asset.id } : null });
                            }}>
                            <option value="">{t('inGameUi.noneUseColor')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    {ui.nameboxImage && (
                        <Field label={t('inGameUi.imageFitMode')}>
                            <select className={inputCls} value={ui.nameboxSizeMode ?? 'stretch'}
                                onChange={e => onUpdate({ nameboxSizeMode: e.target.value as any })}>
                                <option value="stretch">{t('inGameUi.fitStretch')}</option>
                                <option value="contain">{t('inGameUi.fitContain')}</option>
                                <option value="cover">{t('inGameUi.fitCover')}</option>
                                <option value="tile">{t('inGameUi.fitTile')}</option>
                                <option value="nine-slice">{t('inGameUi.fitNineSlice')}</option>
                            </select>
                        </Field>
                    )}
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupFont', 'Font')}>
                <FontEditor
                    label={t('inGameUi.nameFont')}
                    font={(ui.dialogueNameFont as VNFontSettings) ?? defaultFontSettings}
                    onFontChange={(prop, value) => onUpdate({ dialogueNameFont: { ...((ui.dialogueNameFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })}
                />
                <p className="text-[10px] text-[var(--text-muted)] mt-2">
                    Want the nameplate to change with a variable? Set up <strong>{t('hc.reactiveStates', 'Reactive States')}</strong> {t('hc.inTheDialogueBoxSection', 'in the Dialogue Box section — they cover the box')} <em>and</em> the nameplate.
                </p>
            </CollapsibleSection>
        </div>
    );
}
