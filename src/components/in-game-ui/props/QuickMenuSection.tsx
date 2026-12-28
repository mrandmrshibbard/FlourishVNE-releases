import { useTranslation } from 'react-i18next';
import React from 'react';
import { ClickFeedbackFields } from '../../../features/pointer-feedback/PointerFeedbackEditor';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { VNProjectUI, VNFontSettings, QuickMenuButtonConfig, QuickMenuCustomButton } from '../../../features/ui/types';
import { VNID } from '../../../types';
import FontEditor, { defaultFontSettings } from '../../ui/FontEditor';
import QuickMenuReactiveStatesEditor from '../../ui/QuickMenuReactiveStatesEditor';
import ActionEditor from '../../menu-editor/ActionEditor';
import { UIActionType, VNUIAction } from '../../../types/shared';
import CustomizeFold from '../CustomizeFold';
import BoxFrameFields from '../../inspector/BoxFrameFields';
import { QUICK_MENU_BUTTONS, quickMenuButtonShown } from '../layout';
import { PropsEditorProps, qmWithoutStyle, qmCustomized, usePropsShared } from './fields';

export default function QuickMenuSection({ ui, element, project, onUpdate, confirmVariant = 'newGame', onConfirmVariantChange, dialogueTab = 'box' }: PropsEditorProps) {
    const { t } = useTranslation('ui');
    const { allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls } = usePropsShared(project);
    return (
        <div className="p-3 space-y-2">
            <h4 className="text-sm font-bold text-white border-b border-[var(--border-subtle)] pb-1 mb-1">{t('inGameUi.quickMenu')}</h4>
            <CollapsibleSection title={t('inGameUi.qmSharedStyle', 'Shared style & position')} defaultOpen>
            <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
                <ColorField label={t('inGameUi.buttonColor')} value={ui.quickMenuColor ?? '#0f172a'} onChange={v => onUpdate({ quickMenuColor: v })} />
                <OpacityField label={t('inGameUi.opacity')} value={ui.quickMenuOpacity ?? 75} onChange={v => onUpdate({ quickMenuOpacity: v })} />
                <NumInput label={t('inGameUi.glassBlur', 'Frosted-glass blur (px)')} value={(ui as any).quickMenuBlur} fallback={4} min={0} max={40} onChange={v => onUpdate({ quickMenuBlur: v } as any)} />
                <div className="col-span-2 grid grid-cols-2 gap-2">
                    <ColorField label={t('inGameUi.autoOnColor', '“Auto” turned-on color')} value={(ui as any).quickMenuAutoActiveColor ?? '#0ea5e9'} onChange={v => onUpdate({ quickMenuAutoActiveColor: v } as any)} />
                    <ColorField label={t('inGameUi.skipOnColor', '“Skip” turned-on color')} value={(ui as any).quickMenuSkipActiveColor ?? '#ef4444'} onChange={v => onUpdate({ quickMenuSkipActiveColor: v } as any)} />
                </div>
                <div className="col-span-2 space-y-1">
                    <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                        <input type="checkbox" checked={!!ui.quickMenuHoverColor} onChange={e => onUpdate({ quickMenuHoverColor: e.target.checked ? '#334155' : undefined })} />
                        {t('inGameUi.qmSharedHover', 'Hover color for every button')}
                        <span className="text-[10px] text-[var(--text-muted)]">{t('inGameUi.qmSharedHoverOff', '(off = brighten)')}</span>
                    </label>
                    {ui.quickMenuHoverColor && <ColorField label={t('inGameUi.hoverColorShort', 'Hover color')} value={ui.quickMenuHoverColor} onChange={v => onUpdate({ quickMenuHoverColor: v })} />}
                    <ColorField label={t('inGameUi.hoverTextColor', 'Hover text color')} value={ui.quickMenuHoverTextColor ?? ''} onChange={v => onUpdate({ quickMenuHoverTextColor: v || undefined })} />
                </div>
                <div className="col-span-2 space-y-1">
                    <h5 className="text-xs font-semibold text-[var(--text-secondary)]">{t('inGameUi.buttonFrameHeading', 'Button border & shadow')}</h5>
                    <BoxFrameFields value={ui.quickMenuFrame} onChange={frame => onUpdate({ quickMenuFrame: frame })} builtInDefault={{ borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.2)', borderStyle: 'solid' }} />
                </div>
                <div className="col-span-2">
                <FontEditor
                    label={t('inGameUi.quickMenuFont', 'Button font')}
                    font={((ui as any).quickMenuFont as VNFontSettings) ?? { ...defaultFontSettings, size: 12, color: '#ffffff' }}
                    onFontChange={(prop, value) => onUpdate({ quickMenuFont: { ...(((ui as any).quickMenuFont as VNFontSettings) ?? { ...defaultFontSettings, size: 12, color: '#ffffff' }), [prop]: value } } as any)}
                />
                </div>
            </div>
            <NumInput label={t('inGameUi.borderRadius')} value={ui.quickMenuBorderRadius} fallback={4} min={0} onChange={v => onUpdate({ quickMenuBorderRadius: v })} />
            <Field label={t('inGameUi.positionPreset')}>
                <select className={inputCls} value={ui.quickMenuPosition ?? 'above-dialogue'} onChange={e => onUpdate({
                    quickMenuPosition: e.target.value as any,
                    quickMenuX: undefined,
                    quickMenuY: undefined,
                    quickMenuWidth: undefined,
                    quickMenuHeight: undefined,
                })}>
                    <option value="above-dialogue">{t('inGameUi.posAboveDialogue')}</option>
                    <option value="above-dialogue-right">{t('inGameUi.posAboveDialogueRight', 'Above the dialogue box (right)')}</option>
                    <option value="top-right">{t('inGameUi.posTopRight')}</option>
                    <option value="top-left">{t('inGameUi.posTopLeft')}</option>
                    <option value="bottom-right">{t('inGameUi.posBottomRight')}</option>
                    <option value="bottom-left">{t('inGameUi.posBottomLeft')}</option>
                    <option value="hidden">{t('inGameUi.posHidden')}</option>
                </select>
            </Field>
            {(ui.quickMenuX !== undefined || ui.quickMenuY !== undefined || ui.quickMenuWidth !== undefined || ui.quickMenuHeight !== undefined) && (
                <button
                    type="button"
                    onClick={() => onUpdate({ quickMenuX: undefined, quickMenuY: undefined, quickMenuWidth: undefined, quickMenuHeight: undefined })}
                    className="w-full text-xs px-2 py-1 rounded bg-[var(--bg-tertiary)] hover:bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    title={t('inGameUi.resetPresetTitle')}
                >
                    {t('inGameUi.resetPreset')}
                </button>
            )}
            <Field label={t('inGameUi.floatOverDialogue')}>
                <input
                    type="checkbox"
                    checked={ui.quickMenuFloatOverDialogue ?? false}
                    onChange={e => onUpdate({ quickMenuFloatOverDialogue: e.target.checked })}
                    className="cursor-pointer"
                />
                <span className="text-xs text-[var(--text-secondary)] ml-2">{t('inGameUi.floatOverHint')}</span>
            </Field>

            <Field label={t('inGameUi.independentLayout')}>
                <input
                    type="checkbox"
                    checked={ui.quickMenuIndependentLayout ?? false}
                    onChange={e => onUpdate({ quickMenuIndependentLayout: e.target.checked })}
                    className="cursor-pointer"
                />
                <span className="text-xs text-[var(--text-secondary)] ml-2">{t('inGameUi.independentHint')}</span>
            </Field>

            </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupReactiveStates', 'Reactive states')}>
                <QuickMenuReactiveStatesEditor states={ui.quickMenuReactiveStates} project={project} onChange={s => onUpdate({ quickMenuReactiveStates: s })} />
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.buttonsHeader')} defaultOpen>
            <p className="text-[10px] text-[var(--text-muted)]">{t('inGameUi.buttonsHint')}{ui.quickMenuIndependentLayout ? t('inGameUi.buttonsHintDrag') : ''}</p>
            <p className="text-[10px] text-[var(--text-muted)]">{t('inGameUi.qmSharedHint', 'Every button uses the shared style above. Open Customize on a button to change just that one.')}</p>

            <div className="space-y-2">
                {QUICK_MENU_BUTTONS.map(b => {
                    const cfg = (ui.quickMenuButtons || {})[b.key] || {};
                    const updateBtn = (patch: Partial<QuickMenuButtonConfig>) => {
                        const prev = ui.quickMenuButtons || {};
                        onUpdate({ quickMenuButtons: { ...prev, [b.key]: { ...prev[b.key], ...patch } } });
                    };
                    const shown = quickMenuButtonShown(ui, b);
                    return (
                        <div key={b.key} className="border border-[var(--border-subtle)] rounded p-2 space-y-1.5">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={shown}
                                    onChange={e => onUpdate({ [b.showKey]: e.target.checked } as Partial<VNProjectUI>)}
                                    className="cursor-pointer"
                                />
                                <span className="text-xs font-medium text-[var(--text-secondary)]">{t('inGameUi.qmLabels.'+b.key)}</span>
                            </label>
                            {shown && (
                                <CustomizeFold customized={qmCustomized(cfg)} onReset={() => { const prev = ui.quickMenuButtons || {}; onUpdate({ quickMenuButtons: { ...prev, [b.key]: qmWithoutStyle(cfg) } }); }}>
                                    <ClickFeedbackFields value={cfg} onPatch={updateBtn}/>
                                    <Field label={t('inGameUi.image')}>
                                        <select className={inputCls} value={cfg.image?.id || ''}
                                            onChange={e => {
                                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                                updateBtn({ image: asset ? { type: 'image', id: asset.id } : null });
                                            }}>
                                            <option value="">{t('inGameUi.noneDefaultStyle')}</option>
                                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                                        </select>
                                    </Field>
                                    <Field label={t('inGameUi.hoverImage')}>
                                        <select className={inputCls} value={cfg.hoverImage?.id || ''}
                                            onChange={e => {
                                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                                updateBtn({ hoverImage: asset ? { type: 'image', id: asset.id } : null });
                                            }}>
                                            <option value="">{t('inGameUi.none')}</option>
                                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                                        </select>
                                    </Field>
                                    <Field label={t('inGameUi.buttonLabel', 'Button text')}>
                                        <input className={inputCls} value={(cfg as any).label ?? ''} placeholder={t('inGameUi.qmLabels.'+b.key)}
                                            onChange={e => updateBtn({ label: e.target.value || undefined } as any)} />
                                    </Field>
                                    <Field label={t('hc.qmTooltip', 'Tooltip')}>
                                        <input className={inputCls} value={(cfg as any).tooltip ?? ''} placeholder={t('hc.shownOnHover', 'Shown on hover')}
                                            onChange={e => updateBtn({ tooltip: e.target.value || undefined } as any)} />
                                    </Field>
                                    <div className="grid grid-cols-2 gap-2">
                                        <ColorField label={t('inGameUi.colorBackground')} value={cfg.backgroundColor ?? (ui.quickMenuColor ?? '#0f172a')} onChange={v => updateBtn({ backgroundColor: v } as any)} />
                                        <ColorField label={t('inGameUi.hoverColorShort', 'Hover color')} value={(cfg as any).hoverBackgroundColor ?? ui.quickMenuHoverColor ?? '#334155'} onChange={v => updateBtn({ hoverBackgroundColor: v } as any)} />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <ColorField label={t('inGameUi.textColor', 'Text color')} value={(cfg as any).textColor ?? '#ffffff'} onChange={v => updateBtn({ textColor: v } as any)} />
                                        <NumInput label={t('inGameUi.borderRadius')} value={(cfg as any).borderRadius} fallback={ui.quickMenuBorderRadius ?? 4} min={0} onChange={v => updateBtn({ borderRadius: v } as any)} />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <OpacityField label={t('inGameUi.opacity')} value={(cfg as any).opacity ?? (ui.quickMenuOpacity ?? 75)} onChange={v => updateBtn({ opacity: v } as any)} />
                                        <NumInput label={t('inGameUi.textSize', 'Text size (px)')} value={(cfg as any).fontSize} fallback={12} min={6} max={64} onChange={v => updateBtn({ fontSize: v } as any)} />
                                    </div>
                                    {ui.quickMenuIndependentLayout && (
                                        <>
                                            <div className="grid grid-cols-2 gap-2">
                                                <NumInput label={t('inGameUi.width')} value={cfg.width} fallback={8} min={1} max={100} onChange={v => updateBtn({ width: v })} />
                                                <NumInput label={t('inGameUi.height')} value={cfg.height} fallback={4} min={1} max={100} onChange={v => updateBtn({ height: v })} />
                                            </div>
                                            <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                                                <input type="checkbox" checked={!!cfg.fitToContent} onChange={e => updateBtn({ fitToContent: e.target.checked })} className="cursor-pointer" />
                                                {t('inGameUi.fitToContent')}
                                            </label>
                                        </>
                                    )}
                                    <div className="pt-1 border-t border-[var(--border-subtle)]">
                                        <span className="text-[11px] font-semibold text-sky-400">{t('inGameUi.customAction')}</span>
                                        <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('inGameUi.customActionHint')}</p>
                                        <ActionEditor
                                            action={cfg.action ?? { type: UIActionType.None } as VNUIAction}
                                            onActionChange={(a) => updateBtn({ action: a.type === UIActionType.None ? undefined : a })}
                                        />
                                    </div>
                                </CustomizeFold>
                            )}
                        </div>
                    );
                })}
            </div>

            <h4 className="text-sm font-bold text-white border-b border-[var(--border-subtle)] pb-1 pt-3">{t('inGameUi.customButtonsHeader')}</h4>
            <p className="text-[10px] text-[var(--text-muted)]">{t('inGameUi.customButtonsHint')}</p>
            <div className="space-y-2">
                {(ui.quickMenuCustomButtons || []).map(cb => {
                    const updateCustom = (patch: Partial<QuickMenuCustomButton>) =>
                        onUpdate({ quickMenuCustomButtons: (ui.quickMenuCustomButtons || []).map(c => c.id === cb.id ? { ...c, ...patch } : c) });
                    const shown = cb.show !== false;
                    return (
                        <div key={cb.id} className="border border-[var(--border-subtle)] rounded p-2 space-y-1.5">
                            <div className="flex items-center gap-2">
                                <input type="checkbox" checked={shown} onChange={e => updateCustom({ show: e.target.checked })} className="cursor-pointer" title={t('inGameUi.visible')} />
                                <input className={inputCls} value={cb.label} placeholder={t('inGameUi.buttonLabel')} onChange={e => updateCustom({ label: e.target.value })} />
                                <button className="text-[var(--accent-coral)] hover:opacity-80 px-1 text-sm" title={t('inGameUi.removeButton')}
                                    onClick={() => onUpdate({ quickMenuCustomButtons: (ui.quickMenuCustomButtons || []).filter(c => c.id !== cb.id) })}>✕</button>
                            </div>
                            <ClickFeedbackFields value={cb} onPatch={updateCustom}/>
                            {shown && (
                                <>
                                    <Field label={t('inGameUi.image')}>
                                        <select className={inputCls} value={cb.image?.id || ''}
                                            onChange={e => { const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null; updateCustom({ image: asset ? { type: 'image', id: asset.id } : null }); }}>
                                            <option value="">{t('inGameUi.noneDefaultStyle')}</option>
                                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                                        </select>
                                    </Field>
                                    <Field label={t('inGameUi.hoverImage')}>
                                        <select className={inputCls} value={cb.hoverImage?.id || ''}
                                            onChange={e => { const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null; updateCustom({ hoverImage: asset ? { type: 'image', id: asset.id } : null }); }}>
                                            <option value="">{t('inGameUi.none')}</option>
                                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                                        </select>
                                    </Field>
                                    {ui.quickMenuIndependentLayout && (
                                        <>
                                            <div className="grid grid-cols-2 gap-2">
                                                <NumInput label={t('inGameUi.width')} value={cb.width} fallback={8} min={1} max={100} onChange={v => updateCustom({ width: v })} />
                                                <NumInput label={t('inGameUi.height')} value={cb.height} fallback={4} min={1} max={100} onChange={v => updateCustom({ height: v })} />
                                            </div>
                                            <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                                                <input type="checkbox" checked={!!cb.fitToContent} onChange={e => updateCustom({ fitToContent: e.target.checked })} className="cursor-pointer" />
                                                {t('inGameUi.fitToContent')}
                                            </label>
                                            <div className="grid grid-cols-2 gap-2">
                                                <ColorField label={t('inGameUi.colorBackground')} value={cb.backgroundColor ?? (ui.quickMenuColor ?? '#0f172a')} onChange={v => updateCustom({ backgroundColor: v } as any)} />
                                                <ColorField label={t('inGameUi.hoverColorShort', 'Hover color')} value={(cb as any).hoverBackgroundColor ?? '#334155'} onChange={v => updateCustom({ hoverBackgroundColor: v } as any)} />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <ColorField label={t('inGameUi.textColor', 'Text color')} value={(cb as any).textColor ?? '#ffffff'} onChange={v => updateCustom({ textColor: v } as any)} />
                                                <NumInput label={t('inGameUi.textSize', 'Text size (px)')} value={(cb as any).fontSize} fallback={12} min={6} max={64} onChange={v => updateCustom({ fontSize: v } as any)} />
                                            </div>
                                        </>
                                    )}
                                    <div className="pt-1 border-t border-[var(--border-subtle)]">
                                        <span className="text-[11px] font-semibold text-sky-400">{t('inGameUi.buttonAction')}</span>
                                        <ActionEditor
                                            action={cb.action ?? { type: UIActionType.None } as VNUIAction}
                                            onActionChange={(a) => updateCustom({ action: a.type === UIActionType.None ? undefined : a })}
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                    );
                })}
                <button
                    className="w-full text-xs py-1.5 rounded border border-dashed border-[var(--accent-purple)] text-[var(--accent-purple)] hover:bg-[var(--bg-secondary)]"
                    onClick={() => onUpdate({ quickMenuCustomButtons: [...(ui.quickMenuCustomButtons || []), { id: ('qmc-' + Math.random().toString(36).slice(2, 9)) as VNID, label: 'New Button', action: { type: UIActionType.None } as VNUIAction }] })}
                >+ {t('inGameUi.addCustomButton')}</button>
            </div>
            </CollapsibleSection>
        </div>
    );
}
