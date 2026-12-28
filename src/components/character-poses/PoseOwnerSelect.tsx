import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNCharacter } from '../../features/character/types';
import { DEFAULT_POSE_OWNER } from '../../features/character/poseVersions';

export function PoseOwnerSelect({ character, value, onChange, label, className = '' }: {
    character: Pick<VNCharacter, 'poses'>; value?: string; onChange: (owner: string | null) => void;
    label: string; className?: string;
}) {
    const { t } = useTranslation('characters');
    const poses = Object.values(character.poses ?? {});
    if (!poses.length && !value) return null;
    const missing = !!value && value !== DEFAULT_POSE_OWNER && !character.poses?.[value];
    return <select aria-label={label} title={label} value={value ?? ''} onChange={e => onChange(e.target.value || null)} onClick={e => e.stopPropagation()}
        className={`text-[10px] rounded px-1 py-0.5 border max-w-[9rem] ${className}`}
        style={{ background: 'var(--bg-tertiary)', borderColor: value ? 'color-mix(in srgb, var(--accent-lavender) 55%, transparent)' : 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
        <option value="">{t('poses.ownerAll', 'All poses')}</option>
        <option value={DEFAULT_POSE_OWNER}>{t('poses.ownerOnly', 'Only {{pose}}', { pose: t('poses.default', 'Default') })}</option>
        {poses.map(p => <option key={p.id} value={p.id}>{t('poses.ownerOnly', 'Only {{pose}}', { pose: p.name })}</option>)}
        {missing && <option value={value}>{t('poses.ownerMissing', '(deleted pose)')}</option>}
    </select>;
}
