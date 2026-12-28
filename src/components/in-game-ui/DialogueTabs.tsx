import React from 'react';
import { useTranslation } from 'react-i18next';

export type DialogueTab = 'box' | 'nameTag' | 'text' | 'themes';

export default function DialogueTabs({ active, onChange }: { active: DialogueTab; onChange: (tab: DialogueTab) => void }) {
    const { t } = useTranslation('ui');
    const tabs: { id: DialogueTab; label: string }[] = [
        { id: 'box', label: t('inGameUi.tabBox', 'Box') },
        { id: 'nameTag', label: t('inGameUi.tabNameTag', 'Name tag') },
        { id: 'text', label: t('inGameUi.tabText', 'Text') },
        { id: 'themes', label: t('inGameUi.textboxThemes', 'Character Textboxes') },
    ];
    return (
        <div role="tablist" aria-label={t('inGameUi.dialogueBox', 'Dialogue Box')} className="flex flex-wrap gap-1 p-2 pr-9 border-b border-[var(--border-subtle)]">
            {tabs.map(tab => (
                <button key={tab.id} type="button" role="tab" aria-selected={active === tab.id}
                    onClick={() => onChange(tab.id)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${active === tab.id ? 'bg-sky-600 text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-white'}`}>
                    {tab.label}
                </button>
            ))}
        </div>
    );
}
