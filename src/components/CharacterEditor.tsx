
import React, { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { VNID } from '../types';
import CharacterEditorClassic from './CharacterEditorClassic';
import CharacterEditorNew from './CharacterEditorNew';

const VIEW_KEY = 'flourish:characterEditorView';
type CharEditorView = 'new' | 'classic';

const CharacterEditor: React.FC<{
    activeCharacterId: VNID;
    selectedExpressionId: VNID | null;
    setSelectedExpressionId: (id: VNID | null) => void;
}> = (props) => {
    const { t } = useTranslation('characters');
    const [view, setView] = useState<CharEditorView>(() => {
        try { return localStorage.getItem(VIEW_KEY) === 'classic' ? 'classic' : 'new'; } catch { return 'new'; }
    });

    const switchView = useCallback((v: CharEditorView) => {
        setView(v);
        try { localStorage.setItem(VIEW_KEY, v); } catch {  }
    }, []);

    const toggle = (
        <button
            onClick={() => switchView(view === 'new' ? 'classic' : 'new')}
            title={view === 'new' ? t('editor.switchToClassic', 'Switch to the classic character editor') : t('editor.switchToNew', 'Switch to the new character editor')}
            className="text-[11px] px-2.5 py-1 rounded-md border transition-colors hover:bg-[var(--bg-tertiary)] flex items-center gap-1.5 flex-shrink-0"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        >
            {view === 'new' ? t('editor.classicView', '↩ Classic view') : t('editor.newView', '✨ New view')}
        </button>
    );

    return view === 'classic'
        ? <CharacterEditorClassic {...props} headerSlot={toggle} />
        : <CharacterEditorNew {...props} headerSlot={toggle} />;
};

export default CharacterEditor;
