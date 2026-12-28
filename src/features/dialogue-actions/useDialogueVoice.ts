import { useEffect, useLayoutEffect, useRef, type MutableRefObject } from 'react';
import { seekVoice, type VoiceProgress } from './checkpoint';

export function useDialogueVoice(options: {
    id?: string; voiceId?: string | null; visible: boolean; volume: number;
    restored?: VoiceProgress; epoch?: number;
    prepare(id: string): Promise<{ url: string; apply(audio: HTMLAudioElement): void } | null>;
    storyVoice: MutableRefObject<HTMLAudioElement | null>;
    storyIdentity(): unknown;
    canResumeStory(): boolean;
}) {
    const latest = useRef(options); latest.current = options;
    const voice = useRef<HTMLAudioElement | null>(null);
    const parked = useRef<{ identity: unknown; audio: HTMLAudioElement | null; playing: boolean } | null>(null);
    const hasLine = !!options.id;
    useLayoutEffect(() => {
        if (!hasLine) return;
        const audio = options.storyVoice.current;
        parked.current = { audio, identity: options.storyIdentity(), playing: !!audio && !audio.paused && !audio.ended };
        audio?.pause();
        return () => {
            voice.current?.pause();
            const saved = parked.current; parked.current = null;
            const current = latest.current.storyVoice.current;
            if (!latest.current.id && saved && latest.current.storyIdentity() === saved.identity && latest.current.canResumeStory()
                && current && !current.ended && (current === saved.audio && saved.playing || current.dataset.vnDialogueParked === 'true')) {
                delete current.dataset.vnDialogueParked;
                void current.play().catch(() => {});
            }
        };
    }, [hasLine, options.epoch]);
    useEffect(() => {
        if (!options.id || !options.voiceId) return;
        let cancelled = false;
        void options.prepare(options.voiceId).then(prepared => {
            if (cancelled || !prepared) return;
            const audio = new Audio(prepared.url); prepared.apply(audio);
            seekVoice(audio, options.restored);
            if (options.restored?.ended) audio.dataset.vnDialogueEnded = 'true';
            audio.volume = Math.max(0, Math.min(1, latest.current.volume)); voice.current = audio;
            if (latest.current.visible && !options.restored?.ended) void audio.play().catch(() => {});
        }).catch(() => {  });
        return () => { cancelled = true; const audio = voice.current; voice.current = null;
            if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); } };
    }, [options.id, options.voiceId, options.epoch]);
    useEffect(() => {
        const audio = voice.current; if (!audio) return;
        audio.volume = Math.max(0, Math.min(1, options.volume));
        if (!options.visible) audio.pause();
        else if (!audio.ended && audio.dataset.vnDialogueEnded !== 'true') void audio.play().catch(() => {});
    }, [options.visible, options.volume]);
    return voice;
}
