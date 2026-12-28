import {
  ShakeScreenCommand,
  TintScreenCommand,
  PanZoomScreenCommand,
  ResetScreenEffectsCommand,
  FlashScreenCommand,
  SetScreenOverlayEffectCommand,
} from '../../../features/scene/types';
import { upsertOverlayEffect } from '../../../types';
import { CommandContext, CommandResult } from './types';

export function handleShakeScreen(
  command: ShakeScreenCommand,
  context: CommandContext
): CommandResult {
  const { activeEffectTimeoutsRef } = context;
  
  
  const duration = command.duration * 1000;
  
  return {
    advance: true,
  };
}

export function handleTintScreen(
  command: TintScreenCommand,
  context: CommandContext
): CommandResult {
  const { playerState } = context;
  
  return {
    advance: true,
    stagePatch: (prev) => ({
      screen: { ...prev.screen, tint: command.color, transitionDuration: command.duration },
    }),
  };
}

export function handlePanZoomScreen(
  command: PanZoomScreenCommand,
  context: CommandContext
): CommandResult {
  const { playerState } = context;
  
  return {
    advance: true,
    stagePatch: (prev) => ({
      screen: { ...prev.screen, zoom: command.zoom, panX: command.panX, panY: command.panY, transitionDuration: command.duration },
    }),
  };
}

export function handleResetScreenEffects(
  command: ResetScreenEffectsCommand,
  context: CommandContext
): CommandResult {
  const { playerState } = context;
  
  return {
    advance: true,
    stagePatch: (prev) => ({
      screen: { ...prev.screen, tint: 'transparent', zoom: 1, panX: 0, panY: 0, transitionDuration: command.duration, overlayEffects: [] },
    }),
  };
}

export function handleSetScreenOverlayEffect(
  command: SetScreenOverlayEffectCommand,
  context: CommandContext
): CommandResult {
  const { playerState } = context;

  return {
    advance: true,
    stagePatch: (prev) => ({
      screen: {
        ...prev.screen,
        overlayEffects: upsertOverlayEffect(prev.screen.overlayEffects, {
          type: command.effectType,
          intensity: command.intensity,
          variant: command.variant,
          color: command.color,
          params: command.params,
        }),
      },
    }),
  };
}

export function handleFlashScreen(
  command: FlashScreenCommand,
  context: CommandContext
): CommandResult {
  
  return {
    advance: true,
  };
}
