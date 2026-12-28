import { projectHasMovement } from '../../../features/player-controls/movementTargets';
import { authoredNumber } from '../../../utils/renderingRules';
import {
  ShowTextCommand,
  HideTextCommand,
  ShowImageCommand,
  HideImageCommand,
  ShowButtonCommand,
  HideButtonCommand,
  ShowItemCommand,
} from '../../../features/scene/types';
import { TextOverlay, ImageOverlay, ButtonOverlay } from '../types/gameState';
import { interpolateVariables } from '../../../utils/variableInterpolation';
import { resolveVideoTrim } from '../../../utils/videoTrim';
import { UIActionType, VNUIAction } from '../../../types/shared';
import { CommandContext, CommandResult } from './types';
import { TweenManager } from '../systems/tweenManager';

export function handleShowText(
  command: ShowTextCommand,
  context: CommandContext
): CommandResult {
  const { playerState, project } = context;
  
  TweenManager.cancelForTarget(command.id, 'text');
  const interpolatedText = interpolateVariables(command.text, playerState.variables, project);
  const overlay: TextOverlay = {
    id: command.id,
    ...({ instanceId: crypto.randomUUID() }),
    layer: command.layer,
    parallaxDepth: command.parallaxDepth,
    text: interpolatedText,
    rawText: command.text,
    x: command.x,
    y: command.y,
    fontSize: command.fontSize,
    fontFamily: command.fontFamily,
    color: command.color,
    width: command.width,
    height: command.height,
    fontWeight: command.fontWeight,
    fontStyle: command.fontStyle,
    letterSpacing: command.letterSpacing,
    textShadow: command.textShadow,
    textGradient: command.textGradient,
    textBorder: command.textBorder,
    textAlign: command.textAlign,
    verticalAlign: command.verticalAlign,
    transition: command.transition !== 'instant' ? command.transition : undefined,
    duration: command.duration,
    action: 'show',
    rotation: command.rotation,
    flipX: command.flipX,
    flipY: command.flipY,
    ...((command.liveConditions || command.liveText) ? { live: true } : {}),
    ...(command.liveConditions ? { conditions: command.conditions, liveTransition: command.liveTransition, liveTransitionDuration: command.liveTransitionDuration, ...(command.liveEffects?.length ? { liveEffects: command.liveEffects } : {}) } : {}),
    ...(command.scroll && command.height ? { scroll: command.scroll } : {}),
  };

  const hasTransition = command.transition && command.transition !== 'instant';
  const delay = hasTransition ? (command.duration ?? 0.5) * 1000 + 100 : 0;

  return {
    advance: !hasTransition,
    stagePatch: (prev) => ({ textOverlays: [...(prev.textOverlays.filter(o => o.id !== command.id)), overlay] }),
    delay,
    callback: hasTransition ? context.advance : undefined,
  };
}

export function handleHideText(
  command: HideTextCommand,
  context: CommandContext
): CommandResult {
  const { playerState, setPlayerState, advance } = context;
  
  const overlays = playerState.stageState.textOverlays;
  const instances = new Set(overlays.filter(o => o.id === command.targetCommandId).map(o => o.instanceId));
  const target = overlays.find((o) => o.id === command.targetCommandId);
  
  if (!target) {
    return { advance: true };
  }

  if (command.transition && command.transition !== 'instant') {
    const duration = (command.duration ?? 0.5) * 1000 + 100;
    const letGo = TweenManager.holdStill(command.targetCommandId, 'text');

    return {
      advance: false,
      stagePatch: (prev) => ({
        textOverlays: prev.textOverlays.map((o) =>
          o.id === command.targetCommandId
            ? { ...o, transition: command.transition, duration: command.duration, action: 'hide' as const }
            : o
        ),
      }),
      delay: duration,
      callback: () => {
        letGo();
        setPlayerState((inner) =>
          inner
            ? {
                ...inner,
                stageState: {
                  ...inner.stageState,
                  textOverlays: inner.stageState.textOverlays.filter(
                    (o) => o.id !== command.targetCommandId || !instances.has(o.instanceId)
                  ),
                },
              }
            : null
        );
        advance();
      },
    };
  } else {
    TweenManager.cancelForTarget(command.targetCommandId, 'text');
    return {
      advance: true,
      stagePatch: (prev) => ({ textOverlays: prev.textOverlays.filter((o) => o.id !== command.targetCommandId) }),
    };
  }
}

export function handleShowImage(
  command: ShowImageCommand,
  context: CommandContext
): CommandResult {
  const { assetResolver, getAssetMetadata, playerState, project } = context;

  const imageUrl = assetResolver(command.imageId, 'image');
  const { isVideo, loop } = getAssetMetadata(command.imageId, 'image');

  if (!imageUrl) {
    console.warn(`Image not found: ${command.imageId}`);
    return { advance: true };
  }

  TweenManager.cancelForTarget(command.id, 'image');

  const imgAssetRec: any = command.imageId
    ? ((project as any).images?.[command.imageId] || (project as any).backgrounds?.[command.imageId] || (project as any).videos?.[command.imageId])
    : undefined;
  const imgTrim = resolveVideoTrim(command, imgAssetRec);

  const overlay: ImageOverlay = {
    id: command.id,
    ...(projectHasMovement(project) ? {...(context.movementOwner ? {controlOwner:context.movementOwner} : {}),...(command.contentBox ? {controlContentBox:command.contentBox} : {})} : {}),
    ...({ instanceId: crypto.randomUUID() }),
    layer: command.layer,
    parallaxDepth: command.parallaxDepth,
    imageUrl: !isVideo ? imageUrl : undefined,
    videoUrl: isVideo ? imageUrl : undefined,
    isVideo,
    videoLoop: loop,
    videoTrimStart: imgTrim.start,
    videoTrimEnd: imgTrim.end,
    x: command.x,
    y: command.y,
    width: command.width,
    height: command.height,
    rotation: command.rotation,
    opacity: command.opacity,
    scaleX: command.scaleX ?? 1,
    scaleY: command.scaleY ?? 1,
    flipX: command.flipX,
    flipY: command.flipY,
    transition: command.transition !== 'instant' ? command.transition : undefined,
    duration: command.duration,
    fitToContent: command.fitToContent,
    action: 'show',
    ...(command.liveConditions ? { conditions: command.conditions, live: true, liveTransition: command.liveTransition, liveTransitionDuration: command.liveTransitionDuration, ...(command.liveEffects?.length ? { liveEffects: command.liveEffects } : {}), ...(command.liveReplay ? { liveReplay: command.liveReplay } : {}) } : {}),
  };

  const hasTransition = command.transition && command.transition !== 'instant';
  const delay = hasTransition ? (command.duration ?? 0.5) * 1000 + 100 : 0;

  return {
    advance: !hasTransition,
    stagePatch: (prev) => ({ imageOverlays: [...(prev.imageOverlays.filter(o => o.id !== command.id)), overlay] }),
    delay,
    callback: hasTransition ? context.advance : undefined,
  };
}

export function handleHideImage(
  command: HideImageCommand,
  context: CommandContext
): CommandResult {
  const { playerState, setPlayerState, advance } = context;
  
  const overlays = playerState.stageState.imageOverlays;
  const instances = new Set(overlays.filter(o => o.id === command.targetCommandId).map(o => o.instanceId));
  const target = overlays.find((o) => o.id === command.targetCommandId);
  
  if (!target) {
    return { advance: true };
  }

  if (command.transition && command.transition !== 'instant') {
    const duration = (command.duration ?? 0.5) * 1000 + 100;
    const letGo = TweenManager.holdStill(command.targetCommandId, 'image');

    return {
      advance: false,
      stagePatch: (prev) => ({
        imageOverlays: prev.imageOverlays.map((o) =>
          o.id === command.targetCommandId
            ? { ...o, transition: command.transition, duration: command.duration, action: 'hide' as const }
            : o
        ),
      }),
      delay: duration,
      callback: () => {
        letGo();
        setPlayerState((inner) =>
          inner
            ? {
                ...inner,
                stageState: {
                  ...inner.stageState,
                  imageOverlays: inner.stageState.imageOverlays.filter(
                    (o) => o.id !== command.targetCommandId || !instances.has(o.instanceId)
                  ),
                },
              }
            : null
        );
        advance();
      },
    };
  } else {
    TweenManager.cancelForTarget(command.targetCommandId, 'image');
    return {
      advance: true,
      stagePatch: (prev) => ({ imageOverlays: prev.imageOverlays.filter((o) => o.id !== command.targetCommandId) }),
    };
  }
}

export function handleShowButton(
  command: ShowButtonCommand,
  context: CommandContext
): CommandResult {
  const { playerState, assetResolver, setPlayerState, evaluateConditions } = context;
  
  TweenManager.cancelForTarget(command.id, 'button');
  
  if ((!command.liveConditions || true) && command.showConditions && command.showConditions.length > 0) {
    const conditionsMet = evaluateConditions(command.showConditions, playerState.variables);
    if (!conditionsMet) {
      return { advance: true };
    }
  }

  const buttonOverlay: ButtonOverlay = {
    id: command.id,
    ...({ instanceId: crypto.randomUUID() }),
    layer: command.layer,
    parallaxDepth: command.parallaxDepth,
    text: command.text,
    x: command.x,
    y: command.y,
    width: authoredNumber(context.project, command.width, 20),
    height: authoredNumber(context.project, command.height, 8),
    anchorX: authoredNumber(context.project, command.anchorX, 0.5),
    anchorY: authoredNumber(context.project, command.anchorY, 0.5),
    backgroundColor: command.backgroundColor || '#6366f1',
    textColor: command.textColor || '#ffffff',
    fontSize: authoredNumber(context.project, command.fontSize, 18),
    fontWeight: command.fontWeight || 'normal',
    textAlign: command.textAlign || 'center',
    paddingX: command.paddingX ?? 0,
    borderRadius: authoredNumber(context.project, command.borderRadius, 8),
    opacity: command.opacity ?? 1,
    imageUrl: command.image ? assetResolver(command.image.id, command.image.type) : null,
    imageSizing: command.imageSizing,
    hoverImageUrl: command.hoverImage
      ? assetResolver(command.hoverImage.id, command.hoverImage.type)
      : null,
    onClick: command.onClick,
    actions: command.actions,
    clickSound: command.clickSound,
    useGlobalClickFeedback:command.useGlobalClickFeedback, alsoPlayGlobalSound:command.alsoPlayGlobalSound,
    waitForClick: command.waitForClick,
    quickMenuMode: command.quickMenuMode,
    contentBox: command.contentBox,
    rotation: command.rotation,
    flipX: command.flipX,
    flipY: command.flipY,
    transition: command.transition !== 'instant' ? command.transition : undefined,
    duration: authoredNumber(context.project, command.duration, 0.3),
    action: 'show',
    ...(command.liveConditions ? { conditions: command.conditions, live: true, liveTransition: command.liveTransition, liveTransitionDuration: command.liveTransitionDuration, ...(command.liveEffects?.length ? { liveEffects: command.liveEffects } : {}) } : {}),
  };

  const hasTransition = command.transition && command.transition !== 'instant';
  const waitForClick = command.waitForClick;

  let shouldAdvance = true;
  let delay = 0;
  let callback: (() => void) | undefined;

  if (hasTransition && waitForClick) {
    shouldAdvance = false;
    delay = 0;
    callback = () => {
      setPlayerState((p) =>
        p ? { ...p, uiState: { ...p.uiState, isWaitingForInput: true } } : null
      );
    };
  } else if (hasTransition) {
    shouldAdvance = false;
    delay = (command.duration ?? 0.3) * 1000 + 100;
    callback = context.advance;
  } else if (waitForClick) {
    shouldAdvance = false;
    callback = () => {
      setPlayerState((p) =>
        p ? { ...p, uiState: { ...p.uiState, isWaitingForInput: true } } : null
      );
    };
  }

  return {
    advance: shouldAdvance,
    stagePatch: (prev) => ({ buttonOverlays: [...(prev.buttonOverlays.filter(o => o.id !== command.id)), buttonOverlay] }),
    delay,
    callback,
  };
}

export function handleShowItem(
  command: ShowItemCommand,
  context: CommandContext
): CommandResult {
  const { playerState, project, assetResolver, evaluateConditions } = context;

  TweenManager.cancelForTarget(command.id, 'button');

  if (command.pickUpOnce !== false && (playerState.pickedUpItems || []).includes(command.id)) {
    return { advance: true };
  }

  if ((!command.liveConditions || true) && command.showConditions && command.showConditions.length > 0) {
    if (!evaluateConditions(command.showConditions, playerState.variables)) {
      return { advance: true };
    }
  }

  const item = project.items?.[command.itemId];
  const visual = command.image || item?.icon || null;
  const give = command.giveOnClick !== false;
  const extra = command.actions ?? [];

  const overlay: ButtonOverlay = {
    id: command.id,
    ...({ instanceId: crypto.randomUUID() }),
    layer: command.layer,
    parallaxDepth: command.parallaxDepth,
    text: '',
    x: command.x,
    y: command.y,
    width: authoredNumber(context.project, command.width, 10),
    height: authoredNumber(context.project, command.height, 10),
    anchorX: command.anchorX ?? 0.5,
    anchorY: command.anchorY ?? 0.5,
    backgroundColor: 'transparent',
    textColor: '#ffffff',
    fontSize: 0,
    fontWeight: 'normal',
    borderRadius: 0,
    opacity: command.opacity ?? 1,
    imageUrl: visual ? assetResolver(visual.id, visual.type) : null,
    imageSizing: command.imageSizing,
    hoverImageUrl: command.hoverImage ? assetResolver(command.hoverImage.id, command.hoverImage.type) : null,
    onClick: extra[0] ?? { type: UIActionType.None } as VNUIAction,
    actions: extra.slice(1),
    clickSound: command.clickSound ?? null,
    useGlobalClickFeedback:command.useGlobalClickFeedback, alsoPlayGlobalSound:command.alsoPlayGlobalSound,
    rotation: command.rotation,
    flipX: command.flipX,
    flipY: command.flipY,
    transition: command.transition !== 'instant' ? command.transition : undefined,
    duration: authoredNumber(context.project, command.duration, 0.3),
    action: 'show',
    removeAfterClick: command.removeAfterPickup !== false,
    pickUpOnceId: command.pickUpOnce !== false ? command.id : null,
    giveItemId: give ? command.itemId : null,
    giveQuantity: command.quantity ?? 1,
    draggable: command.draggable,
    dragItemId: command.itemId,
    hoverCursor: (command as any).hoverCursor,
    hoverCursorImage: (command as any).hoverCursorImage,
    ...(command.liveConditions ? { conditions: command.conditions, live: true, liveTransition: command.liveTransition, liveTransitionDuration: command.liveTransitionDuration, ...(command.liveEffects?.length ? { liveEffects: command.liveEffects } : {}) } : {}),
  };

  const hasTransition = command.transition && command.transition !== 'instant';
  return {
    advance: !hasTransition,
    stagePatch: (prev) => ({ buttonOverlays: [...(prev.buttonOverlays.filter(o => o.id !== command.id)), overlay] }),
    delay: hasTransition ? (command.duration ?? 0.3) * 1000 + 100 : 0,
    callback: hasTransition ? context.advance : undefined,
  };
}

export function handleHideButton(
  command: HideButtonCommand,
  context: CommandContext
): CommandResult {
  const { playerState, setPlayerState, advance } = context;
  
  const overlays = playerState.stageState.buttonOverlays;
  const instances = new Set(overlays.filter(o => o.id === command.targetCommandId).map(o => o.instanceId));
  const target = overlays.find((o) => o.id === command.targetCommandId);
  
  if (!target) {
    return { advance: true };
  }

  if (command.transition && command.transition !== 'instant') {
    const duration = (command.duration ?? 0.3) * 1000 + 100;
    const letGo = TweenManager.holdStill(command.targetCommandId, 'button');

    return {
      advance: false,
      stagePatch: (prev) => ({
        buttonOverlays: prev.buttonOverlays.map((o) =>
          o.id === command.targetCommandId
            ? {
                ...o,
                transition: command.transition,
                duration: authoredNumber(context.project, command.duration, 0.3),
                action: 'hide' as const,
              }
            : o
        ),
      }),
      delay: duration,
      callback: () => {
        letGo();
        setPlayerState((inner) =>
          inner
            ? {
                ...inner,
                stageState: {
                  ...inner.stageState,
                  buttonOverlays: inner.stageState.buttonOverlays.filter(
                    (o) => o.id !== command.targetCommandId || !instances.has(o.instanceId)
                  ),
                },
              }
            : null
        );
        advance();
      },
    };
  } else {
    TweenManager.cancelForTarget(command.targetCommandId, 'button');
    return {
      advance: true,
      stagePatch: (prev) => ({ buttonOverlays: prev.buttonOverlays.filter((o) => o.id !== command.targetCommandId) }),
    };
  }
}
