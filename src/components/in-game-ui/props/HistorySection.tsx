import { useTranslation } from 'react-i18next';
import React from 'react';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { VNFontSettings } from '../../../features/ui/types';
import FontEditor, { defaultFontSettings } from '../../ui/FontEditor';
import { PropsEditorProps, usePropsShared } from './fields';

export default function HistorySection({ ui, element, project, onUpdate, confirmVariant = 'newGame', onConfirmVariantChange, dialogueTab = 'box' }: PropsEditorProps) {
    const { t } = useTranslation('ui');
    const { allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls } = usePropsShared(project);
    return (
        <div className="space-y-3">
            <CollapsibleSection title={t('inGameUi.groupAppearance', 'Appearance')} defaultOpen>
                <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.colorBackground')} value={(ui as any).historyBgColor ?? '#000000'} onChange={v => onUpdate({ historyBgColor: v } as any)} />
                        <OpacityField label={t('inGameUi.opacity')} value={(ui as any).historyBgOpacity ?? 100} onChange={v => onUpdate({ historyBgOpacity: v } as any)} />
                    </div>
                    <Field label={t('inGameUi.backgroundImage')}>
                        <select className={inputCls} value={(ui as any).historyBgImage?.id || ''}
                            onChange={e => {
                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                onUpdate({ historyBgImage: asset ? { type: 'image', id: asset.id } : null } as any);
                            }}>
                            <option value="">{t('inGameUi.none')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    {(ui as any).historyBgImage && (
                        <Field label={t('inGameUi.imageFitMode')}>
                            <select className={inputCls} value={(ui as any).historyBgSizeMode ?? 'cover'}
                                onChange={e => onUpdate({ historyBgSizeMode: e.target.value as any } as any)}>
                                <option value="cover">{t('inGameUi.fitCover')}</option>
                                <option value="contain">{t('inGameUi.fitContain')}</option>
                                <option value="stretch">{t('inGameUi.fitStretch')}</option>
                                <option value="tile">{t('inGameUi.fitTile')}</option>
                            </select>
                        </Field>
                    )}
                    <NumInput label={t('inGameUi.backdropBlur', 'Blur the game behind (px)')} value={(ui as any).historyBlur} fallback={0} min={0} max={40} onChange={v => onUpdate({ historyBlur: v || undefined } as any)} />
                    <div className="grid grid-cols-3 gap-2">
                        <ColorField label={t('inGameUi.historyRowColor', 'Rows')} value={(ui as any).historyRowColor ?? 'rgba(30,41,59,0.5)'} onChange={v => onUpdate({ historyRowColor: v } as any)} />
                        <ColorField label={t('inGameUi.historyChoiceRowColor', 'Choice rows')} value={(ui as any).historyChoiceRowColor ?? 'rgba(30,58,138,0.4)'} onChange={v => onUpdate({ historyChoiceRowColor: v } as any)} />
                        <ColorField label={t('inGameUi.historyInputRowColor', 'Typed rows')} value={(ui as any).historyInputRowColor ?? 'rgba(6,78,59,0.4)'} onChange={v => onUpdate({ historyInputRowColor: v } as any)} />
                    </div>
                </div>
            </CollapsibleSection>
            <CollapsibleSection title={t('inGameUi.groupText', 'Wording')}>
                <div className="space-y-2">
                    <Field label={t('inGameUi.historyTitleLabel', 'Title')}>
                        <input className={inputCls} value={(ui as any).historyTitle ?? ''} placeholder={t('hc.textHistory', 'Text History')}
                            onChange={e => onUpdate({ historyTitle: e.target.value || undefined } as any)} />
                    </Field>
                    <Field label={t('inGameUi.historyCloseLabel', 'Close button text')}>
                        <input className={inputCls} value={(ui as any).historyCloseLabel ?? ''} placeholder={t('hc.closeHEsc', 'Close (H / ESC)')}
                            onChange={e => onUpdate({ historyCloseLabel: e.target.value || undefined } as any)} />
                    </Field>
                    <Field label={t('inGameUi.historyEmptyText', 'Message when the log is empty')}>
                        <input className={inputCls} value={(ui as any).historyEmptyText ?? ''} placeholder={t('hc.noHistoryYet', 'No history yet. Play through some dialogue first.')}
                            onChange={e => onUpdate({ historyEmptyText: e.target.value || undefined } as any)} />
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                        <Field label={t('hc.choiceCaption', 'Choice row caption')}>
                            <input className={inputCls} value={(ui as any).historyChoiceCaption ?? ''} placeholder={t('hc.selectedChoice', 'Selected choice')}
                                onChange={e => onUpdate({ historyChoiceCaption: e.target.value || undefined } as any)} />
                        </Field>
                        <Field label={t('hc.inputCaption', 'Typed-answer caption')}>
                            <input className={inputCls} value={(ui as any).historyInputCaption ?? ''} placeholder={t('hc.textInputCaption', 'Text input')}
                                onChange={e => onUpdate({ historyInputCaption: e.target.value || undefined } as any)} />
                        </Field>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                        <input type="checkbox" checked={(ui as any).historyShowEntryCount !== false}
                            onChange={e => onUpdate({ historyShowEntryCount: e.target.checked ? undefined : false } as any)} className="cursor-pointer" />
                        {t('inGameUi.historyShowCount', 'Show the entry count next to the title')}
                    </label>
                </div>
            </CollapsibleSection>
            <CollapsibleSection title={t('inGameUi.groupFonts', 'Fonts')}>
                <div className="space-y-2">
                    <FontEditor
                        label={t('inGameUi.historyTitleFont', 'Title font')}
                        font={((ui as any).historyTitleFont as VNFontSettings) ?? { ...defaultFontSettings, size: 20, color: '#ffffff' }}
                        onFontChange={(prop, value) => onUpdate({ historyTitleFont: { ...(((ui as any).historyTitleFont as VNFontSettings) ?? { ...defaultFontSettings, size: 20, color: '#ffffff' }), [prop]: value } } as any)}
                    />
                    <FontEditor
                        label={t('inGameUi.historyEntryFont', 'Entry font')}
                        font={((ui as any).historyEntryFont as VNFontSettings) ?? { ...defaultFontSettings, size: 14, color: '#ffffff' }}
                        onFontChange={(prop, value) => onUpdate({ historyEntryFont: { ...(((ui as any).historyEntryFont as VNFontSettings) ?? { ...defaultFontSettings, size: 14, color: '#ffffff' }), [prop]: value } } as any)}
                    />
                    <FontEditor
                        label={t('inGameUi.historyCloseFont', 'Close button font')}
                        font={((ui as any).historyCloseFont as VNFontSettings) ?? { ...defaultFontSettings, size: 13, color: '#cbd5e1' }}
                        onFontChange={(prop, value) => onUpdate({ historyCloseFont: { ...(((ui as any).historyCloseFont as VNFontSettings) ?? { ...defaultFontSettings, size: 13, color: '#cbd5e1' }), [prop]: value } } as any)}
                    />
                </div>
            </CollapsibleSection>
        </div>
    );
}
