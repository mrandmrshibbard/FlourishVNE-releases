import React, { useState, useMemo, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { VNFontSettings } from '../../features/ui/types';
import { VNTextShadow, VNTextGradient, VNTextBorder } from '../../features/scene/types';
import { useProject } from '../../contexts/ProjectContext';
import { FormField, TextInput, Select, ColorInput } from './Form';
import { NumberField } from './NumberField';
import { cssFontFamily } from '../../utils/styleUtils';

export const popularFonts = [
  'Poppins, sans-serif',
  'Arial, sans-serif',
  'Helvetica, sans-serif',
  'Verdana, sans-serif',
  'Times New Roman, serif',
  'Georgia, serif',
  'Courier New, monospace',
  'Pacifico, cursive',
  'Lato, sans-serif',
  'Merriweather, serif',
  'Oswald, sans-serif',
  'Playfair Display, serif',
  'Roboto, sans-serif',
  'Caveat, cursive',
];

export const defaultFontSettings: VNFontSettings = {
    family: 'Poppins, sans-serif',
    size: 16,
    color: '#FFFFFF',
    weight: 'normal',
    italic: false,
};

const defaultShadow: VNTextShadow = { enabled: false, offsetX: 2, offsetY: 2, blur: 4, color: '#000000' };
const defaultGradient: VNTextGradient = { enabled: false, type: 'linear', angle: 90, colors: ['#ff00a5', '#8a2be2'] };
const defaultBorder: VNTextBorder = { enabled: false, width: 1, color: '#000000' };

export interface FontEditorProps {
    font: VNFontSettings;
    onFontChange: (prop: keyof VNFontSettings, value: any) => void;
    label?: string;
    showAlign?: boolean;
    showLetterSpacing?: boolean;
    showTextEffects?: boolean;
    showGradient?: boolean;
    showPreview?: boolean;
    defaultAlign?: 'left' | 'center' | 'right';
}

const FontEditor: React.FC<FontEditorProps> = ({
    font,
    onFontChange,
    label,
    showAlign = true,
    showLetterSpacing = true,
    showTextEffects = true,
    showGradient = true,
    showPreview = false,
    defaultAlign = 'left',
}) => {
    const { t } = useTranslation('components');
    const uid = useId();
    const { project } = useProject();
    const [open, setOpen] = useState(true);

    const fontOptions = useMemo(() => {
        const opts = [...popularFonts];
        const projectFonts = (project as any).fonts || {};
        for (const f of Object.values(projectFonts) as any[]) {
            if (f?.fontFamily && !opts.includes(f.fontFamily)) {
                opts.unshift(f.fontFamily);
            }
        }
        if (!opts.includes(font.family)) {
            opts.unshift(font.family);
        }
        return opts;
    }, [(project as any).fonts, font.family]);

    const shadow = font.textShadow || defaultShadow;
    const gradient = font.textGradient || defaultGradient;
    const border = font.textBorder || defaultBorder;

    const updateShadow = (updates: Partial<VNTextShadow>) => {
        onFontChange('textShadow' as any, { ...shadow, ...updates });
    };
    const updateGradient = (updates: Partial<VNTextGradient>) => {
        onFontChange('textGradient' as any, { ...gradient, ...updates });
    };
    const updateBorder = (updates: Partial<VNTextBorder>) => {
        onFontChange('textBorder' as any, { ...border, ...updates });
    };

    const controls = (
        <div className="space-y-2">
            <FormField label={t('fontEditor.fontFamily')}>
                <Select value={font.family} onChange={e => onFontChange('family', e.target.value)}>
                    {fontOptions.map(fontFamily => (
                        <option key={fontFamily} value={fontFamily}>
                            {fontFamily.split(',')[0]}
                        </option>
                    ))}
                </Select>
            </FormField>
            <div className="grid grid-cols-2 gap-2">
                <FormField label={t('fontEditor.size')}>
                    <NumberField mode="required" value={font.size} min={1} step={0.5} unit="px" onChange={n => { if (n !== undefined && n >= 1) onFontChange('size', n); }} />
                </FormField>
                <FormField label={t('fontEditor.color')}>
                    <ColorInput value={font.color} onChange={val => onFontChange('color', val)} className="p-1 h-10" />
                </FormField>
            </div>
            <div className="grid grid-cols-2 gap-2">
                <FormField label={t('fontEditor.weight')}>
                    <Select value={font.weight} onChange={e => onFontChange('weight', e.target.value)}>
                        <option value="normal">{t('fontEditor.weightNormal')}</option>
                        <option value="bold">{t('fontEditor.weightBold')}</option>
                    </Select>
                </FormField>
                <div className="flex items-center pt-6">
                    <input
                        type="checkbox"
                        id={`${uid}-italic`}
                        checked={font.italic}
                        onChange={e => onFontChange('italic', e.target.checked)}
                        className="h-4 w-4 rounded bg-slate-700 border-slate-600 focus:ring-sky-500"
                    />
                    <label htmlFor={`${uid}-italic`} className="ml-2">{t('fontEditor.italic')}</label>
                </div>
            </div>

            {showAlign && (
                <FormField label={t('fontEditor.alignment')}>
                    <div className="flex gap-1">
                        {(['left', 'center', 'right'] as const).map(a => (
                            <button key={a} onClick={() => onFontChange('align', a)}
                                className={`flex-1 py-1 px-1 rounded text-xs font-medium transition-colors ${
                                    (font.align || defaultAlign) === a
                                        ? 'bg-sky-500 text-white'
                                        : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                                }`}>
                                {a === 'left' ? t('fontEditor.alignLeft') : a === 'center' ? t('fontEditor.alignCenter') : t('fontEditor.alignRight')}
                            </button>
                        ))}
                    </div>
                </FormField>
            )}

            {showLetterSpacing && (
                <FormField label={t('fontEditor.letterSpacing')}>
                    <NumberField mode="required" value={font.letterSpacing} default={0} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) onFontChange('letterSpacing' as any, n); }} />
                </FormField>
            )}

            {showPreview && (
                <div className="mt-2 p-3 bg-[var(--bg-primary)] rounded border border-[var(--border-default)]">
                    <p
                        className="text-sm"
                        style={{
                            fontFamily: cssFontFamily(font.family),
                            fontSize: `${font.size}px`,
                            color: font.color,
                            fontWeight: font.weight,
                            fontStyle: font.italic ? 'italic' : 'normal',
                            textAlign: font.align || defaultAlign,
                            letterSpacing: font.letterSpacing ? `${font.letterSpacing}px` : undefined,
                        }}
                    >
                        {t('fontEditor.sampleText')}
                    </p>
                </div>
            )}

            {showTextEffects && (
                <>
                    <hr className="border-slate-700 my-2" />
                    <h4 className="font-bold text-xs mb-2 text-slate-400">{t('fontEditor.textShadow')}</h4>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer mb-2">
                        <input type="checkbox" checked={shadow.enabled} onChange={e => updateShadow({ enabled: e.target.checked })} />
                        {t('fontEditor.enableShadow')}
                    </label>
                    {shadow.enabled && (
                        <>
                            <div className="grid grid-cols-2 gap-1">
                                <FormField label={t('fontEditor.xOffset')}><NumberField mode="required" value={shadow.offsetX} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) updateShadow({ offsetX: n }); }} /></FormField>
                                <FormField label={t('fontEditor.yOffset')}><NumberField mode="required" value={shadow.offsetY} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) updateShadow({ offsetY: n }); }} /></FormField>
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                                <FormField label={t('fontEditor.blur')}><NumberField mode="required" value={shadow.blur} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) updateShadow({ blur: Math.max(0, n) }); }} /></FormField>
                                <FormField label={t('fontEditor.shadowColor')}><ColorInput value={shadow.color} onChange={val => updateShadow({ color: val })} className="p-1 h-10" /></FormField>
                            </div>
                        </>
                    )}

                    {showGradient && <>
                    <hr className="border-slate-700 my-2" />
                    <h4 className="font-bold text-xs mb-2 text-slate-400">{t('fontEditor.textGradient')}</h4>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer mb-2">
                        <input type="checkbox" checked={gradient.enabled} onChange={e => updateGradient({ enabled: e.target.checked })} />
                        {t('fontEditor.enableGradient')}
                    </label>
                    {gradient.enabled && (
                        <>
                            <div className="grid grid-cols-2 gap-1">
                                <FormField label={t('fontEditor.type')}>
                                    <Select value={gradient.type} onChange={e => updateGradient({ type: e.target.value as any })}>
                                        <option value="linear">{t('fontEditor.typeLinear')}</option>
                                        <option value="radial">{t('fontEditor.typeRadial')}</option>
                                    </Select>
                                </FormField>
                                {gradient.type === 'linear' && (
                                    <FormField label={t('fontEditor.angle')}><NumberField mode="required" value={gradient.angle} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) updateGradient({ angle: n }); }} /></FormField>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                                <FormField label={t('fontEditor.color1')}><ColorInput value={gradient.colors[0] || '#ff00a5'} onChange={val => { const c = [...gradient.colors]; c[0] = val; updateGradient({ colors: c }); }} className="p-1 h-10" /></FormField>
                                <FormField label={t('fontEditor.color2')}><ColorInput value={gradient.colors[1] || '#8a2be2'} onChange={val => { const c = [...gradient.colors]; c[1] = val; updateGradient({ colors: c }); }} className="p-1 h-10" /></FormField>
                            </div>
                        </>
                    )}

                    </>}
                    <hr className="border-slate-700 my-2" />
                    <h4 className="font-bold text-xs mb-2 text-slate-400">{t('fontEditor.textBorder')}</h4>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer mb-2">
                        <input type="checkbox" checked={border.enabled} onChange={e => updateBorder({ enabled: e.target.checked })} />
                        {t('fontEditor.enableBorder')}
                    </label>
                    {border.enabled && (
                        <div className="grid grid-cols-2 gap-1">
                            <FormField label={t('fontEditor.width')}><NumberField mode="required" value={border.width} min={0} step={0.1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) updateBorder({ width: Math.max(0, n) }); }} /></FormField>
                            <FormField label={t('fontEditor.borderColor')}><ColorInput value={border.color} onChange={val => updateBorder({ color: val })} className="p-1 h-10" /></FormField>
                        </div>
                    )}
                </>
            )}
        </div>
    );

    if (label) {
        return (
            <div className="border border-[var(--border-subtle)] rounded-md">
                <button onClick={() => setOpen(!open)}
                    className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-bold text-white hover:bg-[var(--bg-secondary)] rounded-t-md">
                    <span>{label}</span>
                    <span className="text-[var(--text-muted)]">{open ? '▾' : '▸'}</span>
                </button>
                {open && (
                    <div className="p-2 border-t border-[var(--border-subtle)]">
                        {controls}
                    </div>
                )}
            </div>
        );
    }

    return controls;
};

export default FontEditor;