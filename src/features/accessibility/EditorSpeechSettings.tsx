import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { accessibilityManager, A11yPreferences } from './AccessibilityManager';
import { editorSpeech, EditorVoice } from './editorSpeech';

export function EditorSpeechSettings({ preferences }: { preferences: A11yPreferences }) {
    const { t } = useTranslation('settings');
    const [voices, setVoices] = useState<EditorVoice[]>([]);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState(editorSpeech.getStatus());
    useEffect(() => editorSpeech.subscribe(() => setStatus(editorSpeech.getStatus())), []);
    useEffect(() => {
        if (!preferences.speakEditorSections) return;
        let disposed = false;
        setLoading(true);
        void editorSpeech.voices().then(items => { if (!disposed) { setVoices(items); setLoading(false); } });
        return () => { disposed = true; };
    }, [preferences.speakEditorSections]);
    if (!preferences.speakEditorSections) return null;
    const missing = !!preferences.editorVoice && !voices.some(voice => voice.id === preferences.editorVoice);
    return <div className="mt-3 p-4 rounded-md border border-[var(--border-subtle)] max-w-md space-y-3">
        <label className="block text-sm">
            {t('accessibility.speech.voice')}
            <select className="block mt-1 w-full bg-[var(--bg-secondary)] p-2 rounded" value={preferences.editorVoice} disabled={loading}
                onChange={event => accessibilityManager.updatePreference('editorVoice', event.target.value)}>
                <option value="">{t('accessibility.speech.automatic')}</option>
                {missing && <option value={preferences.editorVoice}>{t('accessibility.speech.missingVoice')}</option>}
                {voices.map(voice => <option key={voice.id} value={voice.id}>{voice.name} ({voice.lang})</option>)}
            </select>
        </label>
        <p className="text-xs text-[var(--text-secondary)]">{t('accessibility.speech.offline')}</p>
        <p role="status" className="text-sm">{loading ? t('accessibility.speech.loading') :
            !voices.length ? t('accessibility.speech.unavailable') : missing ? t('accessibility.speech.missing') :
            status === 'failed' || status === 'unavailable' ? t('accessibility.speech.failed') : status === 'speaking' ? t('accessibility.speech.speaking') : t('accessibility.speech.ready')}</p>
        <button type="button" disabled={loading || !voices.length || missing} className="px-3 py-2 rounded bg-sky-700 text-white disabled:opacity-50"
            onClick={() => void editorSpeech.speak(t('accessibility.speech.sample'), preferences.editorVoice)}>{t('accessibility.speech.test')}</button>
    </div>;
}
