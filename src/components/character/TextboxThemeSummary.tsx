import React from 'react';
import { useTranslation } from 'react-i18next';
import { VNProject } from '../../types/project';
import { VNCharacter } from '../../features/character/types';

interface Props {
    character: VNCharacter;
    project: VNProject;
    onEdit: () => void;
}

const TextboxThemeSummary: React.FC<Props> = ({ character, project, onEdit }) => {
    const { t } = useTranslation('characters');
    const themes = (project.textboxThemes || {}) as Record<string, { id: string; name: string }>;
    const theme = character.textboxThemeId ? themes[character.textboxThemeId] : undefined;
    const themeMissing = !!character.textboxThemeId && !theme;
    const hasOwnLook = !!character.textbox && Object.keys(character.textbox).length > 0;

    let summary: string;
    if (themeMissing) summary = t('textboxSummary.missing', 'That theme was deleted — pick another');
    else if (theme && hasOwnLook) summary = t('textboxSummary.themePlusOwn', '{{name}} + your own tweaks').replace('{{name}}', theme.name);
    else if (theme) summary = theme.name;
    else if (hasOwnLook) summary = t('textboxSummary.ownOnly', 'A custom look, just for them');
    else summary = t('textboxSummary.projectDefault', "Your project's usual dialogue box");

    return (
        <div
            className="flex items-center gap-2 rounded-lg border p-2"
            style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-primary)' }}
        >
            <span className="text-lg flex-shrink-0" aria-hidden="true">💬</span>
            <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {t('textboxSummary.title', 'When they speak')}
                </p>
                <p
                    className="text-[10px] truncate"
                    style={{ color: themeMissing ? 'var(--accent-amber, #fbbf24)' : 'var(--text-muted)' }}
                    title={summary}
                >
                    {summary}
                </p>
            </div>
            <button
                onClick={onEdit}
                className="text-xs px-2 py-1 rounded-md flex-shrink-0"
                style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}
            >
                {t('textboxSummary.change', 'Change')}
            </button>
        </div>
    );
};

export default TextboxThemeSummary;
