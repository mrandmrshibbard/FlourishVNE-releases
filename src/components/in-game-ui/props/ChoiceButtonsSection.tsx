import { useTranslation } from 'react-i18next';
import React from 'react';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { VNFontSettings } from '../../../features/ui/types';
import FontEditor, { defaultFontSettings } from '../../ui/FontEditor';
import VideoTrimFields from '../../ui/VideoTrimFields';
import { DEFAULT_CHOICE_FRAME } from '../../../utils/boxFrame';
import BoxFrameFields from '../../inspector/BoxFrameFields';
import { PropsEditorProps, PropsField, usePropsShared } from './fields';

export default function ChoiceButtonsSection({ ui, element, project, onUpdate, confirmVariant = 'newGame', onConfirmVariantChange, dialogueTab = 'box' }: PropsEditorProps) {
    const { t } = useTranslation('ui');
    const { allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls } = usePropsShared(project);
    return (
        <div className="p-3 space-y-2">
            <h4 className="text-sm font-bold text-white border-b border-[var(--border-subtle)] pb-1 mb-1">{t('inGameUi.choiceButtons')}</h4>
            <CollapsibleSection title={t('inGameUi.groupButtonAppearance', 'Button appearance')} defaultOpen>
                <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.colorBackground')} value={ui.choiceButtonColor ?? '#1e293b'} onChange={v => onUpdate({ choiceButtonColor: v })} />
                        <OpacityField label={t('inGameUi.opacity')} value={ui.choiceButtonOpacity ?? 90} onChange={v => onUpdate({ choiceButtonOpacity: v })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <NumInput label={t('inGameUi.borderRadius')} value={ui.choiceButtonBorderRadius} fallback={8} min={0} onChange={v => onUpdate({ choiceButtonBorderRadius: v })} />
                        <NumInput label={t('inGameUi.padding')} value={ui.choiceButtonPadding} fallback={16} min={0} onChange={v => onUpdate({ choiceButtonPadding: v })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.hoverColor')} value={ui.choiceHoverColor ?? '#334155'} onChange={v => onUpdate({ choiceHoverColor: v })} />
                        <ColorField label={t('inGameUi.hoverTextColor', 'Hover text color')} value={ui.choiceHoverTextColor ?? ''} onChange={v => onUpdate({ choiceHoverTextColor: v || undefined })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        {([['choiceButtonWidth', t('inGameUi.choiceButtonWidth', 'Button width (px)')],
                           ['choiceButtonHeight', t('inGameUi.choiceButtonHeight', 'Button height (px)')]] as const).map(([key, label]) => (
                            <PropsField key={key} label={label}>
                                <div className="flex items-center gap-1">
                                    <input type="number" className={inputCls} min={8}
                                        placeholder={t('inGameUi.choiceSizeAuto', 'Auto')}
                                        value={(ui as any)[key] ?? ''}
                                        onChange={e => {
                                            const n = parseInt(e.target.value, 10);
                                            onUpdate({ [key]: Number.isFinite(n) && n > 0 ? n : undefined } as any);
                                        }} />
                                    {(ui as any)[key] !== undefined && (
                                        <button type="button" className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap"
                                            title={t('inGameUi.choiceSizeFitText', 'Fit text')}
                                            onClick={() => onUpdate({ [key]: undefined } as any)}>
                                            {t('inGameUi.choiceSizeFitText', 'Fit text')}
                                        </button>
                                    )}
                                </div>
                            </PropsField>
                        ))}
                    </div>
                    <PropsField label={t('inGameUi.choiceLayout', 'How choices are arranged')}>
                        <select className={inputCls} value={(ui as any).choiceLayout ?? 'vertical'}
                            onChange={e => {
                                const v = e.target.value as 'vertical' | 'horizontal' | 'free';
                                const patch: any = { choiceLayout: v === 'vertical' ? undefined : v };
                                if (v === 'free' && !(ui as any).choiceOptionRects) {
                                    patch.choiceOptionRects = [0, 1, 2].map(i => ({ x: 34 + i * 2, y: 40 + i * 12, width: 25, height: 9 }));
                                }
                                onUpdate(patch);
                            }}>
                            <option value="vertical">{t('inGameUi.choiceLayoutVertical', 'Stacked (top to bottom)')}</option>
                            <option value="horizontal">{t('inGameUi.choiceLayoutHorizontal', 'Side by side')}</option>
                            <option value="free">{t('inGameUi.choiceLayoutFree', 'Placed by hand')}</option>
                        </select>
                    </PropsField>
                    {(ui as any).choiceLayout === 'free' && (
                        <div className="space-y-1">
                            <p className="text-[10px] text-[var(--text-muted)]">
                                {t('inGameUi.choiceFreeHint', 'Drag the slots on the canvas: slot 1 is the first choice, slot 2 the second, and so on. Positions set on a Choice command take priority.')}
                            </p>
                            <div className="flex gap-2">
                                <button type="button" className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                    disabled={((ui as any).choiceOptionRects?.length ?? 3) >= 8}
                                    onClick={() => {
                                        const cur = ((ui as any).choiceOptionRects ?? [0, 1, 2].map(i => ({ x: 34 + i * 2, y: 40 + i * 12, width: 25, height: 9 })));
                                        if (cur.length >= 8) return;
                                        const i = cur.length;
                                        onUpdate({ choiceOptionRects: [...cur, { x: 34 + i * 2, y: 40 + i * 12, width: 25, height: 9 }] } as any);
                                    }}>
                                    + {t('inGameUi.choiceSlotAdd', 'Add a slot')}
                                </button>
                                <button type="button" className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                    disabled={((ui as any).choiceOptionRects?.length ?? 0) <= 1}
                                    onClick={() => {
                                        const cur = (ui as any).choiceOptionRects ?? [];
                                        if (cur.length <= 1) return;
                                        onUpdate({ choiceOptionRects: cur.slice(0, -1) } as any);
                                    }}>
                                    − {t('inGameUi.choiceSlotRemove', 'Remove last slot')}
                                </button>
                                <span className="text-[10px] text-[var(--text-muted)] self-center">
                                    {((ui as any).choiceOptionRects?.length ?? 3)} / 8
                                </span>
                            </div>
                        </div>
                    )}
                    <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                        <input type="checkbox" className="mt-0.5" checked={!!ui.choiceButtonsFullSize}
                            onChange={e => onUpdate({ choiceButtonsFullSize: e.target.checked || undefined })} />
                        <span>
                            {t('inGameUi.choiceFullSize', 'Buttons keep their full size')}
                            <span className="block text-[10px] text-[var(--text-muted)]">
                                {t('inGameUi.choiceFullSizeHint', 'Normally buttons shrink to fit when there are many choices. On: they keep full height, and the list may grow past the box.')}
                            </span>
                        </span>
                    </label>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('boxFrame.heading', 'Border & shadow')}>
                <BoxFrameFields value={ui.choiceButtonFrame} onChange={frame => onUpdate({ choiceButtonFrame: frame })} builtInDefault={DEFAULT_CHOICE_FRAME} />
            </CollapsibleSection>
            <CollapsibleSection title={t('inGameUi.groupImages', 'Images')}>
                <div className="space-y-2">
                    <Field label={t('inGameUi.backgroundImage')}>
                        <select className={inputCls} value={ui.choiceButtonImage?.id || ''}
                            onChange={e => onUpdate({ choiceButtonImage: bgRefFor(e.target.value) })}>
                            <option value="">{t('inGameUi.noneUseColor')}</option>
                            {allBgMedia.map((a: any) => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                        </select>
                    </Field>
                    {ui.choiceButtonImage?.type === 'video' && (
                        <VideoTrimFields className="mt-1" start={ui.choiceButtonImage.trimStart} end={ui.choiceButtonImage.trimEnd}
                            onChange={patch => onUpdate({ choiceButtonImage: { ...(ui.choiceButtonImage as any), ...patch } })} />
                    )}
                    {ui.choiceButtonImage && (
                        <Field label={t('inGameUi.imageFitMode')}>
                            <select className={inputCls} value={ui.choiceButtonSizeMode ?? 'stretch'}
                                onChange={e => onUpdate({ choiceButtonSizeMode: e.target.value as any })}>
                                <option value="stretch">{t('inGameUi.fitStretch')}</option>
                                <option value="contain">{t('inGameUi.fitContain')}</option>
                                <option value="cover">{t('inGameUi.fitCover')}</option>
                                <option value="tile">{t('inGameUi.fitTile')}</option>
                                <option value="nine-slice">{t('inGameUi.fitNineSlice')}</option>
                            </select>
                        </Field>
                    )}
                    {ui.choiceButtonImage && (ui.choiceButtonSizeMode ?? 'stretch') === 'nine-slice' && (
                        <NumInput label={t('inGameUi.slice')} value={ui.choiceButtonSlice} fallback={15} min={1} onChange={v => onUpdate({ choiceButtonSlice: v })} />
                    )}
                    <Field label={t('inGameUi.hoverImage')}>
                        <select className={inputCls} value={ui.choiceHoverImage?.id || ''}
                            onChange={e => {
                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                onUpdate({ choiceHoverImage: asset ? { type: 'image', id: asset.id } : null });
                            }}>
                            <option value="">{t('inGameUi.none')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    <Field label={t('inGameUi.borderImage')}>
                        <select className={inputCls} value={ui.choiceButtonBorderImage?.id || ''}
                            onChange={e => {
                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                onUpdate({ choiceButtonBorderImage: asset ? { type: 'image', id: asset.id } : null });
                            }}>
                            <option value="">{t('inGameUi.none')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    {ui.choiceButtonBorderImage && (
                        <NumInput label={t('inGameUi.borderPadding')} value={ui.choiceBorderPadding} fallback={8} min={0} onChange={v => onUpdate({ choiceBorderPadding: v })} />
                    )}
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupFont', 'Font')}>
                <FontEditor
                    label={t('inGameUi.choiceTextFont')}
                    font={(ui.choiceTextFont as VNFontSettings) ?? defaultFontSettings}
                    onFontChange={(prop, value) => onUpdate({ choiceTextFont: { ...((ui.choiceTextFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })}
                />
            </CollapsibleSection>
        </div>
    );
}
