import React from 'react';
import { useTranslation } from 'react-i18next';
import { VNCharacterTextbox } from '../../features/character/types';
import { VNID } from '../../types';
import { useProject } from '../../contexts/ProjectContext';
import { FormField, TextInput, ColorInput, Select } from './Form';
import AssetSelector from './AssetSelector';
import BoxPlacementPicker from './BoxPlacementPicker';
import { SPEAKER_BOX_DEFAULT, usualBoxRect } from '../../features/ui/dialogueBubble';
import BoxFrameFields from '../inspector/BoxFrameFields';
import { DEFAULT_DIALOGUE_FRAME, DEFAULT_NAMEBOX_FRAME } from '../../utils/boxFrame';

const TextboxStyleFields: React.FC<{
    value: Partial<VNCharacterTextbox> | undefined;
    onChange: (patch: Partial<VNCharacterTextbox>) => void;
}> = ({ value, onChange }) => {
    const { t } = useTranslation('ui');
    const { project } = useProject();
    const tb = value || {};
    const usual = usualBoxRect(project.ui as any, project.gameResolution?.height || 1080);
    const placementGroup = React.useId();
    const toUIAsset = (id: VNID | null) => {
        if (!id) return null;
        const a = (project.videos as Record<string, { isVideo?: boolean; videoUrl?: string }> | undefined)?.[id]
            || (project.images as Record<string, { isVideo?: boolean; videoUrl?: string }> | undefined)?.[id]
            || (project.backgrounds as Record<string, { isVideo?: boolean; videoUrl?: string }> | undefined)?.[id];
        const isVid = !!((project.videos as Record<string, unknown> | undefined)?.[id] || a?.isVideo || a?.videoUrl);
        return { type: isVid ? 'video' as const : 'image' as const, id };
    };
    return (
        <div className="space-y-3 pl-1 border-l-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="space-y-2 pl-2">
                <h4 className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>{t('hc.dialogueBox', 'Dialogue box')}</h4>
                <AssetSelector label={t('hc.backgroundImage', 'Background image')} assetType="images" allowVideo value={tb.dialogueBoxImage?.id ?? null} onChange={id => onChange({ dialogueBoxImage: toUIAsset(id) })} />
                <FormField label={t('hc.boxColor', 'Box color')}><ColorInput value={tb.dialogueBoxColor ?? ''} onChange={c => onChange({ dialogueBoxColor: c || undefined })} /></FormField>
                <FormField label={t('inGameUi.boxShape', 'Shape')} hint={t('inGameUi.boxShapeHint', 'Speech bubbles point a tail at whoever is speaking. Thought bubbles are round, with little circles.')}>
                    <Select value={tb.dialogueBoxShape ?? ''} onChange={e => onChange({ dialogueBoxShape: (e.target.value || undefined) as VNCharacterTextbox['dialogueBoxShape'] })}>
                        <option value="">{t('hc.shapeProject', 'The project’s usual shape')}</option>
                        <option value="box">{t('inGameUi.shapeBox', 'Box')}</option>
                        <option value="speech">{t('inGameUi.shapeSpeech', 'Speech bubble')}</option>
                        <option value="thought">{t('inGameUi.shapeThought', 'Thought bubble')}</option>
                    </Select>
                </FormField>
                <div className="grid grid-cols-2 gap-3">
                    <FormField label={t('hc.opacityPct', 'Opacity %')}><TextInput type="number" value={tb.dialogueBoxOpacity ?? ''} onChange={e => onChange({ dialogueBoxOpacity: e.target.value === '' ? undefined : parseInt(e.target.value, 10) })} placeholder={t('hc.default', 'default')} /></FormField>
                    <FormField label={t('hc.cornerRadius', 'Corner radius')}><TextInput type="number" value={tb.dialogueBoxBorderRadius ?? ''} onChange={e => onChange({ dialogueBoxBorderRadius: e.target.value === '' ? undefined : parseInt(e.target.value, 10) })} placeholder={t('hc.default', 'default')} /></FormField>
                </div>
                <BoxFrameFields value={tb.dialogueBoxFrame} onChange={frame => onChange({ dialogueBoxFrame: frame })}
                    builtInDefault={project.ui.dialogueBoxFrame ?? DEFAULT_DIALOGUE_FRAME} offLabel={t('boxFrame.projectOff', '(off = the project’s look)')} />
            </div>
            <div className="space-y-2 pl-2">
                <h4 className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>{t('hc.placementLabel', 'Where the box appears')}</h4>
                <div className="space-y-1" role="radiogroup" aria-label={t('hc.placementLabel', 'Where the box appears')}>
                    {([
                        ['', t('hc.placementProject', 'The project’s usual spot')],
                        ['speaker', t('hc.placementSpeaker', 'Over the speaker (follows them)')],
                        ['custom', t('hc.placementCustom', 'A spot I choose')],
                    ] as const).map(([id, label]) => (
                        <label key={id || 'project'} className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                            <input type="radio" name={`placement-${placementGroup}`} checked={(tb.dialogueBoxPlacement ?? '') === id}
                                onChange={() => onChange(id === ''
                                    ? { dialogueBoxPlacement: undefined, dialogueBoxRect: undefined }
                                    : { dialogueBoxPlacement: id, dialogueBoxRect: tb.dialogueBoxRect ?? (id === 'speaker' ? { x: (100 - SPEAKER_BOX_DEFAULT.w) / 2, ...SPEAKER_BOX_DEFAULT } : usual) })} />
                            {label}
                        </label>
                    ))}
                </div>
                {tb.dialogueBoxPlacement && (
                    <>
                        <BoxPlacementPicker
                            mode={tb.dialogueBoxPlacement}
                            rect={tb.dialogueBoxRect ?? (tb.dialogueBoxPlacement === 'speaker' ? { x: (100 - SPEAKER_BOX_DEFAULT.w) / 2, ...SPEAKER_BOX_DEFAULT } : usual)}
                            usual={usual}
                            onChange={rect => onChange({ dialogueBoxRect: rect })}
                            label={t('hc.placementLabel', 'Where the box appears')}
                        />
                        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {tb.dialogueBoxPlacement === 'speaker'
                                ? t('hc.placementSpeakerHint', 'It sits over whoever is speaking. Drag it up or down, and drag its corner to resize. The dashed box is the usual spot.')
                                : t('hc.placementCustomHint', 'Drag the box to move it, and drag its corner to resize. The dashed box is the usual spot.')}
                        </p>
                    </>
                )}
            </div>
            <div className="space-y-2 pl-2">
                <h4 className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>{t('hc.nameplate', 'Nameplate')}</h4>
                <AssetSelector label={t('hc.backgroundImage', 'Background image')} assetType="images" value={tb.nameboxImage?.id ?? null} onChange={id => onChange({ nameboxImage: toUIAsset(id) })} />
                <FormField label={t('hc.nameplateColor', 'Nameplate color')}><ColorInput value={tb.nameboxColor ?? ''} onChange={c => onChange({ nameboxColor: c || undefined })} /></FormField>
                <div className="grid grid-cols-2 gap-3">
                    <FormField label={t('hc.opacityPct', 'Opacity %')}><TextInput type="number" value={tb.nameboxOpacity ?? ''} onChange={e => onChange({ nameboxOpacity: e.target.value === '' ? undefined : parseInt(e.target.value, 10) })} placeholder={t('hc.default', 'default')} /></FormField>
                    <FormField label={t('hc.cornerRadius', 'Corner radius')}><TextInput type="number" value={tb.nameboxBorderRadius ?? ''} onChange={e => onChange({ nameboxBorderRadius: e.target.value === '' ? undefined : parseInt(e.target.value, 10) })} placeholder={t('hc.default', 'default')} /></FormField>
                </div>
                <BoxFrameFields value={tb.nameboxFrame} onChange={frame => onChange({ nameboxFrame: frame })}
                    builtInDefault={project.ui.nameboxFrame ?? DEFAULT_NAMEBOX_FRAME} offLabel={t('boxFrame.projectOff', '(off = the project’s look)')} />
            </div>
        </div>
    );
};

export default TextboxStyleFields;
