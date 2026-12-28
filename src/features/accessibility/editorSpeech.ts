import i18n from 'i18next';

export interface EditorVoice { id: string; name: string; lang: string }
type SpeechStatus = 'idle' | 'speaking' | 'unavailable' | 'failed';
type NativeSpeech = {
    voices: () => Promise<{ ok: boolean; voices?: EditorVoice[] }>;
    speak: (request: { text: string; voice: string }) => Promise<{ ok: boolean }>;
    stop: () => Promise<unknown>;
};
const native = (): NativeSpeech | undefined => (window as any).electronAPI?.editorSpeech;

export class EditorSpeech {
    private revision = 0;
    private status: SpeechStatus = 'idle';
    private listeners = new Set<() => void>();
    subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
    getStatus = () => this.status;
    private setStatus(status: SpeechStatus) { this.status = status; this.listeners.forEach(listener => listener()); }
    async voices(): Promise<EditorVoice[]> {
        try {
            const bridge = native();
            if (bridge) {
                const result = await bridge.voices();
                if (result.ok) return result.voices ?? [];
            }
            const synthesis = window.speechSynthesis;
            if (!synthesis) return [];
            if (!synthesis.getVoices().length) await new Promise<void>(resolve => {
                const done = () => { clearTimeout(timer); synthesis.removeEventListener('voiceschanged', done); resolve(); };
                const timer = setTimeout(done, 1500);
                synthesis.addEventListener('voiceschanged', done);
            });
            return synthesis.getVoices().filter(voice => voice.localService).map(voice => ({ id: voice.voiceURI, name: voice.name, lang: voice.lang }));
        } catch { return []; }
    }
    stop() {
        this.revision++;
        void native()?.stop().catch(() => {});
        window.speechSynthesis?.cancel();
        this.setStatus('idle');
    }
    async speak(text: string, selected = '') {
        this.stop();
        const revision = this.revision;
        const voices = await this.voices();
        if (revision !== this.revision) return;
        const language = i18n.resolvedLanguage || i18n.language || document.documentElement.lang || navigator.language;
        const voice = selected ? voices.find(item => item.id === selected) :
            voices.find(item => item.lang.toLowerCase() === language.toLowerCase()) ?? voices.find(item => item.lang.split('-')[0] === language.split('-')[0]) ?? voices[0];
        if (!voice) { this.setStatus('unavailable'); return; }
        this.setStatus('speaking');
        try {
            const bridge = native();
            const browserVoice = window.speechSynthesis?.getVoices().find(item => item.localService && item.voiceURI === voice.id);
            if (browserVoice) {
                const utterance = new SpeechSynthesisUtterance(text);
                utterance.voice = browserVoice;
                utterance.onend = () => { if (revision === this.revision) this.setStatus('idle'); };
                utterance.onerror = () => { if (revision === this.revision) this.setStatus('failed'); };
                window.speechSynthesis.speak(utterance);
            } else if (bridge) {
                const result = await bridge.speak({ text, voice: voice.id });
                if (revision === this.revision) this.setStatus(result.ok ? 'idle' : 'failed');
            } else this.setStatus('unavailable');
        } catch { if (revision === this.revision) this.setStatus('failed'); }
    }
}
export const editorSpeech = new EditorSpeech();
