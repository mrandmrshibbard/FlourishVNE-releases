import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { startOfText } from '../dialogue-effects/model';

export const CommandNoteField: React.FC<{
    note?: string;
    onChange: (note: string | undefined) => void;
}> = ({ note, onChange }) => {
    const { t } = useTranslation('ui');
    const [open, setOpen] = useState(!!note);
    return (
        <details open={open} onToggle={e => setOpen((e.target as HTMLDetailsElement).open)} data-testid="command-note">
            <summary className="cursor-pointer select-none text-sm font-bold text-[var(--text-primary)]">
                📝 {t('notes.title', 'Note')}
                {!open && note ? <span className="font-normal text-xs text-[var(--text-secondary)]"> · {note.length > 28 ? startOfText(note, 28) + '…' : note}</span> : null}
            </summary>
            <textarea
                value={note || ''}
                onChange={e => onChange(e.target.value.trim() ? e.target.value : undefined)}
                placeholder={t('notes.placeholder', 'A reminder for yourself. Players never see it.')}
                rows={3}
                className="mt-2 w-full text-xs bg-[var(--bg-secondary)] text-[var(--text-primary)] px-2 py-1 rounded border border-[var(--border-default)] resize-y"
                data-testid="command-note-text"
            />
        </details>
    );
};

export default CommandNoteField;
