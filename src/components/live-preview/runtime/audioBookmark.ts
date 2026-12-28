export interface AudioBookmark {
    url: string; time: number; playing: boolean; volume: number; loop: boolean;
    rate: number; preservesPitch: boolean;
}
export function bookmarkAudio(audio: HTMLAudioElement): AudioBookmark {
    return { url: audio.getAttribute('src') ? audio.src : '', time: audio.currentTime || 0,
        playing: !audio.paused, volume: audio.volume, loop: audio.loop,
        rate: audio.playbackRate, preservesPitch: audio.preservesPitch };
}
export function restoreAudioBookmark(audio: HTMLAudioElement, saved: AudioBookmark) {
    if (audio.src !== saved.url) {
        audio.pause(); audio.src = saved.url;
        if (saved.url) { audio.load(); try { audio.currentTime = saved.time; } catch {  } }
    }
    audio.loop = saved.loop; audio.playbackRate = saved.rate; audio.preservesPitch = saved.preservesPitch;
    audio.volume = saved.volume;
    if (saved.playing && saved.url) void audio.play().catch(() => {});
    else audio.pause();
}
