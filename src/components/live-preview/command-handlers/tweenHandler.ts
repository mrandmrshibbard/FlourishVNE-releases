
import { TweenElementCommand, MoveCharacterCommand } from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';
import { TweenManager, TweenableProperties } from '../systems/tweenManager';
import { resolveCommandCharacterId } from '../../../utils/playerCharacter';
import { computeArrangedPositions } from '../../../utils/characterArrange';
import { characterSpot, tweenedSpot, type StageSpot } from '../systems/stageSpots';
import type { TweenTargetType } from '../systems/tweenManager';

function spotNow(characterId: string, context: CommandContext): StageSpot {
    const { characters } = context.playerState.stageState;
    const arranged = context.project.autoArrangeCharacters
        ? computeArrangedPositions(Object.values(characters).filter(c => !c.charId.startsWith('__ghost')).map(c => ({ id: c.charId, position: c.position })))
        : undefined;
    return { ...tweenedSpot(characterSpot(characters[characterId]?.position, arranged?.get(characterId)), TweenManager.getCurrentValues(characterId, 'character')),
        ...context.walkedTo?.('character', characterId) };
}

function captureCurrentValues(
    command: TweenElementCommand,
    context: CommandContext
): TweenableProperties {
    const effectiveId = command.targetType === 'screen' ? '__screen__' : command.targetId;
    const resting = TweenManager.getCurrentValues(effectiveId, command.targetType as TweenTargetType);
    const state = context.playerState.stageState;
    const current: TweenableProperties = {};

    switch (command.targetType) {
        case 'character': {
            const char = state.characters[command.targetId];
            if (!char) break;
            const here = spotNow(command.targetId, context);
            if (command.x !== undefined) { current.x = here.x; current.shift = here.shift; }
            if (command.y !== undefined) current.y = here.y;
            if (command.scale !== undefined) current.scale = resting?.scale ?? (char as any).scale ?? 1;
            if (command.opacity !== undefined) current.opacity = resting?.opacity ?? 1;
            break;
        }
        case 'image': {
            const img = state.imageOverlays.find(o => o.id === command.targetId);
            if (!img) break;
            const walked = context.walkedTo?.('image', command.targetId);
            if (command.x !== undefined) current.x = walked?.x ?? resting?.x ?? img.x;
            if (command.y !== undefined) current.y = walked?.y ?? resting?.y ?? img.y;
            if (command.width !== undefined) current.width = resting?.width ?? img.width;
            if (command.height !== undefined) current.height = resting?.height ?? img.height;
            if (command.opacity !== undefined) current.opacity = resting?.opacity ?? img.opacity;
            if (command.rotation !== undefined) current.rotation = resting?.rotation ?? img.rotation;
            if (command.scaleX !== undefined) current.scaleX = resting?.scaleX ?? img.scaleX;
            if (command.scaleY !== undefined) current.scaleY = resting?.scaleY ?? img.scaleY;
            break;
        }
        case 'text': {
            const txt = state.textOverlays.find(o => o.id === command.targetId);
            if (!txt) break;
            if (command.x !== undefined) current.x = resting?.x ?? txt.x;
            if (command.y !== undefined) current.y = resting?.y ?? txt.y;
            if (command.fontSize !== undefined) current.fontSize = resting?.fontSize ?? txt.fontSize;
            if (command.width !== undefined) current.width = resting?.width ?? txt.width ?? 0;
            if (command.height !== undefined) current.height = resting?.height ?? txt.height ?? 0;
            if (command.color !== undefined) current.color = resting?.color ?? txt.color;
            break;
        }
        case 'button': {
            const btn = state.buttonOverlays.find(o => o.id === command.targetId);
            if (!btn) break;
            if (command.x !== undefined) current.x = resting?.x ?? btn.x;
            if (command.y !== undefined) current.y = resting?.y ?? btn.y;
            if (command.width !== undefined) current.width = resting?.width ?? btn.width;
            if (command.height !== undefined) current.height = resting?.height ?? btn.height;
            if (command.opacity !== undefined) current.opacity = resting?.opacity ?? btn.opacity;
            if (command.fontSize !== undefined) current.fontSize = resting?.fontSize ?? btn.fontSize;
            if (command.borderRadius !== undefined) current.borderRadius = resting?.borderRadius ?? btn.borderRadius;
            if (command.backgroundColor !== undefined) current.backgroundColor = resting?.backgroundColor ?? btn.backgroundColor;
            break;
        }
        case 'movie': {
            let base: any = (state.movieOverlays || []).find(o => o.commandId === command.targetId);
            if (!base) {
                for (const scene of Object.values(context.project.scenes) as any[]) {
                    const c = (scene.commands || []).find((cc: any) => cc.id === command.targetId);
                    if (c) { base = c; break; }
                }
            }
            if (!base) break;
            const walked = context.walkedTo?.('movie', command.targetId);
            if (command.x !== undefined) current.x = walked?.x ?? resting?.x ?? base.x ?? 0;
            if (command.y !== undefined) current.y = walked?.y ?? resting?.y ?? base.y ?? 0;
            if (command.width !== undefined) current.width = resting?.width ?? base.width ?? 100;
            if (command.height !== undefined) current.height = resting?.height ?? base.height ?? 100;
            if (command.opacity !== undefined) current.opacity = resting?.opacity ?? base.opacity ?? 1;
            if (command.rotation !== undefined) current.rotation = resting?.rotation ?? 0;
            if (command.scaleX !== undefined) current.scaleX = resting?.scaleX ?? 1;
            if (command.scaleY !== undefined) current.scaleY = resting?.scaleY ?? 1;
            break;
        }
        case 'screen': {
            if (command.zoom !== undefined) current.scaleX = resting?.scaleX ?? state.screen.zoom;
            if (command.panX !== undefined) current.x = resting?.x ?? state.screen.panX;
            if (command.panY !== undefined) current.y = resting?.y ?? state.screen.panY;
            break;
        }
    }

    return current;
}

function buildTargetValues(command: TweenElementCommand): TweenableProperties {
    const to: TweenableProperties = {};

    if (command.x !== undefined) to.x = command.x;
    if (command.y !== undefined) to.y = command.y;
    if (command.width !== undefined) to.width = command.width;
    if (command.height !== undefined) to.height = command.height;
    if (command.opacity !== undefined) to.opacity = command.opacity;
    if (command.rotation !== undefined) to.rotation = command.rotation;
    if (command.scaleX !== undefined) to.scaleX = command.scaleX;
    if (command.scaleY !== undefined) to.scaleY = command.scaleY;
    if (command.scale !== undefined) to.scale = command.scale;
    if (command.fontSize !== undefined) to.fontSize = command.fontSize;
    if (command.borderRadius !== undefined) to.borderRadius = command.borderRadius;
    if (command.color !== undefined) to.color = command.color;
    if (command.backgroundColor !== undefined) to.backgroundColor = command.backgroundColor;

    if (command.zoom !== undefined) to.scaleX = command.zoom;
    if (command.panX !== undefined && command.targetType === 'screen') to.x = command.panX;
    if (command.panY !== undefined && command.targetType === 'screen') to.y = command.panY;

    return to;
}

export function handleTweenElement(
    command: TweenElementCommand,
    context: CommandContext
): CommandResult {
    const { advance } = context;
    const effectiveId = command.targetType === 'screen' ? '__screen__' : command.targetId;

    const from = captureCurrentValues(command, context);
    const to = buildTargetValues(command);
    if (command.targetType === 'character' && to.x !== undefined) to.shift = characterSpot(context.playerState.stageState.characters[command.targetId]?.position).shift;
    const walked = to.x !== undefined || to.y !== undefined ? context.walkedTo?.(command.targetType as TweenTargetType, command.targetId) : undefined;
    if (walked && to.x === undefined) from.x = to.x = walked.x;
    if (walked && to.y === undefined) from.y = to.y = walked.y;

    if (Object.keys(to).length === 0) {
        return { advance: true };
    }

    const waitForCompletion = command.waitForCompletion !== false;

    TweenManager.start({
        targetId: effectiveId,
        targetType: command.targetType as TweenTargetType,
        from,
        to,
        easing: command.easing || 'easeInOutCubic',
        duration: command.duration,
        onComplete: waitForCompletion ? () => advance() : undefined,
    });

    return {
        advance: !waitForCompletion,
    };
}

export function handleMoveCharacter(
    command: MoveCharacterCommand,
    context: CommandContext
): CommandResult {
    const { advance } = context;
    const characterId = resolveCommandCharacterId(command, context.project, context.playerState.variables) || command.characterId;
    const char = characterId ? context.playerState.stageState.characters[characterId] : undefined;
    if (!characterId || !char) return { advance: true };

    const resting = TweenManager.getCurrentValues(characterId, 'character');
    const from: TweenableProperties = command.fromPosition ? characterSpot(command.fromPosition) : spotNow(characterId, context);
    const to: TweenableProperties = characterSpot(command.toPosition);
    if (command.scale !== undefined) { from.scale = resting?.scale ?? (char as any).scale ?? 1; to.scale = command.scale; }
    if (command.opacity !== undefined) { from.opacity = resting?.opacity ?? 1; to.opacity = command.opacity; }
    if (command.rotation !== undefined) { from.rotation = resting?.rotation ?? (char as any).rotation ?? 0; to.rotation = command.rotation; }

    const waitForCompletion = command.waitForCompletion !== false;
    TweenManager.start({
        targetId: characterId,
        targetType: 'character',
        from,
        to,
        easing: command.easing || 'easeInOutCubic',
        duration: command.duration,
        onComplete: waitForCompletion ? () => advance() : undefined,
    });

    const stagePatch = (prev: typeof context.playerState.stageState): Partial<typeof context.playerState.stageState> => {
        const existing = prev.characters[characterId];
        if (!existing) return {};
        const updated: typeof existing = { ...existing, position: command.toPosition };
        if (command.scale !== undefined) (updated as { scale?: number }).scale = command.scale;
        if (command.rotation !== undefined) (updated as { rotation?: number }).rotation = command.rotation;
        return { characters: { ...prev.characters, [characterId]: updated } };
    };

    return { advance: !waitForCompletion, stagePatch };
}
