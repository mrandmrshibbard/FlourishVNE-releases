import React from 'react';
import { SetBackgroundCommand } from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';
import type { PlayerState, StageState } from '../types/gameState';
import { resolveVideoTrim } from '../../../utils/videoTrim';

export async function handleSetBackground(
  command: SetBackgroundCommand,
  context: CommandContext
): Promise<CommandResult> {
  const { assetResolver, getAssetMetadata, setPlayerState, playerState, advance, project } = context;

  const bgAssetRec: any = command.backgroundId
    ? (project.backgrounds?.[command.backgroundId] || project.images?.[command.backgroundId] || project.videos?.[command.backgroundId])
    : undefined;
  const bgTrim = resolveVideoTrim(command, bgAssetRec);

  const bgFx = { backgroundParallaxDepth: command.parallaxDepth, backgroundLayer: command.layer, backgroundTrimStart: bgTrim.start, backgroundTrimEnd: bgTrim.end };

  if (command.liveConditions) {
    const url = command.backgroundColor ? null : assetResolver(command.backgroundId, 'image');
    const meta = command.backgroundColor ? { isVideo: false, loop: false } : getAssetMetadata(command.backgroundId, 'image');
    const layer = {
      commandId: command.id,
      conditions: command.conditions,
      url: url || null,
      color: command.backgroundColor,
      isVideo: meta.isVideo,
      loop: (command.loop ?? meta.loop),
      trimStart: bgTrim.start,
      trimEnd: bgTrim.end,
      parallaxDepth: command.parallaxDepth,
      layer: command.layer,
    };
    return {
      advance: true,
      stagePatch: (prev) => ({
        backgroundLayers: [...(prev.backgroundLayers || []).filter(l => l.commandId !== command.id), layer],
      }),
    };
  }

  if (command.stack) {
    const url = command.backgroundColor ? null : assetResolver(command.backgroundId, 'image');
    const meta = command.backgroundColor ? { isVideo: false, loop: false } : getAssetMetadata(command.backgroundId, 'image');
    const plane = {
      commandId: command.id,
      url: url || null,
      color: command.backgroundColor,
      isVideo: meta.isVideo,
      loop: (command.loop ?? meta.loop),
      trimStart: bgTrim.start,
      trimEnd: bgTrim.end,
      parallaxDepth: command.parallaxDepth,
      layer: command.layer,
      transition: command.transition,
      duration: command.duration,
    };
    return {
      advance: true,
      stagePatch: (prev) => ({
        backgroundStack: [...(prev.backgroundStack || []).filter(p => p.commandId !== command.id), plane],
      }),
    };
  }

  const arriving = (stage: Partial<StageState>) =>
    setPlayerState((p) => p ? { ...p, uiState: { ...p.uiState, arrivingBackground: { commandId: command.id, stage } } } : null);
  const arrived = (ui: PlayerState['uiState']): PlayerState['uiState'] =>
    ui.arrivingBackground?.commandId === command.id ? { ...ui, arrivingBackground: undefined } : ui;
  const changeOver = (ui: PlayerState['uiState']): PlayerState['uiState'] => ({ ...arrived(ui), isTransitioning: false, transitionElement: null });

  if (command.backgroundColor) {
    const duration = command.duration ?? 1;
    const colorStage = { ...bgFx, backgroundUrl: null, backgroundIsVideo: false, backgroundColor: command.backgroundColor };

    if (command.transition === 'instant' || !command.transition) {
      return {
        advance: true,
        stagePatch: () => colorStage,
      };
    }

    arriving(colorStage);
    setPlayerState((p) => {
      if (!p) return null;
      return { ...p, uiState: { ...p.uiState, isTransitioning: true } };
    });

    if (command.transition === 'fade') {
      const phase1 = (
        <div
          key={Date.now()}
          className="absolute inset-0 z-0 bg-black"
          style={{ animation: `dissolve-in ${duration / 2}s forwards` }}
        />
      );
      setPlayerState((p) => p ? { ...p, uiState: { ...p.uiState, transitionElement: phase1 } } : null);

      setTimeout(() => {
        setPlayerState((p) => {
          if (!p) return null;
          const phase2 = (
            <div
              key={Date.now() + 1}
              className="absolute inset-0 z-0 bg-black"
              style={{ animation: `fade-out ${duration / 2}s forwards` }}
            />
          );
          return {
            ...p,
            stageState: {
              ...p.stageState,
              ...colorStage,
            },
            uiState: { ...p.uiState, transitionElement: phase2 },
          };
        });
      }, duration * 500);

      await new Promise<void>((resolve) => {
        setTimeout(() => {
          setPlayerState((p) =>
            p ? { ...p, uiState: changeOver(p.uiState) } : null
          );
          resolve();
        }, duration * 1000 + 100);
      });

      advance();
      return { advance: false };
    }

    let transitionElement = null;

    if (command.transition === 'cross-fade') {
      transitionElement = (
        <div
          key={Date.now()}
          className="absolute inset-0 z-0"
          style={{
            backgroundColor: command.backgroundColor,
            animation: `dissolve-in ${duration}s ease-in-out forwards`,
          }}
        />
      );
    } else if (command.transition === 'dissolve') {
      transitionElement = (
        <div
          key={Date.now()}
          className="absolute inset-0 z-0"
          style={{
            backgroundColor: command.backgroundColor,
            animation: `dissolve-in ${duration}s forwards`,
          }}
        />
      );
    } else if (command.transition === 'slide') {
      transitionElement = (
        <div
          key={Date.now()}
          className="absolute inset-0 z-0"
          style={{
            backgroundColor: command.backgroundColor,
            animation: `slide-in-right ${duration}s forwards`,
          }}
        />
      );
    } else if (command.transition === 'iris-in') {
      transitionElement = (
        <div
          key={Date.now()}
          className="absolute inset-0 z-0"
          style={{
            backgroundColor: command.backgroundColor,
            animation: `iris-in ${duration}s forwards`,
          }}
        />
      );
    } else if (command.transition === 'wipe-right') {
      transitionElement = (
        <div
          key={Date.now()}
          className="absolute inset-0 z-0"
          style={{
            backgroundColor: command.backgroundColor,
            animation: `wipe-right ${duration}s forwards`,
          }}
        />
      );
    } else {
      transitionElement = (
        <div
          key={Date.now()}
          className="absolute inset-0 z-0 bg-black"
          style={{ animation: `dissolve-in ${duration / 2}s forwards` }}
        />
      );
    }

    setPlayerState((p) => {
      if (!p) return null;
      return {
        ...p,
        uiState: { ...p.uiState, transitionElement },
      };
    });

    await new Promise<void>((resolve) => {
      setTimeout(() => {
        setPlayerState((p) => {
          if (!p) return null;
          return {
            ...p,
            stageState: {
              ...p.stageState,
              ...colorStage,
            },
            uiState: changeOver(p.uiState),
          };
        });
        resolve();
      }, duration * 1000 + 100);
    });

    advance();
    return { advance: false };
  }

  const newUrl = assetResolver(command.backgroundId, 'image');
  const { isVideo, loop } = getAssetMetadata(command.backgroundId, 'image');
  const duration = command.duration ?? 1;

  if (!newUrl) {
    console.warn(`Background not found: ${command.backgroundId}`);
    return { advance: true };
  }

  const imageStage = { ...bgFx, backgroundUrl: newUrl, backgroundIsVideo: isVideo, backgroundLoop: command.loop ?? loop };

  if (command.transition === 'instant' || !command.transition) {
    return {
      advance: true,
      stagePatch: () => imageStage,
    };
  }

  arriving(imageStage);
  const preloadMedia = () =>
    new Promise<void>((resolve, reject) => {
      if (isVideo) {
        const video = document.createElement('video');
        video.src = newUrl;
        video.preload = 'auto';
        video.onerror = () =>
          reject(new Error(`Failed to load background video: ${newUrl}`));
        video.onloadeddata = () => resolve();
      } else {
        const img = new Image();
        img.src = newUrl;
        img.onerror = () =>
          reject(new Error(`Failed to load background image: ${newUrl}`));
        img.onload = () => resolve();
      }
    });

  try {
    await preloadMedia();
  } catch (error) {
    console.error(error);
    setPlayerState((p) => p ? { ...p, uiState: arrived(p.uiState) } : null);
    return { advance: true };
  }

  let transitionElement: React.ReactNode = null;

  const MediaElement = isVideo ? 'video' : 'img';
  const mediaProps: any = isVideo
    ? { autoPlay: true, muted: true, loop, playsInline: true }
    : { alt: '' };

  if (command.transition === 'cross-fade') {
        transitionElement = (
          <MediaElement
            key={Date.now()}
            src={newUrl}
            {...mediaProps}
            className="absolute inset-0 w-full h-full object-cover z-0"
            style={{ opacity: 0, transition: `opacity ${duration}s ease-in-out` }}
          />
        );
        setTimeout(() => {
          setPlayerState((p) => {
            if (!p) return null;
            const el = (
              <MediaElement
                key={Date.now()}
                src={newUrl}
                {...mediaProps}
                className="absolute inset-0 w-full h-full object-cover z-0"
                style={{ opacity: 1, transition: `opacity ${duration}s ease-in-out` }}
              />
            );
            return { ...p, uiState: { ...p.uiState, transitionElement: el } };
          });
        }, 50);
      } else if (command.transition === 'fade') {
        transitionElement = (
          <div
            key={Date.now()}
            className="absolute inset-0 z-0 bg-black"
            style={{ animation: `dissolve-in ${duration / 2}s forwards` }}
          />
        );
        setTimeout(() => {
          setPlayerState((p) => {
            if (!p) return null;
            const el = (
              <div
                key={Date.now() + 1}
                className="absolute inset-0 z-0 bg-black"
                style={{ animation: `fade-out ${duration / 2}s forwards` }}
              />
            );
            return {
              ...p,
              stageState: {
                ...p.stageState,
                ...imageStage,
              },
              uiState: { ...p.uiState, transitionElement: el },
            };
          });
        }, duration * 500);
      } else {
        let transitionClass = '';
        switch (command.transition) {
          case 'dissolve':
            transitionClass = 'transition-dissolve';
            break;
          case 'slide':
            transitionClass = 'transition-slide-in-right';
            break;
          case 'iris-in':
            transitionClass = 'transition-iris-in';
            break;
          case 'wipe-right':
            transitionClass = 'transition-wipe-right';
            break;
        }
        transitionElement = (
          <MediaElement
            key={Date.now()}
            src={newUrl}
            {...mediaProps}
            className={`absolute inset-0 w-full h-full object-cover z-0 transition-base ${transitionClass}`}
            style={{ animationDuration: `${duration}s` }}
          />
        );
      }

  setPlayerState((p) =>
    p
      ? { ...p, uiState: { ...p.uiState, isTransitioning: true, transitionElement } }
      : null
  );

  await new Promise<void>((resolve) => {
    setTimeout(() => {
      setPlayerState((p) => {
        if (!p) return null;
        return {
          ...p,
          stageState: {
            ...p.stageState,
            ...imageStage,
          },
          uiState: changeOver(p.uiState),
        };
      });
      resolve();
    }, duration * 1000 + 100);
  });

  advance();
  
  return { advance: false };
}
