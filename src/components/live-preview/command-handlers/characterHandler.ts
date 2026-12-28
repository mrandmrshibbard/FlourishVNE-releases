import { prepareResolvedCharacterLook } from '../../../features/character-actions/prepareLook';
import { expressionToShow } from '../../../features/character/playerExpression';
import { expressionForPose, selectionsForPoseChange, poseKey } from '../../../features/character/poseVersions';
import { poseFallbackExpression } from '../../../features/character-actions/poseExpressionFallback';
import { swapCarries } from '../../../features/character-actions/characterSwap';
import { buildCharacterMedia, boxFieldsForStage, mixedZFieldsForStage } from '../../../features/character-actions/media';
export { buildCharacterMedia, boxFieldsForStage, mixedZFieldsForStage } from '../../../features/character-actions/media';
import { projectHasMovement } from '../../../features/player-controls/movementTargets';
import { ShowCharacterCommand, HideCharacterCommand, SetCharacterLayerCommand, SetCharacterPoseCommand } from '../../../features/scene/types';
import { resolvePoseId } from '../../../features/character/poseArt';
import { VNID } from '../../../types';
import { CommandContext, CommandResult } from './types';
import { TweenManager } from '../systems/tweenManager';
import { resolveFieldUrl } from '../../../utils/assetStore';
import { resolveCommandCharacterId } from '../../../utils/playerCharacter';
import { unmentionedPick } from '../../../features/character/baseLayer';
import { animationToWaitFor } from '../../../features/character/animationWaits';
import { repeatsForever } from '../../../features/character/animationTurn';

export function handleShowCharacter(
  command: ShowCharacterCommand,
  context: CommandContext
): CommandResult {
  if (command.encounter !== undefined && context.characterOperations) return { advance: !context.characterOperations.show(command, context) };
  const { project, playerState, activeEffectTimeoutsRef, advance, setPlayerState } = context;
  const characterId = resolveCommandCharacterId(command, project, playerState.variables) || command.characterId;
  const charData = characterId ? project.characters[characterId] : undefined;
  const exprData = charData ? expressionToShow(project, command, charData) : undefined;

  if (!characterId || !charData || !exprData) {
    return { advance: true };
  }

  context.characterOperations?.cancel(characterId);
  TweenManager.cancelForTarget(characterId, 'character');

  const wrap = (u: string): string => resolveFieldUrl(project.id, u) || u;

  const { layerVariableBindings: finalBindings, layerSelections, poseId, fallbackExpressionId,
    imageUrls, videoUrls, videoTrims, hasVideo, videoLoop, imageBoxes, videoBoxes, imageZs, videoZs } =
    prepareResolvedCharacterLook(charData, exprData, project, playerState.variables, command,
      playerState?.stageState.characters[characterId], wrap);
  const shownExpressionId = fallbackExpressionId ?? (command.characterSource === 'player' ? exprData.id : command.expressionId);

  let finalPosition = command.endPosition || command.position;
  const startPosition = command.startPosition;

  const requestedTransition = command.transition;

  const currentCharacters = playerState.stageState.characters;

  const hasShowTransitionFlag = requestedTransition && requestedTransition !== 'instant';
  const existingSameChar = currentCharacters[characterId];
  const isPoseChange = !!existingSameChar && !!hasShowTransitionFlag &&
    (existingSameChar.imageUrls.join(',') !== imageUrls.join(',') || existingSameChar.expressionId !== shownExpressionId
      || existingSameChar.poseId !== poseId);

  if (command.keepPosition && existingSameChar) {
    finalPosition = existingSameChar.position;
  }
  const ghostKey = isPoseChange ? `__ghost_${characterId}_${Date.now()}` : null;
  const ghostEntry = isPoseChange ? {
    charId: ghostKey as string,
    position: existingSameChar!.position,
    imageUrls: existingSameChar!.imageUrls,
    videoUrls: existingSameChar!.videoUrls,
    videoTrims: existingSameChar!.videoTrims,
    ...boxFieldsForStage(existingSameChar!.imageBoxes || [], existingSameChar!.videoBoxes || []),
    ...(existingSameChar!.imageZs ? { imageZs: existingSameChar!.imageZs } : {}),
    ...(existingSameChar!.videoZs ? { videoZs: existingSameChar!.videoZs } : {}),
    isVideo: existingSameChar!.isVideo,
    videoLoop: existingSameChar!.videoLoop,
    expressionId: existingSameChar!.expressionId,
    layerVariableBindings: existingSameChar!.layerVariableBindings,
    sourceCommandId: undefined,
    ...(projectHasMovement(project) && existingSameChar?.controlInstanceId ? {controlCharacterId:characterId,controlInstanceId:existingSameChar.controlInstanceId,controlOwner:existingSameChar.controlOwner,...(existingSameChar.controlContentBox ? {controlContentBox:existingSameChar.controlContentBox} : {})} : {}),
    scale: existingSameChar!.scale,
    inverted: existingSameChar!.inverted,
    visualEffects: undefined,
    transition: {
      type: command.transition ?? 'fade',
      duration: command.duration ?? 0.5,
      startPosition: undefined,
      endPosition: undefined,
      action: 'hide' as const,
    },
  } as typeof existingSameChar : null;

  console.log(
    `ShowCharacter: ${charData.name}, expression: ${exprData.name}, bindings:`,
    finalBindings,
    'variables:',
    playerState.variables
  );

  const characterState = {
    charId: characterId,
    layer: command.layer,
    parallaxDepth: command.parallaxDepth,
    position: finalPosition,
    imageUrls,
    videoUrls,
    videoTrims,
    ...boxFieldsForStage(imageBoxes, videoBoxes),
    ...(imageUrls.length > 0 && videoUrls.length > 0 ? { imageZs, videoZs } : {}),
    isVideo: hasVideo,
    videoLoop,
    expressionId: shownExpressionId,
    layerVariableBindings: finalBindings,
    layerSelections,
    ...(poseId ? { poseId } : {}),
    sourceCommandId: command.id,
    ...(projectHasMovement(project) ? {...(context.movementOwner ? {controlOwner:context.movementOwner} : {}),...(command.contentBox ? {controlContentBox:command.contentBox} : {})} : {}),
    ...(projectHasMovement(project) ? { controlInstanceId: command.keepPosition && existingSameChar?.controlInstanceId ? existingSameChar.controlInstanceId : crypto.randomUUID() } : {}),
    scale: command.scale,
    inverted: command.inverted,
    rotation: command.rotation,
    flipY: command.flipY,
    visualEffects: (() => {
        const effects: import('../../../features/scene/types').VNCharacterVisualEffect[] = [];
        if (command.visualEffects && command.visualEffects.length > 0) {
            effects.push(...command.visualEffects.filter(e => e.type !== 'none'));
        } else if (command.visualEffect && command.visualEffect.type !== 'none') {
            effects.push(command.visualEffect);
        }
        return effects.length > 0 ? effects : undefined;
    })(),
    transition:
      requestedTransition && requestedTransition !== 'instant'
        ? {
            type: requestedTransition,
            duration: command.duration ?? 0.5,
            startPosition: startPosition,
            action: 'show' as const,
          }
        : null,
    ...(command.liveConditions ? { conditions: command.conditions, live: true, liveTransition: command.liveTransition, liveTransitionDuration: command.liveTransitionDuration, ...(command.liveEffects?.length ? { liveEffects: command.liveEffects } : {}) } : {}),
  };

  if (command.transition && command.transition !== 'instant') {
    const duration = (command.duration ?? 0.5) * 1000 + 100;

    return {
      advance: false,
      stagePatch: (prev) => ({
        characters: {
          ...prev.characters,
          ...(ghostEntry && ghostKey ? { [ghostKey]: ghostEntry } : {}),
          [characterId]: characterState,
        },
      }),
      delay: duration,
      callback: () => {
        if (ghostKey) {
          setPlayerState((p) => {
            if (!p) return null;
            const { [ghostKey]: _removed, ...remaining } = p.stageState.characters;
            return { ...p, stageState: { ...p.stageState, characters: remaining } };
          });
        }
        advance();
      },
    };
  }

  return {
    advance: true,
    stagePatch: (prev) => ({
      characters: { ...prev.characters, [characterId]: characterState },
    }),
  };
}

export function handleHideCharacter(
  command: HideCharacterCommand,
  context: CommandContext
): CommandResult {
  const { project, playerState, setPlayerState, advance } = context;
  const hideTransitionType = command.transition;

  const characterId = resolveCommandCharacterId(command, project, playerState.variables) || command.characterId;
  const existingChar = characterId ? playerState.stageState.characters[characterId] : undefined;
  if (existingChar?.characterPlacement && context.characterOperations) return { advance: !context.characterOperations.hide(command, context) };
  if (characterId) context.characterOperations?.cancel(characterId);
  if (!characterId || !existingChar) {
    return { advance: true };
  }

  if (hideTransitionType && hideTransitionType !== 'instant') {
    const letGo = TweenManager.holdStill(characterId, 'character');
    const characterWithTransition = {
      ...existingChar,
      transition: {
        type: hideTransitionType,
        duration: command.duration ?? 0.5,
        startPosition: undefined,
        endPosition: command.endPosition,
        action: 'hide' as const,
      },
    };

    const duration = (command.duration ?? 0.5) * 1000 + 100;

    return {
      advance: false,
      stagePatch: (prev) => ({
        characters: { ...prev.characters, [characterId]: characterWithTransition },
      }),
      delay: duration,
      callback: () => {
        letGo();
        setPlayerState((p) => {
          if (!p) return null;
          if (p.stageState.characters[characterId]?.characterPlacement) return p;
          const { [characterId]: _, ...remaining } =
            p.stageState.characters;
          return {
            ...p,
            stageState: { ...p.stageState, characters: remaining },
          };
        });
        advance();
      },
    };
  } else {
    TweenManager.cancelForTarget(characterId, 'character');
    return {
      advance: true,
      stagePatch: (prev) => {
        const { [characterId]: _, ...remaining } = prev.characters;
        return { characters: remaining };
      },
    };
  }
}

export function handleSetCharacterLayer(
  command: SetCharacterLayerCommand,
  context: CommandContext
): CommandResult {
  const { project, playerState } = context;
  const characterId = resolveCommandCharacterId(command, project, playerState.variables) || command.characterId;
  const charData = project.characters[characterId];
  const onStage = playerState.stageState.characters[characterId];
  if (!charData || !onStage) {
    return { advance: true };
  }
  const wrap = (u: string): string => resolveFieldUrl(project.id, u) || u;
  const useTransition = !!command.transition && command.transition !== 'instant';

  return {
    advance: true,
    stagePatch: (prev) => {
      const cur = prev.characters[characterId];
      if (!cur) return {};
      const selections: Record<VNID, VNID | null> = { ...(cur.layerSelections || {}) };
      (command.layers || []).forEach(({ layerId, assetId }) => { selections[layerId] = assetId || null; });
      const { imageUrls, videoUrls, videoTrims, hasVideo, videoLoop, imageBoxes, videoBoxes, imageZs, videoZs } = buildCharacterMedia(charData, selections, wrap, resolvePoseId(charData, cur.poseId));
      return {
        characters: {
          ...prev.characters,
          [characterId]: {
            ...cur,
            imageUrls,
            videoUrls,
            videoTrims,
            imageBoxes: imageBoxes.some(Boolean) ? imageBoxes : undefined,
            videoBoxes: videoBoxes.some(Boolean) ? videoBoxes : undefined,
            imageZs: imageUrls.length > 0 && videoUrls.length > 0 ? imageZs : undefined,
            videoZs: imageUrls.length > 0 && videoUrls.length > 0 ? videoZs : undefined,
            isVideo: hasVideo,
            videoLoop,
            layerSelections: selections,
            transition: useTransition ? { type: command.transition!, duration: command.duration ?? 0.3, action: 'show' as const } : null,
          },
        },
      };
    },
  };
}

export function handlePlayCharacterAnimation(
  command: import('../../../features/scene/types').PlayCharacterAnimationCommand,
  context: CommandContext
): CommandResult {
  const { project, playerState } = context;
  const characterId = resolveCommandCharacterId(command as any, project, playerState.variables) || command.characterId;
  const charData = characterId ? project.characters[characterId] : undefined;
  const onStage = characterId ? playerState.stageState.characters[characterId] : undefined;
  if (!charData || !onStage) {
    return { advance: true };
  }
  return { advance: true, stagePatch: buildAnimationStagePatch(project, characterId, command.characterSource === 'player' && command.playerAnimationIds?.[characterId] !== undefined ? command.playerAnimationIds[characterId] : command.animationId, command.holdStill) };
}

export function animationChangesNothing(
  command: import('../../../features/scene/types').PlayCharacterAnimationCommand,
  context: Pick<CommandContext, 'project' | 'playerState'>,
  stage: { characters?: Record<string, any> },
  stillPlaying?: (characterId: VNID, animationId: VNID) => boolean,
): boolean {
  const { project, playerState } = context;
  const characterId = resolveCommandCharacterId(command as any, project, playerState.variables) || command.characterId;
  if (!characterId) return false;
  const requested = command.characterSource === 'player' && command.playerAnimationIds?.[characterId] !== undefined ? command.playerAnimationIds[characterId] : command.animationId;
  const current = stage.characters?.[characterId];
  if (!current) return false;
  if (!requested) {
    const playing = current.activeManualAnimationId;
    if (!playing) return true;
    return !!animationToWaitFor(project.characters?.[characterId], playing, current.poseId) && !!stillPlaying?.(characterId, playing);
  }
  if (current.activeManualAnimationId !== requested) return false;
  const animation = project.characters?.[characterId]?.animations?.[requested];
  if (!animation) return false;
  return !!(repeatsForever(animation) || animation.untilClicked) || !!stillPlaying?.(characterId, requested);
}

export function animationWaitTarget(
  command: { characterId?: VNID; characterSource?: 'fixed' | 'player'; playerAnimationIds?: Record<VNID, VNID | null>; animationId?: VNID | null },
  project: any,
  playerState: { variables: any; stageState: { characters: Record<string, any> } },
): { characterId: VNID; animationId: VNID; afterRun: number; animation: import('../../../features/character/types').VNCharacterAnimation } | null {
  const characterId = resolveCommandCharacterId(command as any, project, playerState.variables) || command.characterId;
  const onStage = characterId ? playerState.stageState.characters[characterId] : undefined;
  if (!characterId || !onStage) return null;
  const requested = command.characterSource === 'player' && command.playerAnimationIds?.[characterId] !== undefined ? command.playerAnimationIds[characterId] : command.animationId;
  const animation = animationToWaitFor(project.characters?.[characterId], requested, onStage.poseId);
  return animation && requested ? { characterId, animationId: requested, afterRun: onStage.activeManualAnimationRun ?? 0, animation } : null;
}

export function poseChangesNothing(
  command: SetCharacterPoseCommand,
  context: Pick<CommandContext, 'project' | 'playerState'>,
  stage: { characters?: Record<string, any> },
): boolean {
  const { project, playerState } = context;
  const characterId = resolveCommandCharacterId(command as any, project, playerState.variables) || command.characterId;
  const charData = characterId ? project.characters?.[characterId] : undefined;
  const current = characterId ? stage.characters?.[characterId] : undefined;
  if (!charData || !current) return true;
  const raw = command.characterSource === 'player' && command.playerPoseIds?.[characterId] !== undefined ? command.playerPoseIds[characterId] ?? undefined : command.poseId;
  return resolvePoseId(charData, raw) === resolvePoseId(charData, current.poseId);
}

export function handleCharacterMovement(
  command: import('../../../features/scene/types').CharacterMovementCommand,
  context: CommandContext
): CommandResult {
  const { project, playerState } = context;
  const characterId = resolveCommandCharacterId(command as any, project, playerState.variables) || command.characterId;
  if (!characterId || !playerState.stageState.characters[characterId]) return { advance: true };
  return { advance: true, stagePatch: buildMovementStagePatch(characterId, command.moving) };
}

export function handleSetCharacterPose(
  command: SetCharacterPoseCommand,
  context: CommandContext
): CommandResult {
  const { project, playerState } = context;
  const characterId = resolveCommandCharacterId(command as any, project, playerState.variables) || command.characterId;
  const charData = characterId ? project.characters[characterId] : undefined;
  const onStage = characterId ? playerState.stageState.characters[characterId] : undefined;
  if (!charData || !onStage) {
    return { advance: true };
  }
  return {
    advance: true,
    stagePatch: buildPoseStagePatch(project, characterId, command.characterSource === 'player' && command.playerPoseIds?.[characterId] !== undefined ? command.playerPoseIds[characterId] ?? undefined : command.poseId, command.transition, command.duration),
  };
}


function ownLayerPicks(charData: any, current: Record<VNID, VNID | null>, expression: { layerConfiguration?: Record<VNID, VNID | null> }, poseId?: VNID | null): Record<VNID, VNID | null> {
  const key = poseKey(charData, poseId), next = { ...current }, config = expression.layerConfiguration ?? {};
  for (const layer of Object.values(charData.layers ?? {}) as any[]) if (layer.poseId === key && Object.prototype.hasOwnProperty.call(config, layer.id)) next[layer.id] = config[layer.id] ?? null;
  return next;
}

export function buildPoseStagePatch(
  project: any,
  characterId: VNID,
  rawPoseId: VNID | null | undefined,
  transition?: string | null,
  duration?: number,
) {
  const charData = project.characters?.[characterId];
  const wrap = (u: string): string => resolveFieldUrl(project.id, u) || u;
  const poseId = charData ? resolvePoseId(charData, rawPoseId as any) : undefined;
  const useTransition = !!transition && transition !== 'instant';
  return (prev: any) => {
    const cur = prev.characters?.[characterId];
    if (!cur || !charData) return {};
    const before = cur.layerSelections || {};
    let layerSelections = selectionsForPoseChange(charData, before, cur.expressionId, poseId);
    const fallback = poseFallbackExpression(charData, poseId, expressionForPose(charData, cur.expressionId, poseId), layerSelections,
      candidate => ownLayerPicks(charData, before, candidate, poseId), { ownOnly: true });
    if (fallback) layerSelections = fallback.picks;
    const { imageUrls, videoUrls, videoTrims, hasVideo, videoLoop, imageBoxes, videoBoxes, imageZs, videoZs } =
      buildCharacterMedia(charData, layerSelections, wrap, poseId);
    return {
      characters: {
        ...prev.characters,
        [characterId]: {
          ...cur,
          ...(layerSelections !== cur.layerSelections ? { layerSelections } : {}),
          imageUrls,
          videoUrls,
          videoTrims,
          imageBoxes: imageBoxes.some(Boolean) ? imageBoxes : undefined,
          videoBoxes: videoBoxes.some(Boolean) ? videoBoxes : undefined,
          imageZs: imageUrls.length > 0 && videoUrls.length > 0 ? imageZs : undefined,
          videoZs: imageUrls.length > 0 && videoUrls.length > 0 ? videoZs : undefined,
          isVideo: hasVideo,
          videoLoop,
          ...(poseId ? { poseId } : { poseId: undefined }),
          transition: useTransition ? { type: transition as any, duration: duration ?? 0.3, action: 'show' as const } : null,
        },
      },
    };
  };
}

export function buildAnimationStagePatch(
  project: any,
  characterId: VNID,
  rawAnimationId: VNID | null | undefined,
  holdStill?: boolean,
) {
  const charData = project.characters?.[characterId];
  const animationId = rawAnimationId && charData?.animations?.[rawAnimationId] ? rawAnimationId : null;
  return (prev: any) => {
    const cur = prev.characters?.[characterId];
    if (!cur) return {};
    return {
      characters: {
        ...prev.characters,
        [characterId]: { ...cur, activeManualAnimationId: animationId ?? undefined, activeManualAnimationRun: (cur.activeManualAnimationRun ?? 0) + 1,
          activeManualAnimationHold: animationId && holdStill ? true : undefined },
      },
    };
  };
}

export function buildMovementStagePatch(characterId: VNID, moving: 'stop' | 'start' | undefined) {
  return (prev: any) => {
    const cur = prev.characters?.[characterId];
    if (!cur) return {};
    const stopped = moving !== 'start' ? true : undefined;
    if (cur.movementStopped === stopped) return {};
    return { characters: { ...prev.characters, [characterId]: { ...cur, movementStopped: stopped } } };
  };
}

export function buildCharacterSwapStagePatch(
  project: any,
  fromCharacterId: VNID,
  toCharacterId: VNID,
  expressionId?: VNID | null,
  rawPoseId?: VNID | null,
) {
  const toChar = project.characters?.[toCharacterId];
  const wrap = (u: string): string => resolveFieldUrl(project.id, u) || u;
  const poseId = toChar ? resolvePoseId(toChar, (rawPoseId || toChar.startPoseId) as any) : undefined;
  return (prev: any): { characters?: Record<VNID, any>; carries?: any[] } => {
    const cur = prev.characters?.[fromCharacterId];
    if (!cur || !toChar) return {};
    const asked = (expressionId && toChar.expressions?.[expressionId])
      || Object.values(toChar.expressions || {})[0] as any;
    let expr = asked ? expressionForPose(toChar, asked.id, poseId) ?? asked : asked;
    const picksOf = (from: any): Record<VNID, VNID | null> => {
      const picks: Record<VNID, VNID | null> = {};
      Object.values(toChar.layers || {}).forEach((layer: any) => {
        picks[layer.id] = from?.layerConfiguration && Object.prototype.hasOwnProperty.call(from.layerConfiguration, layer.id)
          ? (from.layerConfiguration[layer.id] ?? null) : unmentionedPick(layer);
      });
      return picks;
    };
    let layerSelections = picksOf(expr);
    const fallback = expr?.id ? poseFallbackExpression(toChar, poseId, expr, layerSelections, picksOf) : undefined;
    if (fallback) { expr = fallback.expression; layerSelections = fallback.picks; }
    const { imageUrls, videoUrls, videoTrims, hasVideo, videoLoop, imageBoxes, videoBoxes, imageZs, videoZs } =
      buildCharacterMedia(toChar, layerSelections, wrap, poseId);
    const { [fromCharacterId]: _gone, ...others } = prev.characters;
    const { characterId: _unused, ...spot } = cur;
    const another = fromCharacterId !== toCharacterId;
    const renderKey = cur.renderKey ?? fromCharacterId;
    const carries = swapCarries(prev.carries, fromCharacterId, toCharacterId);
    return {
      ...(carries !== prev.carries ? { carries } : {}),
      characters: {
        ...others,
        [toCharacterId]: {
          ...spot,
          charId: toCharacterId,
          ...(cur.characterPlacement ? { characterPlacement: { ...cur.characterPlacement, characterId: toCharacterId } } : {}),
          ...(another ? { animationRolls: undefined, animationSpeeds: undefined, animationSpeedsFor: undefined, renderKey: renderKey === toCharacterId ? undefined : renderKey } : {}),
          layerSelections,
          imageUrls,
          videoUrls,
          videoTrims,
          imageBoxes: imageBoxes.some(Boolean) ? imageBoxes : undefined,
          videoBoxes: videoBoxes.some(Boolean) ? videoBoxes : undefined,
          imageZs: imageUrls.length > 0 && videoUrls.length > 0 ? imageZs : undefined,
          videoZs: imageUrls.length > 0 && videoUrls.length > 0 ? videoZs : undefined,
          isVideo: hasVideo,
          videoLoop,
          ...(poseId ? { poseId } : { poseId: undefined }),
          expressionId: expr?.id,
          activeManualAnimationId: undefined,
          activeManualAnimationRun: undefined, activeManualAnimationHold: undefined,
        },
      },
    };
  };
}

export function buildPickUpStagePatch(carrierId: VNID, carried: import('../../../features/player-controls/types').VisualTarget | undefined, x = 50, y = 45) {
  return (prev: any) => {
    if (!carried || !prev.characters?.[carrierId]) return {};
    if (carried.kind === 'character' && carried.characterId === carrierId) return {};
    const key = carryTargetKey(carried);
    const others = (prev.carries ?? []).filter((c: any) => carryTargetKey(c.carried) !== key);
    return { carries: [...others, { carried, carrier: { kind: 'character', characterId: carrierId }, x: Number.isFinite(x) ? x : 50, y: Number.isFinite(y) ? y : 45 }] };
  };
}
export function buildPutDownStagePatch(carried: import('../../../features/player-controls/types').VisualTarget | undefined) {
  return (prev: any) => {
    if (!carried || !prev.carries?.length) return {};
    const key = carryTargetKey(carried), next = prev.carries.filter((c: any) => carryTargetKey(c.carried) !== key);
    return next.length === prev.carries.length ? {} : { carries: next.length ? next : undefined };
  };
}
export const carryTargetKey = (t: import('../../../features/player-controls/types').VisualTarget) =>
  t.kind === 'character' ? 'character:' + t.characterId : t.kind === 'command' ? 'command:' + t.commandId : t.kind === 'element' ? 'element:' + t.screenId + ':' + t.elementId : 'visual:' + t.visualId;

export function handlePickUp(command: import('../../../features/scene/types').PickUpCommand, context: CommandContext): CommandResult {
  const { project, playerState } = context;
  const carrierId = resolveCommandCharacterId(command as any, project, playerState.variables) || command.characterId;
  if (!carrierId || !playerState.stageState.characters[carrierId]) return { advance: true };
  return { advance: true, stagePatch: buildPickUpStagePatch(carrierId, command.carried, command.holdX, command.holdY) };
}
export function handlePutDown(command: import('../../../features/scene/types').PutDownCommand, _context: CommandContext): CommandResult {
  return { advance: true, stagePatch: buildPutDownStagePatch(command.carried) };
}


export const MOVEMENT_SPEED_MIN = 10;
export const MOVEMENT_SPEED_MAX = 1000;
export interface MovementSpeedChange { how?: 'faster' | 'slower' | 'set' | 'normal'; amount?: number; seconds?: number; walkKeepsPace?: boolean;  animationId?: string }

export const movementSpeedPercent = (c: { movementSpeed?: number; movementSpeedFor?: { percent: number } } | undefined): number =>
    c?.movementSpeedFor?.percent ?? c?.movementSpeed ?? 100;

function applySpeedChange(next: any, cur: any, change: { how?: string; amount?: number; seconds?: number }, lasting: string, timed: string) {
  const how = change.how ?? 'faster';
  if (how === 'normal') { delete next[lasting]; delete next[timed]; return; }
  const amount = Number.isFinite(change.amount) ? Number(change.amount) : how === 'set' ? 100 : 50;
  const seconds = Number(change.seconds) > 0 ? Number(change.seconds) : 0;
  const from = seconds ? (cur[timed]?.percent ?? cur[lasting] ?? 100) : cur[lasting] ?? 100;
  const raw = how === 'set' ? amount : how === 'slower' ? from - amount : from + amount;
  const percent = Math.round(Math.min(MOVEMENT_SPEED_MAX, Math.max(MOVEMENT_SPEED_MIN, raw)) * 100) / 100;
  if (seconds) next[timed] = { percent, remainingMs: Math.round(seconds * 1000) };
  else if (percent === 100) delete next[lasting];
  else next[lasting] = percent;
}

export function buildMovementSpeedStagePatch(characterId: VNID, change: MovementSpeedChange) {
  return (prev: { characters: Record<string, any> }): Partial<{ characters: Record<string, any> }> => {
    const cur = prev.characters?.[characterId];
    if (!cur) return {};
    const next: any = { ...cur };
    if (change.walkKeepsPace === false) next.speedAnimates = false; else delete next.speedAnimates;
    applySpeedChange(next, cur, change, 'movementSpeed', 'movementSpeedFor');
    return { characters: { ...prev.characters, [characterId]: next } };
  };
}

export function buildAnimationSpeedStagePatch(characterId: VNID, change: MovementSpeedChange) {
  return (prev: { characters: Record<string, any> }): Partial<{ characters: Record<string, any> }> => {
    const cur = prev.characters?.[characterId];
    if (!cur) return {};
    const next: any = { ...cur };
    if (change.animationId) {
      const id = change.animationId, one: any = { s: cur.animationSpeeds?.[id], f: cur.animationSpeedsFor?.[id] }, was = { ...one };
      applySpeedChange(one, was, change, 's', 'f');
      for (const [field, value] of [['animationSpeeds', one.s], ['animationSpeedsFor', one.f]] as const) {
        const map = { ...(cur[field] ?? {}) };
        if (value === undefined) delete map[id]; else map[id] = value;
        if (Object.keys(map).length) next[field] = map; else delete next[field];
      }
    } else applySpeedChange(next, cur, change, 'animationSpeed', 'animationSpeedFor');
    return { characters: { ...prev.characters, [characterId]: next } };
  };
}

export const characterAnimationRate = (character: { animationSpeed?: number } | undefined, stage: { animationSpeed?: number; animationSpeedFor?: { percent: number } } | undefined): number => {
  const own = Number.isFinite(character?.animationSpeed) ? Math.max(0, character!.animationSpeed!) : 100;
  return own / 100 * (stage?.animationSpeedFor?.percent ?? stage?.animationSpeed ?? 100) / 100;
};

export const animationRateOf = (stage: { animationSpeeds?: Record<string, number>; animationSpeedsFor?: Record<string, { percent: number }> } | undefined, animationId: string,
  charData?: { animations?: Record<string, { name: string }> }): number => {
  const pct = (id: string) => stage?.animationSpeedsFor?.[id]?.percent ?? stage?.animationSpeeds?.[id];
  let p = pct(animationId);
  if (p === undefined && charData?.animations?.[animationId]) {
    const name = charData.animations[animationId].name.trim().toLowerCase();
    for (const id of new Set([...Object.keys(stage?.animationSpeedsFor ?? {}), ...Object.keys(stage?.animationSpeeds ?? {})]))
      if (charData.animations[id]?.name.trim().toLowerCase() === name && (p = pct(id)) !== undefined) break;
  }
  return (p ?? 100) / 100;
};

export function handleChangeAnimationSpeed(
  command: import('../../../features/scene/types').ChangeAnimationSpeedCommand,
  context: CommandContext
): CommandResult {
  const { project, playerState } = context;
  const characterId = resolveCommandCharacterId(command as any, project, playerState.variables) || command.characterId;
  if (!characterId || !playerState.stageState.characters[characterId]) return { advance: true };
  return { advance: true, stagePatch: buildAnimationSpeedStagePatch(characterId, command) };
}

export function handleChangeMovementSpeed(
  command: import('../../../features/scene/types').ChangeMovementSpeedCommand,
  context: CommandContext
): CommandResult {
  const { project, playerState } = context;
  const characterId = resolveCommandCharacterId(command as any, project, playerState.variables) || command.characterId;
  if (!characterId || !playerState.stageState.characters[characterId]) return { advance: true };
  return { advance: true, stagePatch: buildMovementSpeedStagePatch(characterId, command) };
}
