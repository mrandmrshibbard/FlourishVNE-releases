import React from 'react';
import {useTranslation} from 'react-i18next';
import type {VNCharacter} from '../../features/character/types';
import {poseHasOwnAppearance} from '../../features/character/poseAppearance';

export default function PoseSelectionHint({character,poseId}:{character?:VNCharacter;poseId?:string|null}) {
    const {t}=useTranslation('properties');
    const pose=poseId?character?.poses?.[poseId]:undefined;
    if(!character || !poseId || !pose || poseHasOwnAppearance(character,poseId))return null;
    return <p role="status" className="col-span-2 rounded border border-amber-400/40 bg-amber-400/10 p-2 text-sm text-[var(--text-primary)]">
        {t('character.poseUsesDefault','“{{pose}}” has no artwork or layer layout of its own yet. It uses Default. Add its artwork or layout in Characters, or use Show Character to choose an expression.',{pose:pose.name})}
    </p>;
}
