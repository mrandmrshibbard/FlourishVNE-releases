import type { PromptClockState } from '../../components/live-preview/runtime/promptClock';

export interface ReadingProgress { text: string; revealed: number; remainingMs: number; initialDelay: boolean; }
export interface VoiceProgress { time: number; ended: boolean; }
export interface ReadingChannel {
    saved?: ReadingProgress;
    sample?: () => ReadingProgress;
}
export interface DialogueCheckpoint {
    reading?: ReadingProgress;
    clocks: PromptClockState;
    voice?: VoiceProgress;
}
export const sampleReading = (channel: ReadingChannel): ReadingProgress | undefined => channel.sample?.() ?? channel.saved;
export function sampleVoice(audio: HTMLAudioElement | null): VoiceProgress | undefined {
    return audio ? { time: Number.isFinite(audio.currentTime) ? audio.currentTime : 0, ended: audio.ended || audio.dataset.vnDialogueEnded === 'true' } : undefined;
}
export function seekVoice(audio: HTMLAudioElement, progress?: VoiceProgress): void {
    if (!progress) return;
    const seek = () => { try { audio.currentTime = progress.time; } catch {  } };
    seek(); audio.addEventListener('loadedmetadata', seek, { once: true });
}
