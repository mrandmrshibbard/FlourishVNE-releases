import React from 'react';
import { useTranslation } from 'react-i18next';
import { ImportedDoc } from '../../features/character/import/types';

export interface SheetAnimUiState {
    mode: 'sprites' | 'animation';
    animName: string;
    fps: number;
    loop: boolean;
    trigger: 'manual' | 'always' | 'idle' | 'speaking';
    tagsOn: Record<string, boolean>;
}

const SheetReviewPanel: React.FC<{
    doc: ImportedDoc;
    ui: SheetAnimUiState;
    onChange: (patch: Partial<SheetAnimUiState>) => void;
}> = ({ doc, ui, onChange }) => {
    const { t } = useTranslation(['characters']);
    const tags = doc.sheet?.tags ?? [];
    const hasDurations = !!doc.sheet?.hasDurations;

    const card = (mode: SheetAnimUiState['mode'], title: string, hint: string) => (
        <button
            onClick={() => onChange({ mode })}
            className="flex-1 rounded-lg p-2 text-left"
            style={{
                background: ui.mode === mode ? 'color-mix(in srgb, var(--accent-lavender) 18%, transparent)' : 'var(--bg-tertiary)',
                border: `1px solid ${ui.mode === mode ? 'var(--accent-lavender)' : 'var(--border-subtle)'}`,
            }}>
            <div className="text-xs font-semibold" style={{ color: ui.mode === mode ? 'var(--accent-lavender)' : 'var(--text-primary)' }}>{title}</div>
            <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>{hint}</div>
        </button>
    );

    const inputCls = 'text-xs px-1.5 py-0.5 rounded';
    const inputStyle: React.CSSProperties = { background: 'var(--bg-tertiary)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' };

    return (
        <div className="rounded-lg p-2 space-y-2" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-subtle)' }}>
            <div className="flex gap-2">
                {card('sprites',
                    t('sheetImport.modeSprites', 'Separate pictures'),
                    t('sheetImport.modeSpritesHint', 'Each frame becomes a sprite you can pick, like any other.'))}
                {card('animation',
                    t('sheetImport.modeAnimation', 'Animation (flipbook)'),
                    t('sheetImport.modeAnimationHint', 'The frames play in order, like a flipbook.'))}
            </div>

            {ui.mode === 'animation' && (
                <div className="space-y-1.5">
                    {tags.length === 0 && (
                        <label className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {t('sheetImport.animName', 'Animation name')}
                            <input value={ui.animName} onChange={e => onChange({ animName: e.target.value })}
                                className={`${inputCls} flex-1`} style={inputStyle} />
                        </label>
                    )}

                    {tags.length > 0 && (
                        <div>
                            <p className="text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                                {t('sheetImport.tagsTitle', 'Your sheet names these animations — pick which to bring in:')}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {tags.map(tg => {
                                    const on = ui.tagsOn[tg.name] !== false;
                                    return (
                                        <button key={tg.name}
                                            onClick={() => onChange({ tagsOn: { ...ui.tagsOn, [tg.name]: !on } })}
                                            className="px-2 py-0.5 rounded-full text-[10px]"
                                            style={{
                                                background: on ? 'color-mix(in srgb, var(--accent-mint) 18%, transparent)' : 'transparent',
                                                border: `1px solid ${on ? 'var(--accent-mint)' : 'var(--border-subtle)'}`,
                                                color: on ? 'var(--accent-mint)' : 'var(--text-muted)',
                                            }}>
                                            {tg.name} · {tg.to - tg.from + 1}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="flex items-center gap-3 flex-wrap text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {hasDurations ? (
                            <span style={{ color: 'var(--accent-mint)' }}>
                                {t('sheetImport.sheetTiming', "Using the sheet's own frame timing")}
                            </span>
                        ) : (
                            <label className="flex items-center gap-1.5">
                                {t('sheetImport.fps', 'Frames per second')}
                                <input type="number" min={1} max={60} value={ui.fps}
                                    onChange={e => onChange({ fps: Math.min(60, Math.max(1, parseInt(e.target.value) || 12)) })}
                                    className={`${inputCls} w-14`} style={inputStyle} />
                                <span style={{ color: 'var(--text-muted)' }}>{t('sheetImport.fpsHint', '12 is a good start')}</span>
                            </label>
                        )}
                        <label className="flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" checked={ui.loop} onChange={e => onChange({ loop: e.target.checked })} />
                            {t('sheetImport.loop', 'Play on repeat')}
                        </label>
                        <label className="flex items-center gap-1.5">
                            {t('anim.trigger', 'When does it play?')}
                            <select value={ui.trigger} onChange={e => onChange({ trigger: e.target.value as SheetAnimUiState['trigger'] })}
                                className={inputCls} style={inputStyle}>
                                <option value="manual">{t('anim.triggerManual', 'When told to (command)')}</option>
                                <option value="always">{t('anim.triggerAlways', 'All the time')}</option>
                                <option value="idle">{t('anim.triggerIdle', 'Now and then (blinking)')}</option>
                                <option value="speaking">{t('anim.triggerSpeaking', 'While they speak (talking)')}</option>
                            </select>
                        </label>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SheetReviewPanel;
