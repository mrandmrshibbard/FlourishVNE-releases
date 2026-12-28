import { PlayMusicCommand, StopMusicCommand, PlaySoundEffectCommand, StopSoundEffectCommand, ChangeMusicCommand, VNAudioAdjust } from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';
import { resolveAudioAdjust, applyAudioAdjust, slideAudioAdjust, clampSpeed } from '../../../utils/audioAdjust';
import { musicPlaybackVolume } from '../../../utils/renderingRules';

export const musicChannelAdjust = (adjust: VNAudioAdjust | null): VNAudioAdjust | null => {
    if (!adjust || adjust.speed === undefined) return null;
    const out: VNAudioAdjust = { speed: adjust.speed };
    if (adjust.keepPitch !== undefined) out.keepPitch = adjust.keepPitch;
    return out;
};

const fadeOutAndDispose = (el: HTMLAudioElement, durationSec: number, playerVolume?: () => number, initialPlayerVolume = 1) => {
    const start = el.volume;
    const t0 = Date.now();
    const id = window.setInterval(() => {
        const p = Math.min((Date.now() - t0) / (Math.max(0.05, durationSec) * 1000), 1);
        try { el.volume = Math.min(1, Math.max(0, start * (1 - p) * (playerVolume ? playerVolume() / (initialPlayerVolume || 1) : 1))); } catch {  }
        if (p >= 1) {
            window.clearInterval(id);
            try { el.pause(); el.src = ''; } catch {  }
        }
    }, 30);
};

export function handlePlayMusic(
  command: PlayMusicCommand,
  context: CommandContext
): CommandResult {
  const { assetResolver, musicAudioRef, fadeAudio, settings, playerState, setPlayerState } = context;
  
  console.log('[PlayMusic] Starting music command', { audioId: command.audioId, loop: command.loop });
  
  const url = assetResolver(command.audioId, 'audio');

  if (!url) {
    console.warn(`No audio URL found for audioId: ${command.audioId}`);
    return { advance: true };
  }

  const audio = musicAudioRef.current;
  if (!audio) {
    console.warn('[PlayMusic] Audio element not available');
    return { advance: true };
  }
  const targetNow = context.getMusicVolume
    ? () => musicPlaybackVolume(context.project, command.volume, context.getMusicVolume!()) : undefined;
  
  const currentSrcPath = audio.src ? new URL(audio.src, window.location.href).pathname : null;
  const newSrcPath = url ? new URL(url, window.location.href).pathname : null;
  const isNewTrack = currentSrcPath !== newSrcPath;

  const adjust = musicChannelAdjust(resolveAudioAdjust(command.audioAdjust, (context.project.audio as any)?.[command.audioId]?.audioAdjust));

  console.log('[PlayMusic] Audio setup', { isNewTrack, currentSrc: audio.src, newUrl: url, paused: audio.paused });

  if (!isNewTrack && !audio.paused) {
    console.log('[PlayMusic] Same track already playing, updating state only');
    applyAudioAdjust(audio, adjust);
    audio.loop = command.loop;
    if (targetNow) fadeAudio(audio, targetNow(), command.fadeDuration, undefined, targetNow);
      else fadeAudio(audio, musicPlaybackVolume(context.project, command.volume, settings.musicVolume), command.fadeDuration);
    return {
      advance: true,
      updates: {
        musicState: {
          ...playerState.musicState,
          audioId: command.audioId,
          loop: command.loop,
          isPlaying: true,
          volume: command.volume,
          ...(adjust ? { adjust } : { adjust: undefined }),
        },
      },
    };
  }

  const musicState = {
    audioId: command.audioId,
    loop: command.loop,
    currentTime: 0,
    isPlaying: true,
    volume: command.volume,
    ...(adjust ? { adjust } : {}),
  };
  
  const stops = musicStops(audio);
  const startPlayback = () => {
    if (musicStops(audio) !== stops) return;
    try {
      if (new URL(audio.src, window.location.href).href !== new URL(url, window.location.href).href) return;
    } catch { if (audio.src !== url) return; }
    console.log('[PlayMusic] Starting playback');
    audio.loop = command.loop;
    applyAudioAdjust(audio, adjust);
    audio.volume = 0;
    
    audio.play().then(() => {
      console.log('[PlayMusic] Audio playing, starting fade-in');
      const target = musicPlaybackVolume(context.project, command.volume, settings.musicVolume);
      if (targetNow) fadeAudio(audio, targetNow(), command.fadeDuration, undefined, targetNow);
      else fadeAudio(audio, target, command.fadeDuration);
    }).catch(e => {
      console.error("[PlayMusic] Music play failed:", e);
    });
  };

  if (isNewTrack && (command.fadeDuration ?? 0) > 0 && !audio.paused && audio.src) {
    try {
      const outgoing = new Audio(audio.src);
      outgoing.loop = audio.loop;
      outgoing.volume = audio.volume;
      outgoing.playbackRate = audio.playbackRate;
      try { (outgoing as any).preservesPitch = (audio as any).preservesPitch; } catch {  }
      const at = audio.currentTime;
      const begin = () => {
        try { outgoing.currentTime = at; } catch {  }
        outgoing.play()
          .then(() => fadeOutAndDispose(outgoing, command.fadeDuration, context.getMusicVolume, settings.musicVolume))
          .catch(() => { try { outgoing.src = ''; } catch {  } });
      };
      if (outgoing.readyState >= 1) begin();
      else outgoing.addEventListener('loadedmetadata', begin, { once: true });
    } catch {  }
  }

  if (isNewTrack) {
    audio.src = url;
    audio.load();
    applyAudioAdjust(audio, adjust);
    audio.addEventListener('canplaythrough', startPlayback, { once: true });
    audio.addEventListener('error', (e) => {
      console.error("[PlayMusic] Music load failed:", e);
    }, { once: true });
  } else {
    startPlayback();
  }
  
  console.log('[PlayMusic] Command complete, advancing');
  
  return {
    advance: true,
    updates: {
      musicState,
    },
  };
}

export interface MusicStopper { stopMusic?: (fadeSeconds?: number) => void }

const stopsOf = new WeakMap<HTMLAudioElement, number>();
export const musicStops = (audio: HTMLAudioElement) => stopsOf.get(audio) ?? 0;
export const noteMusicStop = (audio: HTMLAudioElement) => { stopsOf.set(audio, musicStops(audio) + 1); };

export function emptyMusicPlayer(audio: HTMLAudioElement) {
  audio.pause();
  try { audio.currentTime = 0; } catch {  }
  audio.src = '';
}

export function handleStopMusic(
  command: StopMusicCommand,
  context: CommandContext & MusicStopper
): CommandResult {
  const { musicAudioRef, fadeAudio } = context;
  const audio = musicAudioRef.current;
  
  if (context.stopMusic) context.stopMusic(command.fadeDuration);
  else if (audio) fadeAudio(audio, 0, command.fadeDuration, () => emptyMusicPlayer(audio));
  
  return {
    advance: true,
    updates: {
      musicState: {
        audioId: null,
        loop: false,
        currentTime: 0,
        isPlaying: false,
      },
    },
  };
}

export function handlePlaySoundEffect(
  command: PlaySoundEffectCommand,
  context: CommandContext
): CommandResult {
  const { playSound } = context;

  try {
    playSound(command.audioId, command.volume, command.loop, command.audioAdjust ?? null, command.ambient ? 'ambient' : 'sfx');
  } catch (e) {
    console.error('Failed to play sound effect:', e);
  }

  return { advance: true };
}

export function handleStopSoundEffect(
  command: StopSoundEffectCommand,
  context: CommandContext
): CommandResult {
  const { stopSfx } = context;

  console.log('[StopSoundEffect] Stopping sound effects', { audioId: command.audioId || '(all)', fadeDuration: command.fadeDuration || 0 });
  stopSfx(command.audioId || null, command.fadeDuration);

  return { advance: true };
}


export function mirroredTime(position: number, fromDuration: number, toDuration: number): number {
    if (!(fromDuration > 0) || !Number.isFinite(fromDuration)) return 0;
    const to = toDuration > 0 && Number.isFinite(toDuration) ? toDuration : fromDuration;
    const p = ((position % fromDuration) + fromDuration) % fromDuration;
    return Math.min(Math.max(0, to - p * (to / fromDuration)), Math.max(0, to - 0.05));
}

export function changeMusicTarget(audio: Record<string, any> | undefined, playingId: string, backwards: boolean): { target: string; missingCopy: boolean } {
    const playing = audio?.[playingId];
    const song = playing?.reverseOf && audio?.[playing.reverseOf] ? playing.reverseOf : playingId;
    if (!backwards) return { target: song, missingCopy: false };
    const copy = audio?.[song]?.reversedAudioId;
    return copy && audio?.[copy] ? { target: copy, missingCopy: false } : { target: playingId, missingCopy: true };
}

export function changeMusicAdjust(c: { speed?: number; keepPitch?: boolean }): VNAudioAdjust | undefined {
    const speed = clampSpeed((Number.isFinite(c.speed) ? c.speed! : 100) / 100);
    return Math.abs(speed - 1) < 0.005 ? undefined : { speed: Math.round(speed * 100) / 100, ...(c.keepPitch ? { keepPitch: true } : {}) };
}

const DIRECTION_CROSSFADE = 0.2;

export function handleChangeMusic(command: ChangeMusicCommand, context: CommandContext): CommandResult {
    const { assetResolver, musicAudioRef, fadeAudio, settings, playerState } = context;
    const ms = playerState?.musicState;
    const audio = musicAudioRef.current;
    if (!ms?.audioId || !audio) return { advance: true };
    const adjust = changeMusicAdjust(command);
    const glide = Math.max(0, Number(command.glide) || 0);
    const { target, missingCopy } = changeMusicTarget(context.project.audio as any, ms.audioId, !!command.backwards);
    void missingCopy;
    const playing = !audio.paused && !!audio.src;

    if (target === ms.audioId) {
        if (playing) slideAudioAdjust(audio, adjust ?? null, glide);
        return { advance: true, updates: { musicState: { ...ms, adjust } } };
    }
    const url = assetResolver(target, 'audio');
    if (!url) return { advance: true, updates: { musicState: { ...ms, adjust } } };
    const at = audio.currentTime || 0, from = audio.duration;
    if (!playing) {
        return { advance: true, updates: { musicState: { ...ms, audioId: target, currentTime: mirroredTime(at || ms.currentTime || 0, from, from), adjust } } };
    }
    const rate = audio.playbackRate || 1, t0 = performance.now();
    const targetNow = context.getMusicVolume ? () => musicPlaybackVolume(context.project, ms.volume, context.getMusicVolume!()) : undefined;
    const volume = targetNow ? targetNow() : musicPlaybackVolume(context.project, ms.volume, settings.musicVolume);
    try {
        const outgoing = new Audio(audio.src);
        outgoing.loop = audio.loop; outgoing.volume = audio.volume; outgoing.playbackRate = audio.playbackRate;
        try { (outgoing as any).preservesPitch = (audio as any).preservesPitch; } catch {  }
        const begin = () => {
            try { outgoing.currentTime = at + (performance.now() - t0) / 1000 * rate; } catch {  }
            outgoing.play().then(() => fadeOutAndDispose(outgoing, DIRECTION_CROSSFADE, context.getMusicVolume, settings.musicVolume)).catch(() => { try { outgoing.src = ''; } catch {  } });
        };
        if (outgoing.readyState >= 1) begin(); else outgoing.addEventListener('loadedmetadata', begin, { once: true });
    } catch {  }
    const keepPitch = !!(audio as any).preservesPitch;
    audio.src = url;
    audio.load();
    audio.loop = ms.loop;
    applyAudioAdjust(audio, { speed: rate, keepPitch });
    const mine = () => { try { return new URL(audio.src, window.location.href).href === new URL(url, window.location.href).href; } catch { return audio.src === url; } };
    audio.addEventListener('loadedmetadata', () => {
        if (!mine()) return;
        try { audio.currentTime = mirroredTime(at + (performance.now() - t0) / 1000 * rate, from, audio.duration); } catch {  }
    }, { once: true });
    audio.addEventListener('canplay', () => {
        if (!mine()) return;
        audio.volume = 0;
        audio.play().then(() => {
            if (targetNow) fadeAudio(audio, targetNow(), DIRECTION_CROSSFADE, undefined, targetNow); else fadeAudio(audio, volume, DIRECTION_CROSSFADE);
            slideAudioAdjust(audio, adjust ?? null, glide);
        }).catch(() => {  });
    }, { once: true });
    return { advance: true, updates: { musicState: { ...ms, audioId: target, currentTime: mirroredTime(at, from, from), isPlaying: true, adjust } } };
}
