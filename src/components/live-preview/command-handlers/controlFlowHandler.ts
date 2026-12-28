import { JumpCommand, JumpToLabelCommand, LabelCommand, BranchElseIfCommand, BranchElseCommand, BranchEndCommand } from '../../../features/scene/types';
import { CommandType } from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';
import { PlayerState } from '../types/gameState';
import { phoneAfterJump } from '../phone/phoneQuestions';

export function freshSceneStage(): PlayerState['stageState'] {
  return {
    backgroundUrl: null,
    backgroundIsVideo: undefined,
    backgroundLoop: undefined,
    backgroundTrimStart: undefined,
    backgroundTrimEnd: undefined,
    backgroundColor: undefined,
    backgroundParallaxDepth: undefined,
    backgroundLayer: undefined,
    backgroundLayers: undefined,
    backgroundStack: undefined,
    characters: {},
    textOverlays: [],
    imageOverlays: [],
    buttonOverlays: [],
    movieOverlays: [],
    hotSpotOverlays: [],
    lights: [],
    lightsAbove: undefined,
    lightsBrightnessVariableId: undefined,
    lightsStyle: undefined,
    particleEffects: {},
    screen: {
      shake: { active: false, intensity: 0 },
      tint: 'transparent',
      tintOpacity: undefined,
      tintOpacityVariableId: undefined,
      backgroundGrade: undefined,
      sceneGrade: undefined,
      zoom: 1,
      panX: 0,
      panY: 0,
      transitionDuration: 0.5,
      overlayEffects: [],
    },
  };
}

export function freshSceneUiState(): Partial<PlayerState['uiState']> {
  return {
    dialogue: null,
    choices: null,
    textInput: null,
    movieUrl: null,
    movieLoop: false,
    movieBlockInput: undefined,
    movieExiting: undefined,
    movieTrimStart: undefined,
    movieTrimEnd: undefined,
    mapOverlay: null,
    miniGameOverlay: null,
    isSkipping: false,
    isWaitingForInput: false,
    isTransitioning: false,
    transitionElement: null,
    arrivingBackground: undefined,
    flash: null,
    showHistory: false,
    screenSceneId: null,
    choiceLayout: undefined,
    choiceTimeLimit: undefined,
    choiceShowTimer: undefined,
  };
}

export const uiAfterSceneChange = (ui: PlayerState['uiState']): PlayerState['uiState'] => ({ ...ui, ...freshSceneUiState(), ...(ui.phone ? { phone: phoneAfterJump(ui.phone) } : {}) });

const phoneInNewScene: CommandResult['uiStatePatch'] = ui => (ui.phone ? { phone: phoneAfterJump(ui.phone) } : {});

export function handleJump(command: JumpCommand, context: CommandContext): CommandResult {
  const { project, playerState } = context;
  
  const actualSceneId = context.navigateToScene
    ? context.navigateToScene(command.targetSceneId, context.runtimeVariables ?? playerState.variables)
    : command.targetSceneId;
  const newScene = project.scenes[actualSceneId];
  
  if (!newScene) {
    console.error(`Scene not found: ${actualSceneId}`);
    return { advance: true };
  }

  return {
    advance: false,
    updates: {
      currentSceneId: actualSceneId,
      currentCommands: newScene.commands,
      currentIndex: 0,
      commandStack: [],
      musicState: { audioId: null, isPlaying: false, loop: false, currentTime: 0 },
      stageState: freshSceneStage(),
      uiState: freshSceneUiState(),
    },
    uiStatePatch: phoneInNewScene,
  };
}

export function handleJumpToLabel(
  command: JumpToLabelCommand,
  context: CommandContext
): CommandResult {
  const { project, playerState } = context;

  const matchesLabel = (c: any) =>
    c.type === CommandType.Label && (c as LabelCommand).labelId === command.labelId;

  const localIndex = playerState.currentCommands.findIndex(matchesLabel);
  if (localIndex !== -1) {
    return { advance: false, updates: { currentIndex: localIndex } };
  }

  const sceneCommands = project.scenes[playerState.currentSceneId]?.commands;
  if (playerState.commandStack?.length && sceneCommands && sceneCommands !== playerState.currentCommands) {
    const sceneIndex = sceneCommands.findIndex(matchesLabel);
    if (sceneIndex !== -1) return { advance: false, updates: { currentCommands: sceneCommands, currentIndex: sceneIndex, commandStack: [] } };
  }

  for (const [sceneId, scene] of Object.entries(project.scenes || {})) {
    if (sceneId === playerState.currentSceneId) continue;
    const idx = scene.commands.findIndex(matchesLabel);
    if (idx === -1) continue;
    const allowed = context.navigateToScene ? context.navigateToScene(sceneId, context.runtimeVariables ?? playerState.variables) : sceneId;
    if (!allowed || !project.scenes[allowed]) return { advance: true };
    if (allowed !== sceneId) return { advance: false, updates: {
      currentSceneId: allowed, currentCommands: project.scenes[allowed].commands, currentIndex: 0, commandStack: [],
      musicState: { audioId: null, isPlaying: false, loop: false, currentTime: 0 }, stageState: freshSceneStage(), uiState: freshSceneUiState(),
    }, uiStatePatch: phoneInNewScene };
    return {
      advance: false,
      updates: {
        currentSceneId: sceneId,
        currentCommands: scene.commands,
        currentIndex: idx,
        commandStack: [],
        musicState: { audioId: null, isPlaying: false, loop: false, currentTime: 0 },
        stageState: freshSceneStage(),
        uiState: freshSceneUiState(),
      },
      uiStatePatch: phoneInNewScene,
    };
  }

  console.warn(`Label not found: ${command.labelId}`);
  return { advance: true };
}

export function handleLabel(command: LabelCommand, context: CommandContext): CommandResult {
  return { advance: true };
}

export function handleBranchStart(): CommandResult {
  return { advance: true };
}

export function handleBranchEnd(): CommandResult {
  return { advance: true };
}

function jumpPastBranchEnd(branchId: string, context: CommandContext): CommandResult {
  const { playerState } = context;
  const endIdx = playerState.currentCommands.findIndex((c, i) =>
    i > playerState.currentIndex &&
    c.type === CommandType.BranchEnd &&
    (c as BranchEndCommand).branchId === branchId
  );
  if (endIdx === -1) {
    return { advance: true };
  }
  return { advance: false, updates: { currentIndex: endIdx + 1 } };
}

export function handleBranchElseIf(command: BranchElseIfCommand, context: CommandContext): CommandResult {
  return jumpPastBranchEnd(command.branchId, context);
}

export function handleBranchElse(command: BranchElseCommand, context: CommandContext): CommandResult {
  return jumpPastBranchEnd(command.branchId, context);
}

export function handleGroup(): CommandResult {
  return { advance: true };
}
