import React from 'react';
import { useTranslation } from 'react-i18next';
import { CommandType, VNCommand } from '../../features/scene/types';

export const RESET_POSITION_PATCHES: Partial<Record<CommandType, Partial<VNCommand>>> = {
    [CommandType.ShowImage]: { x: 50, y: 50 } as Partial<VNCommand>,
    [CommandType.ShowText]: { x: 50, y: 50 } as Partial<VNCommand>,
    [CommandType.ShowButton]: { x: 50, y: 50 } as Partial<VNCommand>,
    [CommandType.ShowItem]: { x: 50, y: 50 } as Partial<VNCommand>,
    [CommandType.ShowCharacter]: { position: 'center' } as Partial<VNCommand>,
    [CommandType.PlayMovie]: { x: 0, y: 0 } as Partial<VNCommand>,
};

export const ResetPositionButton: React.FC<{ command: VNCommand; updateCommand: (u: Partial<VNCommand>) => void }> = ({ command, updateCommand }) => {
    const { t } = useTranslation('properties');
    const patch = RESET_POSITION_PATCHES[command.type];
    if (!patch) return null;
    return (
        <button
            type="button"
            onClick={() => updateCommand(patch)}
            className="w-full mt-3 text-xs px-2 py-1.5 rounded bg-[var(--bg-tertiary)] hover:bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
            title={t('hc.snapThisElementBackTo', 'Snap this element back to its default position.')}
        >
            {t('hc.resetPosition', '⤢ Reset Position')}
        </button>
    );
};
