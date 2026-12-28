import { useTranslation } from 'react-i18next';
import React from 'react';
import PlayerControlsEditor from '../../ui/PlayerControlsEditor';
import { PropsEditorProps, usePropsShared } from './fields';

export default function PlaybackSection({ ui, element, project, onUpdate, confirmVariant = 'newGame', onConfirmVariantChange, dialogueTab = 'box' }: PropsEditorProps) {
    const { t } = useTranslation('ui');
    const { allImages, allBgMedia, isVideoAssetId, bgRefFor, Field, NumInput, ColorField, OpacityField, inputCls } = usePropsShared(project);
    return (
        <div className="space-y-3"><PlayerControlsEditor ui={ui} onUpdate={onUpdate}/>
            <p className="text-[10px] text-[var(--text-muted)]">{t('hc.playbackIntro', 'Small labels shown while a movie, video or credit roll plays.')}</p>
            <Field label={t('hc.skipHint', 'Skip hint')}>
                <input className={inputCls} value={(ui as any).playbackSkipHint ?? ''} placeholder={t('hc.clickToSkip', 'Click to skip')}
                    onChange={e => onUpdate({ playbackSkipHint: e.target.value || undefined } as any)} />
            </Field>
        </div>
    );
}
