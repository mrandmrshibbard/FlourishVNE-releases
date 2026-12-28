import React, { useMemo } from 'react';
import { RangeInput, ColorInput } from '../../ui/Form';
import { NumberField } from '../../ui/NumberField';
import { VNProject } from '../../../types/project';
import { VNProjectUI } from '../../../features/ui/types';
import { useTranslation } from 'react-i18next';
import { assetValues } from '../../../utils/assetFolders';
import { InGameUIElement } from '../layout';
import { ConfirmVariant } from '../previews';


export interface PropsEditorProps {
    ui: VNProjectUI;
    element: InGameUIElement;
    project: VNProject;
    onUpdate: (updates: Partial<VNProjectUI>) => void;
    confirmVariant?: ConfirmVariant;
    onConfirmVariantChange?: (v: ConfirmVariant) => void;
    dialogueTab?: 'box' | 'text';
}

export const propsInputCls = "w-full bg-[var(--bg-primary)] text-white p-2 rounded border border-[var(--border-default)] focus:outline-none focus:ring-1 focus:ring-sky-500 text-sm";
export const propsLabelCls = "block text-xs font-medium text-[var(--text-secondary)] mb-1";

export const PropsField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
    <div><label className={propsLabelCls}>{label}</label>{children}</div>
);

export const PropsNumInput: React.FC<{ label: string; value: number | undefined; fallback: number; onChange: (v: number | undefined) => void; min?: number; max?: number; step?: number }> = ({ label, value, fallback, onChange, min, max, step }) => (
    <PropsField label={label}>
        <NumberField mode="optional" value={value} default={fallback} min={min} max={max} step={step}
            onChange={onChange} />
    </PropsField>
);

export const PropsColorField: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({ label, value, onChange }) => (
    <PropsField label={label}>
        <ColorInput value={value} onChange={onChange} />
    </PropsField>
);

export const PropsOpacityField: React.FC<{ label: string; value: number; onChange: (v: number) => void }> = ({ label, value, onChange }) => (
    <PropsField label={label}>
        <div className="flex items-center gap-2">
            <RangeInput min={0} max={100} value={value} onChange={e => onChange(parseInt(e.target.value))} className="flex-1 accent-sky-500" />
            <span className="text-xs text-[var(--text-secondary)] w-8 text-right">{value}%</span>
        </div>
    </PropsField>
);

export const QM_STYLE_KEYS: readonly string[] = ['image', 'hoverImage', 'backgroundColor', 'hoverBackgroundColor', 'textColor', 'borderRadius', 'opacity', 'fontSize'];
export const qmWithoutStyle = (cfg: any) => Object.fromEntries(Object.entries(cfg || {}).filter(([k]) => !QM_STYLE_KEYS.includes(k)));
export const qmCustomized = (cfg: any) => Object.entries(cfg || {}).some(([k, v]) => QM_STYLE_KEYS.includes(k) && v !== undefined && v !== null && v !== '');


export function usePropsShared(project: VNProject) {
    const { t } = useTranslation('ui');
    const allImages = useMemo(() => [
        ...assetValues(project.images) as any[],
        ...assetValues(project.backgrounds) as any[],
    ], [project.images, project.backgrounds]);
    const allBgMedia = useMemo(() => [
        ...allImages,
        ...assetValues(project.videos) as any[],
    ], [allImages, project.videos]);
    const isVideoAssetId = (id: string): boolean =>
        !!(project.videos as any)?.[id] || !!((project.images as any)?.[id]?.videoUrl) || !!((project.backgrounds as any)?.[id]?.videoUrl);
    const bgRefFor = (id: string) => id ? { type: (isVideoAssetId(id) ? 'video' : 'image') as 'video' | 'image', id } : null;

    const Field = PropsField;
    const NumInput = PropsNumInput;
    const ColorField = PropsColorField;
    const OpacityField = PropsOpacityField;
    const inputCls = propsInputCls;

    return { t, allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls };
}
