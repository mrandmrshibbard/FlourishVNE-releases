import { useTranslation } from 'react-i18next';
import React from 'react';
import { ColorInput } from '../../ui/Form';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { VNFontSettings } from '../../../features/ui/types';
import FontEditor, { defaultFontSettings } from '../../ui/FontEditor';
import DialogueReactiveStatesEditor from '../../ui/DialogueReactiveStatesEditor';
import VideoTrimFields from '../../ui/VideoTrimFields';
import { DEFAULT_DIALOGUE_FRAME } from '../../../utils/boxFrame';
import BoxFrameFields from '../../inspector/BoxFrameFields';
import { getDialogueRect } from '../layout';
import { PropsEditorProps, PropsField, usePropsShared } from './fields';

export default function DialogueBoxSection({ ui, element, project, onUpdate, confirmVariant = 'newGame', onConfirmVariantChange, dialogueTab = 'box' }: PropsEditorProps) {
    const { t } = useTranslation('ui');
    const { allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls } = usePropsShared(project);
    return (
        <div className="p-3 space-y-2">
            <h4 className="text-sm font-bold text-white border-b border-[var(--border-subtle)] pb-1 mb-1">{t('inGameUi.dialogueBox')}</h4>
            {(ui.dialogueBoxX!==undefined || ui.dialogueBoxY!==undefined) && <div className="rounded border border-[var(--border-subtle)] p-2 space-y-1"><p className="text-xs text-[var(--text-secondary)]">{t('f10.positionHelp','Dragging sets a fixed position. Automatic placement follows the margins and related boxes; your size settings stay the same.')}</p><button type="button" className="underline text-sm" onClick={()=>onUpdate({dialogueBoxX:undefined,dialogueBoxY:undefined})}>{t('f10.automaticPosition','Use automatic placement again')}</button></div>}
            {dialogueTab === 'box' && <>
            <CollapsibleSection title={t('inGameUi.groupBoxAppearance', 'Box appearance')} defaultOpen>
                <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                        <ColorField label={t('inGameUi.colorBackground')} value={ui.dialogueBoxColor ?? '#0f172a'} onChange={v => onUpdate({ dialogueBoxColor: v })} />
                        <OpacityField label={t('inGameUi.opacity')} value={ui.dialogueBoxOpacity ?? 90} onChange={v => onUpdate({ dialogueBoxOpacity: v })} />
                        <NumInput label={t('inGameUi.glassBlur', 'Frosted-glass blur (px)')} value={(ui as any).dialogueBoxBlur} fallback={8} min={0} max={40} onChange={v => onUpdate({ dialogueBoxBlur: v } as any)} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <NumInput label={t('inGameUi.borderRadius')} value={ui.dialogueBoxBorderRadius} fallback={8} min={0} onChange={v => onUpdate({ dialogueBoxBorderRadius: v })} />
                        <PropsField label={t('inGameUi.boxShape', 'Shape')}>
                            <select className={inputCls} value={ui.dialogueBoxShape ?? 'box'} onChange={e => onUpdate({ dialogueBoxShape: e.target.value === 'box' ? undefined : e.target.value as 'speech' | 'thought' })}
                                title={t('inGameUi.boxShapeHint', 'Speech bubbles point a tail at whoever is speaking. Thought bubbles are round, with little circles.')}>
                                <option value="box">{t('inGameUi.shapeBox', 'Box')}</option>
                                <option value="speech">{t('inGameUi.shapeSpeech', 'Speech bubble')}</option>
                                <option value="thought">{t('inGameUi.shapeThought', 'Thought bubble')}</option>
                            </select>
                        </PropsField>
                        <NumInput label={t('inGameUi.contentPadding')} value={ui.dialogueBoxPadding} fallback={20} min={0} onChange={v => onUpdate({ dialogueBoxPadding: v })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <NumInput label={t('inGameUi.width')} value={ui.dialogueBoxWidth} fallback={100} min={10} max={100} onChange={v => onUpdate({ dialogueBoxWidth: v })} />
                        <NumInput label={t('inGameUi.bottomMargin')} value={ui.dialogueBoxBottomMargin} fallback={20} min={0} onChange={v => onUpdate({ dialogueBoxBottomMargin: v })} />
                    </div>
                    <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                        <input type="checkbox" className="mt-0.5" checked={!!(ui as any).dialogueTextSeparate}
                            onChange={e => {
                                if (!e.target.checked) { onUpdate({ dialogueTextSeparate: undefined } as any); return; }
                                const gw = project.gameResolution?.width || 1920;
                                const gh = project.gameResolution?.height || 1080;
                                const box = getDialogueRect(ui, gw, gh);
                                const pad = ui.dialogueBoxPadding ?? 20;
                                const padX = pad * 100 / gw, padY = pad * 100 / gh;
                                onUpdate({
                                    dialogueTextSeparate: true,
                                    dialogueTextX: (ui as any).dialogueTextX ?? padX,
                                    dialogueTextY: (ui as any).dialogueTextY ?? padY,
                                    dialogueTextWidth: (ui as any).dialogueTextWidth ?? Math.max(5, box.width - padX * 2),
                                    dialogueTextHeight: (ui as any).dialogueTextHeight ?? Math.max(3, box.height - padY * 2),
                                } as any);
                            }} />
                        <span>
                            {t('inGameUi.dialogueTextSeparate', 'Give the text its own area')}
                            <span className="block text-[10px] text-[var(--text-muted)]">
                                {t('inGameUi.dialogueTextSeparateHint', 'The dialogue text gets a rectangle of its own that you can drag anywhere — even outside the box.')}
                            </span>
                        </span>
                    </label>
                    {(ui as any).dialogueTextSeparate && (
                        <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                            <input type="checkbox" className="mt-0.5" checked={(ui as any).dialogueTextFollowsBox ?? true}
                                onChange={e => {
                                    const gw = project.gameResolution?.width || 1920;
                                    const gh = project.gameResolution?.height || 1080;
                                    const box = getDialogueRect(ui, gw, gh);
                                    const wasFollowing = (ui as any).dialogueTextFollowsBox ?? true;
                                    const curX = (ui as any).dialogueTextX ?? (wasFollowing ? 0 : box.x);
                                    const curY = (ui as any).dialogueTextY ?? (wasFollowing ? 0 : box.y);
                                    if (e.target.checked && !wasFollowing) {
                                        onUpdate({ dialogueTextFollowsBox: undefined, dialogueTextX: curX - box.x, dialogueTextY: curY - box.y } as any);
                                    } else if (!e.target.checked && wasFollowing) {
                                        onUpdate({ dialogueTextFollowsBox: false, dialogueTextX: box.x + curX, dialogueTextY: box.y + curY } as any);
                                    }
                                }} />
                            <span>
                                {t('inGameUi.dialogueTextFollows', 'Text area follows the box')}
                                <span className="block text-[10px] text-[var(--text-muted)]">
                                    {t('inGameUi.dialogueTextFollowsHint', 'When on, moving the dialogue box carries the text area with it.')}
                                </span>
                            </span>
                        </label>
                    )}
                    <Field label={t('inGameUi.dialogueFlow', 'When the text is taller than the box')}>
                        <select className={inputCls} value={(ui as any).dialogueFlow ?? 'clip'}
                            onChange={e => onUpdate({ dialogueFlow: e.target.value === 'clip' ? undefined : e.target.value } as any)}>
                            <option value="clip">{t('inGameUi.dialogueFlowClip', 'Cut off what does not fit')}</option>
                            <option value="rise">{t('inGameUi.dialogueFlowRise', 'Let it rise from the bottom')}</option>
                            <option value="log">{t('inGameUi.dialogueFlowLog', 'Keep the earlier lines too (a running log)')}</option>
                        </select>
                    </Field>
                    {(ui as any).dialogueFlow === 'rise' && (
                        <p className="text-[10px] text-[var(--text-muted)] -mt-1">
                            {t('inGameUi.dialogueFlowHint', 'The text scrolls up as it appears. Players can scroll back to re-read it.')}
                        </p>
                    )}
                    {(ui as any).dialogueFlow === 'log' && (
                        <p className="text-[10px] text-[var(--text-muted)] -mt-1">
                            {t('inGameUi.dialogueFlowLogHint', 'Lines pile up in the box like a chat. Only the newest line keeps its typing effects. The History screen still keeps every line and choice.')}
                        </p>
                    )}
                    {((ui as any).dialogueFlow && (ui as any).dialogueFlow !== 'clip') && (
                        <div className="grid grid-cols-2 gap-2">
                            <Field label={t('inGameUi.dialogueFadeTop', 'Fade at the top (px)')}>
                                <input type="number" className={inputCls} min={0} max={200}
                                    value={(ui as any).dialogueFadeTop ?? 24}
                                    onChange={e => { const v = e.target.value; onUpdate({ dialogueFadeTop: v === '' ? undefined : Math.max(0, Number(v)) } as any); }} />
                            </Field>
                            <Field label={t('inGameUi.dialogueFadeBottom', 'Fade at the bottom (px)')}>
                                <input type="number" className={inputCls} min={0} max={200}
                                    value={(ui as any).dialogueFadeBottom ?? 0}
                                    onChange={e => { const v = e.target.value; onUpdate({ dialogueFadeBottom: v === '' ? undefined : Math.max(0, Number(v)) } as any); }} />
                            </Field>
                        </div>
                    )}
                    {(ui as any).dialogueFlow === 'log' && (
                        <>
                            <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                                <input type="checkbox" className="mt-0.5" checked={((ui as any).dialogueLogClearOn ?? 'scene') === 'scene'}
                                    onChange={e => onUpdate({ dialogueLogClearOn: e.target.checked ? undefined : 'never' } as any)} />
                                <span>
                                    {t('inGameUi.dialogueLogClearScene', 'Start a fresh log in each scene')}
                                    <span className="block text-[10px] text-[var(--text-muted)]">
                                        {t('inGameUi.dialogueLogClearSceneHint', 'On, a new scene reads as a new page. Off, the log keeps going for the whole playthrough.')}
                                    </span>
                                </span>
                            </label>
                            <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                                <input type="checkbox" className="mt-0.5" checked={(ui as any).dialogueLogShowNames !== false}
                                    onChange={e => onUpdate({ dialogueLogShowNames: e.target.checked ? undefined : false } as any)} />
                                <span>{t('inGameUi.dialogueLogShowNames', 'Show who said each earlier line')}</span>
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                <Field label={t('inGameUi.dialogueLogMaxLines', 'Lines to keep')}>
                                    <input type="number" className={inputCls} min={1} max={200}
                                        value={(ui as any).dialogueLogMaxLines ?? 20}
                                        onChange={e => { const v = e.target.value; onUpdate({ dialogueLogMaxLines: v === '' ? undefined : Math.max(1, Number(v)) } as any); }} />
                                </Field>
                                <Field label={t('inGameUi.dialogueLogSpacing', 'Gap between lines (px)')}>
                                    <input type="number" className={inputCls} min={0} max={100}
                                        value={(ui as any).dialogueLogSpacing ?? 8}
                                        onChange={e => { const v = e.target.value; onUpdate({ dialogueLogSpacing: v === '' ? undefined : Math.max(0, Number(v)) } as any); }} />
                                </Field>
                                <Field label={t('inGameUi.dialogueLogDim', 'Earlier lines (%)')}>
                                    <input type="number" className={inputCls} min={10} max={100}
                                        value={(ui as any).dialogueLogDimPast ?? 100}
                                        onChange={e => { const v = e.target.value; onUpdate({ dialogueLogDimPast: v === '' ? undefined : Math.min(100, Math.max(10, Number(v))) } as any); }} />
                                </Field>
                            </div>
                        </>
                    )}
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.advanceGroup', 'Advance arrow & typing caret')}>
                <div className="space-y-2">
                    <Field label={t('inGameUi.advanceStyle', 'Click-to-continue marker')}>
                        <select className={inputCls} value={(ui as any).advanceIndicatorStyle ?? 'glyph'}
                            onChange={e => onUpdate({ advanceIndicatorStyle: e.target.value === 'glyph' ? undefined : e.target.value } as any)}>
                            <option value="glyph">{t('inGameUi.advanceGlyphOpt', 'Symbol (default ▼)')}</option>
                            <option value="image">{t('inGameUi.advanceImageOpt', 'Custom picture')}</option>
                            <option value="none">{t('inGameUi.advanceNoneOpt', 'Hidden')}</option>
                        </select>
                    </Field>
                    {((ui as any).advanceIndicatorStyle ?? 'glyph') === 'glyph' && (
                        <div className="grid grid-cols-3 gap-2">
                            <Field label={t('inGameUi.advanceGlyph', 'Symbol')}>
                                <input className={inputCls} value={(ui as any).advanceIndicatorGlyph ?? ''} placeholder="▼"
                                    onChange={e => onUpdate({ advanceIndicatorGlyph: e.target.value || undefined } as any)} />
                            </Field>
                            <ColorField label={t('inGameUi.color', 'Color')} value={(ui as any).advanceIndicatorColor ?? '#94a3b8'} onChange={v => onUpdate({ advanceIndicatorColor: v } as any)} />
                            <NumInput label={t('inGameUi.size', 'Size (px)')} value={(ui as any).advanceIndicatorSize} fallback={12} min={6} max={64} onChange={v => onUpdate({ advanceIndicatorSize: v } as any)} />
                        </div>
                    )}
                    {(ui as any).advanceIndicatorStyle === 'image' && (
                        <Field label={t('inGameUi.image')}>
                            <select className={inputCls} value={(ui as any).advanceIndicatorImage?.id || ''}
                                onChange={e => {
                                    const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                    onUpdate({ advanceIndicatorImage: asset ? { type: 'image', id: asset.id } : null } as any);
                                }}>
                                <option value="">{t('inGameUi.none')}</option>
                                {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                            </select>
                        </Field>
                    )}
                    {((ui as any).advanceIndicatorStyle ?? 'glyph') !== 'none' && (
                        <>
                            <div className="grid grid-cols-3 gap-2">
                                <Field label={t('inGameUi.advancePosition', 'Corner')}>
                                    <select className={inputCls} value={(ui as any).advanceIndicatorPosition ?? 'bottom-right'}
                                        onChange={e => onUpdate({ advanceIndicatorPosition: e.target.value === 'bottom-right' ? undefined : e.target.value } as any)}>
                                        <option value="bottom-right">{t('inGameUi.posBottomRight', 'Bottom right')}</option>
                                        <option value="bottom-center">{t('inGameUi.posBottomCenter', 'Bottom center')}</option>
                                        <option value="bottom-left">{t('inGameUi.posBottomLeft', 'Bottom left')}</option>
                                    </select>
                                </Field>
                                <NumInput label={t('inGameUi.nudgeX', 'Nudge across (px)')} value={(ui as any).advanceIndicatorOffsetX} fallback={0} min={-200} max={200} onChange={v => onUpdate({ advanceIndicatorOffsetX: v || undefined } as any)} />
                                <NumInput label={t('inGameUi.nudgeY', 'Nudge up (px)')} value={(ui as any).advanceIndicatorOffsetY} fallback={0} min={-200} max={200} onChange={v => onUpdate({ advanceIndicatorOffsetY: v || undefined } as any)} />
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                                <input type="checkbox" checked={(ui as any).advanceIndicatorAnimate !== false}
                                    onChange={e => onUpdate({ advanceIndicatorAnimate: e.target.checked ? undefined : false } as any)} className="cursor-pointer" />
                                {t('inGameUi.advanceBounce', 'Gentle bounce animation')}
                            </label>
                        </>
                    )}
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)] pt-1">
                        <input type="checkbox" checked={(ui as any).caretVisible !== false}
                            onChange={e => onUpdate({ caretVisible: e.target.checked ? undefined : false } as any)} className="cursor-pointer" />
                        {t('inGameUi.caretShow', 'Show the blinking caret while text types')}
                    </label>
                    {(ui as any).caretVisible !== false && (
                        <div className="grid grid-cols-3 gap-2">
                            <Field label={t('inGameUi.caretShape', 'Caret shape')}>
                                <select className={inputCls} value={(ui as any).caretStyle ?? 'block'}
                                    onChange={e => onUpdate({ caretStyle: e.target.value === 'block' ? undefined : e.target.value } as any)}>
                                    <option value="block">{t('inGameUi.caretBlock', 'Block')}</option>
                                    <option value="line">{t('inGameUi.caretLine', 'Thin line')}</option>
                                    <option value="underscore">{t('inGameUi.caretUnderscore', 'Underscore')}</option>
                                </select>
                            </Field>
                            <ColorField label={t('inGameUi.color', 'Color')} value={(ui as any).caretColor ?? '#ffffff'} onChange={v => onUpdate({ caretColor: v } as any)} />
                            <NumInput label={t('inGameUi.caretBlink', 'Blink (seconds)')} value={(ui as any).caretBlinkSeconds} fallback={0.8} min={0.1} max={5} step={0.1} onChange={v => onUpdate({ caretBlinkSeconds: v } as any)} />
                        </div>
                    )}
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupBackgroundBorder', 'Background & border image')}>
                <div className="space-y-2">
                    <Field label={t('inGameUi.backgroundImage')}>
                        <select className={inputCls} value={ui.dialogueBoxImage?.id || ''}
                            onChange={e => onUpdate({ dialogueBoxImage: bgRefFor(e.target.value) })}>
                            <option value="">{t('inGameUi.noneUseColor')}</option>
                            {allBgMedia.map((a: any) => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                        </select>
                    </Field>
                    {ui.dialogueBoxImage?.type === 'video' && (
                        <VideoTrimFields className="mt-1" start={ui.dialogueBoxImage.trimStart} end={ui.dialogueBoxImage.trimEnd}
                            onChange={patch => onUpdate({ dialogueBoxImage: { ...(ui.dialogueBoxImage as any), ...patch } })} />
                    )}
                    {ui.dialogueBoxImage && (
                        <Field label={t('inGameUi.imageFitMode')}>
                            <select className={inputCls} value={ui.dialogueBoxSizeMode ?? 'stretch'}
                                onChange={e => onUpdate({ dialogueBoxSizeMode: e.target.value as any })}>
                                <option value="stretch">{t('inGameUi.fitStretch')}</option>
                                <option value="contain">{t('inGameUi.fitContain')}</option>
                                <option value="cover">{t('inGameUi.fitCover')}</option>
                                <option value="tile">{t('inGameUi.fitTile')}</option>
                                <option value="nine-slice">{t('inGameUi.fitNineSlice')}</option>
                            </select>
                        </Field>
                    )}
                    {ui.dialogueBoxImage && (ui.dialogueBoxSizeMode ?? 'stretch') === 'nine-slice' && (
                        <NumInput label={t('inGameUi.slice')} value={ui.dialogueBoxSlice} fallback={30} min={1} onChange={v => onUpdate({ dialogueBoxSlice: v })} />
                    )}
                    <Field label={t('inGameUi.borderImage')}>
                        <select className={inputCls} value={ui.dialogueBoxBorderImage?.id || ''}
                            onChange={e => {
                                const asset = e.target.value ? allImages.find((img: any) => img.id === e.target.value) : null;
                                onUpdate({ dialogueBoxBorderImage: asset ? { type: 'image', id: asset.id } : null });
                            }}>
                            <option value="">{t('inGameUi.none')}</option>
                            {allImages.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                        </select>
                    </Field>
                    {ui.dialogueBoxBorderImage && (
                        <NumInput label={t('inGameUi.borderPadding')} value={ui.dialogueBorderPadding} fallback={12} min={0} onChange={v => onUpdate({ dialogueBorderPadding: v })} />
                    )}
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('boxFrame.heading', 'Border & shadow')}>
                <BoxFrameFields value={ui.dialogueBoxFrame} onChange={frame => onUpdate({ dialogueBoxFrame: frame })} builtInDefault={DEFAULT_DIALOGUE_FRAME} />
            </CollapsibleSection>
            </>}
            {dialogueTab === 'text' && <>
            <CollapsibleSection title={t('inGameUi.groupTextFont', 'Text & font')} defaultOpen>
                <div className="space-y-2">
                    <p className="text-[10px] text-[var(--text-muted)]">{t('inGameUi.textPosHint')}</p>
                    <div className="grid grid-cols-2 gap-2">
                        <NumInput label={t('inGameUi.posTop')} value={ui.dialogueTextPaddingTop} fallback={0} min={0} onChange={v => onUpdate({ dialogueTextPaddingTop: v })} />
                        <NumInput label={t('inGameUi.posBottom')} value={ui.dialogueTextPaddingBottom} fallback={0} min={0} onChange={v => onUpdate({ dialogueTextPaddingBottom: v })} />
                        <NumInput label={t('inGameUi.posLeft')} value={ui.dialogueTextPaddingLeft} fallback={0} min={0} onChange={v => onUpdate({ dialogueTextPaddingLeft: v })} />
                        <NumInput label={t('inGameUi.posRight')} value={ui.dialogueTextPaddingRight} fallback={0} min={0} onChange={v => onUpdate({ dialogueTextPaddingRight: v })} />
                    </div>
                    <FontEditor
                        label={t('inGameUi.dialogueTextFont')}
                        font={(ui.dialogueTextFont as VNFontSettings) ?? defaultFontSettings}
                        onFontChange={(prop, value) => onUpdate({ dialogueTextFont: { ...((ui.dialogueTextFont as VNFontSettings) ?? defaultFontSettings), [prop]: value } })}
                    />
                </div>
                <div className="border-t border-[var(--border-subtle)] mt-2 pt-2">
                    <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                        <input type="checkbox" checked={ui.dialoguePunctuationPacing?.enabled ?? false}
                            onChange={e => {
                                if (!e.target.checked) {
                                    const cur = ui.dialoguePunctuationPacing;
                                    const hasCustom = cur && (cur.commaMs !== undefined || cur.sentenceMs !== undefined || cur.ellipsisMs !== undefined);
                                    onUpdate({ dialoguePunctuationPacing: hasCustom ? { ...cur, enabled: false } : undefined });
                                } else {
                                    onUpdate({ dialoguePunctuationPacing: { ...(ui.dialoguePunctuationPacing || {}), enabled: true } });
                                }
                            }} className="cursor-pointer" />
                        {t('inGameUi.punctuationPacing', 'Pause at Punctuation while text types')}
                    </label>
                    <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('inGameUi.punctuationPacingHint', 'Short pauses after commas, longer after sentences, longest after “…”, with no [pause] codes needed. Voice-paced lines keep the clip’s timing.')}</p>
                    {ui.dialoguePunctuationPacing?.enabled && (
                        <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                            {([
                                ['commaMs', t('inGameUi.punctuationCommaMs', 'At commas (ms)'), 150],
                                ['sentenceMs', t('inGameUi.punctuationSentenceMs', 'At . ! ? (ms)'), 300],
                                ['ellipsisMs', t('inGameUi.punctuationEllipsisMs', 'At … (ms)'), 450],
                            ] as const).map(([key, label, def]) => (
                                <label key={key} className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                    {label}
                                    <input type="number" min="0" step="50"
                                        value={ui.dialoguePunctuationPacing?.[key] ?? ''}
                                        placeholder={String(def)}
                                        onChange={e => {
                                            const n = parseInt(e.target.value, 10);
                                            onUpdate({ dialoguePunctuationPacing: { ...(ui.dialoguePunctuationPacing || {}), enabled: true, [key]: Number.isFinite(n) && n >= 0 ? n : undefined } });
                                        }}
                                        className="w-full bg-[var(--bg-primary)] text-white p-1 rounded-md border border-[var(--border-default)] text-xs mt-0.5" />
                                </label>
                            ))}
                        </div>
                    )}
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupSpeakerEmphasis', 'Speaker emphasis')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-2">{t('hc.whileACharacterIsSpeaking', 'The speaking character gets brighter and slightly bigger while the others dim, so players can see who’s talking.')}</p>
                <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                    <input type="checkbox" checked={ui.speakerEmphasisEnabled ?? false} onChange={e => onUpdate({ speakerEmphasisEnabled: e.target.checked })} className="cursor-pointer" />
                    {t('hc.enableSpeakerEmphasis', 'Enable speaker emphasis')}
                </label>
                {ui.speakerEmphasisEnabled && (
                    <div className="grid grid-cols-2 gap-2 mt-2">
                        <NumInput label={t('hc.nonSpeakerBrightness', 'Non-speaker brightness %')} value={ui.speakerEmphasisDim != null ? Math.round(ui.speakerEmphasisDim * 100) : undefined} fallback={50} min={10} max={100} onChange={v => onUpdate({ speakerEmphasisDim: v === undefined ? undefined : Math.max(0.1, Math.min(1, v / 100)) })} />
                        <NumInput label={t('hc.speakerZoom', 'Speaker zoom %')} value={ui.speakerEmphasisScale != null ? Math.round(ui.speakerEmphasisScale * 100) : undefined} fallback={104} min={100} max={120} onChange={v => onUpdate({ speakerEmphasisScale: v === undefined ? undefined : Math.max(1, Math.min(1.3, v / 100)) })} />
                    </div>
                )}
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupRevealHighlight', 'Reveal highlight (karaoke)')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-2">{t('inGameUi.revealHighlightHint', 'While a line types out, the word currently being revealed lights up — like sing-along lyrics. Off = no change.')}</p>
                {(() => {
                    const rh = ui.dialogueRevealHighlight || {};
                    const patch = (p: any) => onUpdate({ dialogueRevealHighlight: { ...rh, ...p } });
                    return <>
                        <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                            <input type="checkbox" checked={rh.enabled ?? false} onChange={e => patch({ enabled: e.target.checked })} className="cursor-pointer" />
                            {t('inGameUi.revealHighlightOn', 'Highlight the word being revealed')}
                        </label>
                        {rh.enabled && (
                            <div className="space-y-2 mt-2">
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="text-[10px] text-[var(--text-muted)] block mb-0.5">{t('inGameUi.revealHighlightStyle', 'Style')}</label>
                                        <select value={rh.style || 'color'} onChange={e => patch({ style: e.target.value })}
                                            className="w-full bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-1.5 py-1 text-white text-xs">
                                            <option value="color">{t('inGameUi.revealHlColor', 'Recolor the word')}</option>
                                            <option value="glow">{t('inGameUi.revealHlGlow', 'Soft glow')}</option>
                                            <option value="underline">{t('inGameUi.revealHlUnderline', 'Underline')}</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-[var(--text-muted)] block mb-0.5">{t('inGameUi.revealHighlightColor', 'Highlight color')}</label>
                                        <ColorInput value={rh.color || '#facc15'} onChange={(v: string) => patch({ color: v })} />
                                    </div>
                                </div>
                                <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                    <input type="checkbox" checked={rh.useSpeakerColor ?? false} onChange={e => patch({ useSpeakerColor: e.target.checked })} className="cursor-pointer" />
                                    {t('inGameUi.revealHighlightSpeaker', 'Use the speaker’s name color instead')}
                                </label>
                                <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                    <input type="checkbox" checked={rh.syncToVoice ?? false} onChange={e => patch({ syncToVoice: e.target.checked })} className="cursor-pointer" />
                                    {t('inGameUi.revealHighlightVoice', 'Sync to voice lines (word timing read from the audio)')}
                                </label>
                                {rh.syncToVoice && (
                                    <p className="text-[10px] text-[var(--text-muted)]">{t('inGameUi.revealHighlightVoiceHint', 'The highlight follows the voice recording. Lines without a voice follow the typing instead. Timing matches words, not lip movements.')}</p>
                                )}
                            </div>
                        )}
                    </>;
                })()}
                <div className="border-t border-[var(--border-subtle)] mt-2 pt-2">
                    <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                        <input type="checkbox" checked={ui.voicePacedText ?? false} onChange={e => onUpdate({ voicePacedText: e.target.checked })} className="cursor-pointer" />
                        {t('inGameUi.voicePacedText', 'Voice-paced text: the reveal finishes together with the voice clip')}
                    </label>
                    <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('inGameUi.voicePacedTextHint', 'Only affects voiced lines; a per-line Text Speed override still wins.')}</p>
                </div>
            </CollapsibleSection>

            <CollapsibleSection title={t('inGameUi.groupNameMentions', 'Character name mentions')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-2">{t('inGameUi.nameMentionsHint', 'Character names in dialogue appear in that character’s style, using whatever name they currently go by — nicknames included.')}</p>
                {(() => {
                    const nm = ui.dialogueNameMentions || {};
                    const patch = (p: any) => onUpdate({ dialogueNameMentions: { ...nm, ...p } });
                    return <>
                        <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                            <input type="checkbox" checked={nm.enabled ?? false}
                                onChange={e => {
                                    if (!e.target.checked && nm.useColor === undefined && nm.useFont === undefined && !nm.bold) {
                                        onUpdate({ dialogueNameMentions: undefined });
                                    } else {
                                        patch({ enabled: e.target.checked });
                                    }
                                }} className="cursor-pointer" />
                            {t('inGameUi.nameMentionsOn', 'Style mentioned character names')}
                        </label>
                        {nm.enabled && (
                            <div className="space-y-1.5 mt-2">
                                <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                    <input type="checkbox" checked={nm.useColor !== false} onChange={e => patch({ useColor: e.target.checked ? undefined : false })} className="cursor-pointer" />
                                    {t('inGameUi.nameMentionsColor', 'Use their name color')}
                                </label>
                                <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                    <input type="checkbox" checked={nm.useFont !== false} onChange={e => patch({ useFont: e.target.checked ? undefined : false })} className="cursor-pointer" />
                                    {t('inGameUi.nameMentionsFont', 'Use their font (when they have one)')}
                                </label>
                                <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                    <input type="checkbox" checked={nm.bold ?? false} onChange={e => patch({ bold: e.target.checked || undefined })} className="cursor-pointer" />
                                    {t('inGameUi.nameMentionsBold', 'Make the name bold')}
                                </label>
                                <p className="text-[10px] text-[var(--text-muted)]">{t('inGameUi.nameMentionsGlossary', 'If a name is also a Glossary term, the Glossary look and tooltip win.')}</p>
                            </div>
                        )}
                    </>;
                })()}
            </CollapsibleSection>

            </>}
            {dialogueTab === 'box' && <>
            <CollapsibleSection title={t('inGameUi.groupReactiveStates', 'Reactive states')}>
                <DialogueReactiveStatesEditor states={ui.dialogueReactiveStates} project={project} onChange={s => onUpdate({ dialogueReactiveStates: s })} />
            </CollapsibleSection>
            </>}
        </div>
    );
}
