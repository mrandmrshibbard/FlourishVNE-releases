import React from 'react';
import { useTranslation } from 'react-i18next';
import { VNID } from '../../types';
import { useProject } from '../../contexts/ProjectContext';
import { FormField } from './Form';
import SearchableSelect from './SearchableSelect';
import { assetValues } from '../../utils/assetFolders';

type AssetType = 'backgrounds' | 'images' | 'audio' | 'videos';

const AssetSelector: React.FC<{
    label: string;
    assetType: AssetType;
    value: VNID | null;
    onChange: (id: VNID | null) => void;
    allowVideo?: boolean;
    stillOnly?: boolean;
}> = ({ label, assetType, value, onChange, allowVideo, stillOnly }) => {
    const { t } = useTranslation('components');
    const { project } = useProject();
    const assets = project[stillOnly ? 'images' : assetType];

    const isVideoPicker = assetType === 'videos';
    const showAllImageTypes = stillOnly || assetType === 'images';

    const options: { value: string; label: string; group?: string }[] = [{ value: '', label: t('assetSelector.none') }];
    if (showAllImageTypes) {
        assetValues(project.backgrounds).forEach((a: any) => options.push({ value: a.id, label: a.name, group: t('assetSelector.backgrounds') }));
        Object.values(assets || {}).forEach((a: any) => options.push({ value: a.id, label: a.name, group: t('assetSelector.images') }));
        if (allowVideo) assetValues(project.videos).forEach((a: any) => options.push({ value: a.id, label: a.name, group: t('assetSelector.videos') }));
    } else if (isVideoPicker) {
        ([
            ...assetValues(project.videos),
            ...assetValues(project.backgrounds).filter((a: any) => a.isVideo || a.videoUrl),
            ...assetValues(project.images).filter((a: any) => a.isVideo || a.videoUrl),
        ] as any[]).forEach((a: any) => options.push({ value: a.id, label: a.name }));
    } else {
        Object.values(assets || {}).forEach((a: any) => options.push({ value: a.id, label: a.name }));
    }

    const selectedAsset: any = value ? project.images?.[value] || project.backgrounds?.[value] || project.videos?.[value] : null;
    const unsupportedVideo = !!(stillOnly && (selectedAsset?.isVideo || selectedAsset?.videoUrl));
    const supportedOptions = stillOnly ? options.filter(o => {
        const asset: any = project.images?.[o.value] || project.backgrounds?.[o.value] || project.videos?.[o.value];
        return !asset?.isVideo && !asset?.videoUrl || o.value === value;
    }) : options;
    if (unsupportedVideo && !supportedOptions.some(o => o.value === value)) supportedOptions.push({value: value!, label: selectedAsset.name});
    return (
        <FormField label={label}>
            <SearchableSelect
                value={value || ''}
                onChange={v => onChange(v || null)}
                options={supportedOptions}
                placeholder={t('assetSelector.none')}
            />
            {unsupportedVideo && <p className="text-sm text-amber-300" role="status">{t('f06.media.stillOnly', 'This control displays pictures, so the selected video cannot play here. Choose an image, or use a screen Image element or Show Image command for video. Your existing selection is kept until you change it.')}</p>}
        </FormField>
    );
};

export default AssetSelector;
