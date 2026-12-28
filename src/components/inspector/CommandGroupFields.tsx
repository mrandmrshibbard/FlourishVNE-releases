import { carryOptions, carriedLabel } from '../../features/player-controls/carry';
import { targetKey } from '../../features/player-controls/model';
import { characterEffectLabel } from '../../features/dialogue-effects/groups';
import { startOfText } from '../../features/dialogue-effects/model';
import ReferenceSizeNote from './ReferenceSizeNote';
import ItemOutcomeFields from '../ui/ItemOutcomeFields';
import { ResetPositionButton } from './ResetPositionButton';
import { DialogueTextField } from '../../features/dialogue-actions/DialogueTextField';
import {ClickFeedbackFields} from '../../features/pointer-feedback/PointerFeedbackEditor';
import {ParticleSource,ParticleCommandFields} from '../../features/particles/ParticleCommandFields';
import {modernParticles,particleCommandConfig} from '../../features/particles/model';
import { ArrivalFields } from '../../features/player-controls/ArrivalFields';
import { HotSpotFollowFields } from '../../features/player-controls/HotSpotFollowFields';
import PropertyExplorer from '../ui/PropertyExplorer';
import { commandGuide } from '../../utils/commandGuide';
import TimerLifecycleFields, { TimerScreensNote } from '../TimerLifecycleFields';
import WhileOpenSetting, { offersWhileOpen } from '../menu-editor/WhileOpenSetting';
import { resolveConfig as resolveParticleConfig } from '../live-preview/ParticleSystem';
import PlayerCharacterTargets from './PlayerCharacterTargets';
import PlayerExpressionFields, { PlayerPicksNote } from './PlayerExpressionFields';
import PoseSelectionHint from '../character-poses/PoseSelectionHint';
import EventArgumentsEditor from '../variables/EventArgumentsEditor';
import { eventVariableDefinitions } from '../../utils/eventExecution';
import { diceFields, diceLabel, diceRange } from '../../utils/dice';
import VariableWriteRulesEditor from '../variables/VariableWriteRulesEditor';
import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { VNProject } from '../../types/project';
import type { VNID } from '../../types';
import VideoTrimFields from '../ui/VideoTrimFields';
import AudioAdjustFields from '../ui/AudioAdjustFields';
import {
    VNCommand, CommandType, DialogueCommand, ShowButtonCommand, ShowItemCommand, ShowTextCommand, ShowImageCommand, ShowCharacterCommand, HideCharacterCommand, SetCharacterLayerCommand, REACTIVE_VISUAL_TYPES, REACTIVE_FX_TYPES,
    ShowPhoneTextCommand, ChoiceOption,
} from '../../features/scene/types';
import { VNUIAction, UIActionType } from '../../types/shared';
import type { PhonePortraitSource } from '../../features/ui/types';
import { FormField, Select, TextInput, TextArea, ColorInput, RangeInput } from '../ui/Form';
import HelpTip from '../ui/HelpTip';
import ChangeMusicFields from '../ui/ChangeMusicFields';
import MovementSpeedFields from '../ui/MovementSpeedFields';
import { NumberField, AnchorField } from '../ui/NumberField';
import { FontFamilySelect } from '../ui/FontFamilySelect';
import { LiveEffectsFields } from './LiveEffectsFields';
import { TrashIcon, XMarkIcon, PlusIcon, ChevronUpIcon, ChevronDownIcon } from '../icons';
import AssetSelector from '../ui/AssetSelector';
import CursorSelect from '../ui/CursorSelect';
import EffectStyleSwitch from './EffectStyleSwitch';
import { commandHasEnhancedStyle, isEnhanced, ENHANCED_OVERLAY_TYPES } from '../live-preview/fx/glFx';
import ActionEditor from '../menu-editor/ActionEditor';
import ActionCard from '../menu-editor/ActionCard';
import ConditionsEditor from '../ui/ConditionsEditor';
import { collectTimerIds, defaultActionForType } from '../../utils/actionMeta';
import { startingValue } from '../../utils/runtimeRules';
import SearchableSelect from '../ui/SearchableSelect';
import { GRADE_PRESETS } from '../live-preview/effects/colorGrade';
import UIActionsListEditor from '../ui/UIActionsListEditor';
import { CharacterEncounterCommand } from '../../features/character-actions/CharacterActionEditor';
import { animationChoices, animationChoiceId, expressionLabel, firstExpressionId } from '../../features/character/poseVersions';
import TimerSharedNote from '../ui/TimerSharedNote';
import TimerOnScreenFields from '../ui/TimerOnScreenFields';
import { OrientationFields, TransitionFields, PositionInputs, CharacterVisualEffectsEditor, VarFollowSelect } from './fields';
import { TextScrollFields } from './TextScrollFields';
import { canvasPointPick, useCanvasPointPick } from '../../utils/canvasPointPick';
import { computeCharacterFitScale } from '../../utils/characterFit';
import CollapsibleSection from '../ui/CollapsibleSection';
import SceneTransitionSelect from '../ui/SceneTransitionSelect';
import { InspectorGroupId, INSPECTOR_GROUPS, getCommandGroups, commandGroupLabel } from './inspectorGroups';
import { LayerControl, ParallaxDepthControl } from './LayerControl';
import { DEFAULT_POLY_POINTS, shapePickerPatch, shapePickerValue } from '../interactive-elements/HotSpotDrawTools';
import { requestTrace } from '../interactive-elements/hotspotTraceBus';
import SpotlightPlacementField from './SpotlightPlacementField';
import { pluginManager } from '../../features/plugins/PluginManagerService';
import { ChoiceLayoutSelect, ChoiceOptionAppearance } from './ChoiceAppearanceFields';
import { SetVariablePreview } from './SetVariablePreview';
import { resolveBoolLabels } from '../../features/variables/booleanLabels';
import { summarizeSetVariable } from '../../utils/variableLanguage';
import VariablePicker from '../variables/VariablePicker';
import ValueCalcEditor, { DEFAULT_CALC } from '../variables/ValueCalcEditor';
import TypingBlipFields from '../ui/TypingBlipFields';
import VariableTokenButton from '../variables/VariableTokenButton';
import { PHONE_GLYPHS } from '../../features/ui/phoneIcons';
import ConversationStudio from '../ConversationStudio';
import { DialogueEffectsEditor, textEffectsSummary } from '../../features/dialogue-effects/TextEffectEditor';
import { effectSampleCharacter } from '../../features/dialogue-effects/sample';
import { assetIds, assetValues } from '../../utils/assetFolders';
import { TIMER_DISPLAY_DEFAULTS } from '../../features/timers/timerDisplay';
import { ShapedLightFields } from './ShapedLightFields';
import { isShapedLight } from '../live-preview/ShapedLights';
import { SHAPED_LIGHT_DEFAULTS } from '../../features/lighting/characterLighting';
import { AchievementPicker } from '../../features/steam/AchievementPicker';

export type UpdateCommand = (updates: Partial<VNCommand>) => void;

const writeRunAsync = (cmd: any, checked: boolean): Partial<VNCommand> => {
    const newModifiers = { ...(cmd.modifiers || {}), runAsync: checked };
    if (!newModifiers.runAsync && !newModifiers.stackId) return { modifiers: undefined } as any;
    return { modifiers: newModifiers } as any;
};
export const writeRunAsyncForTest = writeRunAsync;
export const LetStoryContinueHelp: React.FC<{ t: any }> = ({ t }) => (
    <HelpTip topic={t('shared.letStoryContinue', 'Let the story continue')}>
        <p>{t('help.storyTiming.body', 'Normally the story waits for this command to finish before moving on. Turn this on to start the next command right away.')}</p>
        <p className="text-[var(--text-secondary)]">{t('help.storyTiming.example', 'Example: a character fades in while their dialogue types.')}</p>
        <p>{t('help.storyTiming.stack', 'To make several things happen at once, stack them: drag one command onto another in the scene’s list.')}</p>
    </HelpTip>
);

import {
    PLAYER_CHARACTER_OPTION, PLAYER_CHARACTER_LABEL, withPlayerCharacterOption, characterSelectValue,
} from '../../features/character/characterOptions';
export { PLAYER_CHARACTER_OPTION, PLAYER_CHARACTER_LABEL, withPlayerCharacterOption, characterSelectValue };

const VISUAL_LAYER_TYPES = new Set<CommandType>([
    CommandType.ShowImage, CommandType.ShowCharacter, CommandType.ShowText, CommandType.ShowButton, CommandType.ShowItem, CommandType.ShowHotSpot, CommandType.PlayMovie,
]);

function commandSiblingLayers(project: VNProject, cmdId: string): number[] {
    for (const s of Object.values(project.scenes)) {
        if (s.commands.some(c => c.id === cmdId)) {
            return s.commands.filter(c => c.id !== cmdId && VISUAL_LAYER_TYPES.has(c.type)).map(c => (c as any).layer ?? 0);
        }
    }
    return [];
}

const inParallelEvent = (project: VNProject, ctx?: GroupCtx) => !!ctx?.commonEventId && project.commonEvents?.[ctx.commonEventId]?.trigger === 'parallel';
const ParallelRuleNote: React.FC<{ text: string }> = ({ text }) => <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }} data-testid="parallel-rule-note">{text}</p>;

export interface GroupCtx {
    sceneId: string;
    commandIndex: number;
    commonEventId?: string;
}

const containerCommands = (project: VNProject, ctx?: GroupCtx): any[] => {
    if (!ctx) return [];
    if (ctx.commonEventId) return ((project as any).commonEvents?.[ctx.commonEventId]?.commands || []) as any[];
    return (project.scenes[ctx.sceneId]?.commands || []) as any[];
};

const showTargetGroups = (
    project: VNProject,
    ctx: GroupCtx | undefined,
    type: CommandType,
    describe: (cmd: any) => string,
    t: any,
): { label: string; opts: { id: string; label: string }[] }[] => {
    const groups: { label: string; opts: { id: string; label: string }[] }[] = [];
    const push = (label: string, cmds: any[]) => {
        const opts = cmds.filter(c => c.type === type).map(c => ({ id: c.id, label: describe(c) }));
        if (opts.length) groups.push({ label, opts });
    };

    if (ctx) {
        const here = containerCommands(project, ctx).filter((_c, i) => i < ctx.commandIndex);
        push(ctx.commonEventId ? t('overlay.hereEvent', 'Earlier in this event') : t('overlay.hereScene', 'Earlier in this scene'), here);
    }
    for (const sc of Object.values(project.scenes || {}) as any[]) {
        if (ctx && !ctx.commonEventId && sc.id === ctx.sceneId) continue;
        push(sc.name || t('overlay.unnamedScene', 'Scene'), sc.commands || []);
    }
    for (const ev of Object.values((project as any).commonEvents || {}) as any[]) {
        if (ctx && ev.id === ctx.commonEventId) continue;
        push(ev.name || t('overlay.unnamedEvent', 'Event'), ev.commands || []);
    }
    return groups;
};

const CanvasPickButton: React.FC<{ sceneId: string; commandIndex: number; field: string; label: string }> = ({ sceneId, commandIndex, field, label }) => {
    const active = useCanvasPointPick();
    const isArmed = !!active && active.sceneId === sceneId && active.commandIndex === commandIndex && active.field === field;
    return (
        <button
            type="button"
            onClick={() => canvasPointPick.begin({ sceneId, commandIndex, field, label })}
            className={`mt-1 w-full text-xs px-2 py-1 rounded border transition-colors ${isArmed ? 'bg-[var(--accent-lavender)]/30 border-[var(--accent-lavender)] text-[var(--text-primary)] animate-pulse' : 'bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] border-[var(--border-subtle)] text-[var(--text-secondary)]'}`}
        >
            {isArmed ? '◎ Click the canvas… (or click here to cancel)' : `🎯 ${label}`}
        </button>
    );
};

interface GroupProps {
    groupId: InspectorGroupId;
    command: VNCommand;
    updateCommand: UpdateCommand;
    ctx?: GroupCtx;
}

const LIVE_FADE_TYPES: ReadonlySet<CommandType> = new Set([
    CommandType.ShowText, CommandType.ShowImage, CommandType.ShowButton, CommandType.ShowItem, CommandType.ShowCharacter,
    CommandType.PlayMovie,
]);

export const CommandGroupFields: React.FC<GroupProps> = ({ groupId, command, updateCommand, ctx }) => {
    const { project } = useProject();
    const { t } = useTranslation('properties');

    if (groupId === 'conditions') {
        const c = command as any;
        const supportsLive = REACTIVE_VISUAL_TYPES.has(command.type) || REACTIVE_FX_TYPES.has(command.type) || command.type === CommandType.PlaySoundEffect
            || command.type === CommandType.PlayMovie;
        const movieNeedsOverlay = command.type === CommandType.PlayMovie && c.displayMode !== 'overlay';
        return <>
            <p className="text-xs text-[var(--text-secondary)] mb-2">
                {command.type === CommandType.BranchStart
                    ? t('footer.conditionsDescIf', 'Runs the If part when these are true. If not, an Otherwise part runs instead.')
                    : command.type === CommandType.BranchElseIf
                        ? t('footer.conditionsDescElseIf', 'Runs this part when these are true and nothing above matched.')
                        : t('footer.conditionsDesc')}
            </p>
            <ConditionsEditor conditions={c.conditions} project={project} onChange={(cs) => updateCommand({ conditions: cs } as any)} />
            {supportsLive && (
                <label className={movieNeedsOverlay ? 'flex items-start gap-2 mt-3 opacity-50 cursor-not-allowed' : 'flex items-start gap-2 mt-3 cursor-pointer'}>
                    <input type="checkbox" checked={!!c.liveConditions && !movieNeedsOverlay} disabled={movieNeedsOverlay} onChange={e => updateCommand({ liveConditions: e.target.checked } as any)} className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span className="text-xs text-[var(--text-secondary)]">
                        <span className="font-bold text-[var(--text-primary)]">{t('footer.liveConditions')}</span><br />
                        {command.type === CommandType.PlaySoundEffect
                            ? 'Re-check this sound’s conditions as variables change: loop while met (or play once each time they become true).'
                            : t('footer.liveConditionsDesc')}
                    </span>
                </label>
            )}
            {movieNeedsOverlay && (
                <p className="text-[10px] text-[var(--text-muted)] mt-1 pl-6">
                    {t('footer.movieLiveNeedsOverlay', 'Live conditions need Display Mode set to “Placed on stage”. A fullscreen movie just plays once.')}
                </p>
            )}
            {!!c.liveConditions && !movieNeedsOverlay && LIVE_FADE_TYPES.has(command.type) && (
                <div className="mt-2 pl-6 space-y-1">
                    <FormField label={t('footer.liveTransition', 'When the condition changes')}>
                        <Select value={c.liveTransition || 'instant'} onChange={e => updateCommand({ liveTransition: e.target.value === 'instant' ? undefined : e.target.value } as any)}>
                            <option value="instant">{t('footer.liveTransitionInstant', 'Appear / disappear instantly (default)')}</option>
                            <option value="fade">{t('footer.liveTransitionFade', 'Fade in and out')}</option>
                        </Select>
                    </FormField>
                    {c.liveTransition === 'fade' && (
                        <FormField label={t('footer.liveTransitionDuration', 'Fade time (seconds)')}>
                            <NumberField mode="required" value={c.liveTransitionDuration} default={0.3} min={0.05} step={0.1} onChange={n => { if (n === undefined) return; const v = n; if (!isNaN(v) && v > 0) updateCommand({ liveTransitionDuration: v } as any); }} />
                        </FormField>
                    )}
                    <LiveEffectsFields
                        effects={c.liveEffects}
                        onChange={fx => updateCommand({ liveEffects: fx } as any)}
                    />
                    {command.type === CommandType.PlayMovie && (
                        <>
                            <FormField label={t('footer.movieLiveReplayLabel', 'How the video plays')}>
                                <Select value={c.liveReplay || ''} onChange={e => updateCommand({ liveReplay: (e.target.value || undefined) } as any)}>
                                    <option value="">{t('footer.movieLiveRestart', 'Start over when it appears (usual)')}</option>
                                    <option value="pause">{t('footer.liveReplayPause', 'Pause, continue where it left off')}</option>
                                </Select>
                            </FormField>
                            <p className="text-[10px] text-[var(--text-muted)]">{t('footer.movieLiveHint', 'While hidden, the video is silent and stopped either way.')}</p>
                        </>
                    )}
                    {command.type === CommandType.ShowImage && (
                        <>
                            <FormField label={t('footer.liveReplayLabel2', 'How the picture plays (GIFs)')}>
                                <Select value={c.liveReplay || ''} onChange={e => updateCommand({ liveReplay: (e.target.value || undefined) } as any)}>
                                    <option value="">{t('footer.liveReplayContinue', 'Keep playing (usual)')}</option>
                                    <option value="restart">{t('footer.liveReplayRestart', 'Start over when it appears')}</option>
                                    <option value="pause">{t('footer.liveReplayPause', 'Pause, continue where it left off')}</option>
                                    <option value="once">{t('footer.liveReplayOnce', 'Play once each time it appears, then stop')}</option>
                                </Select>
                            </FormField>
                            <div className="text-[10px] text-[var(--text-muted)] flex items-start gap-1.5"><span>{t('footer.liveReplayShort', 'For animated pictures (GIFs).')}</span><HelpTip topic={t('footer.liveReplayTopic', 'Animated pictures')}><p>{t('footer.liveReplayHint', 'A video pauses and continues most smoothly. Big GIFs use more memory while paused, and some browsers can’t pause GIFs, so they start over instead.')}</p></HelpTip></div>
                        </>
                    )}
                </div>
            )}
        </>;
    }

    const layerCtl = (groupId === 'transform' && VISUAL_LAYER_TYPES.has(command.type) && !(command.type === CommandType.PlayMovie && command.displayMode !== 'overlay'))
        ? <>
            <LayerControl value={(command as any).layer} unsetMeans={0} siblings={commandSiblingLayers(project, command.id)} onChange={n => updateCommand({ layer: n } as any)} />
            {command.type !== CommandType.ShowHotSpot ? <ParallaxDepthControl value={(command as any).parallaxDepth} onChange={n => updateCommand({ parallaxDepth: n } as any)} /> : <p className="text-xs text-[var(--text-muted)]">{t('f06.hotspot.fixed', 'Hot spots stay in place so their clickable area doesn’t move. They don’t use parallax.')}</p>}
        </>
        : null;

    if (command.type === CommandType.Dialogue) {
        return <DialogueGroup groupId={groupId} cmd={command as DialogueCommand} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.ShowButton) {
        return <>{<ShowButtonGroup groupId={groupId} cmd={command as ShowButtonCommand} updateCommand={updateCommand} project={project} t={t} />}{layerCtl}</>;
    }
    if (command.type === CommandType.ShowItem) {
        return <>{<ShowItemGroup groupId={groupId} cmd={command as ShowItemCommand} updateCommand={updateCommand} project={project} t={t} />}{layerCtl}</>;
    }
    if (command.type === CommandType.ShowText) {
        return <>{<ShowTextGroup groupId={groupId} cmd={command as ShowTextCommand} updateCommand={updateCommand} t={t} />}{layerCtl}</>;
    }
    if (command.type === CommandType.ShowImage) {
        return <>{<ShowImageGroup groupId={groupId} cmd={command as ShowImageCommand} updateCommand={updateCommand} project={project} t={t} />}{layerCtl}
            {groupId === 'content' && inParallelEvent(project, ctx) && <ParallelRuleNote text={t('parallel.imageNote', 'In a Parallel event, a picture that’s already showing stays as it is.')} />}</>;
    }
    if (command.type === CommandType.ShowCharacter) {
        return <>{<ShowCharacterGroup groupId={groupId} cmd={command as ShowCharacterCommand} updateCommand={updateCommand} project={project} t={t} />}{layerCtl}</>;
    }
    if (command.type === CommandType.SetCharacterLayer) {
        return <SetCharacterLayerGroup groupId={groupId} cmd={command as SetCharacterLayerCommand} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.PickUp || command.type === CommandType.PutDown) {
        return <CarryGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.ChangeMovementSpeed) {
        return groupId === 'content' ? <MovementSpeedFields value={command as any} onChange={patch => updateCommand(patch as any)} project={project} /> : null;
    }
    if (command.type === CommandType.ChangeAnimationSpeed) {
        return groupId === 'content' ? <MovementSpeedFields kind="animation" value={command as any} onChange={patch => updateCommand(patch as any)} project={project} /> : null;
    }
    if (command.type === CommandType.CharacterMovement) {
        return <CharacterMovementGroup groupId={groupId} cmd={command as import('../../features/scene/types').CharacterMovementCommand} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.PlayCharacterAnimation) {
        return <><PlayCharacterAnimationGroup groupId={groupId} cmd={command as import('../../features/scene/types').PlayCharacterAnimationCommand} updateCommand={updateCommand} project={project} t={t} />
            {groupId === 'content' && inParallelEvent(project, ctx) && <ParallelRuleNote text={t('parallel.animationNote', 'In a Parallel event, an animation that’s already playing keeps going.')} />}</>;
    }
    if (command.type === CommandType.SetCharacterPose) {
        return <SetCharacterPoseGroup groupId={groupId} cmd={command as import('../../features/scene/types').SetCharacterPoseCommand} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.HideCharacter) {
        const c = command as HideCharacterCommand;
        if (groupId === 'content') {
            const characterOptions = withPlayerCharacterOption(Object.values(project.characters).map((ch: any) => ({ value: ch.id, label: characterEffectLabel(ch) })));
            return <FormField label={t('shared.character')}>
                <SearchableSelect options={characterOptions} value={characterSelectValue(c)} onChange={value => value === PLAYER_CHARACTER_OPTION
                    ? updateCommand({ characterSource: 'player' } as any)
                    : updateCommand({ characterSource: 'fixed', characterId: value } as any)}
                    placeholder={Object.keys(project.characters).length === 0 ? t('shared.noCharacters') : t('shared.selectCharacter')} />
            </FormField>;
        }
        if (groupId === 'animation') return <>
            <TransitionFields transition={c.transition} duration={c.duration} onUpdate={updateCommand as any} />
            {c.transition === 'slide' && <p className="text-sm">{t('f06.hide.start', 'Leaves from where the character is now. Choose where they end up below.')}</p>}
            {c.transition === 'slide' && <PositionInputs label={t('shared.endPosition')} position={c.endPosition as any} automatic={{ label: t('f06.position.toSide', 'Off to the side (automatic)'), onPick: () => updateCommand({ endPosition: undefined } as any) }} onChange={pos => updateCommand({ endPosition: pos } as any)} />}
        </>;
        return null;
    }
    if (command.type === CommandType.StopMovie) {
        if (groupId === 'content') return <p className="text-xs text-[var(--text-secondary)]">{t('movie.stopMovieDesc')}</p>;
        return null;
    }
    if (command.type === CommandType.PlayMovie) {
        return <PlayMovieGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.ShowHotSpot) {
        return <>{<ShowHotSpotGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />}{layerCtl}</>;
    }
    if (command.type === CommandType.ShowPhoneText) {
        return <ShowPhoneTextGroup groupId={groupId} cmd={command as ShowPhoneTextCommand} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.PhoneIncomingText) {
        return <PhoneIncomingTextGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.PhoneIncomingCall) {
        return <PhoneIncomingCallGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.StartPhoneCall) {
        return <StartPhoneCallGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (ITEM_COMMAND_TYPES.has(command.type)) {
        return <ItemCommandGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.PhoneGroupEvent) {
        return <PhoneGroupEventGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.PhoneNotify) {
        if (groupId !== 'content') return null;
        const c = command as any;
        return <>
            <FormField label={t('phoneCmd.notifTitle', 'Title (optional)')}>
                <TextInput value={c.title || ''} placeholder={t('phoneCmd.notifTitlePh', 'e.g. Quest updated')} onChange={e => updateCommand({ title: e.target.value || undefined } as any)} />
            </FormField>
            <FormField label={t('phoneCmd.notifText', 'Text')}>
                <TextArea value={c.text || ''} onChange={e => updateCommand({ text: e.target.value } as any)} />
            </FormField>
            <CollapsibleSection title={t('phoneCmd.notifStyle', 'Icon, sound & presentation')}
                summary={`${c.presentation === 'silent' ? t('phoneCmd.notifSilentSum', 'silent') : t('phoneCmd.sumBanner', 'banner + ding')}${c.icon || c.iconImage ? ` · ${t('phoneCmd.sumIcon', 'icon')}` : ''}`}>
                <FormField label={t('phoneCmd.notifIcon', 'Icon')}>
                    <Select value={c.icon || ''} onChange={e => updateCommand({ icon: e.target.value || undefined } as any)}>
                        <option value="">{t('hc.default', '🔔 default')}</option>
                        {Object.keys(PHONE_GLYPHS).map(k => <option key={k} value={k}>{PHONE_GLYPHS[k]} {k}</option>)}
                    </Select>
                </FormField>
                <AssetSelector label={t('phoneCmd.notifIconImage', 'Custom icon image (optional)')} assetType="images" value={c.iconImage?.id || null} onChange={id => updateCommand({ iconImage: id ? { type: 'image', id } : null } as any)} />
                <FormField label={t('phoneCmd.notifHow', 'How it shows')}>
                    <Select value={c.presentation || 'notify'} onChange={e => updateCommand({ presentation: e.target.value } as any)}>
                        <option value="notify">{t('phoneCmd.notifBanner', 'Banner + ding (keep playing)')}</option>
                        <option value="silent">{t('phoneCmd.notifSilent', 'Silent (badge + list only)')}</option>
                    </Select>
                </FormField>
                <FormField label={t('phoneCmd.ding', 'Notification sound')}>
                    <AssetSelector label="" assetType="audio" value={c.soundId || null} onChange={id => updateCommand({ soundId: id } as any)} />
                </FormField>
                <label className="flex items-center gap-1 mt-1">
                    <input type="checkbox" checked={c.showBadge !== false} onChange={e => updateCommand({ showBadge: e.target.checked } as any)} className="w-4 h-4" />
                    <span className="text-xs text-[var(--text-secondary)]">{t('phoneCmd.showBadge', 'Show a notification badge')}</span>
                </label>
            </CollapsibleSection>
            <div className="mt-1.5">
                <UIActionsListEditor actions={c.tapActions || []} project={project} onChange={acts => updateCommand({ tapActions: acts } as any)} label={t('phoneCmd.notifTapActions', 'When tapped (default: opens the phone)')} />
            </div>
        </>;
    }
    if (command.type === CommandType.ShowMap) {
        if (groupId !== 'content') return null;
        const c = command as any;
        const maps = Object.values(project.maps || {}) as any[];
        return <>
            <FormField label={t('map.whichMap', 'Map')}>
                <Select value={c.mapId || ''} onChange={e => updateCommand({ mapId: e.target.value } as any)}>
                    {maps.length === 0 && <option value="">{t('map.noMaps', 'No maps yet — create one in Systems → Maps')}</option>}
                    {!c.mapId && maps.length > 0 && <option value="">{t('map.selectMap', 'Select a map…')}</option>}
                    {maps.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </Select>
            </FormField>
            <label className="flex items-center gap-1 mt-1">
                <input type="checkbox" checked={!!c.allowCancel} onChange={e => updateCommand({ allowCancel: e.target.checked || undefined } as any)} className="w-4 h-4" />
                <span className="text-xs text-[var(--text-secondary)]">{t('map.allowCancel', 'Player can close without traveling (✕)')}</span>
            </label>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('map.cmdHint', 'Shows the map and pauses the story until the player picks an open location. Design maps in Systems → Maps.')}</p>
        </>;
    }
    if (command.type === CommandType.ShowMiniGame) {
        if (groupId !== 'content') return null;
        const c = command as any;
        const games = Object.values(project.miniGames || {}) as any[];
        return <>
            <FormField label={t('miniGame.whichGame', 'Mini game')}>
                <Select value={c.gameId || ''} onChange={e => updateCommand({ gameId: e.target.value } as any)}>
                    {games.length === 0 && <option value="">{t('miniGame.noGames', 'No mini games yet — create one in the Mini Games tab')}</option>}
                    {!c.gameId && games.length > 0 && <option value="">{t('miniGame.selectGame', 'Select a mini game…')}</option>}
                    {games.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </Select>
            </FormField>
            <div className="text-[11px] text-[var(--text-muted)] mt-1 flex items-start gap-1.5"><span>{t('miniGame.cmdShort', 'Shows the mini game and pauses the story until the player wins, skips or fails.')}</span><HelpTip topic={t('commands:names.ShowMiniGame', 'Show Mini Game')}><p>{t('miniGame.cmdHint', 'Each ending runs its own actions. Progress inside a mini game isn’t saved — loading a save made mid-game starts the game again. Make mini games in the Mini Games tab.')}</p></HelpTip></div>
        </>;
    }
    if (command.type === CommandType.ShowPhone || command.type === CommandType.HidePhone || command.type === CommandType.HidePhoneText) {
        if (groupId !== 'content') return null;
        const msg = command.type === CommandType.ShowPhone ? t('phoneCmd.showHint', 'Opens the phone overlay.')
            : command.type === CommandType.HidePhone ? t('phoneCmd.hideHint', 'Closes the phone overlay.')
            : t('phoneCmd.hideTextHint', 'Clears the chat conversation (the phone can stay open).');
        return <>
            <p className="text-xs text-[var(--text-muted)]">{msg}</p>
            {command.type === CommandType.HidePhone && <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('phoneCmd.hideDuringCall', 'During a call, the call goes on unseen until the phone is shown again.')}</p>}
        </>;
    }
    if (command.type === CommandType.CreditRoll) {
        return <CreditRollGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.SpawnParticles) {
        return <SpawnParticlesGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.TweenElement) {
        return <TweenElementGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} ctx={ctx} />;
    }
    if (command.type === CommandType.MoveCharacter) {
        return <MoveCharacterGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} ctx={ctx} />;
    }
    if (command.type === CommandType.StartTimer || command.type === CommandType.StopTimer) {
        return <TimerGroup groupId={groupId} command={command as any} updateCommand={updateCommand} project={project} t={t} ctx={ctx} />;
    }
    if (command.type === CommandType.SetTimeOfDay) {
        return <SetTimeOfDayGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} t={t} />;
    }
    if (command.type === CommandType.UnlockAchievement) {
        if (groupId !== 'content') return null;
        return <FormField label={t('achievement.pick', 'Achievement')}><AchievementPicker project={project} value={(command as any).achievementId} onChange={id => updateCommand({ achievementId: id } as any)} /></FormField>;
    }
    if (command.type === CommandType.HideText || command.type === CommandType.HideImage || command.type === CommandType.HideButton
        || command.type === CommandType.HideHotSpot) {
        return <HideTargetGroup groupId={groupId} command={command} updateCommand={updateCommand} project={project} t={t} ctx={ctx} />;
    }
    if (command.type === CommandType.BranchStart || command.type === CommandType.BranchEnd || command.type === CommandType.Group
        || command.type === CommandType.BranchElseIf || command.type === CommandType.BranchElse
        || command.type === CommandType.RunScript || command.type === CommandType.StopParticles || command.type === CommandType.CallCommonEvent) {
        return <NicheCommandGroup groupId={groupId} command={command} updateCommand={updateCommand} project={project} t={t} ctx={ctx} />;
    }
    if (command.type === CommandType.SetBackground) {
        return <SetBackgroundGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.ChangeMusic) {
        return groupId === 'audio' ? <ChangeMusicFields value={command as any} onChange={patch => updateCommand(patch as any)} project={project} where={ctx ? (ctx.commonEventId ? { commonEventId: ctx.commonEventId } : { sceneId: ctx.sceneId }) : undefined} /> : null;
    }
    if (command.type === CommandType.PlayMusic || command.type === CommandType.StopMusic
        || command.type === CommandType.PlaySoundEffect || command.type === CommandType.StopSoundEffect) {
        return <AudioCmdGroup groupId={groupId} command={command} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.SetVariable) {
        return <SetVariableGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.Choice) {
        return <ChoiceGroup groupId={groupId} cmd={command as any} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.ShakeScreen || command.type === CommandType.TintScreen || command.type === CommandType.ColorGrade || command.type === CommandType.PanZoomScreen
        || command.type === CommandType.ResetScreenEffects || command.type === CommandType.FlashScreen || command.type === CommandType.Lightning
        || command.type === CommandType.Flashlight || command.type === CommandType.RemoveFlashlight || command.type === CommandType.Spotlight || command.type === CommandType.Fireworks || command.type === CommandType.SetScreenOverlayEffect
        || command.type === CommandType.PlaceLights || command.type === CommandType.ClearLights
        || command.type === CommandType.AutoSave || command.type === CommandType.ShowScreen || command.type === CommandType.HideScreen || command.type === CommandType.Label || command.type === CommandType.JumpToLabel) {
        return <ScreenMiscGroup groupId={groupId} command={command} updateCommand={updateCommand} project={project} t={t} />;
    }
    if (command.type === CommandType.Jump) {
        if (groupId !== 'content') return null;
        const c = command as any;
        return <>
            <FormField label={t('jump.targetScene')}>
                <Select value={c.targetSceneId} onChange={e => updateCommand({ targetSceneId: e.target.value } as any)}>
                    {Object.values(project.scenes).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
            </FormField>
            {!project.scenes[c.targetSceneId] && <p className="text-red-500 text-xs">{t('hc.warningTargetSceneNotFound', 'Warning: Target scene not found.')}</p>}
            <FormField label={t('jump.transition', 'Scene transition')}>
                <SceneTransitionSelect value={c.transition} customTransitions={project.customTransitions} onChange={v => updateCommand({ transition: v } as any)} />
            </FormField>
            <p className="text-[10px] text-[var(--text-muted)]">{t('jump.transitionHint', "Just for this jump — overrides the scene's exit transition from Scene Settings.")}</p>
            {c.transition !== 'instant' && !(c.transition || '').startsWith('custom:') && (
                <FormField label={t('jump.fadeColor', 'Fade color')}>
                    <ColorInput value={c.transitionColor || '#000000'} onChange={val => updateCommand({ transitionColor: (!val || val.toLowerCase() === '#000000') ? undefined : val } as any)} />
                    <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('jump.fadeColorHint', 'Just for this jump: the screen fades through this color (and back in from it, unless it’s black).')}</p>
                </FormField>
            )}
        </>;
    }
    if (command.type === CommandType.Wait) {
        if (groupId !== 'content') return null;
        const c = command as any;
        const waitItems = Object.values(project.items || {}) as any[];
        const seedItems = () => (c.targetItemIds && c.targetItemIds.length > 0) ? c.targetItemIds : (waitItems[0] ? [waitItems[0].id] : []);
        const waitMode = c.waitForCondition ? 'condition' : c.waitForItems ? 'items' : c.waitIndefinitelyForInput ? 'click' : c.waitForInput ? 'timeOrClick' : 'timed';
        return <>
            <FormField label={t('wait.waitUntil', 'Wait until…')}>
                <Select value={waitMode} onChange={e => updateCommand(WAIT_MODE_PATCH[e.target.value as keyof typeof WAIT_MODE_PATCH](seedItems) as any)}>
                    <option value="timed">{t('wait.optTimed', 'A set time passes')}</option>
                    <option value="timeOrClick">{t('wait.optTimeOrClick', 'A set time passes, or the player clicks')}</option>
                    <option value="click">{t('wait.optClick', 'The player clicks')}</option>
                    <option value="items">{t('wait.optItems', 'Items are collected')}</option>
                    <option value="condition">{t('wait.optCondition', 'A condition is true (checked live)')}</option>
                </Select>
            </FormField>
            {(waitMode === 'timed' || waitMode === 'timeOrClick') && <FormField label={t('shared.durationSec')}><NumberField mode="required" value={c.duration} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ duration: n } as any); }} /></FormField>}
            {c.waitForCondition && (
                <div className="pl-2 border-l-2 border-[var(--accent-lavender)]/40 space-y-2">
                    <p className="text-[10px] text-[var(--text-muted)]">{t('wait.conditionHint', 'Advances as soon as these are met (checked continuously).')}</p>
                    {(!c.waitConditions || c.waitConditions.length === 0) && (
                        <p className="text-[10px] text-amber-400">
                            {t('wait.conditionEmptyWarning', 'Add at least one condition — with none set, this Wait is skipped instantly.')}
                        </p>
                    )}
                    <ConditionsEditor conditions={c.waitConditions || []} project={project} onChange={(cs) => updateCommand({ waitConditions: cs } as any)} />
                </div>
            )}
            {c.waitForItems && (
                <div className="pl-2 border-l-2 border-[var(--accent-lavender)]/40 space-y-2">
                    <FormField label={t('wait.itemsRequire')}>
                        <Select value={c.itemsMode === 'any' ? 'any' : 'all'} onChange={e => updateCommand({ itemsMode: e.target.value } as any)}>
                            <option value="all">{t('wait.requireAll')}</option>
                            <option value="any">{t('wait.requireAny')}</option>
                        </Select>
                    </FormField>
                    <div className="space-y-1">
                        {(c.targetItemIds || []).map((id: string, idx: number) => (
                            <div key={idx} className="flex items-center gap-1">
                                <input type="number" min="1" step="1" title={t('wait.quantity', 'Required amount')} value={(c.targetItemCounts?.[id]) ?? 1}
                                    onChange={e => { const n = Math.max(1, parseInt(e.target.value, 10) || 1); updateCommand({ targetItemCounts: { ...(c.targetItemCounts || {}), [id]: n } } as any); }}
                                    className="w-14 bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded px-1 py-1 text-xs text-[var(--text-primary)]" />
                                <span className="text-xs text-[var(--text-muted)]">×</span>
                                <Select value={id} onChange={e => { const next = [...(c.targetItemIds || [])]; next[idx] = e.target.value; updateCommand({ targetItemIds: next } as any); }}>
                                    {waitItems.length === 0 && <option value="">{t('wait.noItems')}</option>}
                                    {waitItems.map(it => <option key={it.id} value={it.id}>{it.name}</option>)}
                                </Select>
                                <button onClick={() => updateCommand({ targetItemIds: (c.targetItemIds || []).filter((_: string, i: number) => i !== idx) } as any)} className="px-2 py-1 text-xs text-red-400 hover:text-red-300 rounded hover:bg-[var(--bg-tertiary)]" title={t('wait.removeItem')}>✕</button>
                            </div>
                        ))}
                        <button onClick={() => updateCommand({ targetItemIds: [...(c.targetItemIds || []), waitItems[0]?.id || ''] } as any)} className="w-full p-1.5 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] rounded transition-colors text-xs">{t('wait.addItem')}</button>
                    </div>
                </div>
            )}
        </>;
    }
    if (command.type === CommandType.TextInput) {
        if (groupId !== 'content') return null;
        const c = command as any;
        return <>
            <FormField label={t('vars.variable')}>
                <Select value={c.variableId} onChange={e => updateCommand({ variableId: e.target.value } as any)}>
                    <option value="">{Object.keys(project.variables).length === 0 ? t('vars.noVariables') : t('vars.selectVariable', 'Select a variable…')}</option>
                    {Object.values(project.variables).filter((v: any) => v.type === 'string' || v.id === c.variableId).map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </Select>
            </FormField>
            <FormField label={t('textInput.prompt')}><TextInput value={c.prompt} onChange={e => updateCommand({ prompt: e.target.value } as any)} placeholder={t('textInput.promptPlaceholder')} /></FormField>
            <FormField label={t('textInput.defaultValue', 'Default answer')}>
                <TextInput value={c.defaultValue || ''} onChange={e => updateCommand({ defaultValue: e.target.value || undefined } as any)} />
                {c.defaultValue?.trim()
                    ? <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('textInput.defaultValueHint', 'The box starts with this. Players can keep it or type their own, but can’t leave it empty.')}</p>
                    : <p className="text-[10px] text-amber-400 mt-0.5">{t('textInput.defaultValueMissing', 'Add a default answer so players can just press Submit.')}</p>}
            </FormField>
            <FormField label={t('textInput.placeholder')}><TextInput value={c.placeholder || ''} onChange={e => updateCommand({ placeholder: e.target.value } as any)} placeholder={t('textInput.placeholderPlaceholder')} /></FormField>
            <FormField label={t('textInput.maxLength')}><NumberField mode="required" value={c.maxLength} default={50} min={1} max={1000} onChange={n => { if (n === undefined) return; updateCommand({ maxLength: n } as any); }} /></FormField>
        </>;
    }
    return null;
};

export const CommandGroupAccordion: React.FC<{
    command: VNCommand;
    updateCommand: UpdateCommand;
    ctx?: GroupCtx;
    branchIf?: boolean;
}> = ({ command, updateCommand, ctx, branchIf }) => {
    const { project } = useProject();
    const { t } = useTranslation('ui');
    const groups = getCommandGroups(command, { branchIf });
    if (groups.length === 0) return null;
    return (
        <PropertyExplorer><div className="space-y-2">
            <details className="text-sm"><summary>{t('f10.commandHelp', 'What does this command do?')}</summary><p>{commandGuide(command.type,t).description}</p><p>{commandGuide(command.type,t).example}</p></details>
            {groups.map((g, i) => (
                <CollapsibleSection
                    key={g}
                    title={(() => { const lbl = commandGroupLabel(command.type, g); return t(lbl.i18nKey, lbl.fallback); })()}
                    glyph={INSPECTOR_GROUPS[g].glyph}
                    summary={summarizeGroup(g, command, project)}
                    defaultOpen={i === 0}
                >
                    {commandHasEnhancedStyle(command) && g === (groups.includes('appearance') ? 'appearance' : groups[0]) && (
                        <EffectStyleSwitch
                            value={isEnhanced((command as any).effectStyle) ? 'enhanced' : 'classic'}
                            onChange={style => updateCommand({ effectStyle: style === 'enhanced' ? 'enhanced' : undefined } as any)}
                        />
                    )}
                    <CommandGroupFields groupId={g} command={command} updateCommand={updateCommand} ctx={ctx} />
                    {g === 'transform' && <ResetPositionButton command={command} updateCommand={updateCommand as any} />}
                </CollapsibleSection>
            ))}
        </div></PropertyExplorer>
    );
};

const DialogueGroup: React.FC<{ groupId: InspectorGroupId; cmd: DialogueCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    if (groupId === 'content') {
    const characterOptions = [
            { value: '', label: t('shared.narrator') },
            { value: PLAYER_CHARACTER_OPTION, label: PLAYER_CHARACTER_LABEL },
            ...Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })),
        ];
        const audioOptions = [
            { value: '', label: t('f06.dialogue.inheritVoice', 'Use speaker’s default voice') },
            { value: '__silent__', label: t('f06.dialogue.silentVoice', 'No voice for this line') },
            ...assetValues(project.audio).map((a: any) => ({ value: a.id, label: a.name })),
        ];
        const themeOptions = [
            { value: '', label: 'Speaker default' },
            ...Object.values(project.textboxThemes || {}).map((th: any) => ({ value: th.id, label: th.name })),
        ];
        return <>
            <FormField label={t('shared.character')}>
                <SearchableSelect options={characterOptions} value={characterSelectValue(cmd)} onChange={(v) => v === PLAYER_CHARACTER_OPTION
                    ? updateCommand({ characterSource: 'player' } as any)
                    : updateCommand({ characterSource: 'fixed', characterId: v || null } as any)} placeholder={t('shared.selectCharacter')} />
            </FormField>
            {cmd.characterSource === 'player' && <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('hc.speaksAsThePlayerCreated', "Speaks as the player-created character; the name box shows the player's chosen name.")}</p>}
            <DialogueTextField value={cmd.text} onChange={text=>updateCommand({text} as any)} effects={{project,source:cmd,onChange:patch=>updateCommand(patch as any)}} splitLines={cmd.id}/>
            <label className="flex items-center gap-1.5 mb-1">
                <input type="checkbox" checked={!!(cmd as any).append} onChange={e => updateCommand({ append: e.target.checked || undefined, ...(e.target.checked ? {} : { appendPause: undefined }) } as any)} className="w-4 h-4" />
                <span className="text-xs text-[var(--text-secondary)]">{t('dialogue.appendPrev', 'Add to the previous line (same text box)')}</span>
            </label>
            {(cmd as any).append && <>
                <FormField label={t('dialogue.appendPause', 'Pause before this part (seconds)')}>
                    <NumberField mode="optional" min={0} step={0.1} value={(cmd as any).appendPause} placeholderText="0.4"
                        onChange={n => updateCommand({ appendPause: n !== undefined && n >= 0 ? n : undefined } as any)} />
                </FormField>
                <p className="text-[10px] text-[var(--text-muted)] -mt-1 mb-2">{t('dialogue.appendHint', 'Types out after the pause, continuing the last line — great for comic timing. A space is added between them if needed.')}</p>
            </>}
            {project.ui?.dialoguePunctuationPacing?.enabled && (
                <label className="flex items-center gap-1.5 mb-1">
                    <input type="checkbox" checked={!!(cmd as any).noPunctuationPauses} onChange={e => updateCommand({ noPunctuationPauses: e.target.checked || undefined } as any)} className="w-4 h-4" />
                    <span className="text-xs text-[var(--text-secondary)]">{t('dialogue.noPunctuationPauses', 'No automatic punctuation pauses on this line')}</span>
                </label>
            )}
            <label className="flex items-center gap-1.5 mb-1" title={t('dialogue.thoughtHint', 'Shows this line in a thought bubble: round, with little circles toward the speaker.')}>
                <input type="checkbox" checked={!!(cmd as any).thought} onChange={e => updateCommand({ thought: e.target.checked || undefined } as any)} className="w-4 h-4" />
                <span className="text-xs text-[var(--text-secondary)]">{t('dialogue.thought', 'This is a thought (thought bubble)')}</span>
            </label>
            <label className="flex items-center gap-1.5 mb-1" title={t('dialogue.keepOnScreenHint', 'Its box stays up while the next lines play, so several boxes show at once. Kept boxes go away after a line that isn’t kept, when this character speaks again, or when the scene changes.')}>
                <input type="checkbox" checked={!!(cmd as any).keepOnScreen} onChange={e => updateCommand({ keepOnScreen: e.target.checked || undefined } as any)} className="w-4 h-4" />
                <span className="text-xs text-[var(--text-secondary)]">{t('dialogue.keepOnScreen', 'Keep this box on screen while others talk')}</span>
            </label>
            <FormField label={t('dialogue.textboxTheme')}>
                {Object.keys(project.textboxThemes || {}).length > 0 ? (
                    <SearchableSelect options={themeOptions} value={cmd.textboxThemeId || ''} onChange={(v) => updateCommand({ textboxThemeId: v || null } as any)} placeholder={t('dialogue.speakerDefault')} />
                ) : (
                    <p className="text-[10px] text-[var(--text-muted)]">{t('dialogue.noTextboxThemes')}</p>
                )}
            </FormField>
            <FormField label={t('dialogue.voiceClip')}>
                <SearchableSelect options={audioOptions} value={cmd.voiceDisabled ? '__silent__' : cmd.voiceAudioId || ''} onChange={(v) => updateCommand(v === '__silent__' ? { voiceDisabled: true } : { voiceDisabled: undefined, voiceAudioId: v || null } as any)} placeholder={t('dialogue.selectVoiceClip')} />
            </FormField>
            <FormField label={t('dialogue.keepOpen')}>
                <input type="checkbox" checked={cmd.keepOpenDuringChoices ?? false} onChange={e => updateCommand({ keepOpenDuringChoices: e.target.checked } as any)} className="cursor-pointer" />
            </FormField>
            <FormField label={t('dialogue.textSpeed', 'Text speed override')}>
                <NumberField mode="optional" min={0} max={100} value={cmd.textSpeed} placeholderText={t('dialogue.textSpeedGlobal', 'Global default')}
                    onChange={n => updateCommand({ textSpeed: n !== undefined && n > 0 ? Math.min(Math.round(n), 100) : undefined } as any)} />
            </FormField>
            <FormField label={t('dialogue.timeLimit', 'Time limit (seconds)')}>
                <NumberField mode="optional" min={0} step={0.5} value={(cmd as any).timeLimit} placeholderText={t('dialogue.timeLimitNone', 'No limit')}
                    onChange={n => updateCommand({ timeLimit: n !== undefined && n > 0 ? n : undefined } as any)} />
                <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('dialogue.timeLimitHint', 'Countdown starts once the text finishes typing; when time runs out the story moves on automatically.')}</p>
            </FormField>
            {((cmd as any).timeLimit ?? 0) > 0 && <>
                <label className="flex items-center gap-1.5 -mt-2 mb-2">
                    <input type="checkbox" checked={!(cmd as any).timeLimitLocked} onChange={e => updateCommand({ timeLimitLocked: e.target.checked ? undefined : true } as any)} className="w-4 h-4" />
                    <span className="text-xs text-[var(--text-secondary)]">{t('dialogue.timeLimitClickAhead', 'Players can still click ahead')}</span>
                </label>
                {(cmd as any).timeLimitLocked && <p className="text-[10px] text-amber-400/90 -mt-1 mb-2">{t('dialogue.timeLimitLockedHint', 'Clicking only shows the full text; the line moves on only when time runs out. A short limit can cut off a long voice line.')}</p>}
                <label className="flex items-center gap-1.5 mb-2">
                    <input type="checkbox" checked={!!(cmd as any).showTimer} onChange={e => updateCommand({ showTimer: e.target.checked || undefined } as any)} className="w-4 h-4" />
                    <span className="text-xs text-[var(--text-secondary)]">{t('dialogue.timeLimitShowBar', 'Show countdown bar')}</span>
                </label>
            </>}
        </>;
    }
    if (groupId === 'effects') {
        return <>
            <DialogueEffectsEditor command={cmd} project={project} onChange={updateCommand} />
            <FormField label={t('dialogue.typingSound', 'Typing sound (letter blips)')}>
                <Select
                    value={(cmd as any).typingBlip === 'silent' ? 'silent' : (cmd as any).typingBlip ? 'custom' : 'default'}
                    onChange={e => {
                        const v = e.target.value;
                        if (v === 'default') updateCommand({ typingBlip: undefined } as any);
                        else if (v === 'silent') updateCommand({ typingBlip: 'silent' } as any);
                        else updateCommand({ typingBlip: (cmd as any).typingBlip && (cmd as any).typingBlip !== 'silent' ? (cmd as any).typingBlip : { audioId: null } } as any);
                    }}
                >
                    <option value="default">{t('dialogue.typingSoundDefault', "The speaker's own typing sound")}</option>
                    <option value="silent">{t('dialogue.typingSoundSilent', 'Silent for this line')}</option>
                    <option value="custom">{t('dialogue.typingSoundCustom', 'Custom for this line')}</option>
                </Select>
            </FormField>
            {(cmd as any).typingBlip && (cmd as any).typingBlip !== 'silent' && (
                <TypingBlipFields value={(cmd as any).typingBlip} onChange={blip => updateCommand({ typingBlip: blip } as any)} project={project} />
            )}
        </>;
    }
    return null;
};

const ShowButtonGroup: React.FC<{ groupId: InspectorGroupId; cmd: ShowButtonCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    switch (groupId) {
        case 'content':
            return <FormField label={t('button.buttonText')}><TextInput value={cmd.text} onChange={e => updateCommand({ text: e.target.value } as any)} /></FormField>;
        case 'transform':
            return <>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('shared.xPosition')}><NumberField mode="required" value={cmd.x} onChange={n => { if (n === undefined) return; updateCommand({ x: n } as any); }} /></FormField>
                    <FormField label={t('shared.yPosition')}><NumberField mode="required" value={cmd.y} onChange={n => { if (n === undefined) return; updateCommand({ y: n } as any); }} /></FormField>
                </div>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('shared.widthPercent')}><NumberField mode="required" value={cmd.width} onChange={n => { if (n === undefined) return; updateCommand({ width: n } as any); }} /></FormField>
                    <FormField label={t('shared.heightPercent')}><NumberField mode="required" value={cmd.height} onChange={n => { if (n === undefined) return; updateCommand({ height: n } as any); }} /></FormField>
                </div>
                <AnchorField label={t('button.pinPoint', 'Which point sits at X / Y')} anchorX={cmd.anchorX} anchorY={cmd.anchorY} defaultX={0.5} defaultY={0.5}
                    onChange={p => updateCommand(p as any)} />
                <OrientationFields rotation={cmd.rotation} flipX={cmd.flipX} flipY={cmd.flipY} onChange={p => updateCommand(p as any)} />
            </>;
        case 'appearance':
            return <>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('button.background')}><ColorInput value={cmd.backgroundColor || '#6366f1'} onChange={val => updateCommand({ backgroundColor: val } as any)} /></FormField>
                    <FormField label={t('button.textColor')}><ColorInput value={cmd.textColor || '#ffffff'} onChange={val => updateCommand({ textColor: val } as any)} /></FormField>
                </div>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('text.fontSize')}><NumberField mode="required" value={cmd.fontSize} onChange={n => { if (n === undefined) return; updateCommand({ fontSize: n } as any); }} /></FormField>
                    <FormField label={t('button.fontWeight')}>
                        <Select value={cmd.fontWeight} onChange={e => updateCommand({ fontWeight: e.target.value as 'normal' | 'bold' } as any)}>
                            <option value="normal">{t('text.normal')}</option>
                            <option value="bold">{t('text.bold')}</option>
                        </Select>
                    </FormField>
                </div>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('button.textAlign')}>
                        <Select value={cmd.textAlign || 'center'} onChange={e => updateCommand({ textAlign: e.target.value as 'left' | 'center' | 'right' } as any)}>
                            <option value="left">{t('button.alignLeft')}</option>
                            <option value="center">{t('button.alignCenter')}</option>
                            <option value="right">{t('button.alignRight')}</option>
                        </Select>
                    </FormField>
                    <FormField label={t('button.textPadding')}><NumberField mode="required" value={cmd.paddingX} default={0} min={0} max={50} onChange={n => { if (n === undefined) return; updateCommand({ paddingX: Math.max(0, n) } as any); }} /></FormField>
                </div>
                <FormField label={t('button.borderRadius')}><NumberField mode="required" value={cmd.borderRadius} onChange={n => { if (n === undefined) return; updateCommand({ borderRadius: n } as any); }} /></FormField>
                <FormField label={t('movie.opacity', { value: Math.round((cmd.opacity ?? 1) * 100) })}>
                    <RangeInput min="0" max="1" step="0.01" value={cmd.opacity ?? 1} onChange={e => updateCommand({ opacity: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                </FormField>
            </>;
        case 'media':
            return <>
                <AssetSelector label={t('button.buttonImage')} assetType="images" value={cmd.image?.id || null} stillOnly onChange={id => updateCommand({ image: id ? { type: 'image', id } : null } as any)} />
                <AssetSelector label={t('button.hoverImage')} assetType="images" value={cmd.hoverImage?.id || null} stillOnly onChange={id => updateCommand({ hoverImage: id ? { type: 'image', id } : null } as any)} />
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={cmd.imageSizing === 'box'} onChange={e => updateCommand({imageSizing:e.target.checked ? 'box' : undefined} as any)} />{t('f06.imageButtonHeight', 'Use the chosen height for this picture')}</label>
                <p className="text-xs text-[var(--text-secondary)]">{t('f06.imageButtonHeightHelp', 'On: the picture fits inside your width and height without stretching, and the whole box is clickable. Off: height follows the picture.')}</p>
            </>;
        case 'logic': {
            const actions = cmd.actions || [];
            return <>
                <FormField label={t('button.waitForClick')}>
                    <div className="flex items-center gap-1">
                        <input type="checkbox" checked={cmd.waitForClick || false} onChange={e => updateCommand({ waitForClick: e.target.checked } as any)} className="w-4 h-4" />
                        <span className="text-xs text-[var(--text-secondary)]">{t('button.waitForClickHint')}</span>
                    </div>
                </FormField>
                <FormField label={t('button.quickMenuMode')}>
                    <div className="flex items-center gap-1">
                        <input type="checkbox" checked={cmd.quickMenuMode || false} onChange={e => updateCommand({ quickMenuMode: e.target.checked } as any)} className="w-4 h-4" />
                        <span className="text-xs text-[var(--text-secondary)]">{t('button.quickMenuModeHint')}</span>
                    </div>
                </FormField>
                <h4 className="font-bold text-xs mb-1 mt-2 text-[var(--text-secondary)]">{t('button.primaryAction')}</h4>
                <ActionEditor ownedList={{actions:[cmd.onClick ?? {type:UIActionType.None},...(cmd.actions||[])],index:0,onChange:next=>updateCommand({onClick:next[0],actions:next.slice(1)})}} allowOrderedGroup action={cmd.onClick} onActionChange={action => updateCommand({ onClick: action } as any)} />
                <h4 className="font-bold text-xs mb-1 mt-2 text-[var(--text-secondary)]">{t('button.additionalActions')}</h4>
                <div className="space-y-1.5">
                    {actions.map((action, idx) => (
                        <ActionCard key={idx} action={action} index={idx} ownedList={{actions:[cmd.onClick ?? {type:UIActionType.None},...(cmd.actions||[])],index:idx+1,onChange:next=>updateCommand({onClick:next[0],actions:next.slice(1)})}}
                            onActionChange={updated => { const next = [...actions]; next[idx] = updated; updateCommand({ actions: next } as any); }}
                            onRemove={() => updateCommand({ actions: actions.filter((_, i) => i !== idx) } as any)} />
                    ))}
                    <button onClick={() => updateCommand({ actions: [...actions, { type: UIActionType.GoToScreen, targetScreenId: '' } as VNUIAction] } as any)} className="w-full p-2 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] rounded transition-colors text-xs">
                        {t('button.addAction')}
                    </button>
                </div>
                {(cmd.showConditions?.length ?? 0) > 0 && <ConditionsEditor collapsible title={t('button.showConditionsOld', 'Show only if… (older setting)')} hint={t('button.showConditionsOldHint', 'Checked once, when it appears. To keep checking while it’s on screen, use Conditions below.')} conditions={cmd.showConditions || []} project={project} onChange={(cs) => updateCommand({ showConditions: cs } as any)} />}
            </>;
        }
        case 'animation':
            return <TransitionFields transition={cmd.transition} duration={cmd.duration} onUpdate={updateCommand as any} />;
        case 'audio':
            return <><ClickFeedbackFields value={{...cmd,clickSoundId:cmd.clickSound}} onPatch={updateCommand as any}/><AssetSelector label={t('button.clickSound')} assetType="audio" value={cmd.clickSound} onChange={id => updateCommand({ clickSound: id } as any)} /></>;
        default:
            return null;
    }
};

const ShowItemGroup: React.FC<{ groupId: InspectorGroupId; cmd: ShowItemCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const items = Object.values(project.items || {}) as any[];
    switch (groupId) {
        case 'content':
            return <>
                <FormField label={t('showItem.item')}>
                    <Select value={cmd.itemId || ''} onChange={e => updateCommand({ itemId: e.target.value } as any)}>
                        {items.length === 0 && <option value="">{t('showItem.noItems')}</option>}
                        {items.map(it => <option key={it.id} value={it.id}>{it.name}</option>)}
                    </Select>
                </FormField>
                <FormField label={t('showItem.quantity')}><NumberField mode="required" value={cmd.quantity} default={1} min={1} onChange={n => { if (n === undefined) return; updateCommand({ quantity: Math.max(1, n) } as any); }} /></FormField>
            </>;
        case 'transform':
            return <>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('shared.xPosition')}><NumberField mode="required" value={cmd.x} onChange={n => { if (n === undefined) return; updateCommand({ x: n } as any); }} /></FormField>
                    <FormField label={t('shared.yPosition')}><NumberField mode="required" value={cmd.y} onChange={n => { if (n === undefined) return; updateCommand({ y: n } as any); }} /></FormField>
                </div>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('shared.widthPercent')}><NumberField mode="required" value={cmd.width} onChange={n => { if (n === undefined) return; updateCommand({ width: n } as any); }} /></FormField>
                    <FormField label={t('shared.heightPercent')}><NumberField mode="required" value={cmd.height} onChange={n => { if (n === undefined) return; updateCommand({ height: n } as any); }} /></FormField>
                </div>
                <AnchorField label={t('button.pinPoint', 'Which point sits at X / Y')} anchorX={cmd.anchorX} anchorY={cmd.anchorY} defaultX={0.5} defaultY={0.5}
                    onChange={p => updateCommand(p as any)} />
                <OrientationFields rotation={cmd.rotation} flipX={cmd.flipX} flipY={cmd.flipY} onChange={p => updateCommand(p as any)} />
            </>;
        case 'appearance':
            return <FormField label={t('movie.opacity', { value: Math.round((cmd.opacity ?? 1) * 100) })}>
                <RangeInput min="0" max="1" step="0.01" value={cmd.opacity ?? 1} onChange={e => updateCommand({ opacity: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" />
            </FormField>;
        case 'media':
            return <>
                <AssetSelector label={t('showItem.imageOverride')} assetType="images" value={cmd.image?.id || null} stillOnly onChange={id => updateCommand({ image: id ? { type: 'image', id } : null } as any)} />
                <AssetSelector label={t('button.hoverImage')} assetType="images" value={cmd.hoverImage?.id || null} stillOnly onChange={id => updateCommand({ hoverImage: id ? { type: 'image', id } : null } as any)} />
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={cmd.imageSizing === 'box'} onChange={e => updateCommand({imageSizing:e.target.checked ? 'box' : undefined} as any)} />{t('f06.imageButtonHeight', 'Use the chosen height for this picture')}</label>
                <p className="text-xs text-[var(--text-secondary)]">{t('f06.imageButtonHeightHelp', 'On: the picture fits inside your width and height without stretching, and the whole box is clickable. Off: height follows the picture.')}</p>
                <p className="text-[10px] text-[var(--text-muted)] -mt-1">{t('showItem.imageHint')}</p>
            </>;
        case 'logic': {
            const actions = cmd.actions || [];
            return <>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                    <input type="checkbox" checked={cmd.giveOnClick !== false} onChange={e => updateCommand({ giveOnClick: e.target.checked } as any)} className="w-4 h-4" />
                    {t('showItem.giveOnClick')}
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                    <input type="checkbox" checked={!!cmd.draggable} onChange={e => updateCommand({ draggable: e.target.checked } as any)} className="w-4 h-4" />
                    {t('showItem.draggable', 'Player can drag it onto a hot spot')}
                </label>
                {cmd.draggable && (
                    <div className="text-[10px] text-[var(--text-muted)] -mt-1 flex items-start gap-1.5"><span>{t('showItem.draggableShort', 'The player can drag this item onto a hot spot.')}</span><HelpTip topic={t('showItem.dragTopic', 'Dragging items')}><p>{t('showItem.draggableHint', 'The hot spot must accept the item’s Drag tag (set the tag in Systems → Items). When it’s dropped there, the hot spot’s actions run and the item disappears. No inventory needed.')}</p></HelpTip></div>
                )}
                <CursorSelect value={{ hoverCursor: (cmd as any).hoverCursor, hoverCursorImage: (cmd as any).hoverCursorImage }} onChange={patch => updateCommand(patch as any)} />
                <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                    <input type="checkbox" checked={cmd.removeAfterPickup !== false} onChange={e => updateCommand({ removeAfterPickup: e.target.checked } as any)} className="w-4 h-4" />
                    {t('showItem.removeAfterPickup')}
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                    <input type="checkbox" checked={cmd.pickUpOnce !== false} onChange={e => updateCommand({ pickUpOnce: e.target.checked } as any)} className="w-4 h-4" />
                    {t('showItem.pickUpOnce')}
                </label>
                <p className="text-[10px] text-[var(--text-muted)] -mt-1">{t('showItem.pickUpOnceHint')}</p>
                <h4 className="font-bold text-xs mb-1 mt-2 text-[var(--text-secondary)]">{t('button.additionalActions')}</h4>
                <div className="space-y-1.5">
                    {actions.map((action, idx) => (
                        <ActionCard key={idx} action={action} index={idx} ownedList={{actions:actions,index:idx,onChange:next=>updateCommand({actions:next})}}
                            onActionChange={updated => { const next = [...actions]; next[idx] = updated; updateCommand({ actions: next } as any); }}
                            onRemove={() => updateCommand({ actions: actions.filter((_, i) => i !== idx) } as any)} />
                    ))}
                    <button onClick={() => updateCommand({ actions: [...actions, { type: UIActionType.GoToScreen, targetScreenId: '' } as VNUIAction] } as any)} className="w-full p-2 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] rounded transition-colors text-xs">
                        {t('button.addAction')}
                    </button>
                </div>
                {(cmd.showConditions?.length ?? 0) > 0 && <ConditionsEditor collapsible title={t('button.showConditionsOld', 'Show only if… (older setting)')} hint={t('button.showConditionsOldHint', 'Checked once, when it appears. To keep checking while it’s on screen, use Conditions below.')} conditions={cmd.showConditions || []} project={project} onChange={(cs) => updateCommand({ showConditions: cs } as any)} />}
            </>;
        }
        case 'animation':
            return <TransitionFields transition={cmd.transition} duration={cmd.duration} onUpdate={updateCommand as any} />;
        case 'audio':
            return <><ClickFeedbackFields value={{...cmd,clickSoundId:cmd.clickSound}} onPatch={updateCommand as any}/><AssetSelector label={t('button.clickSound')} assetType="audio" value={cmd.clickSound} onChange={id => updateCommand({ clickSound: id } as any)} /></>;
        default:
            return null;
    }
};

const ShowTextGroup: React.FC<{ groupId: InspectorGroupId; cmd: ShowTextCommand; updateCommand: UpdateCommand; t: any }> = ({ groupId, cmd, updateCommand, t }) => {
    switch (groupId) {
        case 'content':
            return <>
                <FormField label={t('text.text')}><TextArea value={cmd.text} onChange={e => updateCommand({ text: e.target.value } as any)} /></FormField>
                <label className="flex items-start gap-2 text-xs mt-1 cursor-pointer">
                    <input type="checkbox" checked={!!cmd.liveText} onChange={e => updateCommand({ liveText: e.target.checked } as any)} className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>
                        <span className="font-bold text-[var(--text-primary)]">{t('text.liveText')}</span><br />
                        <span className="text-[var(--text-muted)]">{t('text.liveTextDesc')}</span>
                    </span>
                </label>
            </>;
        case 'transform':
            return <>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('shared.xPosition')}><NumberField mode="required" value={cmd.x} onChange={n => { if (n === undefined) return; updateCommand({ x: n } as any); }} /></FormField>
                    <FormField label={t('shared.yPosition')}><NumberField mode="required" value={cmd.y} onChange={n => { if (n === undefined) return; updateCommand({ y: n } as any); }} /></FormField>
                </div>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('text.maxWidth')}><NumberField mode="optional" value={cmd.width} onChange={n => updateCommand({ width: n } as any)} /></FormField>
                    <FormField label={t('text.maxHeight')}><NumberField mode="optional" value={cmd.height} onChange={n => updateCommand({ height: n } as any)} /></FormField>
                </div>
                <ReferenceSizeNote />
                <TextScrollFields
                    value={cmd.scroll}
                    needsHeight={!cmd.height}
                    onChange={scroll => updateCommand({ scroll } as any)}
                />
                <OrientationFields rotation={cmd.rotation} flipX={cmd.flipX} flipY={cmd.flipY} onChange={p => updateCommand(p as any)} />
            </>;
        case 'appearance':
            return <>
                <FormField label={t('text.fontFamily')}><FontFamilySelect value={cmd.fontFamily} onChange={f => updateCommand({ fontFamily: f } as any)} optionalLabel={t('text.fontFamilyDefault', '— the usual text font —')} /></FormField>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('text.fontSize')}><NumberField mode="required" value={cmd.fontSize} onChange={n => { if (n === undefined) return; updateCommand({ fontSize: n } as any); }} /></FormField>
                    <FormField label={t('shared.color')}><ColorInput value={cmd.color} onChange={val => updateCommand({ color: val } as any)} className="p-1 h-10" /></FormField>
                </div>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('text.weight')}>
                        <Select value={cmd.fontWeight || 'normal'} onChange={e => updateCommand({ fontWeight: e.target.value as any } as any)}>
                            <option value="normal">{t('text.normal')}</option>
                            <option value="bold">{t('text.bold')}</option>
                        </Select>
                    </FormField>
                    <FormField label={t('text.style')}>
                        <Select value={cmd.fontStyle || 'normal'} onChange={e => updateCommand({ fontStyle: e.target.value as any } as any)}>
                            <option value="normal">{t('text.normal')}</option>
                            <option value="italic">{t('text.italic')}</option>
                        </Select>
                    </FormField>
                </div>
                <FormField label={t('f06.text.spacing', 'Letter spacing (display pixels)')}>
                    <NumberField mode="optional" value={cmd.letterSpacing} default={0} unit="px" onChange={n => updateCommand({ letterSpacing: n } as any)} />
                    <p className="text-xs text-[var(--text-muted)]">{t('f06.text.spacingHelp','Spacing stays the same in pixels while the font scales with the window — check both small and large windows.')}</p>
                </FormField>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('text.textAlign')}>
                        <Select value={cmd.textAlign || 'left'} onChange={e => updateCommand({ textAlign: e.target.value as any } as any)}>
                            <option value="left">{t('positions.left')}</option>
                            <option value="center">{t('positions.center')}</option>
                            <option value="right">{t('positions.right')}</option>
                        </Select>
                    </FormField>
                    <FormField label={t('text.verticalAlign')}>
                        <Select value={cmd.verticalAlign || 'top'} onChange={e => updateCommand({ verticalAlign: e.target.value as any } as any)}>
                            <option value="top">{t('text.top')}</option>
                            <option value="middle">{t('text.middle')}</option>
                            <option value="bottom">{t('text.bottom')}</option>
                        </Select>
                    </FormField>
                </div>
            </>;
        case 'effects':
            return <>
                <h4 className="font-bold text-xs mb-1 text-[var(--text-secondary)]">{t('text.textShadow')}</h4>
                <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer mb-2">
                    <input type="checkbox" checked={cmd.textShadow?.enabled ?? false} onChange={e => updateCommand({ textShadow: { ...(cmd.textShadow || { offsetX: 2, offsetY: 2, blur: 4, color: '#000000' }), enabled: e.target.checked } } as any)} />
                    {t('text.enableShadow')}
                </label>
                {cmd.textShadow?.enabled && (
                    <>
                        <div className="grid grid-cols-2 gap-1">
                            <FormField label={t('text.xOffset')}><NumberField mode="required" value={cmd.textShadow.offsetX} onChange={n => { if (n === undefined) return; updateCommand({ textShadow: { ...cmd.textShadow!, offsetX: n } } as any); }} /></FormField>
                            <FormField label={t('text.yOffset')}><NumberField mode="required" value={cmd.textShadow.offsetY} onChange={n => { if (n === undefined) return; updateCommand({ textShadow: { ...cmd.textShadow!, offsetY: n } } as any); }} /></FormField>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                            <FormField label={t('text.blur')}><NumberField mode="required" value={cmd.textShadow.blur} onChange={n => { if (n === undefined) return; updateCommand({ textShadow: { ...cmd.textShadow!, blur: n } } as any); }} /></FormField>
                            <FormField label={t('text.shadowColor')}><ColorInput value={cmd.textShadow.color} onChange={val => updateCommand({ textShadow: { ...cmd.textShadow!, color: val } } as any)} className="p-1 h-10" /></FormField>
                        </div>
                    </>
                )}
                <hr className="border-[var(--border-subtle)] my-2" />
                <h4 className="font-bold text-xs mb-1 text-[var(--text-secondary)]">{t('text.textGradient')}</h4>
                <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer mb-2">
                    <input type="checkbox" checked={cmd.textGradient?.enabled ?? false} onChange={e => updateCommand({ textGradient: { ...(cmd.textGradient || { type: 'linear', angle: 90, colors: ['#ff00a5', '#8a2be2'] }), enabled: e.target.checked } } as any)} />
                    {t('text.enableGradient')}
                </label>
                {cmd.textGradient?.enabled && (
                    <>
                        <div className="grid grid-cols-2 gap-1">
                            <FormField label={t('text.type')}>
                                <Select value={cmd.textGradient.type} onChange={e => updateCommand({ textGradient: { ...cmd.textGradient!, type: e.target.value as any } } as any)}>
                                    <option value="linear">{t('text.linear')}</option>
                                    <option value="radial">{t('text.radial')}</option>
                                </Select>
                            </FormField>
                            {cmd.textGradient.type === 'linear' && (
                                <FormField label={t('text.angle')}><NumberField mode="required" value={cmd.textGradient.angle} onChange={n => { if (n === undefined) return; updateCommand({ textGradient: { ...cmd.textGradient!, angle: n } } as any); }} /></FormField>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                            <FormField label={t('text.color1')}><ColorInput value={cmd.textGradient.colors[0] || '#ff00a5'} onChange={val => { const c = [...(cmd.textGradient!.colors)]; c[0] = val; updateCommand({ textGradient: { ...cmd.textGradient!, colors: c } } as any); }} className="p-1 h-10" /></FormField>
                            <FormField label={t('text.color2')}><ColorInput value={cmd.textGradient.colors[1] || '#8a2be2'} onChange={val => { const c = [...(cmd.textGradient!.colors)]; c[1] = val; updateCommand({ textGradient: { ...cmd.textGradient!, colors: c } } as any); }} className="p-1 h-10" /></FormField>
                        </div>
                    </>
                )}
                <hr className="border-[var(--border-subtle)] my-2" />
                <h4 className="font-bold text-xs mb-1 text-[var(--text-secondary)]">{t('text.textBorder')}</h4>
                <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer mb-2">
                    <input type="checkbox" checked={cmd.textBorder?.enabled ?? false} onChange={e => updateCommand({ textBorder: { ...(cmd.textBorder || { width: 1, color: '#000000' }), enabled: e.target.checked } } as any)} />
                    {t('text.enableBorder')}
                </label>
                {cmd.textBorder?.enabled && (
                    <div className="grid grid-cols-2 gap-1">
                        <FormField label={t('text.borderWidth')}><NumberField mode="required" value={cmd.textBorder.width} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ textBorder: { ...cmd.textBorder!, width: n } } as any); }} /></FormField>
                        <FormField label={t('text.borderColor')}><ColorInput value={cmd.textBorder.color} onChange={val => updateCommand({ textBorder: { ...cmd.textBorder!, color: val } } as any)} className="p-1 h-10" /></FormField>
                    </div>
                )}
            </>;
        case 'animation':
            return <TransitionFields transition={cmd.transition} duration={cmd.duration} onUpdate={updateCommand as any} />;
        default:
            return null;
    }
};

const ShowImageGroup: React.FC<{ groupId: InspectorGroupId; cmd: ShowImageCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const isVid = !!cmd.imageId && !!(project.videos?.[cmd.imageId] || (project.images?.[cmd.imageId] as any)?.videoUrl || (project.backgrounds?.[cmd.imageId] as any)?.videoUrl);
    switch (groupId) {
        case 'content':
            return <>
                <AssetSelector label={t('image.image')} assetType="images" value={cmd.imageId} onChange={id => updateCommand({ imageId: id || '' } as any)} allowVideo />
                {isVid && <VideoTrimFields className="mt-2" start={(cmd as any).trimStart} end={(cmd as any).trimEnd} onChange={patch => updateCommand(patch as any)} />}
            </>;
        case 'transform':
            return <>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('shared.xPosition')}><NumberField mode="required" value={cmd.x} onChange={n => { if (n === undefined) return; updateCommand({ x: n } as any); }} /></FormField>
                    <FormField label={t('shared.yPosition')}><NumberField mode="required" value={cmd.y} onChange={n => { if (n === undefined) return; updateCommand({ y: n } as any); }} /></FormField>
                </div>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('shared.widthPx')}><NumberField mode="required" value={cmd.width} onChange={n => { if (n === undefined) return; updateCommand({ width: n } as any); }} /></FormField>
                    <FormField label={t('shared.heightPx')}><NumberField mode="required" value={cmd.height} onChange={n => { if (n === undefined) return; updateCommand({ height: n } as any); }} /></FormField>
                </div>
                <ReferenceSizeNote />
                <CollapsibleSection title={t('image.stretch', 'Stretch')} defaultOpen={(cmd.scaleX ?? 1) !== 1 || (cmd.scaleY ?? 1) !== 1} summary={(cmd.scaleX ?? 1) !== 1 || (cmd.scaleY ?? 1) !== 1 ? `${cmd.scaleX ?? 1} × ${cmd.scaleY ?? 1}` : t('hc.noneLower', 'none')}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('image.stretchHint', 'Multiplies the width and height above. 1 = as set.')}</p>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('shared.scaleX')}><NumberField mode="required" value={cmd.scaleX} default={1} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ scaleX: n } as any); }} /></FormField>
                    <FormField label={t('shared.scaleY')}><NumberField mode="required" value={cmd.scaleY} default={1} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ scaleY: n } as any); }} /></FormField>
                </div>
                </CollapsibleSection>
                <OrientationFields rotation={cmd.rotation} flipX={cmd.flipX} flipY={cmd.flipY} onChange={p => updateCommand(p as any)} />
            </>;
        case 'appearance':
            return <>
                <FormField label={t('image.opacity', { value: cmd.opacity })}>
                    <RangeInput min="0" max="1" step="0.01" value={cmd.opacity} onChange={e => updateCommand({ opacity: parseFloat(e.target.value) } as any)} className="w-full" />
                </FormField>
                <label className="flex items-center gap-2 mt-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                    <input type="checkbox" checked={!!cmd.fitToContent} onChange={e => updateCommand({ fitToContent: e.target.checked || undefined } as any)} className="cursor-pointer" />
                    {t('image.fitToContent')}
                </label>
            </>;
        case 'animation':
            return <TransitionFields transition={cmd.transition} duration={cmd.duration} onUpdate={updateCommand as any} />;
        default:
            return null;
    }
};

const ShowCharacterGroup: React.FC<{ groupId: InspectorGroupId; cmd: ShowCharacterCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const character = project.characters[cmd.characterId];
    switch (groupId) {
        case 'content': {
            const isPlayer = cmd.characterSource === 'player';
            const characterOptions = withPlayerCharacterOption(Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })));
            const expressionOptions = character ? Object.values(character.expressions).map((e: any) => ({ value: e.id, label: expressionLabel(character, e, t('ui:movement.poseDefault', 'Default')) })) : [];
            return <>
                <CharacterEncounterCommand command={cmd} project={project} onApply={onChange=>updateCommand(onChange as any)} renderActions={(actions,onChange,label,ordered)=><UIActionsListEditor project={project} actions={actions} onChange={onChange} label={label} orderedParent={ordered}/>}/>
                <FormField label={t('shared.character')}>
                    <SearchableSelect options={characterOptions} value={characterSelectValue(cmd)}
                        onChange={value => { if (value === PLAYER_CHARACTER_OPTION) { updateCommand({ characterSource: 'player' } as any); return; } const nc = project.characters[value]; const fe = firstExpressionId(nc); updateCommand({ characterSource: 'fixed', characterId: value, expressionId: fe || '' } as any); }}
                        placeholder={Object.keys(project.characters).length === 0 ? t('shared.noCharacters') : t('shared.selectCharacter')} />
                </FormField>
                {isPlayer && <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('hc.showsTheCharacterThePlayer', 'Shows the character the player created (set one up in')} <strong>{t('hc.systemsCharacterCreator', 'Systems → Character Creator')}</strong>{t('hc.untilAPlayerCharacterExists', '). Until a player character exists, a stand-in is shown so you can preview.')}</p>}
                {isPlayer ? <PlayerExpressionFields project={project} value={cmd} onChange={patch => updateCommand(patch as any)} /> : <FormField label={t('shared.expression')}>
                    <SearchableSelect options={expressionOptions} value={cmd.expressionId}
                        onChange={value => updateCommand({ expressionId: value } as any)}
                        placeholder={(!character || Object.keys(character.expressions).length === 0) ? t('shared.noExpressions') : t('shared.selectExpression')} />
                </FormField>}
                <PlayerPicksNote project={project} character={character} player={isPlayer} />
                {!isPlayer && character && Object.keys(character.poses || {}).length > 0 && <>
                    <FormField label={t('character.pose', 'Pose')}>
                        <Select value={cmd.poseId ?? ''} onChange={e => updateCommand({ poseId: e.target.value || undefined } as any)}>
                            <option value="">{character.startPoseId && character.poses?.[character.startPoseId] ? t('character.startingPose', 'Starting pose ({{pose}})', { pose: character.poses[character.startPoseId].name }) : t('character.defaultPose', 'Default (normal art)')}</option>
                            {character.startPoseId && character.poses?.[character.startPoseId] && <option value="default">{t('character.defaultPose', 'Default (normal art)')}</option>}
                            {Object.values(character.poses || {}).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </Select>
                    </FormField>
                    <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('character.poseHintVersions', 'Which version of the character to show: a stance, an angle or a stage. Expressions with the same name carry over.')}</p>
                </>}
                {!isPlayer && character && Object.keys(character.layers).length > 0 && (() => {
                    const ovValue = (layerId: string) => {
                        const ov = cmd.layerOverrides;
                        if (!ov || !Object.prototype.hasOwnProperty.call(ov, layerId)) return '__preset__';
                        return ov[layerId] === null ? '' : (ov[layerId] as string);
                    };
                    const setOv = (layerId: string, val: string) => {
                        const ov: Record<string, any> = { ...(cmd.layerOverrides || {}) };
                        if (val === '__preset__') delete ov[layerId]; else ov[layerId] = val === '' ? null : val;
                        updateCommand({ layerOverrides: Object.keys(ov).length ? ov : undefined } as any);
                    };
                    return (
                        <CollapsibleSection title={t('hc.perLayerOverrides', 'Per-layer overrides')} hint={t('hc.overrideIndividualLayersOnTop', 'Change single parts on top of the expression — e.g. happy face + school outfit + blush — without making a new expression.')}>
                            {Object.values(character.layers).map((layer: any) => (
                                <FormField key={layer.id} label={layer.name}>
                                    <Select value={ovValue(layer.id)} onChange={e => setOv(layer.id, e.target.value)}>
                                        <option value="__preset__">{t('hc.usePreset', 'Use preset')}</option>
                                        <option value="">{t('hc.noneHideLayer', 'None (hide layer)')}</option>
                                        {Object.values(layer.assets).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                                    </Select>
                                </FormField>
                            ))}
                        </CollapsibleSection>
                    );
                })()}
            </>;
        }
        case 'transform': {
            const isSlide = cmd.transition === 'slide';
            return <>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                    <input type="checkbox" checked={!!cmd.keepPosition} onChange={e => updateCommand({ keepPosition: e.target.checked || undefined } as any)} className="cursor-pointer" />
                    {t('character.keepPosition')}
                </label>
                {cmd.keepPosition
                    ? <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('character.keepPositionHint')}</p>
                    : (isSlide ? <>
                        <PositionInputs label={t('shared.startPosition')} position={cmd.startPosition} automatic={{ label: t('f06.position.fromSide', 'From the side (automatic)'), onPick: () => updateCommand({ startPosition: undefined } as any) }} onChange={pos => updateCommand({ startPosition: pos } as any)} />
                        <PositionInputs label={t('shared.endPosition')} position={cmd.endPosition || cmd.position} onChange={pos => updateCommand({ endPosition: pos } as any)} />
                    </> : (
                        <PositionInputs label={t('shared.position')} position={cmd.position} onChange={pos => updateCommand({ position: pos } as any)} />
                    ))}
                <FormField label={t('shared.scale')}>
                    <div className="flex items-center gap-2">
                        <RangeInput min="0.1" max="5" step="0.05" value={cmd.scale ?? 1} onChange={e => updateCommand({ scale: parseFloat(e.target.value) } as any)} className="flex-1" />
                        <NumberField mode="required" value={cmd.scale} default={1} min={0.1} max={5} step={0.05} style={{ width: '60px' }} onChange={n => { if (n === undefined) return; updateCommand({ scale: n } as any); }} />
                    </div>
                </FormField>
                <OrientationFields rotation={cmd.rotation} flipX={cmd.inverted} flipY={cmd.flipY} flipXLabel={t('character.mirrorSprite')}
                    onChange={p => { const patch: any = {}; if ('rotation' in p) patch.rotation = p.rotation; if ('flipX' in p) patch.inverted = p.flipX; if ('flipY' in p) patch.flipY = p.flipY; updateCommand(patch); }} />
            </>;
        }
        case 'effects':
            return <CharacterVisualEffectsEditor cmd={cmd} updateCommand={updateCommand} />;
        case 'animation':
            return <>
                <TransitionFields transition={cmd.transition} duration={cmd.duration} onUpdate={updateCommand as any} />
            </>;
        default:
            return null;
    }
};

const SetCharacterPoseGroup: React.FC<{ groupId: InspectorGroupId; cmd: import('../../features/scene/types').SetCharacterPoseCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const isPlayer = cmd.characterSource === 'player';
    const character = project.characters[cmd.characterId];
    if (groupId === 'content') {
        const characterOptions = withPlayerCharacterOption(Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })));
        const poseCount = character ? Object.keys(character.poses || {}).length : 0;
        return <>
            <FormField label={t('shared.character')}>
                <SearchableSelect options={characterOptions} value={characterSelectValue(cmd as any)}
                    onChange={value => { if (value === PLAYER_CHARACTER_OPTION) { updateCommand({ characterSource: 'player' } as any); return; } updateCommand({ characterSource: 'fixed', characterId: value, poseId: undefined } as any); }}
                    placeholder={Object.keys(project.characters).length === 0 ? t('shared.noCharacters') : t('shared.selectCharacter')} />
            </FormField>
            {!isPlayer && character && poseCount === 0 && (
                <p className="text-[11px] text-amber-400">{t('character.noPoses', 'This character has no poses yet — add them in the Characters tab (Poses section).')}</p>
            )}
            {(isPlayer || poseCount > 0) && <>
                <FormField label={t('character.pose', 'Pose')}>
                    <Select value={cmd.poseId ?? ''} onChange={e => updateCommand({ poseId: e.target.value || undefined } as any)}>
                        <option value="">{t('character.defaultPose', 'Default (normal art)')}</option>
                        {!isPlayer && Object.values(character?.poses || {}).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </Select>
                </FormField>
                {isPlayer && <PlayerCharacterTargets project={project} kind="poses" values={cmd.playerPoseIds} onChange={playerPoseIds => updateCommand({ playerPoseIds } as any)} />}
                {!isPlayer && <PoseSelectionHint character={character} poseId={cmd.poseId}/>}
                <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('character.changePoseHintVersions', 'The character must already be on stage. It switches to that pose’s art, layers, expressions and animations. Position and outfit stay the same.')}</p>
            </>}
        </>;
    }
    if (groupId === 'animation') {
        return <TransitionFields transition={cmd.transition || 'instant'} duration={cmd.duration ?? 0.3} onUpdate={updateCommand as any} />;
    }
    return null;
};

const PlayCharacterAnimationGroup: React.FC<{ groupId: InspectorGroupId; cmd: import('../../features/scene/types').PlayCharacterAnimationCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const isPlayer = cmd.characterSource === 'player';
    const character = project.characters[cmd.characterId];
    if (groupId !== 'content') return null;
    const characterOptions = withPlayerCharacterOption(Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })));
    const anims = animationChoices(character);
    return <>
        <FormField label={t('shared.character')}>
            <SearchableSelect options={characterOptions} value={characterSelectValue(cmd as any)}
                onChange={value => { if (value === PLAYER_CHARACTER_OPTION) { updateCommand({ characterSource: 'player' } as any); return; } updateCommand({ characterSource: 'fixed', characterId: value, animationId: null } as any); }}
                placeholder={Object.keys(project.characters).length === 0 ? t('shared.noCharacters') : t('shared.selectCharacter')} />
        </FormField>
        {!isPlayer && character && anims.length === 0 && (
            <p className="text-[11px] text-amber-400">{t('character.noAnimations', 'This character has no animations yet — make one in the Characters tab (🎞️ Animations).')}</p>
        )}
        {(isPlayer || anims.length > 0) && <>
            <FormField label={t('character.animation', 'Animation')}>
                <Select data-testid="play-animation-pick" value={animationChoiceId(anims, cmd.animationId) ?? cmd.animationId ?? ''} onChange={e => updateCommand({ animationId: e.target.value || null } as any)}>
                    <option value="">{t('character.stopAnimation', 'None (stop the current one)')}</option>
                    {!isPlayer && anims.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </Select>
            </FormField>
            {!isPlayer && anims.some(a => a.ids.length > 1) && <p className="text-[11px] text-[var(--text-muted)] -mt-1" data-testid="play-animation-per-pose">{t('character.animPerPose', 'Each pose plays its own version.')}</p>}
            {isPlayer && <PlayerCharacterTargets project={project} kind="animations" values={cmd.playerAnimationIds} onChange={playerAnimationIds => updateCommand({ playerAnimationIds } as any)} />}
            {(cmd.animationId || isPlayer) && <label className="flex items-center gap-2 my-1" title={t('character.holdStillHint', 'Walking and wandering wait until a one-time animation ends, or until a looping one is stopped.')}><input type="checkbox" checked={cmd.holdStill === true} onChange={e => updateCommand({ holdStill: e.target.checked || undefined } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('character.holdStill', 'Stop moving while it plays')}</span></label>}
            {(cmd.animationId || isPlayer) && <label className="flex items-center gap-2 my-1" title={t('character.waitUntilEndsHint', 'The next command waits for a one-time animation to finish. A repeating one never ends, so nothing waits.')}><input type="checkbox" checked={cmd.waitUntilEnds === true} onChange={e => updateCommand({ waitUntilEnds: e.target.checked || undefined } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('character.waitUntilEnds', 'Wait until it ends')}</span></label>}
            <div className="text-[11px] text-[var(--text-muted)] -mt-1 flex items-start gap-1.5"><span>{t('character.playAnimationShort', 'The character must already be on stage.')}</span><HelpTip topic={t('character.animation', 'Animation')}><p>{t('character.playAnimationHint', 'A looping animation keeps going until you stop or replace it. Animations set to play on their own don’t need this command.')}</p></HelpTip></div>
        </>}
    </>;
};

const CarryGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const sceneId = (Object.values(project.scenes) as any[]).find(s => s.commands.some((c: any) => c.id === cmd.id))?.id;
    if (groupId !== 'content') return null;
    const pickUp = cmd.type === CommandType.PickUp;
    const options = carryOptions(project, sceneId).filter(o => !(pickUp && o.target.kind === 'character' && o.target.characterId === cmd.characterId && cmd.characterSource !== 'player'));
    const value = cmd.carried ? targetKey(cmd.carried) : '';
    const characterOptions = withPlayerCharacterOption(Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })));
    const num = 'w-full rounded p-1 text-sm bg-[var(--bg-primary)] border border-[var(--border-default)]';
    return <>
        {pickUp && <FormField label={t('character.carrier', 'Who picks it up')}>
            <SearchableSelect options={characterOptions} value={characterSelectValue(cmd)}
                onChange={value => { if (value === PLAYER_CHARACTER_OPTION) { updateCommand({ characterSource: 'player' } as any); return; } updateCommand({ characterSource: 'fixed', characterId: value } as any); }}
                placeholder={Object.keys(project.characters).length === 0 ? t('shared.noCharacters') : t('shared.selectCharacter')} />
        </FormField>}
        <FormField label={pickUp ? t('character.carried', 'What it picks up') : t('character.putDownWhat', 'What to put down')}>
            <Select value={value} onChange={e => updateCommand({ carried: options.find(o => o.key === e.target.value)?.target } as any)}>
                <option value="">{t('character.carryPick', 'Choose…')}</option>
                {value && !options.some(o => o.key === value) && <option value={value}>{carriedLabel(project, cmd.carried)}</option>}
                {options.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
            </Select>
        </FormField>
        {pickUp && <div className="grid grid-cols-2 gap-2">
            <FormField label={t('character.holdX', 'Held at, across (%)')}><input type="number" min={-50} max={150} aria-label={t('character.holdX', 'Held at, across (%)')} className={num} value={cmd.holdX ?? 50} onChange={e => { const n = Number(e.target.value); updateCommand({ holdX: Number.isFinite(n) && n !== 50 ? n : undefined } as any); }} /></FormField>
            <FormField label={t('character.holdY', 'Held at, down (%)')}><input type="number" min={-50} max={150} aria-label={t('character.holdY', 'Held at, down (%)')} className={num} value={cmd.holdY ?? 45} onChange={e => { const n = Number(e.target.value); updateCommand({ holdY: Number.isFinite(n) && n !== 45 ? n : undefined } as any); }} /></FormField>
        </div>}
        <div className="text-[11px] text-[var(--text-muted)] -mt-1 flex items-start gap-1.5"><span>{pickUp ? t('character.pickUpShort', 'It rides along wherever the carrier goes.') : t('character.putDownShort', 'It stays where it is.')}</span>
            <HelpTip topic={pickUp ? t('character.pickUpTitle', 'Pick Up') : t('character.putDownTitle', 'Put Down')}><p>{pickUp ? t('character.pickUpHint', 'The middle of what it carries goes to the held point on the carrier (0 = left / top, 100 = right / bottom). Move the carrier with Move Character, keys or wandering, and it comes along. Saved games remember it.') : t('character.putDownHint', 'What was carried stays where it is now. If it moves on its own, it carries on.')}</p></HelpTip></div>
    </>;
};

const CharacterMovementGroup: React.FC<{ groupId: InspectorGroupId; cmd: import('../../features/scene/types').CharacterMovementCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    if (groupId !== 'content') return null;
    const characterOptions = withPlayerCharacterOption(Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })));
    return <>
        <FormField label={t('shared.character')}>
            <SearchableSelect options={characterOptions} value={characterSelectValue(cmd as any)}
                onChange={value => { if (value === PLAYER_CHARACTER_OPTION) { updateCommand({ characterSource: 'player' } as any); return; } updateCommand({ characterSource: 'fixed', characterId: value } as any); }}
                placeholder={Object.keys(project.characters).length === 0 ? t('shared.noCharacters') : t('shared.selectCharacter')} />
        </FormField>
        <FormField label={t('character.movingLabel', 'Moving')}>
            <Select value={cmd.moving === 'start' ? 'start' : 'stop'} onChange={e => updateCommand({ moving: e.target.value === 'start' ? 'start' : undefined } as any)}>
                <option value="stop">{t('character.movingStop', 'Stop moving')}</option>
                <option value="start">{t('character.movingStart', 'Move again')}</option>
            </Select>
        </FormField>
        <div className="text-[11px] text-[var(--text-muted)] -mt-1 flex items-start gap-1.5"><span>{t('character.movingShort', 'For wandering or moving with keys.')}</span><HelpTip topic={t('character.movingLabel', 'Moving')}><p>{t('character.movingHint', 'Stop moving holds the character where it is until Move again. Saved games remember it. Showing the character again lets it move.')}</p></HelpTip></div>
    </>;
};

const SetCharacterLayerGroup: React.FC<{ groupId: InspectorGroupId; cmd: SetCharacterLayerCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const character = project.characters[cmd.characterId];
    const isPlayer = cmd.characterSource === 'player';
    if (groupId === 'content') {
        const characterOptions = withPlayerCharacterOption(Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })));
        const layers = character ? Object.values(character.layers) as any[] : [];
        const rows = cmd.layers || [];
        const setRows = (next: typeof rows) => updateCommand({ layers: next } as any);
        return <>
            <FormField label={t('shared.character')}>
                <SearchableSelect options={characterOptions} value={characterSelectValue(cmd)}
                    onChange={value => {
                        if (value === PLAYER_CHARACTER_OPTION) { updateCommand({ characterSource: 'player' } as any); return; }
                        updateCommand({ characterSource: 'fixed', characterId: value, layers: [] } as any);
                    }}
                    placeholder={Object.keys(project.characters).length === 0 ? t('shared.noCharacters') : t('shared.selectCharacter')} />
            </FormField>
            {isPlayer && <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('hc.setLayerPlayerHint', 'Changes a part on the player’s character. Pick parts from a character with the same layers.')}</p>}
            {character && (
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-secondary)]">{t('hc.layersToChange', 'Layers to change')}</span>
                        <button onClick={() => setRows([...rows, { layerId: (layers[0]?.id) || '', assetId: null }])} className="text-xs px-2 py-0.5 rounded bg-purple-600/30 hover:bg-purple-600/50 text-white flex items-center gap-1"><PlusIcon className="w-3 h-3" /> Add</button>
                    </div>
                    {rows.map((row, i) => {
                        const layer = row.layerId ? character.layers[row.layerId] : undefined;
                        const assets = layer ? Object.values(layer.assets) as any[] : [];
                        return (
                            <div key={i} className="flex items-center gap-1.5">
                                <Select value={row.layerId} onChange={e => setRows(rows.map((r, j) => j === i ? { layerId: e.target.value, assetId: null } : r))}>
                                    <option value="">Layer…</option>
                                    {layers.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                                </Select>
                                <Select value={row.assetId ?? ''} onChange={e => setRows(rows.map((r, j) => j === i ? { ...r, assetId: e.target.value || null } : r))}>
                                    <option value="">{t('hc.noneHide', 'None (hide)')}</option>
                                    {assets.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                </Select>
                                <button onClick={() => setRows(rows.filter((_, j) => j !== i))} className="text-red-400 hover:text-red-300 text-xs flex-shrink-0" title={t('hc.remove', 'Remove')}>✕</button>
                            </div>
                        );
                    })}
                    {rows.length === 0 && <p className="text-[11px] text-[var(--text-muted)]">{t('hc.noLayersYetAddOne', 'No layers yet — Add one to change it on the on-stage character (e.g. Blush → On).')}</p>}
                </div>
            )}
        </>;
    }
    if (groupId === 'animation') {
        return <TransitionFields transition={cmd.transition || 'instant'} duration={cmd.duration ?? 0.3} onUpdate={updateCommand as any} />;
    }
    return null;
};

const SetBackgroundGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    if (groupId === 'content') {
        const useColor = !!cmd.backgroundColor;
        const options: { value: string; label: string; group?: string }[] = [
            ...assetValues(project.backgrounds).map((b: any) => ({ value: b.id, label: b.name, group: 'Backgrounds' })),
            ...assetValues(project.images).map((img: any) => ({ value: img.id, label: img.name, group: 'Images' })),
            ...assetValues(project.videos).map((v: any) => ({ value: v.id, label: v.name, group: 'Videos' })),
        ];
        return <>
            <FormField label={t('background.type')}>
                <Select value={useColor ? 'color' : 'image'} onChange={e => updateCommand({ backgroundColor: e.target.value === 'color' ? (cmd.backgroundColor || '#1a102c') : undefined } as any)}>
                    <option value="image">{t('background.imageVideo')}</option>
                    <option value="color">{t('background.solidColor')}</option>
                </Select>
            </FormField>
            {useColor ? (
                <FormField label={t('background.color')}>
                    <ColorInput value={cmd.backgroundColor} onChange={val => updateCommand({ backgroundColor: val } as any)} className="p-1 h-10" />
                </FormField>
            ) : (
                <FormField label={t('background.background')}>
                    <SearchableSelect options={options} value={cmd.backgroundId} onChange={(v) => updateCommand({ backgroundId: v } as any)} placeholder={t('background.background')} />
                </FormField>
            )}
            {!useColor && (
                <label className="flex items-center gap-2 mt-1 cursor-pointer text-xs text-[var(--text-secondary)]">
                    <input type="checkbox" checked={(cmd.loop ?? !!(project.backgrounds[cmd.backgroundId] || project.images[cmd.backgroundId] || project.videos[cmd.backgroundId])?.loop)} onChange={e => updateCommand({ loop: e.target.checked } as any)} className="w-4 h-4" />
                    <span>{t('hc.loopVideo', 'Loop video')} <span className="text-[10px]">{t('hc.videosOnlyOffPlayOnce', '(videos only; off = play once & hold last frame)')}</span></span>
                </label>
            )}
            {!useColor && <div className="text-xs text-[var(--text-secondary)] flex items-start gap-1.5"><span>{t('f06.background.loopShort', 'Blank uses the video’s own Loop setting.')}</span><HelpTip topic={t('audio.loop', 'Loop')}><p>{t('f06.background.loop', 'Live and stacked backgrounds use the choice here. Blank uses the video’s own Loop setting.')}</p></HelpTip></div>}
            {!useColor && !!cmd.backgroundId && !!(project.videos?.[cmd.backgroundId] || (project.images?.[cmd.backgroundId] as any)?.videoUrl || (project.backgrounds?.[cmd.backgroundId] as any)?.videoUrl) && (
                <VideoTrimFields className="mt-2" start={cmd.trimStart} end={cmd.trimEnd} onChange={patch => updateCommand(patch as any)} />
            )}
            <ParallaxDepthControl value={cmd.parallaxDepth} onChange={n => updateCommand({ parallaxDepth: n } as any)} />
            <label className="flex items-start gap-2 mt-2 cursor-pointer">
                <input type="checkbox" checked={!!cmd.stack} onChange={e => updateCommand({ stack: e.target.checked || undefined } as any)} className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span className="text-xs text-[var(--text-secondary)]">
                    <span className="font-bold text-[var(--text-primary)]">{t('bg.stack')}</span><br />
                    {t('bg.stackHint')}
                </span>
            </label>
            {cmd.stack && (
                <FormField label={t('bg.layerN', { n: cmd.layer ?? 0 })}>
                    <div className="flex items-center gap-1">
                        <button type="button" title={t('bg.sendPlaneBack')}
                            onClick={() => updateCommand({ layer: (cmd.layer ?? 0) - 1 || undefined } as any)}
                            className="px-2 py-0.5 text-xs rounded bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)]">↓</button>
                        <NumberField mode="required" value={cmd.layer} default={0} step={1} style={{ width: '64px', textAlign: 'center' }} onChange={n => { if (n === undefined) return; const v = n; updateCommand({ layer: Number.isNaN(v) ? undefined : (v || undefined) } as any); }} />
                        <button type="button" title={t('bg.bringPlaneForward')}
                            onClick={() => updateCommand({ layer: (cmd.layer ?? 0) + 1 || undefined } as any)}
                            className="px-2 py-0.5 text-xs rounded bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)]">↑</button>
                    </div>
                    <div className="text-[10px] text-[var(--text-secondary)] mt-0.5 flex items-start gap-1.5"><span>{t('bg.stackOrderShort', '0 = just above the main background.')}</span><HelpTip topic={t('bg.stackOrderTopic', 'Layer order')}><p>{t('bg.stackOrderHint', 'Higher numbers draw in front. Text is about 1, movies about 2 and characters about 5, so raise this to put the layer in front of them, or use a negative number to push it further back.')}</p></HelpTip></div>
                </FormField>
            )}
        </>;
    }
    if (groupId === 'animation' && cmd.liveConditions) return <p className="text-sm">{t('f06.background.liveTiming', 'A live background changes instantly when its conditions change, and the story doesn’t wait.')}</p>;
    if (groupId === 'animation') return <>
        {cmd.stack && <p className="text-sm">{t('f06.background.stackTiming', 'The story doesn’t wait for a stacked background to appear. Add a Wait after it if needed.')}</p>}
        <TransitionFields transition={cmd.transition} duration={cmd.duration} onUpdate={updateCommand as any} />
    </>;
    return null;
};

const MusicVolumeNote: React.FC<{ mode: 'mix' | 'follow' | 'fixed'; t: any }> = ({ mode, t }) => {
    const line = mode === 'mix' ? t('help.musicVolume.mix', 'Combined with the player’s music volume.')
        : mode === 'follow' ? t('help.musicVolume.follow', 'Follows the player’s music volume.')
        : t('help.musicVolume.fixed', 'Ignores the player’s music volume.');
    const body = mode === 'mix' ? t('help.musicVolume.mixBody', 'This volume is combined with the player’s Music setting. Example: 50% here and 20% in their settings plays at 10%.')
        : mode === 'follow' ? t('help.musicVolume.followBody', 'Until you move this slider, the song plays at the player’s Music setting. Moving it gives this song its own fixed volume that ignores their setting.')
        : t('help.musicVolume.fixedBody', 'This song plays at exactly this volume, even if the player turns music down or off. Click “{{reset}}” to follow their setting again.', { reset: t('audio.resetVolume', 'Reset to default volume') });
    return (
        <div className="flex items-center gap-1.5 mt-1 text-xs text-[var(--text-secondary)]">
            <span>{line}</span>
            <HelpTip topic={t('help.musicVolume.topic', 'Music volume')}>
                <p>{body}</p>
                {mode !== 'mix' && <p className="text-[var(--text-secondary)]">{t('help.musicVolume.settingsTip', 'To always combine the two, turn on the updated option in Settings → General → Zero values and music volume.')}</p>}
            </HelpTip>
        </div>
    );
};
const AudioCmdGroup: React.FC<{ groupId: InspectorGroupId; command: VNCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, command, updateCommand, project, t }) => {
    if (groupId !== 'audio') return null;
    const cmd = command as any;
    const trackPicker = (
        <FormField label={t('audio.audioTrack')}>
            <Select value={cmd.audioId} onChange={e => updateCommand({ audioId: e.target.value } as any)}>
                <option value="">{assetIds(project.audio).length === 0 ? t('audio.noAudio') : t('audio.selectAudio', 'Select a sound…')}</option>
                {assetValues(project.audio).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
        </FormField>
    );
    const volume = (
        <FormField label={t('audio.volumeValue', 'Volume: {{value}}%', { value: Math.round((cmd.volume ?? 1) * 100) })}>
            <RangeInput min="0" max="100" value={Math.round((cmd.volume ?? 1) * 100)} onChange={e => updateCommand({ volume: parseInt(e.target.value) / 100 } as any)} className="w-full accent-[var(--accent-lavender)]" />
            {command.type === CommandType.PlayMusic && <MusicVolumeNote mode={'mix'} t={t} />}
            {cmd.volume !== undefined && <button className="underline text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] mt-1" onClick={() => updateCommand({volume:undefined} as any)}>{t('audio.resetVolume', 'Reset to default volume')}</button>}
        </FormField>
    );
    const soundShaping = (allowReverse: boolean) => (
        <div className="pt-1 mt-1 border-t border-[var(--border-subtle)]/60">
            <p className="text-[10px] font-semibold text-[var(--text-secondary)] mb-1">{t('audio.shaping', 'Sound shaping')}</p>
            <AudioAdjustFields
                value={cmd.audioAdjust}
                onChange={next => updateCommand({ audioAdjust: next } as any)}
                allowReverse={allowReverse}
                project={project}
                audioId={cmd.audioId}
            />
        </div>
    );
    switch (command.type) {
        case CommandType.PlayMusic:
            return <>
                {trackPicker}
                {volume}
                <FormField label={t('audio.fadeDurationSec')}><NumberField mode="required" value={cmd.fadeDuration} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ fadeDuration: n } as any); }} /></FormField>
                <p className="text-[10px] text-[var(--text-muted)]">{t('audio.crossfadeHint', 'With a fade set, switching songs crossfades — the old song fades out while the new one fades in, no hard cut.')}</p>
                <label className="flex items-center gap-1 text-xs text-[var(--text-secondary)] cursor-pointer"><input type="checkbox" checked={cmd.loop} onChange={e => updateCommand({ loop: e.target.checked } as any)} /> {t('audio.loop')}</label>
                {soundShaping(false)}
            </>;
        case CommandType.StopMusic:
            return <FormField label={t('audio.fadeDurationSec')}><NumberField mode="required" value={cmd.fadeDuration} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ fadeDuration: n } as any); }} /></FormField>;
        case CommandType.PlaySoundEffect:
            return <>
                {trackPicker}
                {volume}
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer"><input type="checkbox" checked={!!cmd.loop} onChange={e => updateCommand({ loop: e.target.checked } as any)} /> <span>{t('audio.loop')}</span></label>
                <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer"><input type="checkbox" className="mt-0.5" checked={!!cmd.ambient} onChange={e => updateCommand({ ambient: e.target.checked || undefined } as any)} /> <span>{t('audio.backgroundSound', 'Background sound (rain, room tone…)')}<span className="block text-[10px] text-[var(--text-muted)]">{t('audio.backgroundSoundHint', 'Players set its loudness with the Ambient volume.')}</span></span></label>
                {soundShaping(true)}
            </>;
        case CommandType.StopSoundEffect:
            return <>
                <FormField label={t('audio.targetSound')}>
                    <Select value={cmd.audioId || ''} onChange={e => updateCommand({ audioId: e.target.value } as any)}>
                        <option value="">{t('audio.allSounds')}</option>
                        {assetValues(project.audio).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </Select>
                </FormField>
                <FormField label={t('audio.fadeOutSec')}><NumberField mode="required" value={cmd.fadeDuration} default={0} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ fadeDuration: n } as any); }} /></FormField>
            </>;
        default:
            return null;
    }
};

const SetVariableGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    if (groupId !== 'logic') return null;
    const variable = eventVariableDefinitions(project)[cmd.variableId];
    const isRandomOp = cmd.operator === 'random' || cmd.operator === 'addRandom' || cmd.operator === 'subtractRandom';
    const valueMode: 'typed' | 'variable' | 'calc' =
        cmd.valueSource === 'variable' ? 'variable' : cmd.valueSource === 'calc' ? 'calc' : 'typed';
    const showModeSelect = variable?.type === 'number' && !isRandomOp;
    const setValueMode = (mode: 'typed' | 'variable' | 'calc') => {
        if (mode === 'typed') {
            updateCommand({ valueSource: undefined, valueVariableId: undefined, calc: undefined } as any);
        } else if (mode === 'variable') {
            updateCommand({ valueSource: 'variable', calc: undefined } as any);
        } else {
            updateCommand({ valueSource: 'calc', valueVariableId: undefined, calc: cmd.calc ?? DEFAULT_CALC } as any);
        }
    };
    return <>
        <FormField label={t('vars.variable')}>
            <VariablePicker value={cmd.variableId} onChange={(id, picked) => {
                const newVar = picked ?? eventVariableDefinitions(project)[id];
                let op = cmd.operator || 'set';
                if (newVar?.type !== 'number' && (op === 'add' || op === 'subtract' || op === 'random' || op === 'addRandom' || op === 'subtractRandom')) op = 'set';
                let value = cmd.value;
                if (newVar?.type === 'boolean' ? typeof value !== 'boolean' : typeof value === 'boolean') value = startingValue(newVar?.type);
                const strip = newVar?.type !== 'number' && cmd.valueSource
                    ? { valueSource: undefined, valueVariableId: undefined, calc: undefined }
                    : {};
                updateCommand({ variableId: id, operator: op, value, ...strip } as any);
            }} />
        </FormField>
        <FormField label={t('vars.operator')}>
            <Select value={cmd.operator} onChange={e => updateCommand({ operator: e.target.value as any } as any)}>
                <option value="set">{t('vars.set')}</option>
                {variable?.type === 'number' && <option value="add">{t('vars.add')}</option>}
                {variable?.type === 'number' && <option value="subtract">{t('vars.subtract')}</option>}
                {variable?.type === 'number' && <option value="random">{t('vars.random')}</option>}
                {variable?.type === 'number' && <option value="addRandom">{t('vars.addRandom', 'Add Random (+ range)')}</option>}
                {variable?.type === 'number' && <option value="subtractRandom">{t('vars.subtractRandom', 'Subtract Random (− range)')}</option>}
            </Select>
        </FormField>
        {showModeSelect && (
            <FormField label={t('vars.valueMode', 'What value?')}>
                <Select value={valueMode} onChange={e => setValueMode(e.target.value as any)}>
                    <option value="typed">{t('vars.valueModeTyped', 'A value I type')}</option>
                    <option value="variable">{t('vars.valueModeVariable', "Another variable's value")}</option>
                    <option value="calc">{t('vars.valueModeCalc', 'A calculation')}</option>
                </Select>
            </FormField>
        )}
        {isRandomOp && variable?.type === 'number' && (
            <FormField label={t('vars.randomHow', 'How?')}>
                <Select value={cmd.randomMode === 'dice' ? 'dice' : 'range'} onChange={e => updateCommand((e.target.value === 'dice'
                    ? diceFields({ count: 2, sides: 6 })
                    : { randomMode: undefined, diceCount: undefined, diceSides: undefined, diceBonus: undefined }) as any)}>
                    <option value="range">{t('vars.randomRange', 'A number in a range')}</option>
                    <option value="dice">{t('vars.randomDice', 'Roll dice')}</option>
                </Select>
            </FormField>
        )}
        {isRandomOp && variable?.type === 'number' && cmd.randomMode === 'dice' && (() => {
            const d = { count: cmd.diceCount, sides: cmd.diceSides, bonus: cmd.diceBonus };
            const r = diceRange(d);
            return <>
                <div className="grid grid-cols-3 gap-1">
                    <FormField label={t('vars.diceCount', 'Dice')}><NumberField mode="required" value={cmd.diceCount} default={2} min={1} max={20} onChange={n => { if (n !== undefined) updateCommand(diceFields({ ...d, count: n }) as any); }} /></FormField>
                    <FormField label={t('vars.diceSides', 'Sides')}><NumberField mode="required" value={cmd.diceSides} default={6} min={2} max={100} onChange={n => { if (n !== undefined) updateCommand(diceFields({ ...d, sides: n }) as any); }} /></FormField>
                    <FormField label={t('vars.diceBonus', 'Plus')}><NumberField mode="required" value={cmd.diceBonus} default={0} onChange={n => { if (n !== undefined) updateCommand(diceFields({ ...d, bonus: n }) as any); }} /></FormField>
                </div>
                <p className="text-[10px] text-[var(--text-secondary)]">{t('vars.diceHint', '{{dice}}: from {{min}} to {{max}}. Middle totals come up most.', { dice: diceLabel(d), min: r.min, max: r.max })}</p>
            </>;
        })()}
        {isRandomOp && variable?.type === 'number' && cmd.randomMode !== 'dice' ? (
            <div className="grid grid-cols-2 gap-1">
                <FormField label={t('vars.minValue')}><NumberField mode="required" value={cmd.randomMin} default={cmd.operator === 'random' ? variable?.min ?? 0 : 0} onChange={n => { if (n === undefined) return; updateCommand({ randomMin: n } as any); }} /></FormField>
                <FormField label={t('vars.maxValue')}><NumberField mode="required" value={cmd.randomMax} default={cmd.operator === 'random' ? variable?.max ?? 100 : 100} onChange={n => { if (n === undefined) return; updateCommand({ randomMax: n } as any); }} /></FormField>
            </div>
        ) : showModeSelect && valueMode === 'variable' ? (
            <FormField label={t('vars.valueOtherVariable', 'Which variable?')}>
                <VariablePicker value={cmd.valueVariableId ?? ''} onChange={id => updateCommand({ valueVariableId: id } as any)} allowedTypes={['number']} />
            </FormField>
        ) : showModeSelect && valueMode === 'calc' ? (
            <ValueCalcEditor calc={cmd.calc} onChange={calc => updateCommand({ calc } as any)} project={project} />
        ) : (
            <FormField label={t('vars.value')}>
                {variable?.type === 'boolean' ? (
                    <Select value={cmd.value === false ? 'false' : 'true'} onChange={e => updateCommand({ value: e.target.value === 'true' } as any)}>
                        <option value="true">{resolveBoolLabels(variable, t('vars.true'), t('vars.false')).yes}</option>
                        <option value="false">{resolveBoolLabels(variable, t('vars.true'), t('vars.false')).no}</option>
                    </Select>
                ) : variable?.type === 'number' ? (
                    <TextInput type="number" value={String(cmd.value)} onChange={e => updateCommand({ value: e.target.value } as any)} />
                ) : (
                    <TextInput value={String(cmd.value)} onChange={e => updateCommand({ value: e.target.value } as any)} />
                )}
            </FormField>
        )}
        <VariableWriteRulesEditor project={project} spec={cmd} onChange={patch => updateCommand(patch as any)} />
        <SetVariablePreview variable={variable} operator={cmd.operator} value={cmd.value} randomMin={cmd.randomMin} randomMax={cmd.randomMax}
            valueSource={cmd.valueSource} valueVariableId={cmd.valueVariableId} calc={cmd.calc} />
    </>;
};

const ScreenMiscGroup: React.FC<{ groupId: InspectorGroupId; command: VNCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, command, updateCommand, project, t }) => {
    if (groupId !== 'content') return null;
    const cmd = command as any;
    switch (command.type) {
        case CommandType.ShakeScreen: {
            const persistent = cmd.duration === 0;
            return <>
                <FormField label={t('screen.intensity', { value: cmd.intensity })}>
                    <RangeInput min="1" max="10" value={cmd.intensity} onChange={e => updateCommand({ intensity: parseInt(e.target.value, 10) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    <VarFollowSelect value={cmd.intensityVariableId} onChange={id => updateCommand({ intensityVariableId: id } as any)} project={project} min={1} max={10} mode="run" />
                </FormField>
                <FormField label={t('screen.duration')}>
                    <label className="flex items-center gap-2 mb-2"><input type="checkbox" checked={persistent} onChange={e => updateCommand({ duration: e.target.checked ? 0 : 0.5 } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('screen.persistentShake')}</span></label>
                    {!persistent && <NumberField mode="required" value={cmd.duration} min={0} step={0.1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateCommand({ duration: n } as any); }} />}
                </FormField>
                {persistent && <p className="text-xs text-amber-400/80">{t('screen.shakeWarning')}</p>}
            </>;
        }
        case CommandType.TintScreen:
            return <>
                <FormField label={t('screen.tintColor')}>
                    {/^#/.test(cmd.color || '') || !cmd.color
                        ? <ColorInput value={cmd.color || '#000000'} onChange={val => updateCommand({ color: val } as any)} />
                        : <TextInput type="text" value={cmd.color} onChange={e => updateCommand({ color: e.target.value } as any)} />}
                </FormField>
                <FormField label={t('screen.tintOpacity', { value: cmd.opacity ?? 100, defaultValue: `Opacity (${cmd.opacity ?? 100}%)` })}>
                    <RangeInput min="0" max="100" step="1" value={cmd.opacity ?? 100} onChange={e => updateCommand({ opacity: parseInt(e.target.value, 10) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('screen.tintOpacityHint', 'How strongly the tint covers the screen. 100% = the color as-is.')}</p>
                    <VarFollowSelect value={cmd.opacityVariableId} onChange={id => updateCommand({ opacityVariableId: id } as any)} project={project} min={0} max={100} unit="pct" mode="live" />
                </FormField>
                <FormField label={t('shared.durationSec')}><NumberField mode="required" value={cmd.duration} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ duration: n } as any); }} /></FormField>
            </>;
        case CommandType.ColorGrade:
            return <>
                <FormField label={t('screen.gradeTarget', 'Who changes')}>
                    <Select value={cmd.target || 'scene'} onChange={e => updateCommand({ target: e.target.value } as any)}>
                        <option value="scene">{t('screen.gradeTargetScene', 'The whole scene')}</option>
                        <option value="background">{t('screen.gradeTargetBackground', 'The background')}</option>
                        <option value="character">{t('screen.gradeTargetCharacter', 'One character')}</option>
                    </Select>
                </FormField>
                {cmd.target === 'character' && (
                    <FormField label={t('screen.gradeCharacter', 'Character')}>
                        <Select value={cmd.characterId || ''} onChange={e => updateCommand({ characterId: e.target.value || undefined } as any)}>
                            <option value="">{t('screen.gradeCharacterPick', 'Choose a character…')}</option>
                            {Object.values(project.characters).map((ch: any) => <option key={ch.id} value={ch.id}>{characterEffectLabel(ch)}</option>)}
                        </Select>
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('screen.gradeCharacterHint', 'The character must already be on stage when this runs.')}</p>
                    </FormField>
                )}
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mb-2">
                    <input type="checkbox" checked={!!cmd.clear} onChange={e => updateCommand({ clear: e.target.checked || undefined } as any)} />
                    {t('screen.gradeClear', 'Remove the color mood instead')}
                </label>
                {!cmd.clear && <>
                    <FormField label={t('screen.gradePreset', 'Start from a look')}>
                        <Select value={cmd.preset || ''} onChange={e => {
                            const p = GRADE_PRESETS.find(g => g.id === e.target.value);
                            if (p) updateCommand({ preset: p.id, tintColor: p.tintColor, tintStrength: p.tintStrength, brightness: p.brightness, saturation: p.saturation } as any);
                            else updateCommand({ preset: undefined } as any);
                        }}>
                            <option value="">{t('screen.gradePresetCustom', 'Custom (use the sliders)')}</option>
                            {GRADE_PRESETS.map(p => <option key={p.id} value={p.id}>{t(`screen.gradePreset_${p.id}`, p.name)}</option>)}
                        </Select>
                    </FormField>
                    <FormField label={t('screen.gradeTint', 'Color tint')}>
                        <ColorInput value={cmd.tintColor || '#3352cc'} onChange={val => updateCommand({ tintColor: val, preset: undefined } as any)} />
                    </FormField>
                    <FormField label={t('screen.gradeTintStrength', { value: cmd.tintStrength ?? 0, defaultValue: `Tint strength (${cmd.tintStrength ?? 0}%)` })}>
                        <RangeInput min="0" max="100" step="1" value={cmd.tintStrength ?? 0} onChange={e => updateCommand({ tintStrength: parseInt(e.target.value, 10), preset: undefined } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    </FormField>
                    <FormField label={t('screen.gradeBrightness', { value: cmd.brightness ?? 0, defaultValue: `Darker ↔ Brighter (${cmd.brightness ?? 0})` })}>
                        <RangeInput min="-100" max="100" step="1" value={cmd.brightness ?? 0} onChange={e => updateCommand({ brightness: parseInt(e.target.value, 10), preset: undefined } as any)} className="w-full accent-[var(--accent-lavender)]" />
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('screen.gradeBrightnessHint', 'Unlike a simple dim, plus values genuinely lift dark areas toward white.')}</p>
                    </FormField>
                    <FormField label={t('screen.gradeSaturation', { value: cmd.saturation ?? 100, defaultValue: `Faded ↔ Vivid (${cmd.saturation ?? 100}%)` })}>
                        <RangeInput min="0" max="200" step="1" value={cmd.saturation ?? 100} onChange={e => updateCommand({ saturation: parseInt(e.target.value, 10), preset: undefined } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    </FormField>
                </>}
                <FormField label={t('screen.gradeDuration', 'How long the change takes (seconds)')}>
                    <NumberField mode="required" value={cmd.durationSec} default={0} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ durationSec: n } as any); }} />
                </FormField>
            </>;
        case CommandType.PanZoomScreen:
            return <>
                <FormField label={t('screen.zoom', { value: cmd.zoom })}>
                    <RangeInput min="0.1" max="5" step="0.1" value={cmd.zoom} onChange={e => updateCommand({ zoom: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    <VarFollowSelect value={cmd.zoomVariableId} onChange={id => updateCommand({ zoomVariableId: id } as any)} project={project} min={0.1} max={5} unit="x" mode="run" />
                </FormField>
                <FormField label={t('screen.panX', { value: cmd.panX })}>
                    <RangeInput min="-100" max="100" value={cmd.panX} onChange={e => updateCommand({ panX: parseInt(e.target.value, 10) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    <VarFollowSelect value={cmd.panXVariableId} onChange={id => updateCommand({ panXVariableId: id } as any)} project={project} min={-100} max={100} mode="run" />
                </FormField>
                <FormField label={t('screen.panY', { value: cmd.panY })}>
                    <RangeInput min="-100" max="100" value={cmd.panY} onChange={e => updateCommand({ panY: parseInt(e.target.value, 10) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    <VarFollowSelect value={cmd.panYVariableId} onChange={id => updateCommand({ panYVariableId: id } as any)} project={project} min={-100} max={100} mode="run" />
                </FormField>
                <FormField label={t('shared.durationSec')}><NumberField mode="required" value={cmd.duration} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ duration: n } as any); }} /></FormField>
            </>;
        case CommandType.ResetScreenEffects:
            return <FormField label={t('shared.durationSec')}><NumberField mode="required" value={cmd.duration} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ duration: n } as any); }} /></FormField>;
        case CommandType.AutoSave:
            return <>
                <FormField label={t('flow.autoSaveSlot', 'Save slot')}>
                    <NumberField mode="required" value={(cmd as any).slotNumber} default={0} min={0} step={1} onChange={n => { if (n === undefined) return; updateCommand({ slotNumber: Number.isFinite(n) && n >= 0 ? n : 0 } as any); }} />
                </FormField>
                <p className="text-[10px] text-[var(--text-muted)]">{t('flow.autoSaveHint', 'Saves quietly here. Slot 0 is what the title screen’s Continue button loads.')}</p>
            </>;
        case CommandType.FlashScreen:
            return <>
                <FormField label={t('screen.flashColor')}>
                    {/^#/.test(cmd.color || '') || !cmd.color
                        ? <ColorInput value={cmd.color || '#ffffff'} onChange={val => updateCommand({ color: val } as any)} />
                        : <TextInput type="text" value={cmd.color} onChange={e => updateCommand({ color: e.target.value } as any)} />}
                </FormField>
                <FormField label={t('shared.durationSec')}>
                    <NumberField mode="required" value={cmd.duration} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ duration: n } as any); }} />
                    <VarFollowSelect value={cmd.durationVariableId} onChange={id => updateCommand({ durationVariableId: id } as any)} project={project} min={0.05} max={30} unit="s" mode="run" />
                </FormField>
            </>;
        case CommandType.Lightning: {
            const audioOpts = assetValues(project.audio) as any[];
            const stormMode: string = cmd.storm ?? 'once';
            return <>
                <FormField label={t('fx.stormMode', 'Lightning mode')}>
                    <Select value={stormMode} onChange={e => updateCommand({ storm: e.target.value === 'once' ? undefined : e.target.value } as any)}>
                        <option value="once">{t('fx.stormOnce', 'Single strike')}</option>
                        <option value="continuous">{t('fx.stormContinuous', 'Continuous storm (repeats until stopped)')}</option>
                        <option value="stop">{t('fx.stormStop', 'Stop the storm')}</option>
                    </Select>
                </FormField>
                {stormMode === 'stop' && (
                    <p className="text-xs text-[var(--text-secondary)]">{t('fx.stormStopHint', 'Ends a continuous storm started earlier. Nothing else to set.')}</p>
                )}
                {stormMode !== 'stop' && <>
                {stormMode === 'continuous' && <>
                    <div className="grid grid-cols-2 gap-2">
                        <FormField label={t('fx.stormIntervalMin', 'Shortest wait (s)')}>
                            <NumberField mode="required" value={cmd.intervalMin} default={2} min={0.3} step={0.5} onChange={n => { if (n === undefined) return; updateCommand({ intervalMin: Math.max(0.3, n) } as any); }} />
                        </FormField>
                        <FormField label={t('fx.stormIntervalMax', 'Longest wait (s)')}>
                            <NumberField mode="required" value={cmd.intervalMax} default={8} min={0.3} step={0.5} onChange={n => { if (n === undefined) return; updateCommand({ intervalMax: Math.max(0.3, n) } as any); }} />
                        </FormField>
                    </div>
                    <p className="text-[10px] text-[var(--text-muted)]">{t('fx.stormIntervalHint', 'Time between strikes. Same number in both = steady rhythm; different numbers = random. The story keeps going.')}</p>
                </>}
                <FormField label={t('fx.flashColor')}><ColorOrText value={cmd.color ?? '#EAF2FF'} onChange={v => updateCommand({ color: v } as any)} /></FormField>
                <FormField label={t('fx.brightnessPct', { value: Math.round((cmd.intensity ?? 0.9) * 100) })}>
                    <RangeInput min="0.1" max="1" step="0.05" value={cmd.intensity ?? 0.9} onChange={e => updateCommand({ intensity: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    <VarFollowSelect value={cmd.intensityVariableId} onChange={id => updateCommand({ intensityVariableId: id } as any)} project={project} min={0} max={1} mode={stormMode === 'continuous' ? 'live' : 'run'} />
                </FormField>
                <FormField label={t('fx.strikeLengthSec', 'Flash length (seconds)')}>
                    <NumberField mode="required" value={cmd.duration} default={0.7} min={0.1} step={0.1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateCommand({ duration: n } as any); }} />
                </FormField>
                <p className="text-[10px] text-[var(--text-muted)]">{t('fx.strikeLengthHint', 'How long one flash lasts — not how long the storm goes on. For ongoing lightning, use Continuous storm.')}</p>
                <FormField label={t('fx.flashes')}>
                    <Select value={String(cmd.flashes ?? 2)} onChange={e => updateCommand({ flashes: parseInt(e.target.value, 10) } as any)}>
                        <option value="1">{t('fx.flashSingle')}</option>
                        <option value="2">{t('fx.flashDouble')}</option>
                        <option value="3">{t('fx.flashStormy')}</option>
                    </Select>
                </FormField>
                <FormField label={t('fx.thunderSfx')}>
                    <Select value={cmd.thunderSfxId || ''} onChange={e => updateCommand({ thunderSfxId: e.target.value || null } as any)}>
                        <option value="">{t('fx.none')}</option>
                        {audioOpts.map(a => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                    </Select>
                </FormField>
                <FormField label={t('fx.thunderDelaySec')}><NumberField mode="required" value={cmd.thunderDelay} default={0.6} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ thunderDelay: n } as any); }} /></FormField>
                <NumberField label={t('f06.audio.thunder', 'Thunder volume')} mode="optional" unit="pct" storedIn="none" min={0} max={100} value={cmd.thunderVolume} default={1} onChange={thunderVolume => updateCommand({thunderVolume} as any)} />
                <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.affectsDialogue !== false} onChange={e => updateCommand({ affectsDialogue: e.target.checked } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('fx.flashDialogueToo')}</span></label>
                <p className="text-xs text-[var(--text-secondary)]">{t('fx.lightningHint')}</p>
                </>}
            </>;
        }
        case CommandType.Fireworks: {
            const audioOpts = assetValues(project.audio) as any[];
            const fwColors: string[] = (cmd.colors && cmd.colors.length) ? cmd.colors : [];
            const setColors = (arr: string[]) => updateCommand({ colors: arr } as any);
            const fwPresets: { label: string; colors: string[] }[] = [
                { label: t('fx.presetFestive'), colors: ['#ff3b3b', '#ffd23b', '#3bff6b', '#3b9bff', '#ff7bef'] },
                { label: t('fx.presetWarm'), colors: ['#ff5e3b', '#ffae3b', '#ffd23b', '#fff1a8'] },
                { label: t('fx.presetCool'), colors: ['#3b9bff', '#6b5bff', '#3bffd2', '#b0e0ff'] },
                { label: t('fx.presetGold'), colors: ['#ffd23b', '#ffae3b', '#fff1a8'] },
                { label: t('fx.presetRedGreen'), colors: ['#ff3b3b', '#3bff6b'] },
            ];
            const fwBtn = "px-2 py-0.5 rounded text-[10px] font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-cyan)]/50";
            return <>
                <FormField label={t('fx.burstColors')}>
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap gap-1">
                            {fwPresets.map(p => <button key={p.label} onClick={() => setColors(p.colors)} className={fwBtn}>{p.label}</button>)}
                            <button onClick={() => setColors([])} className={fwBtn} title={t('fx.festiveMixTitle')}>{t('fx.festiveMix')}</button>
                        </div>
                        <div className="flex flex-wrap gap-1.5 items-center">
                            {fwColors.map((c, i) => (
                                <div key={i} className="relative">
                                    <ColorInput value={c} onChange={(val: string) => setColors(fwColors.map((x, idx) => idx === i ? val : x))} className="w-8 h-8 p-0.5" />
                                    <button onClick={() => setColors(fwColors.filter((_, idx) => idx !== i))} className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-4 h-4 text-[10px] leading-none flex items-center justify-center" title={t('fx.removeColor')}>×</button>
                                </div>
                            ))}
                            <button onClick={() => setColors([...fwColors, '#ffd23b'])} className={fwBtn}>{t('fx.addColor')}</button>
                        </div>
                        {fwColors.length === 0 && <p className="text-[11px] text-[var(--text-secondary)]">{t('fx.festiveMixNote')}</p>}
                    </div>
                </FormField>
                <FormField label={t('fx.bursts')}>
                    <NumberField mode="required" value={cmd.bursts} default={3} min={1} max={20} onChange={n => { if (n === undefined) return; updateCommand({ bursts: Math.max(1, n) } as any); }} />
                    <VarFollowSelect value={cmd.burstsVariableId} onChange={id => updateCommand({ burstsVariableId: id } as any)} project={project} min={1} max={20} mode="run" />
                </FormField>
                <FormField label={t('fx.burstHeightPct', { value: Math.round((cmd.burstHeight ?? 0.7) * 100) })}>
                    <RangeInput min="0.1" max="1" step="0.05" value={cmd.burstHeight ?? 0.7} onChange={e => updateCommand({ burstHeight: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    <VarFollowSelect value={cmd.burstHeightVariableId} onChange={id => updateCommand({ burstHeightVariableId: id } as any)} project={project} min={0} max={1} mode="run" />
                </FormField>
                <FormField label={t('shared.durationSec')}><NumberField mode="required" value={cmd.duration} default={2.5} min={0.5} step={0.1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateCommand({ duration: n } as any); }} /></FormField>
                <FormField label={t('fx.brightnessPct', { value: Math.round((cmd.intensity ?? 1) * 100) })}>
                    <RangeInput min="0.2" max="1" step="0.05" value={cmd.intensity ?? 1} onChange={e => updateCommand({ intensity: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    <VarFollowSelect value={cmd.intensityVariableId} onChange={id => updateCommand({ intensityVariableId: id } as any)} project={project} min={0} max={1} mode="run" />
                </FormField>
                <FormField label={t('fx.boomSfx')}>
                    <Select value={cmd.sfxId || ''} onChange={e => updateCommand({ sfxId: e.target.value || null } as any)}>
                        <option value="">{t('fx.none')}</option>
                        {audioOpts.map(a => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                    </Select>
                </FormField>
                <FormField label={t('fx.boomDelaySec')}><NumberField mode="required" value={cmd.sfxDelay} default={0.3} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ sfxDelay: n } as any); }} /></FormField>
                <NumberField label={t('f06.audio.fireworks', 'Fireworks volume')} mode="optional" unit="pct" storedIn="none" min={0} max={100} value={cmd.sfxVolume} default={1} onChange={sfxVolume => updateCommand({sfxVolume} as any)} />
                <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.sfxPerBurst === true} onChange={e => updateCommand({ sfxPerBurst: e.target.checked } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('fx.boomEveryBurst')}</span></label>
                <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.affectsDialogue !== false} onChange={e => updateCommand({ affectsDialogue: e.target.checked } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('fx.showOverDialogue')}</span></label>
                <p className="text-xs text-[var(--text-secondary)]">{t('fx.fireworksHint')}</p>
            </>;
        }
        case CommandType.PlaceLights: {
            const lights: any[] = cmd.lights || [];
            const addLight = (lType: 'candle' | 'star' | 'christmas' | 'sunbeam' | 'shimmer' | 'fireworks') => {
                const n = lights.length;
                const nl: any = {
                    id: `light-${Math.random().toString(36).slice(2, 9)}`,
                    type: lType,
                    x: 25 + (n * 9) % 50,
                    y: 30 + (n * 7) % 35,
                    size: 1, brightness: 1, twinkleSpeed: 1,
                };
                if (lType === 'christmas') { nl.color = '#ff3b3b'; nl.twinkle = 'fade'; }
                if (lType === 'star') { nl.color = '#ffffff'; }
                if (lType === 'sunbeam') Object.assign(nl, { ...SHAPED_LIGHT_DEFAULTS.sunbeam, y: 0 });
                if (lType === 'shimmer') Object.assign(nl, { color: SHAPED_LIGHT_DEFAULTS.shimmer.color, width: SHAPED_LIGHT_DEFAULTS.shimmer.width, height: SHAPED_LIGHT_DEFAULTS.shimmer.height });
                if (lType === 'fireworks') Object.assign(nl, { ...SHAPED_LIGHT_DEFAULTS.fireworks, y: 25 });
                if (lType === 'sunbeam' || lType === 'shimmer' || lType === 'fireworks') delete nl.size;
                updateCommand({ lights: [...lights, nl] } as any);
            };
            const updateLight = (i: number, patch: any) => updateCommand({ lights: lights.map((l, idx) => idx === i ? { ...l, ...patch } : l) } as any);
            const removeLight = (i: number) => updateCommand({ lights: lights.filter((_, idx) => idx !== i) } as any);
            const btnCls = "px-2 py-1 rounded text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-cyan)]/50";
            return <>
                <div className="flex gap-1 flex-wrap mb-1">
                    <button onClick={() => addLight('candle')} className={btnCls}>{t('lights.addCandle')}</button>
                    <button onClick={() => addLight('star')} className={btnCls}>{t('lights.addStar')}</button>
                    <button onClick={() => addLight('christmas')} className={btnCls}>{t('lights.addChristmas')}</button>
                    <button onClick={() => addLight('sunbeam')} className={btnCls}>{t('lights.addSunbeam', '+ Sunbeam')}</button>
                    <button onClick={() => addLight('shimmer')} className={btnCls}>{t('lights.addShimmer', '+ Shimmer')}</button>
                    <button onClick={() => addLight('fireworks')} className={btnCls}>{t('lights.addFireworks', '+ Fireworks')}</button>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{t('lights.placeHint')}</p>
                <FormField label={t('lights.brightnessFollow', 'Brightness of all lights')}>
                    <VarFollowSelect value={cmd.brightnessVariableId} onChange={id => updateCommand({ brightnessVariableId: id } as any)} project={project} min={0} max={2} rangeNote="(1 = as set)" mode="live" />
                </FormField>
                {lights.length === 0 && <p className="text-xs text-[var(--text-secondary)] italic mt-1">{t('lights.none')}</p>}
                {lights.map((l, i) => (
                    <div key={l.id} className="border border-[var(--border-subtle)] rounded p-2 my-1 space-y-1">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold capitalize text-[var(--text-primary)]">{t('lights.itemLabel', { type: t('lights.type' + l.type.charAt(0).toUpperCase() + l.type.slice(1)), n: i + 1 })}</span>
                            <button onClick={() => removeLight(i)} className="text-red-400 text-[11px] hover:underline">{t('lights.remove')}</button>
                        </div>
                        {isShapedLight(l) && <ShapedLightFields light={l} onChange={patch => updateLight(i, patch)} />}
                        {l.type !== 'candle' && !isShapedLight(l) && <FormField label={t('lights.color')}><ColorOrText value={l.color || (l.type === 'star' ? '#ffffff' : '#ff3b3b')} onChange={v => updateLight(i, { color: v })} /></FormField>}
                        {l.type === 'christmas' && <FormField label={t('lights.twinkle')}><Select value={l.twinkle || 'fade'} onChange={e => updateLight(i, { twinkle: e.target.value })}><option value="steady">{t('lights.twinkleSteady')}</option><option value="fade">{t('lights.twinkleFade')}</option><option value="blink">{t('lights.twinkleBlink')}</option><option value="chase">{t('lights.twinkleChase')}</option></Select></FormField>}
                        {!isShapedLight(l) && <FormField label={t('lights.sizeX', { value: (l.size ?? 1).toFixed(1) })}><RangeInput min="0.4" max="3" step="0.1" value={l.size ?? 1} onChange={e => updateLight(i, { size: parseFloat(e.target.value) })} className="w-full accent-[var(--accent-lavender)]" /></FormField>}
                        <FormField label={isShapedLight(l) ? t('lights.speedX', { value: (l.twinkleSpeed ?? 1).toFixed(1) }) : t('lights.twinkleSpeedX', { value: (l.twinkleSpeed ?? 1).toFixed(1) })}><RangeInput min="0.2" max="3" step="0.1" value={l.twinkleSpeed ?? 1} onChange={e => updateLight(i, { twinkleSpeed: parseFloat(e.target.value) })} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                        <FormField label={t('fx.brightnessPct', { value: Math.round((l.brightness ?? 1) * 100) })}><RangeInput min="0.2" max="1" step="0.05" value={l.brightness ?? 1} onChange={e => updateLight(i, { brightness: parseFloat(e.target.value) })} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                        <FormField label={t('lights.position')}>
                            <div className="flex gap-1">
                                <NumberField mode="required" value={Math.round(l.x ?? 0)} onChange={n => { if (n !== undefined) updateLight(i, { x: n }); }} />
                                <NumberField mode="required" value={Math.round(l.y ?? 0)} onChange={n => { if (n !== undefined) updateLight(i, { y: n }); }} />
                            </div>
                        </FormField>
                    </div>
                ))}
                <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.aboveCharacters === true} onChange={e => updateCommand({ aboveCharacters: e.target.checked } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('lights.showInFront')}</span></label>
                <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.lightCharacters === true} onChange={e => updateCommand({ lightCharacters: e.target.checked || undefined, ...(e.target.checked ? {} : { lightStrength: undefined, lightReach: undefined }) } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('lights.lightCharacters', 'Light up characters')}</span></label>
                {cmd.lightCharacters && <div className="grid grid-cols-2 gap-1" data-testid="lights-touch">
                    <FormField label={t('lights.lightStrength', 'Strength (%)')}><NumberField mode="optional" value={cmd.lightStrength !== undefined ? Math.round(cmd.lightStrength * 100) : undefined} default={60} min={0} max={100} step={5} onChange={n => updateCommand({ lightStrength: n === undefined ? undefined : n / 100 } as any)} /></FormField>
                    <FormField label={t('lights.lightReach', 'Reach (% of screen)')}><NumberField mode="optional" value={cmd.lightReach} default={30} min={5} max={100} step={5} onChange={n => updateCommand({ lightReach: n } as any)} /></FormField>
                </div>}
                {cmd.lightCharacters && <p className="text-[10px] text-[var(--text-muted)]">{t('lights.lightCharactersHint', 'Each light brightens the parts of characters near it. Shows when you use Play. A character can opt out in its Shadow and light settings.')}</p>}
            </>;
        }
        case CommandType.ClearLights: {
            return <p className="text-xs text-[var(--text-secondary)]">{t('lights.clearHint')}</p>;
        }
        case CommandType.RemoveFlashlight:
            return <p className="text-xs text-[var(--text-secondary)]">{t('components:helpPanel.commands.RemoveFlashlight.desc')}</p>;
        case CommandType.Flashlight: {
            const audioOpts = assetValues(project.audio) as any[];
            return <>
                <FormField label={t('fx.flashlight')}>
                    <Select value={cmd.enabled ? 'on' : 'off'} onChange={e => updateCommand({ enabled: e.target.value === 'on' } as any)}>
                        <option value="on">{t('fx.turnOn')}</option>
                        <option value="off">{t('fx.turnOff')}</option>
                    </Select>
                </FormField>
                {cmd.enabled && <>
                    <FormField label={t('fx.lightRadiusPct', { value: cmd.radius ?? 22 })}>
                        <RangeInput min="8" max="60" value={cmd.radius ?? 22} onChange={e => updateCommand({ radius: parseInt(e.target.value, 10) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                        <VarFollowSelect value={cmd.radiusVariableId} onChange={id => updateCommand({ radiusVariableId: id } as any)} project={project} min={1} max={100} mode="live" />
                    </FormField>
                    <FormField label={t('fx.edgeSoftnessPct', { value: Math.round((cmd.softness ?? 0.6) * 100) })}><RangeInput min="0" max="1" step="0.05" value={cmd.softness ?? 0.6} onChange={e => updateCommand({ softness: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                    <FormField label={t('fx.darknessPct', { value: Math.round((cmd.darkness ?? 0.85) * 100) })}>
                        <RangeInput min="0.2" max="1" step="0.05" value={cmd.darkness ?? 0.85} onChange={e => updateCommand({ darkness: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                        <VarFollowSelect value={cmd.darknessVariableId} onChange={id => updateCommand({ darknessVariableId: id } as any)} project={project} min={0} max={1} mode="live" />
                    </FormField>
                    <FormField label={t('fx.darkColor')}><ColorOrText value={cmd.color ?? '#000000'} onChange={v => updateCommand({ color: v } as any)} /></FormField>
                    <FormField label={t('fx.playerToggleKey')}><TextInput type="text" value={cmd.toggleKey ?? ''} onChange={e => updateCommand({ toggleKey: e.target.value || undefined } as any)} placeholder={t('hc.egF', 'e.g. f')} maxLength={1} /></FormField>
                    <FormField label={t('fx.soundOnToggle')}>
                        <Select value={cmd.sfxId || ''} onChange={e => updateCommand({ sfxId: e.target.value || null } as any)}>
                            <option value="">{t('fx.none')}</option>
                            {audioOpts.map(a => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                        </Select>
                    </FormField>
                    <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.affectsDialogue !== false} onChange={e => updateCommand({ affectsDialogue: e.target.checked } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('fx.dimDialogueToo')}</span></label>
                    <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.lightCharacters === true} onChange={e => updateCommand({ lightCharacters: e.target.checked || undefined, ...(e.target.checked ? {} : { lightStrength: undefined }) } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('lights.lightCharacters', 'Light up characters')}</span></label>
                    {cmd.lightCharacters && <FormField label={t('lights.lightStrength', 'Strength (%)')}><NumberField mode="optional" value={cmd.lightStrength !== undefined ? Math.round(cmd.lightStrength * 100) : undefined} default={60} min={0} max={100} step={5} onChange={n => updateCommand({ lightStrength: n === undefined ? undefined : n / 100 } as any)} /></FormField>}
                    <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.darkWhenOff === true} onChange={e => updateCommand({ darkWhenOff: e.target.checked } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('fx.keepDarkWhenOff')}</span></label>
                    <div className="text-xs text-[var(--text-secondary)] flex items-start gap-1.5"><span>{t('fx.flashlightShort', 'A circle of light follows the mouse.')}</span><HelpTip topic={t('commands:names.Flashlight', 'Flashlight')}><p>{t('fx.flashlightHint', 'Untick “Dim the dialogue box” to keep the text readable in the dark. With “Keep the screen dark when off”, the toggle key makes the room fully dark instead of lighting it — end it with a Flashlight → Turn off command (it also ends when the scene changes).')}</p></HelpTip></div>
                </>}
            </>;
        }
        case CommandType.Spotlight: {
            const audioOpts = assetValues(project.audio) as any[];
            return <>
                <FormField label={t('fx.spotlight', 'Spotlight')}>
                    <Select value={cmd.enabled ? 'on' : 'off'} onChange={e => updateCommand({ enabled: e.target.value === 'on' } as any)}>
                        <option value="on">{t('fx.turnOn')}</option>
                        <option value="off">{t('fx.turnOff')}</option>
                    </Select>
                </FormField>
                {cmd.enabled && <>
                    <FormField label={t('fx.spotlightName', 'Spotlight name (use different names for multiple beams)')}><TextInput type="text" value={cmd.spotlightId ?? 'main'} onChange={e => updateCommand({ spotlightId: e.target.value || 'main' } as any)} placeholder="main" /></FormField>
                    <SpotlightPlacementField cmd={cmd} updateCommand={updateCommand} project={project} t={t} />
                    <FormField label={`${t('fx.beamWidth', 'Beam width (far end)')} (${cmd.beamWidth ?? 45}%)`}><RangeInput min="5" max="100" value={cmd.beamWidth ?? 45} onChange={e => updateCommand({ beamWidth: parseInt(e.target.value, 10) } as any)} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                    <FormField label={`${t('fx.beamSourceWidth', 'Source width')} (${cmd.sourceWidth ?? 8}%)`}><RangeInput min="0" max="60" value={cmd.sourceWidth ?? 8} onChange={e => updateCommand({ sourceWidth: parseInt(e.target.value, 10) } as any)} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                    <FormField label={`${t('fx.beamHeight', 'Beam length / reach')} (${cmd.height ?? 100}%)`}><RangeInput min="10" max="200" value={cmd.height ?? 100} onChange={e => updateCommand({ height: parseInt(e.target.value, 10) } as any)} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                    <FormField label={`${t('fx.beamFalloff', 'Edge softness')} (${Math.round((cmd.falloff ?? 0.5) * 100)}%)`}><RangeInput min="0" max="1" step="0.05" value={cmd.falloff ?? 0.5} onChange={e => updateCommand({ falloff: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                    <FormField label={`${t('fx.darknessOutsideBeam', 'Darkness outside the beam')} (${Math.round((cmd.intensity ?? 0.85) * 100)}%)`}><RangeInput min="0.2" max="1" step="0.05" value={cmd.intensity ?? 0.85} onChange={e => updateCommand({ intensity: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                    <FormField label={t('fx.beamColor', 'Beam color')}><ColorOrText value={cmd.color ?? '#fff3d6'} onChange={v => updateCommand({ color: v } as any)} /></FormField>
                    <CollapsibleSection title={t('fx.secMouse', 'Follows the mouse')} summary={cmd.followMouse !== false ? t('fx.on', 'on') : t('fx.off', 'off')}>
                        <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.followMouse !== false} onChange={e => updateCommand({ followMouse: e.target.checked } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('fx.spotlightSwivel', 'Swivel the beam toward the mouse')}</span></label>
                        {cmd.followMouse !== false && <FormField label={`${t('fx.spotlightSwivelMax', 'Max swivel')} (${cmd.swivelMax ?? 30}°)`}><RangeInput min="0" max="80" value={cmd.swivelMax ?? 30} onChange={e => updateCommand({ swivelMax: parseInt(e.target.value, 10) } as any)} className="w-full accent-[var(--accent-lavender)]" /></FormField>}
                    </CollapsibleSection>
                    <CollapsibleSection title={t('fx.secKey', 'Player on/off key')} summary={cmd.toggleKey ? String(cmd.toggleKey).toUpperCase() : t('hc.noneLower', 'none')}>
                        <FormField label={t('fx.playerToggleKey')}><TextInput type="text" value={cmd.toggleKey ?? ''} onChange={e => updateCommand({ toggleKey: e.target.value || undefined } as any)} placeholder={t('hc.egF', 'e.g. f')} maxLength={1} /></FormField>
                        <FormField label={t('fx.soundOnToggle')}>
                            <Select value={cmd.sfxId || ''} onChange={e => updateCommand({ sfxId: e.target.value || null } as any)}>
                                <option value="">{t('fx.none')}</option>
                                {audioOpts.map(a => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                            </Select>
                        </FormField>
                    </CollapsibleSection>
                    <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.affectsDialogue !== false} onChange={e => updateCommand({ affectsDialogue: e.target.checked } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('fx.dimDialogueToo')}</span></label>
                    <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={cmd.lightCharacters === true} onChange={e => updateCommand({ lightCharacters: e.target.checked || undefined, ...(e.target.checked ? {} : { lightStrength: undefined }) } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('lights.lightCharacters', 'Light up characters')}</span></label>
                    {cmd.lightCharacters && <FormField label={t('lights.lightStrength', 'Strength (%)')}><NumberField mode="optional" value={cmd.lightStrength !== undefined ? Math.round(cmd.lightStrength * 100) : undefined} default={60} min={0} max={100} step={5} onChange={n => updateCommand({ lightStrength: n === undefined ? undefined : n / 100 } as any)} /></FormField>}
                    <p className="text-xs text-[var(--text-secondary)]">{t('fx.spotlightHint', 'Darkens the screen except a beam of light. “Swivel” makes it aim at the mouse; a toggle key lets players turn it on and off.')}</p>
                </>}
            </>;
        }
        case CommandType.SetScreenOverlayEffect: {
            const effectType = cmd.effectType as string;
            const intensity = typeof cmd.intensity === 'number' ? cmd.intensity : 0;
            const supportsColor = ['sunbeams', 'shimmer', 'rain', 'snowAsh', 'fog', 'haze', 'smoke', 'fireworks'].includes(effectType) || !!pluginManager.getEffect(effectType);
            const defaultColors: Record<string, string> = { glitch: '#33FF66', sunbeams: '#FFDC8C', shimmer: '#FFFFFF', rain: '#B4D2FF', snowAsh: '#FFFFFF', fog: '#CDD2D8', haze: '#E1DED2', smoke: '#46484C', fireworks: '#FFD23B' };
            const effectColor = cmd.color || defaultColors[effectType] || '#FFFFFF';
            const overlayDuration = typeof cmd.duration === 'number' ? cmd.duration : 0;
            const isPersistent = overlayDuration === 0;
            return <>
                <FormField label={t('screen.effect')}>
                    <Select value={effectType} onChange={e => {
                        const next = e.target.value;
                        const keepsEnhanced = ENHANCED_OVERLAY_TYPES.has(next);
                        updateCommand({ effectType: next, color: undefined, ...(keepsEnhanced ? {} : { effectStyle: undefined }) } as any);
                    }}>
                        <option value="crtScanlines">{t('screen.effects.crtScanlines')}</option>
                        <option value="chromaticGlitch">{t('screen.effects.chromaticGlitch')}</option>
                        <option value="glitch">{t('screen.effects.glitch', 'Glitch (corruption)')}</option>
                        <option value="sunbeams">{t('screen.effects.sunbeams')}</option>
                        <option value="shimmer">{t('screen.effects.shimmer')}</option>
                        <option value="rain">{t('screen.effects.rain')}</option>
                        <option value="snowAsh">{t('screen.effects.snowAsh')}</option>
                        <option value="fog">{t('fx.effectFog')}</option>
                        <option value="haze">{t('fx.effectHaze')}</option>
                        <option value="smoke">{t('fx.effectSmoke')}</option>
                        <option value="fireworks">{t('fx.effectFireworks')}</option>
                        {pluginManager.getRegisteredEffects().filter(e => typeof e.render === 'function').map(e => (
                            <option key={e.type} value={e.type}>🧩 {e.displayName}</option>
                        ))}
                    </Select>
                </FormField>
                <FormField label={t('screen.intensityPct', { value: Math.round(intensity * 100) })}>
                    <RangeInput min="0" max="1" step="0.01" value={intensity} onChange={e => updateCommand({ intensity: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" />
                    <VarFollowSelect value={cmd.intensityVariableId} onChange={id => updateCommand({ intensityVariableId: id } as any)} project={project} min={0} max={1} mode="live" />
                </FormField>
                {supportsColor && (
                    <FormField label={t('screen.color')}>
                        <div className="flex items-center gap-2">
                            <ColorInput value={effectColor} onChange={val => updateCommand({ color: val } as any)} className="w-10 h-10" />
                            <TextInput value={effectColor} onChange={e => updateCommand({ color: e.target.value } as any)} placeholder="#FFFFFF" className="flex-1" />
                            <button type="button" onClick={() => updateCommand({ color: undefined } as any)} className="px-2 py-1 text-xs bg-[var(--bg-tertiary)] rounded" title={t('screen.reset')}>{t('screen.reset')}</button>
                        </div>
                    </FormField>
                )}
                {effectType === 'snowAsh' && (
                    <FormField label={t('screen.mode')}>
                        <Select value={cmd.variant || 'snow'} onChange={e => updateCommand({ variant: e.target.value } as any)}>
                            <option value="snow">{t('screen.snow')}</option>
                            <option value="ash">{t('screen.ash')}</option>
                        </Select>
                    </FormField>
                )}
                {['fog', 'haze', 'smoke'].includes(effectType) && (
                    <>
                        <label className="flex items-center gap-2 my-1"><input type="checkbox" checked={!!cmd.params?.aboveCharacters} onChange={e => updateCommand({ params: { ...cmd.params, aboveCharacters: e.target.checked } } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('fx.renderInFront')}</span></label>
                        <FormField label={t('screenFx.density', 'Density')}>
                            <RangeInput min={0} max={1} step={0.01}
                                value={cmd.params?.particleDensity ?? 0.5}
                                onChange={e => updateCommand({ params: { ...cmd.params, particleDensity: parseFloat(e.target.value) } } as any)} />
                        </FormField>
                    </>
                )}
                {effectType === 'glitch' && (
                    <>
                        <FormField label={t('screen.glitchColors', 'Glitch colours')}>
                            <div className="flex flex-wrap gap-1.5 items-center">
                                {(cmd.params?.colors?.length ? cmd.params.colors : [cmd.color || '#33FF66']).map((c: string, i: number, all: string[]) => (
                                    <div key={i} className="relative">
                                        <ColorInput value={c} onChange={(val: string) => updateCommand({ params: { ...cmd.params, colors: all.map((x, idx) => idx === i ? val : x) } } as any)} className="w-8 h-8 p-0.5" />
                                        {all.length > 1 && (
                                            <button onClick={() => updateCommand({ params: { ...cmd.params, colors: all.filter((_, idx) => idx !== i) } } as any)} className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-4 h-4 text-[10px] leading-none flex items-center justify-center" title={t('fx.removeColor')}>×</button>
                                        )}
                                    </div>
                                ))}
                                <button onClick={() => updateCommand({ params: { ...cmd.params, colors: [...(cmd.params?.colors?.length ? cmd.params.colors : [cmd.color || '#33FF66']), '#ff4d9d'] } } as any)} className="text-xs px-2 py-1 rounded-md border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-white">{t('fx.addColor')}</button>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)] mt-1">{t('screen.glitchColorsHint', 'The corrupted slices alternate through these colours.')}</p>
                        </FormField>
                        <FormField label={t('screen.glitchBlockiness', 'Slice size')}>
                            <RangeInput min="0" max="1" step="0.01" value={cmd.params?.blockiness ?? 0.5}
                                onChange={e => updateCommand({ params: { ...cmd.params, blockiness: parseFloat(e.target.value) } } as any)}
                                className="w-full accent-[var(--accent-lavender)]" />
                            <p className="text-xs text-[var(--text-secondary)] mt-1">{t('screen.glitchBlockinessHint', 'Left = fine tearing, right = big chunky blocks.')}</p>
                        </FormField>
                        <FormField label={t('screen.glitchAberration', 'Colour fringing')}>
                            <RangeInput min="0" max="1" step="0.01" value={cmd.params?.chromaticSpread ?? 0.5}
                                onChange={e => updateCommand({ params: { ...cmd.params, chromaticSpread: parseFloat(e.target.value) } } as any)}
                                className="w-full accent-[var(--accent-lavender)]" />
                        </FormField>
                        <FormField label={t('screen.glitchSpeed', 'Burst speed')}>
                            <RangeInput min="0" max="1" step="0.01" value={cmd.params?.speed ?? 0.5}
                                onChange={e => updateCommand({ params: { ...cmd.params, speed: parseFloat(e.target.value) } } as any)}
                                className="w-full accent-[var(--accent-lavender)]" />
                        </FormField>
                    </>
                )}
                <FormField label={t('screen.duration')}>
                    <label className="flex items-center gap-2 mb-2"><input type="checkbox" checked={isPersistent} onChange={e => updateCommand({ duration: e.target.checked ? 0 : 5 } as any)} /><span className="text-xs text-[var(--text-primary)]">{t('screen.persistentShort')}</span></label>
                    {!isPersistent && <NumberField mode="required" value={overlayDuration} min={0.1} step={0.5} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateCommand({ duration: n } as any); }} />}
                    {!isPersistent && <p className="text-xs text-[var(--text-secondary)] mt-1">{t('screen.autoRemoveHint')}</p>}
                </FormField>
                <p className="text-xs text-[var(--text-secondary)]">{t('screen.tip')}</p>
            </>;
        }
        case CommandType.ShowScreen:
            return <>
                <FormField label={t('screen.uiScreen')}>
                    <Select value={cmd.screenId} onChange={e => updateCommand({ screenId: e.target.value } as any)}>
                        <option value="">{Object.keys(project.uiScreens).length === 0 ? t('screen.noUIScreens') : t('screen.selectScreen', 'Select a screen…')}</option>
                        {Object.values(project.uiScreens).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </Select>
                </FormField>
                {offersWhileOpen(project, cmd.screenId) && <WhileOpenSetting screenId={cmd.screenId} shared />}
            </>;
        case CommandType.HideScreen:
            return <FormField label={t('screen.hideWhich', 'Screen to hide')}>
                <Select value={cmd.all ? '__all__' : (cmd.screenId || '')} onChange={e => { const v = e.target.value; if (v === '__all__') updateCommand({ all: true, screenId: '' } as any); else updateCommand({ all: false, screenId: v } as any); }}>
                    <option value="">{t('screen.hideTopmost', 'The most recent screen')}</option>
                    <option value="__all__">{t('screen.hideAll', 'All open screens')}</option>
                    {Object.values(project.uiScreens).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
            </FormField>;
        case CommandType.Label:
        case CommandType.JumpToLabel:
            return <FormField label={t('screen.labelId')}><TextInput value={cmd.labelId} onChange={e => updateCommand({ labelId: e.target.value } as any)} /></FormField>;
        default:
            return null;
    }
};

const HideTargetGroup: React.FC<{ groupId: InspectorGroupId; command: VNCommand; updateCommand: UpdateCommand; project: VNProject; t: any; ctx?: GroupCtx }> = ({ groupId, command, updateCommand, project, t, ctx }) => {
    const c = command as any;
    if (groupId === 'animation' && command.type !== CommandType.HideHotSpot) {
        return <>
            <TransitionFields transition={c.transition} duration={c.duration} onUpdate={updateCommand as any} />
            {command.type === CommandType.HideButton && c.transition && c.transition !== 'instant' && <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('button.clickableWhileLeaving', 'Players can still click it while it fades or slides away.')}</p>}
        </>;
    }
    if (groupId !== 'content') return null;
    const picker = (label: string, placeholder: string, type: CommandType, describe: (cmd: any) => string) => {
        const groups = showTargetGroups(project, ctx, type, describe, t);
        const empty = groups.length === 0;
        return (
            <FormField label={label}>
                <Select value={c.targetCommandId || ''} onChange={e => updateCommand({ targetCommandId: e.target.value } as any)}>
                    <option value="">{placeholder}</option>
                    {groups.map(g => (
                        <optgroup key={g.label} label={g.label}>
                            {g.opts.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                        </optgroup>
                    ))}
                </Select>
                {empty && (
                    <p className="text-[10px] text-amber-400 mt-1">
                        {t('overlay.nothingToHide', 'Nothing to hide yet — add the matching Show command first.')}
                    </p>
                )}
            </FormField>
        );
    };
    switch (command.type) {
        case CommandType.HideText:
            return picker(t('overlay.targetText'), t('overlay.selectText'), CommandType.ShowText,
                o => `"${startOfText(o.text || '', 40)}..."`);
        case CommandType.HideImage:
            return picker(t('overlay.targetImage'), t('overlay.selectImage'), CommandType.ShowImage, o =>
                (project.images as any)[o.imageId]?.name || (project.backgrounds as any)[o.imageId]?.name || t('overlay.unknownImage', 'Unknown image'));
        case CommandType.HideButton:
            return picker(t('button.targetButton'), t('button.selectButton'), CommandType.ShowButton,
                o => `"${o.text}"`);
        case CommandType.HideHotSpot:
            return picker(t('overlay.targetHotSpot', 'Hot spot to hide'), t('overlay.selectHotSpot', 'Pick a hot spot…'), CommandType.ShowHotSpot,
                o => o.name || o.id);
        default:
            return null;
    }
};

export const PhonePortraitPicker: React.FC<{ senderId: VNID | 'player'; value?: PhonePortraitSource; onChange: (v: PhonePortraitSource | undefined) => void; project: VNProject; t: any }> = ({ senderId, value, onChange, project, t }) => {
    if (senderId === 'player') return null;
    const character = (project.characters as any)?.[senderId];
    const expressions = character ? Object.values(character.expressions || {}) as any[] : [];
    const mode = value?.mode || 'base';
    return (
        <FormField label={t('phoneCmd.portrait', 'Avatar / portrait')}>
            <Select value={mode} onChange={e => {
                const m = e.target.value as 'base' | 'expression' | 'custom';
                onChange(m === 'base' ? undefined : { ...value, mode: m });
            }}>
                <option value="base">{t('phoneCmd.portraitBase', 'Base sprite (default)')}</option>
                <option value="expression">{t('phoneCmd.portraitPose', 'A pose / expression')}</option>
                <option value="custom">{t('phoneCmd.portraitCustom', 'Custom image')}</option>
            </Select>
            {mode === 'expression' && (
                <div className="mt-1 space-y-1">
                    <Select value={value?.expressionId || ''} onChange={e => onChange({ ...value, mode: 'expression', expressionId: (e.target.value || undefined) as VNID })}>
                        <option value="">{t('phoneCmd.portraitPosePick', 'Pick a pose…')}</option>
                        {expressions.map(ex => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
                    </Select>
                    <label className="flex items-center gap-1">
                        <input type="checkbox" checked={!!value?.hideBase} onChange={e => onChange({ ...value, mode: 'expression', hideBase: e.target.checked || undefined })} className="w-4 h-4" />
                        <span className="text-xs text-[var(--text-secondary)]">{t('phoneCmd.portraitHideBase', 'Hide base sprite (pose is a full standalone sprite)')}</span>
                    </label>
                </div>
            )}
            {mode === 'custom' && (
                <div className="mt-1">
                    <AssetSelector label={t('phoneCmd.portraitImage', 'Portrait image')} assetType="images" value={value?.customImage?.id || null} allowVideo onChange={id => onChange({ ...value, mode: 'custom', customImage: id ? { type: 'image', id: id as VNID } : null })} />
                </div>
            )}
        </FormField>
    );
};

export const phoneMediaRef = (project: VNProject, id: VNID | null): { type: 'image' | 'video'; id: VNID } | null => {
    if (!id) return null;
    const isVid = !!(project.videos as any)?.[id] || !!((project.images as any)?.[id]?.videoUrl) || !!((project.backgrounds as any)?.[id]?.videoUrl);
    return { type: isVid ? 'video' : 'image', id };
};

const truncPreview = (s: string | undefined, n = 34): string => {
    const v = (s || '').trim();
    return v.length > n ? `${startOfText(v, n - 1)}…` : v;
};
const phoneSpeakerName = (project: VNProject, id: VNID | 'player', t: any): string =>
    id === 'player' ? t('phoneCmd.player', 'Player (you)') : ((project.characters as any)?.[id]?.name || '?');
const phoneLineBadges = (line: any): string => {
    const b: string[] = [];
    if (line.voiceAudioId) b.push('🎙');
    if (line.image) b.push('📷');
    if (line.conditions?.length) b.push('⚑');
    if (line.replies?.length) b.push(`↩${line.replies.length}`);
    return b.length ? ` ${b.join(' ')}` : '';
};
const phonePortraitSummary = (cmd: any, t: any): string => {
    const bits: string[] = [];
    if (cmd.image) bits.push(t('phoneCmd.sumPhoto', 'photo attached'));
    const m = cmd.portrait?.mode;
    if (m === 'expression' || m === 'custom') bits.push(t('phoneCmd.sumPortrait', 'custom portrait'));
    return bits.length ? bits.join(' · ') : t('phoneCmd.sumNone', 'none');
};

const ITEM_COMMAND_TYPES = new Set<string>([CommandType.GiveItem, CommandType.UseItem, CommandType.DestroyItem, CommandType.RestockCollection, CommandType.BuyItem, CommandType.SellItem]);
const ItemCommandGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const itemArr = Object.values(project.items || {}) as any[];
    const collArr = Object.values(project.itemCollections || {}) as any[];
    const trade = cmd.type === CommandType.BuyItem || cmd.type === CommandType.SellItem;
    if (groupId === 'logic') {
        if (cmd.type === CommandType.UseItem) return <ItemOutcomeFields project={project} value={cmd} onChange={updateCommand as any} />;
        if (trade) return <ItemOutcomeFields project={project} value={cmd} trade onChange={updateCommand as any} />;
        return null;
    }
    if (groupId !== 'content') return null;
    const itemPicker = (
        <FormField label={t('item.item')}>
            <Select value={cmd.itemId || ''} onChange={e => updateCommand({ itemId: e.target.value } as any)}>
                {itemArr.length === 0 && <option value="">{t('item.noItems')}</option>}
                {itemArr.map(it => <option key={it.id} value={it.id}>{it.name}</option>)}
            </Select>
        </FormField>
    );
    const listPicker = (label: string) => (
        <FormField label={label}>
            <Select value={cmd.collectionId || ''} onChange={e => updateCommand({ collectionId: e.target.value } as any)}>
                {collArr.length === 0 && <option value="">{t('item.noItemLists')}</option>}
                {collArr.map(col => <option key={col.id} value={col.id}>{col.name}</option>)}
            </Select>
        </FormField>
    );
    if (cmd.type === CommandType.RestockCollection) return <>
        {listPicker(t('item.itemList'))}
        <p className="text-[11px] text-[var(--text-muted)]">{t('item.restockHint')}</p>
    </>;
    if (trade) return <>
        {itemPicker}
        {listPicker(cmd.type === CommandType.BuyItem ? t('item.shopListBuy') : t('item.shopListSell'))}
        <p className="text-[11px] text-[var(--text-muted)]">{t('item.buySellHint')}</p>
    </>;
    const showQty = cmd.type !== CommandType.UseItem && !cmd.all;
    return <>
        {itemPicker}
        {cmd.type === CommandType.DestroyItem && (
            <label className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <input type="checkbox" checked={!!cmd.all} onChange={e => updateCommand({ all: e.target.checked || undefined } as any)} /> {t('item.destroyAll')}
            </label>
        )}
        {showQty && (
            <FormField label={t('item.quantity')}><NumberField mode="required" value={cmd.quantity} default={1} min={1} onChange={n => { if (n === undefined) return; updateCommand({ quantity: Math.max(1, n) } as any); }} /></FormField>
        )}
    </>;
};

const WAIT_MODE_PATCH: Record<'timed' | 'timeOrClick' | 'click' | 'items' | 'condition', (seed: () => string[]) => Record<string, unknown>> = {
    timed: () => ({ waitForInput: false, waitIndefinitelyForInput: false, waitForItems: false, waitForCondition: false }),
    timeOrClick: () => ({ waitForInput: true, waitIndefinitelyForInput: false, waitForItems: false, waitForCondition: false }),
    click: () => ({ waitIndefinitelyForInput: true, waitForInput: false, waitForItems: false, waitForCondition: false }),
    items: (seed: () => string[]) => ({ waitForItems: true, waitForInput: false, waitIndefinitelyForInput: false, waitForCondition: false, targetItemIds: seed() }),
    condition: () => ({ waitForCondition: true, waitForItems: false, waitForInput: false, waitIndefinitelyForInput: false }),
};

const ColorOrText: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) =>
    !value || /^#/.test(value)
        ? <ColorInput value={value || '#000000'} onChange={onChange} />
        : <TextInput type="text" value={value} onChange={e => onChange(e.target.value)} />;

const PhoneChatPicker: React.FC<{ cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ cmd, updateCommand, project, t }) => {
    const groups = project.ui.phoneGroups || [];
    if (!groups.length && !cmd.chatGroupId) return null;
    const group = groups.find(g => g.id === cmd.chatGroupId);
    const notMember = !!group && !!cmd.senderId && cmd.senderId !== 'player' && !(group.memberIds || []).includes(cmd.senderId);
    return (
        <FormField label={t('phoneCmd.chat', 'Chat')}>
            <Select value={cmd.chatGroupId || ''} onChange={e => updateCommand({ chatGroupId: e.target.value || undefined } as any)}>
                <option value="">{cmd.senderId === 'player' ? t('phoneCmd.chatOpen', 'The open chat') : t('phoneCmd.chatOwn', 'Their own chat')}</option>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name || t('phoneCmd.unnamedGroup', 'Unnamed group')}</option>)}
                {cmd.chatGroupId && !group && <option value={cmd.chatGroupId}>{t('phoneCmd.missingGroup', '(deleted group)')}</option>}
            </Select>
            {notMember && <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('phoneCmd.notInGroup', 'Not a member when the game starts.')}</p>}
        </FormField>
    );
};

const PhoneGroupEventGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    if (groupId !== 'content') return null;
    const groups = project.ui.phoneGroups || [];
    const event = cmd.event || 'note';
    return <>
        {!groups.length && <p className="text-[10px] text-[var(--text-muted)]">{t('phoneCmd.noGroupsYet', 'No group chats yet. Add one in In-Game UI → Phone → Group chats.')}</p>}
        <FormField label={t('phoneCmd.groupChat', 'Group chat')}>
            <Select value={cmd.chatGroupId || ''} onChange={e => updateCommand({ chatGroupId: e.target.value } as any)}>
                <option value="">{t('phoneCmd.pickGroup', '— pick a group —')}</option>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name || t('phoneCmd.unnamedGroup', 'Unnamed group')}</option>)}
                {cmd.chatGroupId && !groups.some(g => g.id === cmd.chatGroupId) && <option value={cmd.chatGroupId}>{t('phoneCmd.missingGroup', '(deleted group)')}</option>}
            </Select>
        </FormField>
        <FormField label={t('phoneCmd.groupEvent', 'What happens')}>
            <Select value={event} onChange={e => updateCommand({ event: e.target.value } as any)}>
                <option value="joined">{t('phoneCmd.groupJoined', 'Someone joins')}</option>
                <option value="left">{t('phoneCmd.groupLeft', 'Someone leaves')}</option>
                <option value="renamed">{t('phoneCmd.groupRenamed', 'Someone renames it')}</option>
                <option value="note">{t('phoneCmd.groupNote', 'A note line')}</option>
            </Select>
        </FormField>
        {event !== 'note' && (
            <FormField label={t('phoneCmd.groupWho', 'Who')}>
                <SearchableSelect options={phoneSenderOptions(project, t)} value={cmd.characterId || 'player'} onChange={v => updateCommand({ characterId: v } as any)} />
            </FormField>
        )}
        {event === 'renamed' && (
            <FormField label={t('phoneCmd.groupNewName', 'New name')}>
                <TextInput value={cmd.newName || ''} onChange={e => updateCommand({ newName: e.target.value } as any)} />
            </FormField>
        )}
        {event === 'note' && (
            <FormField label={t('phoneCmd.groupNoteText', 'Note')}>
                <TextInput value={cmd.text || ''} placeholder={t('phoneCmd.groupNotePh', 'e.g. Kit pinned a message')} onChange={e => updateCommand({ text: e.target.value } as any)} />
            </FormField>
        )}
        <p className="text-[10px] text-[var(--text-muted)]">{t('phoneCmd.groupEventHint', 'Adds a grey line to the group. Joins, leaves and new names last for the rest of the game.')}</p>
    </>;
};

const ShowPhoneTextGroup: React.FC<{ groupId: InspectorGroupId; cmd: ShowPhoneTextCommand; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    if (groupId !== 'content') return null;
    const senderOptions = [
        { value: 'player', label: t('phoneCmd.player', 'Player (you)') },
        ...Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })),
    ];
    const choices = cmd.choices || [];
    const updateChoice = (i: number, patch: Partial<ChoiceOption>) => updateCommand({ choices: choices.map((c, idx) => idx === i ? { ...c, ...patch } : c) } as any);
    const addChoice = () => updateCommand({ choices: [...choices, { id: `pc-${Math.random().toString(36).slice(2, 9)}`, text: 'Reply', actions: [] }] } as any);
    const removeChoice = (i: number) => updateCommand({ choices: choices.filter((_, idx) => idx !== i) } as any);
    return <>
        <FormField label={t('phoneCmd.sender', 'Sender')}>
            <SearchableSelect options={senderOptions} value={cmd.senderId} onChange={(v) => updateCommand({ senderId: v } as any)} />
        </FormField>
        <PhoneChatPicker cmd={cmd} updateCommand={updateCommand} project={project} t={t} />
        <FormField label={t('phoneCmd.message', 'Message')}>
            <TextArea rows={5} value={cmd.text} onChange={e => updateCommand({ text: e.target.value } as any)} />
        </FormField>
        <div className="space-y-1.5">
            <CollapsibleSection title={t('phoneCmd.photoPortrait', 'Photo & portrait')} summary={phonePortraitSummary(cmd, t)}>
                <PhonePortraitPicker senderId={cmd.senderId} value={cmd.portrait} onChange={(p) => updateCommand({ portrait: p } as any)} project={project} t={t} />
                <AssetSelector label={t('phoneCmd.attachPhoto', 'Attach photo / video (optional)')} assetType="images" stillOnly value={cmd.image?.id || null} onChange={id => updateCommand({ image: phoneMediaRef(project, id) } as any)} />
                {cmd.image && <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('phoneCmd.attachHint', 'Shows in the bubble (tap = fullscreen) and saves into the phone Gallery. Message text is optional.')}</p>}
            </CollapsibleSection>
            <CollapsibleSection title={t('phoneCmd.repliesShort', 'Replies')} badge={String(choices.length)}
                summary={choices[0] ? `"${truncPreview(choices[0].text)}"` : t('phoneCmd.sumNone', 'none')}
                hint={choices.length === 0 ? t('phoneCmd.repliesHint', 'The player taps a reply, its actions run, and the scene continues. Leave empty for a one-way message.') : choices.length > 0 && choices.every((r: any) => r.conditions?.length) ? t('phoneCmd.repliesAllLocked', 'Every reply has a condition. Until one fits, nothing can be tapped and this waits.') : undefined}
                action={<button onClick={addChoice} className="p-1 rounded bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)]" title={t('phoneCmd.addReply', 'Add reply')}><PlusIcon className="w-3 h-3" /></button>}>
                <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('phoneCmd.repliesHint', 'The player taps a reply, its actions run, and the scene continues. Leave empty for a one-way message.')}</p>
                {choices.length > 0 && choices.every((r: any) => r.conditions?.length) && <p className="text-[10px] text-amber-400/90 mb-1">{t('phoneCmd.repliesAllLocked', 'Every reply has a condition. Until one fits, nothing can be tapped and this waits.')}</p>}
                {choices.map((c, i) => (
                    <div key={c.id} className="border border-[var(--border-subtle)] rounded p-1.5 mb-1 space-y-1">
                        <div className="flex gap-1 items-center">
                            <div className="flex-1 min-w-0"><TextInput value={c.text} onChange={e => updateChoice(i, { text: e.target.value })} /></div>
                            <button onClick={() => removeChoice(i)} className="p-1 text-red-400 hover:text-red-300 flex-shrink-0" title={t('phoneCmd.removeReply', 'Remove')}><TrashIcon className="w-3 h-3" /></button>
                        </div>
                        <UIActionsListEditor actions={c.actions || []} project={project} onChange={(acts) => updateChoice(i, { actions: acts })} label={t('phoneCmd.replyActions', 'Reply actions')} />
                        <ConditionsEditor collapsible title={t('f10.replyConditions', 'Offer this reply only if…')} project={project} conditions={c.conditions} onChange={conditions => updateChoice(i, { conditions })} />
                    </div>
                ))}
            </CollapsibleSection>
        </div>
    </>;
};

export const phoneSenderOptions = (project: VNProject, t: any) => [
    { value: 'player', label: t('phoneCmd.player', 'Player (you)') },
    ...Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) })),
];

const PhoneIncomingTextGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    if (groupId !== 'content') return null;
    const replies = cmd.replies || [];
    const setReplies = (r: any[]) => updateCommand({ replies: r } as any);
    const updateReply = (i: number, patch: any) => setReplies(replies.map((r: any, idx: number) => idx === i ? { ...r, ...patch } : r));
    const addReply = () => setReplies([...replies, { id: `pr-${Math.random().toString(36).slice(2, 9)}`, text: 'Reply', followUps: [], actions: [] }]);
    const removeReply = (i: number) => setReplies(replies.filter((_: any, idx: number) => idx !== i));
    return <>
        <FormField label={t('phoneCmd.sender', 'Sender')}>
            <SearchableSelect options={phoneSenderOptions(project, t)} value={cmd.senderId} onChange={v => updateCommand({ senderId: v } as any)} />
        </FormField>
        <PhoneChatPicker cmd={cmd} updateCommand={updateCommand} project={project} t={t} />
        <FormField label={t('phoneCmd.message', 'Message')}>
            <TextArea rows={5} value={cmd.text || ''} onChange={e => updateCommand({ text: e.target.value } as any)} />
        </FormField>
        <div className="space-y-1.5">
            <CollapsibleSection title={t('phoneCmd.photoPortrait', 'Photo & portrait')} summary={phonePortraitSummary(cmd, t)}>
                <PhonePortraitPicker senderId={cmd.senderId} value={cmd.portrait} onChange={p => updateCommand({ portrait: p } as any)} project={project} t={t} />
                <AssetSelector label={t('phoneCmd.attachPhoto', 'Attach photo / video (optional)')} assetType="images" stillOnly value={cmd.image?.id || null} onChange={id => updateCommand({ image: phoneMediaRef(project, id) } as any)} />
                {cmd.image && <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('phoneCmd.attachHint', 'Shows in the bubble (tap = fullscreen) and saves into the phone Gallery. Message text is optional.')}</p>}
            </CollapsibleSection>
            <CollapsibleSection title={t('phoneCmd.deliverySound', 'Delivery & sound')}
                summary={`${cmd.presentation === 'open' ? t('phoneCmd.sumOpens', 'opens the phone') : t('phoneCmd.sumBanner', 'banner + ding')}${cmd.soundId ? ` · ${t('phoneCmd.sumSound', 'sound')}` : ''}`}>
                <FormField label={t('phoneCmd.presentation', 'How it arrives')}>
                    <Select value={cmd.presentation || 'notify'} onChange={e => updateCommand({ presentation: e.target.value } as any)}>
                        <option value="notify">{t('phoneCmd.presentNotify', 'Banner + ding (keep playing)')}</option>
                        <option value="open">{t('phoneCmd.presentOpen', 'Open the phone to it')}</option>
                    </Select>
                </FormField>
                {cmd.presentation === 'open' && (
                    <FormField label={t('phoneCmd.typingMs', 'Typing time before it lands (ms)')}>
                        <NumberField mode="required" value={cmd.typingMs} default={0} min={0} onChange={n => { if (n === undefined) return; updateCommand({ typingMs: Math.max(0, n) } as any); }} />
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('phoneCmd.typingMsHint', '0 = appears instantly. Otherwise the sender shows “…” for this long, then the message arrives.')}</p>
                    </FormField>
                )}
                <FormField label={t('phoneCmd.ding', 'Notification sound')}>
                    <AssetSelector label="" assetType="audio" value={cmd.soundId || null} onChange={id => updateCommand({ soundId: id } as any)} />
                </FormField>
                <label className="flex items-center gap-1 mt-1">
                    <input type="checkbox" checked={cmd.showBadge !== false} onChange={e => updateCommand({ showBadge: e.target.checked } as any)} className="w-4 h-4" />
                    <span className="text-xs text-[var(--text-secondary)]">{t('phoneCmd.showBadge', 'Show a notification badge')}</span>
                </label>
            </CollapsibleSection>
            <CollapsibleSection title={t('phoneCmd.repliesShort', 'Replies')} badge={String(replies.length)}
                summary={replies[0] ? `"${truncPreview(replies[0].text)}"` : t('phoneCmd.sumNone', 'none')}
                hint={replies.length > 0 && replies.every((r: any) => r.conditions?.length) ? t('phoneCmd.repliesAllLocked', 'Every reply has a condition. Until one fits, nothing can be tapped and this waits.') : undefined}
                action={<button onClick={addReply} className="p-1 rounded bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)]" title={t('phoneCmd.addReply', 'Add reply')}><PlusIcon className="w-3 h-3" /></button>}>
                <div className="space-y-1">
                    {replies.length === 0 && <p className="text-[10px] text-[var(--text-muted)]">{t('phoneCmd.repliesHint2', 'The player taps a reply in the phone; the sender can text back and actions can run.')}</p>}
                    {replies.length > 0 && replies.every((r: any) => r.conditions?.length) && <p className="text-[10px] text-amber-400/90 mb-1">{t('phoneCmd.repliesAllLocked', 'Every reply has a condition. Until one fits, nothing can be tapped and this waits.')}</p>}
                    {replies.map((r: any, i: number) => (
                        <CollapsibleSection key={r.id} title={`${t('phoneCmd.reply', 'Reply')} ${i + 1}`}
                            summary={`"${truncPreview(r.text)}"${r.followUps?.length ? ` · ${r.followUps.length} ${t('phoneCmd.sumFollowUps', 'follow-ups')}` : ''}`}
                            defaultOpen={!r.text || r.text === 'Reply'}
                            action={<button onClick={() => removeReply(i)} className="p-1 text-red-400 hover:text-red-300" title={t('phoneCmd.removeReply', 'Remove')}><TrashIcon className="w-3 h-3" /></button>}>
                            <div className="space-y-1">
                                <TextInput value={r.text} onChange={e => updateReply(i, { text: e.target.value })} />
                                <PhoneFollowUpsEditor followUps={r.followUps || []} onChange={fu => updateReply(i, { followUps: fu })} project={project} t={t} />
                                <UIActionsListEditor actions={r.actions || []} project={project} onChange={acts => updateReply(i, { actions: acts })} label={t('phoneCmd.replyActions', 'Reply actions')} />
                            </div>
                        </CollapsibleSection>
                    ))}
                </div>
            </CollapsibleSection>
        </div>
    </>;
};

export const PhoneFollowUpsEditor: React.FC<{ followUps: any[]; onChange: (fu: any[]) => void; project: VNProject; t: any; showVoice?: boolean }> = ({ followUps, onChange, project, t, showVoice }) => {
    const update = (i: number, patch: any) => onChange(followUps.map((f, idx) => idx === i ? { ...f, ...patch } : f));
    const add = () => onChange([...followUps, { senderId: Object.keys(project.characters)[0] || 'player', text: '', delayMs: 900 }]);
    const remove = (i: number) => onChange(followUps.filter((_, idx) => idx !== i));
    return (
        <CollapsibleSection title={t('phoneCmd.followUps', 'Sender replies with…')} badge={String(followUps.length)}
            summary={followUps[0] ? `"${truncPreview(followUps[0].text)}"` : t('phoneCmd.sumNone', 'none')}
            defaultOpen={followUps.length > 0 && !followUps[followUps.length - 1].text}
            action={<button onClick={add} className="p-0.5 rounded bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)]" title={t('phoneCmd.addFollowUp', 'Add message')}><PlusIcon className="w-3 h-3" /></button>}>
            {followUps.map((f, i) => (
                <div key={i} className="mb-1.5">
                    <div className="flex gap-1 items-center">
                        <select className="bg-[var(--bg-secondary)] text-[var(--text-primary)] text-xs rounded px-1 py-0.5 border border-[var(--border-subtle)] max-w-[6rem] flex-shrink-0" value={f.senderId} onChange={e => update(i, { senderId: e.target.value })}>
                            {phoneSenderOptions(project, t).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                        <div className="flex-1 min-w-0"><TextInput value={f.text} onChange={e => update(i, { text: e.target.value })} /></div>
                        <button onClick={() => remove(i)} className="p-1 text-red-400 hover:text-red-300 flex-shrink-0" title={t('phoneCmd.removeFollowUp', 'Remove')}><TrashIcon className="w-3 h-3" /></button>
                    </div>
                    <label className="flex items-center gap-1 mt-0.5 text-[10px] text-[var(--text-muted)]">
                        {t('phoneCmd.typingDelay', 'Typing “…” before it (ms)')}
                        <input type="number" min={0} className="bg-[var(--bg-secondary)] text-[var(--text-primary)] rounded px-1 py-0.5 border border-[var(--border-subtle)] w-20" value={f.delayMs ?? 900} onChange={e => update(i, { delayMs: Math.max(0, parseInt(e.target.value) || 0) })} />
                    </label>
                    {showVoice && (
                        <div className="mt-0.5">
                            <AssetSelector label={t('phoneCmd.voiceClip', 'Voice clip')} assetType="audio" value={f.voiceAudioId || null} onChange={id => update(i, { voiceAudioId: id })} />
                        </div>
                    )}
                    {!showVoice && (
                        <div className="mt-0.5">
                            <AssetSelector label={t('phoneCmd.attachPhoto2', 'Attach photo / video')} assetType="images" allowVideo value={f.image?.id || null} onChange={id => update(i, { image: phoneMediaRef(project, id) })} />
                        </div>
                    )}
                </div>
            ))}
            {followUps.length > 0 && !showVoice && <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('phoneCmd.followUpsEventNote', 'An event that runs while these come in lets the story go on before the last one.')}</p>}
        </CollapsibleSection>
    );
};

const PhoneIncomingCallGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const [studioOpen, setStudioOpen] = (React as any).useState(false);
    if (groupId !== 'content') return null;
    return <>
        <FormField label={t('phoneCmd.caller', 'Caller')}>
            <SearchableSelect options={phoneSenderOptions(project, t)} value={cmd.callerId} onChange={v => updateCommand({ callerId: v } as any)} />
        </FormField>
        <FormField label={t('phoneCmd.callMode', 'Ring style')}>
            <Select value={cmd.mode || 'modal'} onChange={e => updateCommand({ mode: e.target.value } as any)}>
                <option value="modal">{t('phoneCmd.callModal', 'Full screen — accept / decline (pauses)')}</option>
                <option value="nonblocking">{t('phoneCmd.callNonblocking', 'Corner — ring while the scene plays')}</option>
            </Select>
        </FormField>
        {cmd.mode === 'nonblocking' && (
            <FormField label={t('phoneCmd.whileTalking', 'While they talk')}>
                <Select value={cmd.whileTalking || ''} onChange={e => updateCommand({ whileTalking: e.target.value || undefined } as any)}>
                    <option value="">{(project.ui.phoneWhileOpen ?? 'keep') === 'keep' ? t('phoneCmd.talkAsPhoneKeeps', 'As set for the phone (goes on)') : t('phoneCmd.talkAsPhoneWaits', 'As set for the phone (waits)')}</option>
                    <option value="wait">{t('phoneCmd.talkWaits', 'The story waits')}</option>
                    <option value="keep">{t('phoneCmd.talkGoesOn', 'The story goes on')}</option>
                </Select>
            </FormField>
        )}
        <div className="space-y-1.5">
            {cmd.callerId !== 'player' && (
                <CollapsibleSection title={t('phoneCmd.callerPortrait', 'Caller portrait')}
                    summary={(cmd.portrait?.mode === 'expression' || cmd.portrait?.mode === 'custom') ? t('phoneCmd.sumPortrait', 'custom portrait') : t('phoneCmd.sumBaseSprite', 'base sprite')}>
                    <PhonePortraitPicker senderId={cmd.callerId} value={cmd.portrait} onChange={p => updateCommand({ portrait: p } as any)} project={project} t={t} />
                </CollapsibleSection>
            )}
            <CollapsibleSection title={t('phoneCmd.ringTiming', 'Ringtone & timing')}
                summary={`${cmd.ringtoneId ? t('phoneCmd.sumCustomRing', 'custom ringtone') : t('phoneCmd.sumDefaultRing', 'default ringtone')} · ${(cmd.ringDurationMs ?? 12000) / 1000}s`}>
                <FormField label={t('phoneCmd.ringtone', 'Ringtone')}>
                    <AssetSelector label="" assetType="audio" value={cmd.ringtoneId || null} onChange={id => updateCommand({ ringtoneId: id } as any)} />
                </FormField>
                <FormField label={t('phoneCmd.ringDuration', 'Ring time before it stops')}>
                    <NumberField mode="required" value={cmd.ringDurationMs} default={12000} unit="s" storedIn="ms" step={0.5} min={0} onChange={n => { if (n === undefined) return; updateCommand({ ringDurationMs: Math.max(0, n) } as any); }} />
                </FormField>
                <FormField label={t('phoneCmd.onTimeout', 'If unanswered')}>
                    <Select value={cmd.onTimeout || 'missed'} onChange={e => updateCommand({ onTimeout: e.target.value } as any)}>
                        <option value="missed">{t('phoneCmd.timeoutMissed', 'Mark as missed (continue)')}</option>
                        <option value="runActions">{t('phoneCmd.timeoutActions', 'Run “missed call” actions')}</option>
                    </Select>
                </FormField>
                {cmd.onTimeout === 'runActions' && (
                    <UIActionsListEditor actions={cmd.timeoutActions || []} project={project} onChange={acts => updateCommand({ timeoutActions: acts } as any)} label={t('phoneCmd.timeoutActionsLabel', 'Missed-call actions')} />
                )}
                <label className="flex items-center gap-1 mt-1">
                    <input type="checkbox" checked={cmd.showBadge !== false} onChange={e => updateCommand({ showBadge: e.target.checked } as any)} className="w-4 h-4" />
                    <span className="text-xs text-[var(--text-secondary)]">{t('phoneCmd.showBadgeMissed', 'Badge on missed call')}</span>
                </label>
            </CollapsibleSection>
            <CollapsibleSection title={t('phoneCmd.acceptDecline', 'Accept / decline actions')}
                summary={`${(cmd.acceptActions || []).length + (cmd.declineActions || []).length} ${t('phoneCmd.sumActions', 'actions')}`}>
                <UIActionsListEditor actions={cmd.acceptActions || []} project={project} onChange={acts => updateCommand({ acceptActions: acts } as any)} label={t('phoneCmd.acceptActions', 'When accepted')} />
                <UIActionsListEditor actions={cmd.declineActions || []} project={project} onChange={acts => updateCommand({ declineActions: acts } as any)} label={t('phoneCmd.declineActions', 'When declined')} />
            </CollapsibleSection>
            <CollapsibleSection title={t('phoneCmd.callConversation', 'In-call conversation (optional)')} badge={String(cmd.conversation?.lines?.length || 0)}
                summary={cmd.conversation?.lines?.length ? `${cmd.conversation.lines.length} ${t('phoneCmd.sumLines', 'lines')}` : t('phoneCmd.sumNone', 'none')}
                hint={t('phoneCmd.callConversationHint', "Lines played on the call screen after the player answers, with voice and tappable replies. Leave empty to just run the actions above.")}
                action={<button onClick={() => setStudioOpen(true)} className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 hover:bg-purple-500/30" title={t('phoneCmd.openStudio', 'Open the big chat-style editor')}>{t('hc.studio', '⛶ Studio')}</button>}>
                <PhoneCallConversationEditor conversation={cmd.conversation} onChange={c => updateCommand({ conversation: c } as any)} project={project} t={t} />
            </CollapsibleSection>
        </div>
        {studioOpen && <ConversationStudio isOpen onClose={() => setStudioOpen(false)} project={project} kind="call"
            title={t('phoneCmd.incomingCallStudio', 'Incoming call — conversation')}
            conversation={cmd.conversation || { lines: [] }} onChangeConversation={c => updateCommand({ conversation: c } as any)} />}
    </>;
};

export const PhoneCallConversationEditor: React.FC<{ conversation: any; onChange: (c: any) => void; project: VNProject; t: any }> = ({ conversation, onChange, project, t }) => {
    const conv = conversation || { lines: [] };
    const lines: any[] = conv.lines || [];
    const [openLineId, setOpenLineId] = (React as any).useState(null);
    const setConv = (patch: any) => onChange({ ...conv, ...patch });
    const setLines = (l: any[]) => setConv({ lines: l });
    const updateLine = (i: number, patch: any) => setLines(lines.map((l, idx) => idx === i ? { ...l, ...patch } : l));
    const addLine = () => {
        const id = `cl-${Math.random().toString(36).slice(2, 9)}`;
        setOpenLineId(id);
        setLines([...lines, { id, speakerId: Object.keys(project.characters)[0] || 'player', text: '', delayMs: 900 }]);
    };
    const removeLine = (i: number) => setLines(lines.filter((_, idx) => idx !== i));
    const moveLine = (i: number, dir: -1 | 1) => {
        const j = i + dir;
        if (j < 0 || j >= lines.length) return;
        const next = [...lines];
        [next[i], next[j]] = [next[j], next[i]];
        setLines(next);
    };
    const updateReplies = (i: number, replies: any[]) => updateLine(i, { replies });
    return (
        <div className="space-y-1.5">
            {lines.map((line, i) => (
                <CollapsibleSection key={line.id || i}
                    title={`${i + 1}. ${phoneSpeakerName(project, line.speakerId, t)}`}
                    summary={`${line.text ? `"${truncPreview(line.text)}"` : '—'}${phoneLineBadges(line)}`}
                    defaultOpen={line.id === openLineId || !line.text}
                    action={<div className="flex items-center gap-0.5">
                        <button onClick={() => moveLine(i, -1)} disabled={i === 0} className="p-0.5 text-[var(--text-muted)] hover:text-white disabled:opacity-30" title={t('phoneCmd.moveUp', 'Move up')}><ChevronUpIcon className="w-3 h-3" /></button>
                        <button onClick={() => moveLine(i, 1)} disabled={i === lines.length - 1} className="p-0.5 text-[var(--text-muted)] hover:text-white disabled:opacity-30" title={t('phoneCmd.moveDown', 'Move down')}><ChevronDownIcon className="w-3 h-3" /></button>
                        <button onClick={() => removeLine(i)} className="p-1 text-red-400 hover:text-red-300" title={t('phoneCmd.removeLine', 'Remove line')}><TrashIcon className="w-3 h-3" /></button>
                    </div>}>
                    <div className="space-y-1">
                        <div className="flex gap-1 items-start">
                            <select className="bg-[var(--bg-secondary)] text-[var(--text-primary)] text-xs rounded px-1 py-1 border border-[var(--border-subtle)] max-w-[6rem] flex-shrink-0" value={line.speakerId} onChange={e => updateLine(i, { speakerId: e.target.value })}>
                                {phoneSenderOptions(project, t).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <div className="flex-1 min-w-0">
                                <TextArea rows={2} value={line.text} onChange={e => updateLine(i, { text: e.target.value })} />
                            </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex-1 min-w-[8rem]">
                                <AssetSelector label={t('phoneCmd.voiceClip', 'Voice clip')} assetType="audio" value={line.voiceAudioId || null} onChange={id => updateLine(i, { voiceAudioId: id })} />
                            </div>
                            <label className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]" title={t('phoneCmd.waitForVoiceTip', 'The next line waits until this voice clip finishes (instead of the timed beat).')}>
                                <input type="checkbox" checked={!!line.waitForVoice} onChange={e => updateLine(i, { waitForVoice: e.target.checked || undefined })} className="w-3.5 h-3.5" />
                                {t('phoneCmd.waitForVoice', 'Time this line to the voice')}
                            </label>
                            {!line.waitForVoice && (
                                <label className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                                    {t('phoneCmd.lineDelay', 'Beat before it (ms)')}
                                    <input type="number" min={0} className="bg-[var(--bg-secondary)] text-[var(--text-primary)] rounded px-1 py-0.5 border border-[var(--border-subtle)] w-20" value={line.delayMs ?? 900} onChange={e => updateLine(i, { delayMs: Math.max(0, parseInt(e.target.value) || 0) })} />
                                </label>
                            )}
                        </div>
                        <AssetSelector label={t('phoneCmd.attachPhoto2', 'Attach photo / video')} assetType="images" allowVideo value={line.image?.id || null} onChange={id => updateLine(i, { image: phoneMediaRef(project, id) })} />
                        <ConditionsEditor collapsible title={t('phoneCmd.lineConditions', 'Only say this when…')} conditions={line.conditions || []} project={project} onChange={(cs: any) => updateLine(i, { conditions: cs })} />
                        <div>
                            <div className="flex items-center justify-between mb-0.5">
                                <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">{t('phoneCmd.callReplies', 'Player can reply (pauses the call)')}</span>
                                <button onClick={() => updateReplies(i, [...(line.replies || []), { id: `pr-${Math.random().toString(36).slice(2, 9)}`, text: 'Reply', followUps: [], actions: [] }])} className="p-0.5 rounded bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)]" title={t('phoneCmd.addReply', 'Add reply')}><PlusIcon className="w-3 h-3" /></button>
                            </div>
                            {(line.replies || []).length > 0 && (line.replies || []).every((r: any) => r.conditions?.length) && <p className="text-[10px] text-amber-400/90 mb-0.5">{t('phoneCmd.lineRepliesAllLocked', 'Every reply has a condition. Until one fits, the conversation waits here.')}</p>}
                            <div className="space-y-1">
                                {(line.replies || []).map((r: any, ri: number) => (
                                    <CollapsibleSection key={r.id} title={`${t('phoneCmd.reply', 'Reply')} ${ri + 1}`}
                                        summary={`"${truncPreview(r.text)}"${r.endsCall ? ` · ${t('phoneCmd.sumEndsCall', 'ends call')}` : ''}${r.followUps?.length ? ` · ${r.followUps.length} ${t('phoneCmd.sumFollowUps', 'follow-ups')}` : ''}`}
                                        defaultOpen={!r.text || r.text === 'Reply'}
                                        action={<button onClick={() => updateReplies(i, (line.replies || []).filter((_: any, xi: number) => xi !== ri))} className="p-1 text-red-400 hover:text-red-300" title={t('phoneCmd.removeReply', 'Remove')}><TrashIcon className="w-3 h-3" /></button>}>
                                        <div className="space-y-1">
                                            <TextInput value={r.text} onChange={e => updateReplies(i, (line.replies || []).map((x: any, xi: number) => xi === ri ? { ...x, text: e.target.value } : x))} />
                                            <label className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                                                <input type="checkbox" checked={!!r.endsCall} onChange={e => updateReplies(i, (line.replies || []).map((x: any, xi: number) => xi === ri ? { ...x, endsCall: e.target.checked || undefined } : x))} className="w-3.5 h-3.5" />
                                                {t('phoneCmd.replyEndsCall', 'Hang up after this reply')}
                                            </label>
                                            <PhoneFollowUpsEditor followUps={r.followUps || []} onChange={fu => updateReplies(i, (line.replies || []).map((x: any, xi: number) => xi === ri ? { ...x, followUps: fu } : x))} project={project} t={t} showVoice />
                                            <UIActionsListEditor actions={r.actions || []} project={project} onChange={acts => updateReplies(i, (line.replies || []).map((x: any, xi: number) => xi === ri ? { ...x, actions: acts } : x))} label={t('phoneCmd.replyActions', 'Reply actions')} />
                                            <ConditionsEditor collapsible title={t('phoneCmd.replyConditions', 'Only offer this reply when…')} conditions={r.conditions || []} project={project} onChange={(cs: any) => updateReplies(i, (line.replies || []).map((x: any, xi: number) => xi === ri ? { ...x, conditions: cs } : x))} />
                                        </div>
                                    </CollapsibleSection>
                                ))}
                            </div>
                        </div>
                    </div>
                </CollapsibleSection>
            ))}
            <button onClick={addLine} className="w-full p-1.5 text-xs rounded bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] flex items-center justify-center gap-1"><PlusIcon className="w-3 h-3" /> {t('phoneCmd.addLine', 'Add line')}</button>
            {lines.length > 0 && <>
                <label className="flex items-center gap-1 mt-1">
                    <input type="checkbox" checked={conv.autoEnd !== false} onChange={e => setConv({ autoEnd: e.target.checked ? undefined : false })} className="w-4 h-4" />
                    <span className="text-xs text-[var(--text-secondary)]">{t('phoneCmd.autoEnd', 'Hang up automatically after the last line')}</span>
                </label>
                <CollapsibleSection title={t('phoneCmd.endActions', 'When the call ends')} summary={`${(conv.endActions || []).length} ${t('phoneCmd.sumActions', 'actions')}`}>
                    <UIActionsListEditor actions={conv.endActions || []} project={project} onChange={acts => setConv({ endActions: acts })} label="" />
                </CollapsibleSection>
            </>}
        </div>
    );
};

const StartPhoneCallGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const [studioOpen, setStudioOpen] = (React as any).useState(false);
    if (groupId !== 'content') return null;
    const contact = (project.ui.phoneContacts || []).find((c: any) => c.characterId === cmd.contactId);
    const hasOwnLines = !!cmd.conversation?.lines?.length;
    return <>
        <FormField label={t('phoneCmd.callContact', 'Who is being called')}>
            <SearchableSelect options={Object.values(project.characters).map((c: any) => ({ value: c.id, label: characterEffectLabel(c) }))} value={cmd.contactId} onChange={v => updateCommand({ contactId: v } as any)} placeholder={t('shared.selectCharacter')} />
        </FormField>
        <div className="space-y-1.5">
            <CollapsibleSection title={t('phoneCmd.callOptions', 'Call options')}
                summary={`${(cmd.dialingMs ?? 1200) / 1000}s ${t('phoneCmd.sumDial', 'dial')} · ${cmd.blocking !== false ? t('phoneCmd.sumBlocks', 'blocks scene') : t('phoneCmd.sumNonBlocking', 'non-blocking')}`}>
                <PhonePortraitPicker senderId={cmd.contactId} value={cmd.portrait} onChange={p => updateCommand({ portrait: p } as any)} project={project} t={t} />
                <FormField label={t('phoneCmd.dialingMs', '"Calling…" time before it connects')}>
                    <NumberField mode="required" value={cmd.dialingMs} default={1200} unit="s" storedIn="ms" step={0.1} min={0} onChange={n => { if (n === undefined) return; updateCommand({ dialingMs: Math.max(0, n) } as any); }} />
                </FormField>
                <label className="flex items-center gap-1 mt-1">
                    <input type="checkbox" checked={cmd.blocking !== false} onChange={e => updateCommand({ blocking: e.target.checked } as any)} className="w-4 h-4" />
                    <span className="text-xs text-[var(--text-secondary)]">{t('phoneCmd.callBlocking', 'Scene waits until the call ends')}</span>
                </label>
            </CollapsibleSection>
            {!hasOwnLines && (contact?.callConversation?.lines?.length || (contact as any)?.callConversations?.length) ? (
                <p className="text-[11px] text-[var(--text-muted)]">{t('phoneCmd.usesContactConvo2', "No lines here, so this call uses the contact’s saved conversations from the Phone editor.")}</p>
            ) : null}
            <CollapsibleSection title={t('phoneCmd.callConversation2', 'Call conversation')} defaultOpen badge={String(cmd.conversation?.lines?.length || 0)}
                summary={cmd.conversation?.lines?.length ? `${cmd.conversation.lines.length} ${t('phoneCmd.sumLines', 'lines')}` : t('phoneCmd.sumNone', 'none')}
                hint={t('phoneCmd.callConversation2Hint', "The voiced lines of the call. Leave empty to use the contact's saved conversation instead.")}
                action={<button onClick={() => setStudioOpen(true)} className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 hover:bg-purple-500/30" title={t('phoneCmd.openStudio', 'Open the big chat-style editor')}>{t('hc.studio', '⛶ Studio')}</button>}>
                <PhoneCallConversationEditor conversation={cmd.conversation} onChange={c => updateCommand({ conversation: c } as any)} project={project} t={t} />
            </CollapsibleSection>
        </div>
        {studioOpen && <ConversationStudio isOpen onClose={() => setStudioOpen(false)} project={project} kind="call"
            title={t('phoneCmd.startCallStudio', 'Make Phone Call — conversation')}
            conversation={cmd.conversation || { lines: [] }} onChangeConversation={c => updateCommand({ conversation: c } as any)} />}
    </>;
};

const ShowHotSpotGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const acts = cmd.actions || [];
    if(groupId==='logic'&&cmd.trigger==='arrival')return <UIActionsListEditor orderedParent actions={acts} project={project} onChange={actions=>updateCommand({actions} as any)} label={t('hotspot.actions')}/>;
    const dragTagOptions = Array.from(new Set([
        ...Object.values(project.items || {}).map((it: any) => it.dragTag),
        ...Object.values(project.uiScreens || {}).flatMap((s: any) => Object.values(s.elements || {}).map((el: any) => el.dragTag)),
    ].filter((x): x is string => !!x)));
    switch (groupId) {
        case 'content':
            return <>
                <FormField label={t('hotspot.name')}><TextInput value={cmd.name} onChange={e => updateCommand({ name: e.target.value } as any)} /></FormField>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('hotspot.shape')}>
                        <Select value={shapePickerValue(cmd.shape, cmd.points)} onChange={e => {
                            updateCommand(shapePickerPatch(e.target.value, cmd.points) as any);
                        }}>
                            <option value="rect">{t('hotspot.rect')}</option>
                            <option value="circle">{t('hotspot.circle')}</option>
                            <option value="triangle">{t('hotspot.shapeTriangle', 'Triangle')}</option>
                            <option value="hexagon">{t('hotspot.shapeHexagon', 'Hexagon')}</option>
                            <option value="hexagonTall">{t('hotspot.shapeHexagonTall', 'Hexagon (pointed top)')}</option>
                            <option value="poly">{t('hotspot.shapeDrawn', 'Drawn shape')}</option>
                        </Select>
                    </FormField>
                    <FormField label={t('hotspot.trigger')}>
                        <Select value={cmd.trigger} onChange={e => updateCommand({ trigger: e.target.value } as any)}>
                            <option value="click">{t('hotspot.triggerClick')}</option>
                            <option value="hover">{t('hotspot.triggerHover')}</option>
                            <option value="drag-drop">{t('hotspot.triggerDrop')}</option>
                            <option value="arrival">{t('arrival.title')}</option>
                        </Select>
                    </FormField>
                </div>
                {(cmd.trigger||'click')==='click'&&<ClickFeedbackFields value={cmd} onPatch={updateCommand as any}/>}
                {cmd.trigger==='arrival'&&<ArrivalFields project={project} id={cmd.id} value={cmd.arrival} onChange={arrival=>updateCommand({arrival} as any)}/>}
                <HotSpotFollowFields project={project} commandId={cmd.id} value={cmd as any} onPatch={patch=>updateCommand(patch as any)}/>
                {cmd.shape === 'poly' && (
                    <div className="space-y-1">
                        <button
                            type="button"
                            onClick={() => requestTrace({ kind: 'scene-command', commandId: cmd.id })}
                            className="w-full bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold px-2 py-1.5 rounded transition-colors"
                        >
                            {(cmd.points && cmd.points.length >= 6) ? t('hotspot.drawAgain', '✏ Draw again') : t('hotspot.drawButton', '✏ Draw it')}
                        </button>
                        <p className="text-[10px] text-[var(--text-muted)]">{t('hotspot.drawnShapeHint', 'Drag the round dots on the canvas to fine-tune. Double-click an edge to add a dot.')}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">{t('hotspot.polySizeHint', 'Width and height resize the whole drawn shape.')}</p>
                        <details className="rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-1.5">
                            <summary className="text-[var(--text-secondary)] text-[10px] cursor-pointer select-none">{t('hotspot.fineTunePoints', 'Fine-tune points')}</summary>
                            <div className="space-y-1 mt-1">
                                {Array.from({ length: Math.floor((cmd.points?.length ?? 0) / 2) }).map((_, pi: number) => (
                                    <div key={pi} className="grid grid-cols-3 gap-1 items-end">
                                        <input type="number" value={cmd.points?.[pi * 2] ?? 0}
                                            onChange={e => { const n = parseFloat(e.target.value); if (!Number.isFinite(n)) return; const c = [...(cmd.points || [])]; c[pi * 2] = n; updateCommand({ points: c } as any); }}
                                            className="bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded px-1 py-0.5 text-white text-[10px]" title={`P${pi + 1} X`} />
                                        <input type="number" value={cmd.points?.[pi * 2 + 1] ?? 0}
                                            onChange={e => { const n = parseFloat(e.target.value); if (!Number.isFinite(n)) return; const c = [...(cmd.points || [])]; c[pi * 2 + 1] = n; updateCommand({ points: c } as any); }}
                                            className="bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded px-1 py-0.5 text-white text-[10px]" title={`P${pi + 1} Y`} />
                                        <button
                                            onClick={() => { const c = [...(cmd.points || [])]; if (c.length <= 6) return; c.splice(pi * 2, 2); updateCommand({ points: c } as any); }}
                                            disabled={(cmd.points?.length ?? 0) <= 6}
                                            className="text-red-400 hover:text-red-300 disabled:opacity-30 text-[10px] p-0.5" title={t('hotspot.removePoint', 'Remove point')}>✕</button>
                                    </div>
                                ))}
                                <button onClick={() => updateCommand({ points: [...(cmd.points || []), 50, 50] } as any)}
                                    className="text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white px-1.5 py-0.5 rounded transition-colors">{t('hotspot.addPoint', '+ Add Point')}</button>
                            </div>
                        </details>
                    </div>
                )}
                <CursorSelect value={{ hoverCursor: (cmd as any).hoverCursor, hoverCursorImage: (cmd as any).hoverCursorImage }} onChange={patch => updateCommand(patch as any)} />
                <OrientationFields rotation={cmd.rotation} flipX={cmd.flipX} flipY={cmd.flipY}
                    onChange={patch => updateCommand(patch as any)} />
                {cmd.trigger === 'drag-drop' && (
                    <FormField label={t('hotspot.acceptTag')}>
                        <TextInput list="flourish-hotspot-cmd-tags" value={cmd.acceptedTag || ''} onChange={e => updateCommand({ acceptedTag: e.target.value } as any)} placeholder={t('hotspot.acceptTagPlaceholder')} />
                        <datalist id="flourish-hotspot-cmd-tags">
                            {dragTagOptions.map(tag => <option key={tag} value={tag} />)}
                        </datalist>
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('hotspot.acceptTagHelp', 'Accepts a carried item or dragged object with this tag (e.g. tag every key “key”). Leave empty to accept anything.')}</p>
                    </FormField>
                )}
                {cmd.trigger === 'click' && (
                    <label className="flex items-center gap-1 mt-1">
                        <input type="checkbox" checked={cmd.advanceOnTrigger || false} onChange={e => updateCommand({ advanceOnTrigger: e.target.checked } as any)} className="w-4 h-4" />
                        <span className="text-xs text-[var(--text-secondary)]">{t('hotspot.advanceOnClick')}</span>
                    </label>
                )}
            </>;
        case 'transform':
            return <div className="grid grid-cols-2 gap-1">
                <FormField label={t('shared.xPosition')}><NumberField mode="required" value={cmd.x} onChange={n => { if (n === undefined) return; updateCommand({ x: n } as any); }} /></FormField>
                <FormField label={t('shared.yPosition')}><NumberField mode="required" value={cmd.y} onChange={n => { if (n === undefined) return; updateCommand({ y: n } as any); }} /></FormField>
                <FormField label={t('shared.widthPercent')}><NumberField mode="required" value={cmd.width} onChange={n => { if (n === undefined) return; updateCommand({ width: n } as any); }} /></FormField>
                <FormField label={t('shared.heightPercent')}><NumberField mode="required" value={cmd.height} onChange={n => { if (n === undefined) return; updateCommand({ height: n } as any); }} /></FormField>
            </div>;
        case 'appearance':
            return <>
                <label className="flex items-center gap-1">
                    <input type="checkbox" checked={cmd.visible || false} onChange={e => updateCommand({ visible: e.target.checked } as any)} className="w-4 h-4" />
                    <span className="text-xs text-[var(--text-secondary)]">{t('hotspot.drawDuringPlay')}</span>
                </label>
                {cmd.visible && (
                    <>
                        <FormField label={t('shared.color')}><ColorInput value={cmd.highlightColor || 'rgba(99,102,241,0.35)'} onChange={val => updateCommand({ highlightColor: val } as any)} /></FormField>
                        <FormField label={`${t('hotspot.visibleOpacity', 'See-through (opacity)')}: ${Math.round((cmd.visibleOpacity ?? 1) * 100)}%`}>
                            <input
                                type="range" min={0} max={100} step={5}
                                value={Math.round((cmd.visibleOpacity ?? 1) * 100)}
                                onChange={e => updateCommand({ visibleOpacity: Math.max(0, Math.min(100, parseInt(e.target.value) || 0)) / 100 } as any)}
                                className="w-full accent-[var(--accent-lavender)]"
                            />
                        </FormField>
                    </>
                )}
            </>;
        case 'logic':
            return <>
                <h4 className="font-bold text-xs mb-2 text-[var(--text-secondary)]">{t('hotspot.actions')}</h4>
                <div className="space-y-1.5">
                    {acts.map((action: any, idx: number) => (
                        <ActionCard key={idx} action={action} index={idx} ownedList={{actions:acts,index:idx,onChange:next=>updateCommand({actions:next})}}
                            onActionChange={(updated: any) => { const next = [...acts]; next[idx] = updated; updateCommand({ actions: next } as any); }}
                            onRemove={() => updateCommand({ actions: acts.filter((_: any, i: number) => i !== idx) } as any)} />
                    ))}
                    <button onClick={() => updateCommand({ actions: [...acts, defaultActionForType(UIActionType.SetVariable, project)] } as any)} className="w-full p-2 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] rounded transition-colors text-xs">{t('button.addAction')}</button>
                </div>
            </>;
        default:
            return null;
    }
};

const CreditRollGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const entries = cmd.entries || [];
    switch (groupId) {
        case 'content': {
            const updateEntry = (index: number, field: string, value: string) => { const ne = [...entries]; ne[index] = { ...ne[index], [field]: value }; updateCommand({ entries: ne } as any); };
            const removeEntry = (index: number) => updateCommand({ entries: entries.filter((_: any, i: number) => i !== index) } as any);
            const addEntry = (kind: 'heading' | 'credit') => updateCommand({ entries: [...entries, kind === 'heading' ? { kind: 'heading', label: 'Section Title' } : { kind: 'credit', label: 'Role', value: 'Name' }] } as any);
            const moveEntry = (index: number, dir: -1 | 1) => { const ne = [...entries]; const s = index + dir; if (s < 0 || s >= ne.length) return;[ne[index], ne[s]] = [ne[s], ne[index]]; updateCommand({ entries: ne } as any); };
            return <FormField label={t('credit.entries')}>
                <div className="space-y-2 mb-2">
                    {entries.map((entry: any, i: number) => (
                        <div key={i} className={`p-2 rounded-lg border ${entry.kind === 'heading' ? 'bg-amber-900/20 border-amber-500/30' : 'bg-[var(--bg-secondary)]/30 border-[var(--border-default)]/30'}`}>
                            <div className="flex items-center gap-1 mb-1">
                                <span className="text-[10px] uppercase font-bold text-[var(--text-secondary)]">{entry.kind === 'heading' ? t('credit.heading') : t('credit.credit')}</span>
                                <div className="flex-1" />
                                <button onClick={() => moveEntry(i, -1)} className="p-0.5 text-[var(--text-secondary)] hover:text-white" title={t('credit.moveUp')}><ChevronUpIcon className="w-3.5 h-3.5" /></button>
                                <button onClick={() => moveEntry(i, 1)} className="p-0.5 text-[var(--text-secondary)] hover:text-white" title={t('credit.moveDown')}><ChevronDownIcon className="w-3.5 h-3.5" /></button>
                                <button onClick={() => removeEntry(i)} className="p-0.5 text-red-400 hover:text-red-300" title={t('credit.remove')}><XMarkIcon className="w-3.5 h-3.5" /></button>
                            </div>
                            {entry.kind === 'heading' ? (
                                <TextInput value={entry.label} onChange={e => updateEntry(i, 'label', e.target.value)} placeholder={t('credit.sectionTitlePlaceholder')} />
                            ) : (
                                <div className="space-y-1">
                                    <TextInput value={entry.label} onChange={e => updateEntry(i, 'label', e.target.value)} placeholder={t('credit.rolePlaceholder')} className="flex-1" />
                                    <TextInput value={entry.value || ''} onChange={e => updateEntry(i, 'value', e.target.value)} placeholder={t('credit.namePlaceholder')} className="flex-1" />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                <div className="flex gap-2">
                    <button onClick={() => addEntry('heading')} className="flex-1 px-2 py-1.5 text-xs bg-amber-900/30 hover:bg-amber-800/40 border border-amber-500/30 rounded text-amber-300 transition-colors">{t('credit.addHeading')}</button>
                    <button onClick={() => addEntry('credit')} className="flex-1 px-2 py-1.5 text-xs bg-[var(--bg-tertiary)]/30 hover:bg-[var(--bg-tertiary)]/40 border border-[var(--border-default)]/30 rounded text-[var(--text-primary)] transition-colors">{t('credit.addCredit')}</button>
                </div>
            </FormField>;
        }
        case 'logic':
            return <>
                <FormField label={t('credit.scrollSpeed')}>
                    <RangeInput min="10" max="200" step="5" value={cmd.scrollSpeed || 60} onChange={e => updateCommand({ scrollSpeed: parseInt(e.target.value) || 60 } as any)} className="w-full" />
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('credit.pxPerSec', { value: cmd.scrollSpeed || 60, label: (cmd.scrollSpeed || 60) <= 40 ? t('credit.speedSlow') : (cmd.scrollSpeed || 60) <= 80 ? t('credit.speedNormal') : (cmd.scrollSpeed || 60) <= 130 ? t('credit.speedFast') : t('credit.speedVeryFast') })}</span>
                </FormField>
                <label className="flex gap-2 text-sm"><input type="checkbox" checked={cmd.scrollTiming === 'speed'} onChange={e=>updateCommand({scrollTiming:e.target.checked ? 'speed' : undefined} as any)} />{t('f06.credit.keepSpeed', 'Keep this speed, even if the credits take longer')}</label>
                <div className="text-xs text-[var(--text-secondary)] flex items-start gap-1.5"><span>{t('f06.credit.capShort', 'Off: long credits speed up to fit the maximum time. On: they keep your speed.')}</span><HelpTip topic={t('f06.credit.capTopic', 'Credits speed')}><p>{t('f06.credit.cap', 'Speed and text sizes use screen pixels, so test the credits at the window sizes you expect players to use.')}</p></HelpTip></div>
                <FormField label={t('credit.maxDuration')}>
                    <NumberField mode="required" value={cmd.duration} disabled={cmd.scrollTiming === 'speed'} min={5} max={300} step={1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateCommand({ duration: n } as any); }} />
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('credit.maxDurationHint')}</span>
                </FormField>
                <FormField label={t('credit.allowSkip')}>
                    <label className="flex items-center gap-2">
                        <input type="checkbox" checked={cmd.allowSkip} onChange={e => updateCommand({ allowSkip: e.target.checked } as any)} />
                        <span className="text-xs text-[var(--text-primary)]">{t('credit.allowSkipHint')}</span>
                    </label>
                </FormField>
                <FormField label={t('credit.onComplete')}>
                    <Select value={cmd.onComplete} onChange={e => updateCommand({ onComplete: e.target.value } as any)}>
                        <option value="advance">{t('credit.onCompleteAdvance')}</option>
                        <option value="title">{t('credit.onCompleteTitle')}</option>
                    </Select>
                </FormField>
            </>;
        case 'appearance':
            return <>
                <FormField label={t('credit.backgroundColor')}>
                    <div className="flex items-center gap-2">
                        <ColorInput value={cmd.backgroundColor} onChange={val => updateCommand({ backgroundColor: val } as any)} className="w-10 h-10" />
                        <TextInput value={cmd.backgroundColor} onChange={e => updateCommand({ backgroundColor: e.target.value } as any)} placeholder="#000000FF" className="flex-1" />
                    </div>
                </FormField>
                <FormField label={t('f06.credit.headingColor', 'Heading color')}><ColorInput value={cmd.headingColor ?? '#FFD700'} onChange={v=>updateCommand({headingColor:v} as any)} /></FormField>
                {(['headingSize','roleSize','nameSize'] as const).map((field,i)=><FormField key={field} label={[t('f06.credit.headingSize','Heading size (displayed pixels)'),t('f06.credit.roleSize','Role size (displayed pixels)'),t('f06.credit.nameSize','Name size (displayed pixels)')][i]}><NumberField mode="optional" value={cmd[field]} default={[24,14,18][i]} min={0} onChange={v=>updateCommand({[field]:v} as any)} /></FormField>)}
                <FormField label={t('f06.credit.readability','Text shadow')}><Select value={cmd.textReadability ?? ''} onChange={e=>updateCommand({textReadability:e.target.value || undefined} as any)}><option value="">{t('f06.credit.autoShadow','Automatic: when media is behind the text')}</option><option value="shadow">{t('f06.credit.alwaysShadow','Always')}</option><option value="plain">{t('f06.credit.noShadow','None')}</option></Select></FormField>
                <FormField label={t('credit.textColor')}>
                    <div className="flex items-center gap-2">
                        <ColorInput value={cmd.textColor} onChange={val => updateCommand({ textColor: val } as any)} className="w-10 h-10" />
                        <TextInput value={cmd.textColor} onChange={e => updateCommand({ textColor: e.target.value } as any)} placeholder="#FFFFFF" className="flex-1" />
                    </div>
                </FormField>
            </>;
        case 'media': {
            const backgrounds: any[] = cmd.backgrounds || [];
            const mediaList: any[] = cmd.media || [];
            const bgAssetOptions: any[] = [];
            assetValues(project.backgrounds).forEach((b: any) => bgAssetOptions.push({ value: b.id, label: b.name, group: t('credit.groupBackgrounds') }));
            assetValues(project.images).forEach((img: any) => bgAssetOptions.push({ value: img.id, label: img.name, group: t('credit.groupImages') }));
            const mediaAssetOptions: any[] = [...bgAssetOptions];
            assetValues(project.videos).forEach((v: any) => mediaAssetOptions.push({ value: v.id, label: v.name, group: t('credit.groupVideos') }));
            const updateBg = (i: number, u: any) => { const n = [...backgrounds]; n[i] = { ...n[i], ...u }; updateCommand({ backgrounds: n } as any); };
            const removeBg = (i: number) => updateCommand({ backgrounds: backgrounds.filter((_: any, x: number) => x !== i) } as any);
            const addBg = () => updateCommand({ backgrounds: [...backgrounds, { assetId: null, displayDuration: 5, transition: 'fade', transitionDuration: 0.8 }] } as any);
            const moveBg = (i: number, d: -1 | 1) => { const n = [...backgrounds]; const s = i + d; if (s < 0 || s >= n.length) return;[n[i], n[s]] = [n[s], n[i]]; updateCommand({ backgrounds: n } as any); };
            const updateMedia = (i: number, u: any) => { const n = [...mediaList]; n[i] = { ...n[i], ...u }; updateCommand({ media: n } as any); };
            const removeMedia = (i: number) => updateCommand({ media: mediaList.filter((_: any, x: number) => x !== i) } as any);
            const addMedia = () => updateCommand({ media: [...mediaList, { assetId: null, x: 10, y: 10, width: 30, height: 30, opacity: 1, objectFit: 'contain', showAt: 0, hideAt: 0, transition: 'fade', transitionDuration: 0.5 }] } as any);
            const moveMedia = (i: number, d: -1 | 1) => { const n = [...mediaList]; const s = i + d; if (s < 0 || s >= n.length) return;[n[i], n[s]] = [n[s], n[i]]; updateCommand({ media: n } as any); };
            return <>
                <FormField label={t('credit.backgroundSlideshow')}>
                    <p className="text-[10px] text-[var(--text-secondary)] mb-2">{t('credit.backgroundSlideshowHint')}</p>
                    <div className="space-y-2 mb-2">
                        {backgrounds.map((bg, i) => (
                            <div key={i} className="p-2 rounded-lg border bg-indigo-900/15 border-indigo-500/25">
                                <div className="flex items-center gap-1 mb-1.5">
                                    <span className="text-[10px] uppercase font-bold text-indigo-300">{t('credit.slide', { n: i + 1 })}</span>
                                    <div className="flex-1" />
                                    <button onClick={() => moveBg(i, -1)} className="p-0.5 text-[var(--text-secondary)] hover:text-white" title={t('credit.moveUp')}><ChevronUpIcon className="w-3.5 h-3.5" /></button>
                                    <button onClick={() => moveBg(i, 1)} className="p-0.5 text-[var(--text-secondary)] hover:text-white" title={t('credit.moveDown')}><ChevronDownIcon className="w-3.5 h-3.5" /></button>
                                    <button onClick={() => removeBg(i)} className="p-0.5 text-red-400 hover:text-red-300" title={t('credit.remove')}><XMarkIcon className="w-3.5 h-3.5" /></button>
                                </div>
                                <SearchableSelect options={bgAssetOptions} value={bg.assetId || ''} onChange={(v) => updateBg(i, { assetId: v || null })} placeholder={bgAssetOptions.length === 0 ? t('credit.noAssets') : t('credit.selectImageVideo')} />
                                <div className="grid grid-cols-2 gap-1 mt-1.5">
                                    <FormField label={t('credit.displaySec')}><NumberField mode="required" value={bg.displayDuration} min={1} max={120} step={0.5} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateBg(i, { displayDuration: n }); }} /></FormField>
                                    <FormField label={t('credit.transition')}>
                                        <Select value={bg.transition} onChange={e => updateBg(i, { transition: e.target.value })}>
                                            <option value="fade">{t('credit.transitionFade')}</option>
                                            <option value="dissolve">{t('credit.transitionDissolve')}</option>
                                            <option value="instant">{t('credit.transitionInstant')}</option>
                                        </Select>
                                    </FormField>
                                </div>
                                {bg.transition !== 'instant' && <FormField label={t('credit.transitionDuration')}><NumberField mode="required" value={bg.transitionDuration} min={0.1} max={5} step={0.1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateBg(i, { transitionDuration: n }); }} /></FormField>}
                                <FormField label={t('credit.sizing')}>
                                    <Select value={bg.objectFit || 'cover'} onChange={e => { const val = e.target.value; if (val === 'custom') updateBg(i, { objectFit: val }); else updateBg(i, { objectFit: val, x: 0, y: 0, width: 100, height: 100 }); }}>
                                        <option value="cover">{t('credit.sizingCover')}</option>
                                        <option value="contain">{t('credit.sizingContain')}</option>
                                        <option value="fill">{t('credit.sizingFill')}</option>
                                        <option value="custom">{t('credit.sizingCustom')}</option>
                                    </Select>
                                </FormField>
                                {bg.objectFit === 'custom' && <>
                                    <div className="grid grid-cols-2 gap-1 mt-1.5">
                                        <FormField label={t('credit.x')}><NumberField mode="required" value={bg.x} default={0} min={0} max={100} step={1} onChange={n => { if (n === undefined) return; updateBg(i, { x: n }); }} /></FormField>
                                        <FormField label={t('credit.y')}><NumberField mode="required" value={bg.y} default={0} min={0} max={100} step={1} onChange={n => { if (n === undefined) return; updateBg(i, { y: n }); }} /></FormField>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1">
                                        <FormField label={t('credit.width')}><NumberField mode="required" value={bg.width} default={100} min={1} max={100} step={1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateBg(i, { width: n }); }} /></FormField>
                                        <FormField label={t('credit.height')}><NumberField mode="required" value={bg.height} default={100} min={1} max={100} step={1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateBg(i, { height: n }); }} /></FormField>
                                    </div>
                                </>}
                                <FormField label={t('credit.opacity', { value: Math.round((bg.opacity ?? 1) * 100) })}><RangeInput min="0" max="1" step="0.01" value={bg.opacity ?? 1} onChange={e => updateBg(i, { opacity: parseFloat(e.target.value) })} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                                {!!bg.assetId && !!(project.videos?.[bg.assetId] || (project.images?.[bg.assetId] as any)?.videoUrl || (project.backgrounds?.[bg.assetId] as any)?.videoUrl) && (
                                    <VideoTrimFields className="mt-2" start={(bg as any).trimStart} end={(bg as any).trimEnd} onChange={patch => updateBg(i, patch as any)} />
                                )}
                            </div>
                        ))}
                    </div>
                    <button onClick={addBg} className="w-full px-2 py-1.5 text-xs bg-indigo-900/25 hover:bg-indigo-800/35 border border-indigo-500/25 rounded text-indigo-300 transition-colors">{t('credit.addBackgroundSlide')}</button>
                </FormField>
                <hr className="border-[var(--border-subtle)] my-3" />
                <FormField label={t('credit.foregroundMedia')}>
                    <p className="text-[10px] text-[var(--text-secondary)] mb-2">{t('credit.foregroundMediaHint')}</p>
                    <div className="space-y-2 mb-2">
                        {mediaList.map((item, i) => (
                            <div key={i} className="p-2 rounded-lg border bg-emerald-900/15 border-emerald-500/25">
                                <div className="flex items-center gap-1 mb-1.5">
                                    <span className="text-[10px] uppercase font-bold text-emerald-300">{t('credit.media', { n: i + 1 })}</span>
                                    <div className="flex-1" />
                                    <button onClick={() => moveMedia(i, -1)} className="p-0.5 text-[var(--text-secondary)] hover:text-white" title={t('credit.moveUp')}><ChevronUpIcon className="w-3.5 h-3.5" /></button>
                                    <button onClick={() => moveMedia(i, 1)} className="p-0.5 text-[var(--text-secondary)] hover:text-white" title={t('credit.moveDown')}><ChevronDownIcon className="w-3.5 h-3.5" /></button>
                                    <button onClick={() => removeMedia(i)} className="p-0.5 text-red-400 hover:text-red-300" title={t('credit.remove')}><XMarkIcon className="w-3.5 h-3.5" /></button>
                                </div>
                                <SearchableSelect options={mediaAssetOptions} value={item.assetId || ''} onChange={(v) => updateMedia(i, { assetId: v || null })} placeholder={mediaAssetOptions.length === 0 ? t('credit.noAssets') : t('credit.selectImageVideo')} />
                                <FormField label={t('credit.sizing')}>
                                    <Select value={item.objectFit || 'contain'} onChange={e => { const val = e.target.value; if (val === 'custom') updateMedia(i, { objectFit: val }); else updateMedia(i, { objectFit: val, x: 10, y: 10, width: 30, height: 30 }); }}>
                                        <option value="cover">{t('credit.sizingCover')}</option>
                                        <option value="contain">{t('credit.sizingContain')}</option>
                                        <option value="fill">{t('credit.sizingFill')}</option>
                                        <option value="custom">{t('credit.sizingCustom')}</option>
                                    </Select>
                                </FormField>
                                {item.objectFit === 'custom' && <>
                                    <div className="grid grid-cols-2 gap-1 mt-1.5">
                                        <FormField label={t('credit.x')}><NumberField mode="required" value={item.x} min={0} max={100} step={1} onChange={n => { if (n === undefined) return; updateMedia(i, { x: n }); }} /></FormField>
                                        <FormField label={t('credit.y')}><NumberField mode="required" value={item.y} min={0} max={100} step={1} onChange={n => { if (n === undefined) return; updateMedia(i, { y: n }); }} /></FormField>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1">
                                        <FormField label={t('credit.width')}><NumberField mode="required" value={item.width} min={1} max={100} step={1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateMedia(i, { width: n }); }} /></FormField>
                                        <FormField label={t('credit.height')}><NumberField mode="required" value={item.height} min={1} max={100} step={1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateMedia(i, { height: n }); }} /></FormField>
                                    </div>
                                </>}
                                <FormField label={t('credit.opacity', { value: Math.round((item.opacity ?? 1) * 100) })}><RangeInput min="0" max="1" step="0.01" value={item.opacity ?? 1} onChange={e => updateMedia(i, { opacity: parseFloat(e.target.value) })} className="w-full accent-[var(--accent-lavender)]" /></FormField>
                                {!!item.assetId && !!(project.videos?.[item.assetId] || (project.images?.[item.assetId] as any)?.videoUrl || (project.backgrounds?.[item.assetId] as any)?.videoUrl) && (
                                    <VideoTrimFields className="mt-2" start={(item as any).trimStart} end={(item as any).trimEnd} onChange={patch => updateMedia(i, patch as any)} />
                                )}
                                <div className="grid grid-cols-2 gap-1 mt-1.5">
                                    <FormField label={t('credit.showAt')}><NumberField mode="required" value={item.showAt} min={0} step={0.5} onChange={n => { if (n === undefined) return; updateMedia(i, { showAt: n }); }} /></FormField>
                                    <FormField label={t('credit.hideAt')}><NumberField mode="required" value={item.hideAt} min={0} step={0.5} onChange={n => { if (n === undefined) return; updateMedia(i, { hideAt: n }); }} /></FormField>
                                </div>
                                <p className="text-[9px] text-[var(--text-muted)] mt-0.5">{t('credit.hideAtHint')}</p>
                                <div className="grid grid-cols-2 gap-1 mt-1">
                                    <FormField label={t('credit.transition')}>
                                        <Select value={item.transition} onChange={e => updateMedia(i, { transition: e.target.value })}>
                                            <option value="fade">{t('credit.transitionFade')}</option>
                                            <option value="instant">{t('credit.transitionInstant')}</option>
                                        </Select>
                                    </FormField>
                                    {item.transition !== 'instant' && <FormField label={t('credit.duration')}><NumberField mode="required" value={item.transitionDuration} min={0.1} max={5} step={0.1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateMedia(i, { transitionDuration: n }); }} /></FormField>}
                                </div>
                            </div>
                        ))}
                    </div>
                    <button onClick={addMedia} className="w-full px-2 py-1.5 text-xs bg-emerald-900/25 hover:bg-emerald-800/35 border border-emerald-500/25 rounded text-emerald-300 transition-colors">{t('credit.addMediaItem')}</button>
                </FormField>
            </>;
        }
        default:
            return null;
    }
};

const numInputStyle: React.CSSProperties = { backgroundColor: 'var(--background-secondary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' };
const SpawnParticlesGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    if(modernParticles(particleCommandConfig(project,cmd))||cmd.particleEffectId)return <ParticleCommandFields project={project} command={cmd} onChange={updateCommand as any} group={groupId}/>;
    const cfg = resolveParticleConfig(cmd.config || {});
    const setCfg = (patch: any) => {
        const config = { ...cmd.config, ...patch };
        for (const key of Object.keys(config)) if (config[key] === undefined) delete config[key];
        updateCommand({ config } as any);
    };
    const isCustom = !cfg.preset || cfg.preset === 'none';
    if (groupId === 'content') {
        const presets = ['none', 'fireflies', 'sparks', 'bubbles', 'confetti', 'embers', 'dust', 'petals', 'magic', 'stars'];
        const presetLabel: Record<string, string> = { none: 'presetCustom', fireflies: 'presetFireflies', sparks: 'presetSparks', bubbles: 'presetBubbles', confetti: 'presetConfetti', embers: 'presetEmbers', dust: 'presetDust', petals: 'presetPetals', magic: 'presetMagic', stars: 'presetStars' };
        return <>
            <ParticleSource project={project} command={cmd} onChange={updateCommand as any}/>
            <FormField label={t('particles.particleTag')}><TextInput value={cmd.particleTag || ''} onChange={e => updateCommand({ particleTag: e.target.value } as any)} placeholder={t('particles.particleTagPlaceholder')} /></FormField>
            <FormField label={t('particles.preset')}>
                <Select value={cfg.preset || 'none'} onChange={e => { const np = e.target.value; if (np === 'none') updateCommand({ config: { ...cfg, preset: 'none' } } as any); else updateCommand({ config: { ...cmd.config, preset: np } } as any); }}>
                    {presets.map(p => <option key={p} value={p}>{t(`particles.${presetLabel[p]}`)}</option>)}
                </Select>
            </FormField>
            <FormField label={t('particles.durationSec')}>
                <input type="number" min="0" step="0.5" value={cmd.duration || 0} onChange={e => updateCommand({ duration: parseFloat(e.target.value) || 0 } as any)} className="w-full rounded px-2 py-1 text-sm" style={numInputStyle} />
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('particles.durationHint')}</span>
            </FormField>
        </>;
    }
    if (groupId === 'effects') {
        const shapes = ['circle', 'square', 'star', 'heart', 'sparkle'];
        const shapeLabel: Record<string, string> = { circle: 'shapeCircle', square: 'shapeSquare', star: 'shapeStar', heart: 'shapeHeart', sparkle: 'shapeSparkle' };
        const areaMode = (() => {
            const eX = cfg.emitterX ?? 50, eY = cfg.emitterY ?? 50, eW = cfg.emitterWidth ?? 100, eH = cfg.emitterHeight ?? 100;
            if (eW === 100 && eH === 100 && eX === 50 && eY === 50) return 'full-screen';
            if (eW >= 90 && eH <= 10 && eY <= 5) return 'top-edge';
            if (eW >= 90 && eH <= 10 && eY >= 95) return 'bottom-edge';
            if (eW >= 90 && eH <= 10 && eY >= 45 && eY <= 55) return 'horizontal-line';
            if (eW <= 10 && eH <= 10) return 'point';
            return 'custom';
        })();
        return <>
            <FormField label={t('particles.density')}>
                <NumberField mode="optional" min={0} value={cmd.config?.emitRate} default={cfg.emitRate} onChange={emitRate => setCfg({ emitRate })} />
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('particles.densityHint', { value: cfg.emitRate })}</span>
                <VarFollowSelect value={cmd.emitRateVariableId} onChange={id => updateCommand({ emitRateVariableId: id } as any)} project={project} min={1} max={200} mode="live" />
            </FormField>
            <FormField label={t('particles.opacityFollow', 'Opacity')}>
                <NumberField mode="optional" min={0} max={1} step={0.01} value={cmd.config?.opacity} default={cfg.opacity} onChange={opacity => setCfg({ opacity })} />
                <VarFollowSelect value={cmd.opacityVariableId} onChange={id => updateCommand({ opacityVariableId: id } as any)} project={project} min={0} max={1} mode="live" />
            </FormField>
            <FormField label={t('particles.speed')}>
                <div className="flex gap-1">
                    <input type="number" min="0" value={cfg.speedMin ?? 10} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n)) setCfg({ speedMin: Math.max(0, n) }); }} className="w-1/2 rounded px-2 py-1 text-sm" style={numInputStyle} />
                    <input type="number" min="0" value={cfg.speedMax ?? 30} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n)) setCfg({ speedMax: Math.max(0, n) }); }} className="w-1/2 rounded px-2 py-1 text-sm" style={numInputStyle} />
                </div>
            </FormField>
            <FormField label={t('particles.size')}>
                <div className="flex gap-1">
                    <input type="number" min="0.5" value={cfg.sizeMin ?? 2} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n) && n > 0) setCfg({ sizeMin: n }); }} className="w-1/2 rounded px-2 py-1 text-sm" style={numInputStyle} />
                    <input type="number" min="0.5" value={cfg.sizeMax ?? 6} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n) && n > 0) setCfg({ sizeMax: n }); }} className="w-1/2 rounded px-2 py-1 text-sm" style={numInputStyle} />
                </div>
            </FormField>
            <FormField label={t('particles.emissionArea')}>
                <Select value={areaMode} onChange={e => {
                    const presets: Record<string, any> = {
                        'full-screen': { emitterX: 50, emitterY: 50, emitterWidth: 100, emitterHeight: 100 },
                        'top-edge': { emitterX: 50, emitterY: 0, emitterWidth: 100, emitterHeight: 5 },
                        'bottom-edge': { emitterX: 50, emitterY: 100, emitterWidth: 100, emitterHeight: 5 },
                        'horizontal-line': { emitterX: 50, emitterY: 50, emitterWidth: 100, emitterHeight: 5 },
                        'point': { emitterX: 50, emitterY: 50, emitterWidth: 0, emitterHeight: 0 },
                    };
                    if (presets[e.target.value]) setCfg(presets[e.target.value]);
                }}>
                    <option value="full-screen">{t('particles.areaFullScreen')}</option>
                    <option value="top-edge">{t('particles.areaTopEdge')}</option>
                    <option value="bottom-edge">{t('particles.areaBottomEdge')}</option>
                    <option value="horizontal-line">{t('particles.areaHorizontalLine')}</option>
                    <option value="point">{t('particles.areaPoint')}</option>
                    <option value="custom">{t('particles.areaCustom')}</option>
                </Select>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('particles.emissionAreaHint')}</span>
            </FormField>
            <FormField label={t('particles.emitterCenter')}>
                <div className="flex gap-1">
                    <input type="number" min="0" max="100" value={cfg.emitterX ?? 50} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n)) setCfg({ emitterX: n }); }} className="w-1/2 rounded px-2 py-1 text-sm" style={numInputStyle} />
                    <input type="number" min="0" max="100" value={cfg.emitterY ?? 50} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n)) setCfg({ emitterY: n }); }} className="w-1/2 rounded px-2 py-1 text-sm" style={numInputStyle} />
                </div>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('particles.emitterCenterHint')}</span>
            </FormField>
            <FormField label={t('particles.emitterSpread')}>
                <div className="flex gap-1">
                    <input type="number" min="0" max="200" value={cfg.emitterWidth ?? 100} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n)) setCfg({ emitterWidth: n }); }} className="w-1/2 rounded px-2 py-1 text-sm" style={numInputStyle} />
                    <input type="number" min="0" max="200" value={cfg.emitterHeight ?? 100} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n)) setCfg({ emitterHeight: n }); }} className="w-1/2 rounded px-2 py-1 text-sm" style={numInputStyle} />
                </div>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('particles.emitterSpreadHint')}</span>
            </FormField>
            {isCustom && <>
                <p className="text-sm">{t('f06.particles.units', 'Size and speed are in screen pixels; positions and spread are % of the screen. Custom starts from the chosen preset.')}</p>
                <div className="grid grid-cols-2 gap-2">
                    <FormField label={t('f06.particles.directionMin', 'Direction from (degrees)')}><NumberField mode="optional" value={cmd.config?.directionMin} default={cfg.directionMin} onChange={directionMin => setCfg({ directionMin })} /></FormField>
                    <FormField label={t('f06.particles.directionMax', 'Direction to (degrees)')}><NumberField mode="optional" value={cmd.config?.directionMax} default={cfg.directionMax} onChange={directionMax => setCfg({ directionMax })} /></FormField>
                </div>
                <FormField label={t('f06.particles.rotation', 'Spin (degrees per second)')}><NumberField mode="optional" value={cmd.config?.rotationSpeed} default={cfg.rotationSpeed} onChange={rotationSpeed => setCfg({ rotationSpeed })} /></FormField>
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]"><input type="checkbox" checked={!!cfg.upright} onChange={e => setCfg({ upright: e.target.checked || undefined })} />{t('particles.upright', 'Start upright (no random tilt)')}</label>
                <FormField label={t('f06.particles.blend', 'How particles blend')}><Select value={cfg.blendMode ?? 'source-over'} onChange={e => setCfg({ blendMode: e.target.value })}><option value="source-over">{t('f06.particles.normal', 'Normal')}</option><option value="lighter">{t('f06.particles.glow', 'Add light')}</option></Select></FormField>
                <FormField label={t('particles.shape')}>
                    <Select value={cfg.shape || 'circle'} onChange={e => setCfg({ shape: e.target.value })}>
                        {shapes.map(s => <option key={s} value={s}>{t(`particles.${shapeLabel[s]}`)}</option>)}
                    </Select>
                </FormField>
                <FormField label={t('particles.lifetime')}><input type="number" min="0.1" max="30" step="0.1" value={cfg.lifetime || 3} onChange={e => { const n = parseFloat(e.target.value); if (Number.isFinite(n) && n > 0) setCfg({ lifetime: n }); }} className="w-full rounded px-2 py-1 text-sm" style={numInputStyle} /></FormField>
                <FormField label={t('particles.gravity')}>
                    <RangeInput min="-100" max="100" value={cfg.gravity || 0} onChange={e => setCfg({ gravity: parseFloat(e.target.value) })} className="w-full" />
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('particles.gravityHint', { value: cfg.gravity || 0 })}</span>
                    <VarFollowSelect value={cmd.gravityVariableId} onChange={id => updateCommand({ gravityVariableId: id } as any)} project={project} min={-100} max={100} mode="live" />
                </FormField>
                <FormField label={t('particles.wind')}>
                    <RangeInput min="-50" max="50" value={cfg.wind || 0} onChange={e => setCfg({ wind: parseFloat(e.target.value) })} className="w-full" />
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{cfg.wind || 0}</span>
                    <VarFollowSelect value={cmd.windVariableId} onChange={id => updateCommand({ windVariableId: id } as any)} project={project} min={-50} max={50} mode="live" />
                </FormField>
                <FormField label={t('particles.colors')}>
                    {(cfg.colors || ['#FFFFFF']).map((color:string,i:number)=><div key={i} className="flex items-center gap-2"><ColorInput value={color} onChange={v=>setCfg({colors:(cfg.colors || ['#FFFFFF']).map((c:string,n:number)=>n===i?v:c)})}/><button type="button" onClick={()=>setCfg({colors:cfg.colors.filter((_:string,n:number)=>n!==i)})}>{t('f06.particle.removeColor','Remove color')}</button></div>)}
                    <button type="button" onClick={()=>setCfg({colors:[...(cfg.colors || []),'#FFFFFF']})}>{t('f06.particle.addColor','Add color')}</button>
                </FormField>
                <FormField label={t('particles.options')}>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={cfg.fadeOut ?? true} onChange={e => setCfg({ fadeOut: e.target.checked })} /><span className="text-xs text-[var(--text-primary)]">{t('particles.fadeOut')}</span></label>
                    <label className="flex items-center gap-2 mt-1"><input type="checkbox" checked={cfg.shrink ?? false} onChange={e => setCfg({ shrink: e.target.checked })} /><span className="text-xs text-[var(--text-primary)]">{t('particles.shrink')}</span></label>
                </FormField>
            </>}
        </>;
    }
    return null;
};

const EASING_FEELS: Record<string, string> = {
    linear: 'Steady', cubic: 'Smooth', sine: 'Gentle', quad: 'Soft', quart: 'Strong', quint: 'Stronger',
    expo: 'Sharp', circ: 'Round', back: 'Overshoot', elastic: 'Springy', bounce: 'Bouncy',
};
const EASING_DIRS: Record<string, string> = { linear: 'same speed all the way', in: 'speeds up', out: 'slows down', inOut: 'speeds up, then slows down' };
const TWEEN_EASING: { feel: string; options: { value: string; dir: string }[] }[] = [
    { feel: 'linear', options: [{ value: 'linear', dir: 'linear' }] },
    ...['cubic', 'sine', 'quad', 'quart', 'quint', 'expo', 'circ', 'back', 'elastic', 'bounce'].map(feel => {
        const name = feel[0].toUpperCase() + feel.slice(1);
        return { feel, options: [{ value: 'easeIn' + name, dir: 'in' }, { value: 'easeOut' + name, dir: 'out' }, { value: 'easeInOut' + name, dir: 'inOut' }] };
    }),
];
const easingFeel = (feel: string, t: any) => t('easing.feel.' + feel, EASING_FEELS[feel]);
const easingOptions = (t: any) => TWEEN_EASING.map(g => (
    <optgroup key={g.feel} label={easingFeel(g.feel, t)}>
        {g.options.map(o => <option key={o.value} value={o.value}>{easingFeel(g.feel, t)} · {t('easing.dir.' + o.dir, EASING_DIRS[o.dir])}</option>)}
    </optgroup>
));
const TweenElementGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any; ctx?: GroupCtx }> = ({ groupId, cmd, updateCommand, project, t, ctx }) => {
    const sceneCommands: any[] = containerCommands(project, ctx);
    const savedPropertyLabels:Record<string,string>={x:t('f06.tween.x','Horizontal position (%)'),y:t('f06.tween.y','Vertical position (%)'),width:t('f06.tween.width','Width'),height:t('f06.tween.height','Height'),rotation:t('f06.tween.rotation','Rotation (degrees)'),scale:t('f06.tween.scale','Size multiplier'),scaleX:t('f06.tween.scaleX','Horizontal size multiplier'),scaleY:t('f06.tween.scaleY','Vertical size multiplier'),fontSize:t('f06.tween.fontSize','Font size'),borderRadius:t('f06.tween.radius','Corner radius'),opacity:t('f06.tween.opacity','Opacity (0 to 1)'),color:t('f06.tween.color','Text color'),backgroundColor:t('f06.tween.background','Background color'),zoom:t('f06.tween.zoom','Camera zoom'),panX:t('f06.tween.panX','Camera horizontal offset'),panY:t('f06.tween.panY','Camera vertical offset')};
    if (groupId === 'content') {
        const typeOptions = [
            { value: 'character', label: t('tween.typeCharacter') }, { value: 'image', label: t('tween.typeImage') },
            { value: 'text', label: t('tween.typeText') }, { value: 'button', label: t('tween.typeButton') },
            { value: 'movie', label: t('tween.typeMovie') },
            { value: 'screen', label: t('tween.typeScreen') },
        ];
        const targetIdOptions: { value: string; label: string }[] = [];
        if (cmd.targetType === 'character') Object.values(project.characters).forEach((c: any) => targetIdOptions.push({ value: c.id, label: characterEffectLabel(c) }));
        else if (cmd.targetType === 'screen') targetIdOptions.push({ value: '__screen__', label: t('tween.screen') });
        else if (cmd.targetType === 'text') sceneCommands.filter(c => c.type === CommandType.ShowText).forEach(c => targetIdOptions.push({ value: c.id, label: `"${startOfText(c.text, 30)}${c.text.length > 30 ? '…' : ''}"` }));
        else if (cmd.targetType === 'image') sceneCommands.filter(c => c.type === CommandType.ShowImage).forEach(c => { const img = (project.images || {})[c.imageId]; targetIdOptions.push({ value: c.id, label: img?.name || t('f06.tween.visualTarget', 'Visual command {{number}}', {number:sceneCommands.indexOf(c)+1}) }); });
        else if (cmd.targetType === 'button') sceneCommands.filter(c => c.type === CommandType.ShowButton || c.type === CommandType.ShowItem).forEach(c => targetIdOptions.push({ value: c.id, label: c.type === CommandType.ShowItem ? (project.items[c.itemId]?.name || t('f06.tween.pickup', 'Item pickup')) : c.text }));
        else if (cmd.targetType === 'movie') sceneCommands.filter(c => c.type === CommandType.PlayMovie).forEach(c => { const v = (project.videos || {})[c.videoId]; targetIdOptions.push({ value: c.id, label: v?.name || t('f06.tween.visualTarget', 'Visual command {{number}}', {number:sceneCommands.indexOf(c)+1}) }); });
        if(cmd.targetId && !targetIdOptions.some(o=>o.value===cmd.targetId)) targetIdOptions.push({value:cmd.targetId,label:t('f06.tween.keptTarget','Saved target (outside this list or missing)')});
        return <>
            <FormField label={t('tween.targetType')}>
                <Select value={cmd.targetType} onChange={e => updateCommand({ targetType: e.target.value, targetId: '' } as any)}>
                    {typeOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
            </FormField>
            <FormField label={t('tween.targetId')}>
                {targetIdOptions.length > 0
                    ? <SearchableSelect options={targetIdOptions} value={cmd.targetId} onChange={(v) => updateCommand({ targetId: v } as any)} placeholder={t('tween.selectTarget')} />
                    : <p className="text-sm">{t('f06.tween.noTarget','Add a matching Show command to this scene or event first, then pick it here. Show Item items appear under Button.')}</p>}
            </FormField>
            <details className="text-sm"><summary>{t('f06.tween.savedChanges','Saved changes for this movement')}</summary><p>{t('f06.tween.savedHelp','Only the settings the chosen kind supports take effect. Clear a value to leave it unchanged.')}</p>{['x','y','width','height','rotation','scale','scaleX','scaleY','fontSize','borderRadius','opacity','color','backgroundColor','zoom','panX','panY'].filter(key=>cmd[key]!==undefined).map(key=><div key={key} className="flex justify-between gap-2"><span>{savedPropertyLabels[key]}: {String(cmd[key])}</span><button className="underline" onClick={()=>updateCommand({[key]:undefined} as any)}>{t('f06.tween.remove','Remove')}</button></div>)}</details>
            <FormField label={t('tween.durationSeconds')}><NumberField mode="required" value={cmd.duration} min={0.01} step={0.1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateCommand({ duration: n } as any); }} /></FormField>
            <FormField label={t('tween.easing')}>
                <Select value={cmd.easing || 'easeInOutCubic'} onChange={e => updateCommand({ easing: e.target.value } as any)}>
                    {easingOptions(t)}
                </Select>
            </FormField>
            <label className="flex items-center gap-1 mt-1">
                <input type="checkbox" checked={cmd.waitForCompletion !== false} onChange={e => updateCommand({ waitForCompletion: e.target.checked } as any)} className="h-4 w-4 rounded bg-[var(--bg-secondary)] border-[var(--border-default)]" />
                <span className="text-sm">{t('tween.waitForCompletion')}</span>
            </label>
        </>;
    }
    const showPos = cmd.targetType !== 'screen';
    const showSize = cmd.targetType === 'image' || cmd.targetType === 'button' || cmd.targetType === 'text' || cmd.targetType === 'movie';
    const showOpacity = cmd.targetType !== 'screen' && cmd.targetType !== 'text';
    const showRotation = cmd.targetType === 'image' || cmd.targetType === 'movie';
    const showScale = cmd.targetType === 'character';
    const showScaleXY = cmd.targetType === 'image' || cmd.targetType === 'movie';
    const showFontSize = cmd.targetType === 'text' || cmd.targetType === 'button';
    const showBorderRadius = cmd.targetType === 'button';
    const showBgColor = cmd.targetType === 'button';
    const showColor = cmd.targetType === 'text';
    const showZoomPan = cmd.targetType === 'screen';
    if (groupId === 'transform') {
        return <>
            <p className="text-[10px] mb-2" style={{ color: 'var(--text-muted)' }}>{t('tween.targetPropertiesHint')}</p>
            {showPos && <div className="grid grid-cols-2 gap-1">
                <FormField label={t('tween.x')}><NumberField mode="optional" value={cmd.x} step={0.1} placeholderText="–" onChange={n => updateCommand({ x: n } as any)} /></FormField>
                <FormField label={t('tween.y')}><NumberField mode="optional" value={cmd.y} step={0.1} placeholderText="–" onChange={n => updateCommand({ y: n } as any)} /></FormField>
            </div>}
            {showSize && <div className="grid grid-cols-2 gap-1">
                <FormField label={t('tween.width')}><NumberField mode="optional" value={cmd.width} unit={cmd.targetType === 'button' || cmd.targetType === 'movie' ? 'pct' : 'px'} min={0} step={1} placeholderText="–" onChange={n => updateCommand({ width: n } as any)} /></FormField>
                <FormField label={t('tween.height')}><NumberField mode="optional" value={cmd.height} unit={cmd.targetType === 'button' || cmd.targetType === 'movie' ? 'pct' : 'px'} min={0} step={1} placeholderText="–" onChange={n => updateCommand({ height: n } as any)} /></FormField>
            </div>}
            {showRotation && <FormField label={t('tween.rotation')}><NumberField mode="optional" value={cmd.rotation} step={1} placeholderText="–" onChange={n => updateCommand({ rotation: n } as any)} /></FormField>}
            {showScale && <FormField label={t('tween.scale')}>
                <div className="flex items-center gap-2">
                    <RangeInput min="0.1" max="5" step="0.05" value={cmd.scale ?? 1} onChange={e => updateCommand({ scale: parseFloat(e.target.value) } as any)} className="flex-1" />
                    <NumberField mode="optional" value={cmd.scale} min={0.1} max={5} step={0.05} style={{ width: '60px' }} onChange={n => updateCommand({ scale: n } as any)} />
                </div>
            </FormField>}
            {showScaleXY && <div className="grid grid-cols-2 gap-1">
                <FormField label={t('tween.scaleX')}><NumberField mode="optional" value={cmd.scaleX} step={0.05} placeholderText="–" onChange={n => updateCommand({ scaleX: n } as any)} /></FormField>
                <FormField label={t('tween.scaleY')}><NumberField mode="optional" value={cmd.scaleY} step={0.05} placeholderText="–" onChange={n => updateCommand({ scaleY: n } as any)} /></FormField>
            </div>}
            {showFontSize && <FormField label={t('tween.fontSize')}><NumberField mode="optional" value={cmd.fontSize} min={1} step={1} placeholderText="–" onChange={n => updateCommand({ fontSize: n } as any)} /></FormField>}
            {showBorderRadius && <FormField label={t('tween.borderRadius')}><NumberField mode="optional" value={cmd.borderRadius} min={0} step={1} placeholderText="–" onChange={n => updateCommand({ borderRadius: n } as any)} /></FormField>}
            {showZoomPan && <>
                <FormField label={t('tween.zoom')}><NumberField mode="optional" value={cmd.zoom} min={0.1} step={0.1} placeholderText="–" onChange={n => updateCommand({ zoom: n } as any)} /></FormField>
                <div className="grid grid-cols-2 gap-1">
                    <FormField label={t('tween.panX')}><NumberField mode="optional" value={cmd.panX} step={1} placeholderText="–" onChange={n => updateCommand({ panX: n } as any)} /></FormField>
                    <FormField label={t('tween.panY')}><NumberField mode="optional" value={cmd.panY} step={1} placeholderText="–" onChange={n => updateCommand({ panY: n } as any)} /></FormField>
                </div>
            </>}
            {!showPos && !showSize && !showRotation && !showScale && !showScaleXY && !showFontSize && !showBorderRadius && !showZoomPan && <p className="text-xs text-[var(--text-muted)]">—</p>}
        </>;
    }
    if (groupId === 'appearance') {
        return <>
            {showOpacity && <FormField label={cmd.opacity !== undefined ? t('tween.opacity', { value: Math.round(cmd.opacity * 100) + '%' }) : t('tween.opacityNone')}>
                <RangeInput min="0" max="1" step="0.01" value={cmd.opacity ?? 1} onChange={e => updateCommand({ opacity: parseFloat(e.target.value) } as any)} className="w-full accent-[var(--accent-lavender)]" />
            </FormField>}
            {showColor && <FormField label={t('tween.textColor')}>
                <div className="flex gap-1 items-center">
                    <ColorInput value={cmd.color || '#FFFFFF'} onChange={val => updateCommand({ color: val } as any)} className="w-12 h-10" />
                    <TextInput value={cmd.color ?? ''} onChange={e => updateCommand({ color: e.target.value || undefined } as any)} placeholder="–" className="flex-grow" />
                </div>
            </FormField>}
            {showBgColor && <FormField label={t('tween.backgroundColor')}>
                <div className="flex gap-1 items-center">
                    <ColorInput value={cmd.backgroundColor || '#6366f1'} onChange={val => updateCommand({ backgroundColor: val } as any)} className="w-12 h-10" />
                    <TextInput value={cmd.backgroundColor ?? ''} onChange={e => updateCommand({ backgroundColor: e.target.value || undefined } as any)} placeholder="–" className="flex-grow" />
                </div>
            </FormField>}
            {!showOpacity && !showColor && !showBgColor && <p className="text-xs text-[var(--text-muted)]">—</p>}
        </>;
    }
    return null;
};

const MoveCharacterGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any; ctx?: GroupCtx }> = ({ groupId, cmd, updateCommand, project, t, ctx }) => {
    if (groupId !== 'content') return null;
    const characters = Object.values(project.characters || {}) as any[];
    const setOpt = (key: string, raw: string) => updateCommand({ [key]: raw === '' ? undefined : (parseFloat(raw) || 0) } as any);
    return <>
        <FormField label={t('moveChar.character', 'Character')}>
            <Select value={characterSelectValue(cmd)} onChange={e => e.target.value === PLAYER_CHARACTER_OPTION
                ? updateCommand({ characterSource: 'player' } as any)
                : updateCommand({ characterSource: 'fixed', characterId: e.target.value } as any)}>
                {characters.length === 0 && <option value="">{t('moveChar.noCharacters', 'No characters')}</option>}
                <option value={PLAYER_CHARACTER_OPTION}>{PLAYER_CHARACTER_LABEL}</option>
                {characters.map(c => <option key={c.id} value={c.id}>{characterEffectLabel(c)}</option>)}
            </Select>
        </FormField>

        <PositionInputs label={t('moveChar.toPosition', 'Move to (point B)')} position={cmd.toPosition || 'center'} onChange={pos => updateCommand({ toPosition: pos } as any)} />
        {ctx?.sceneId && <CanvasPickButton sceneId={ctx.sceneId} commandIndex={ctx.commandIndex} field="toPosition" label={t('moveChar.pickB', 'Pick point B on canvas')} />}

        <label className="flex items-center gap-1 mt-2">
            <input type="checkbox" checked={cmd.fromPosition !== undefined} onChange={e => updateCommand({ fromPosition: e.target.checked ? (cmd.fromPosition || 'center') : undefined } as any)} className="h-4 w-4 rounded bg-[var(--bg-secondary)] border-[var(--border-default)]" />
            <span className="text-sm">{t('moveChar.useFrom', 'Set an explicit start point (otherwise starts where the character is)')}</span>
        </label>
        {cmd.fromPosition !== undefined && <>
            <PositionInputs label={t('moveChar.fromPosition', 'Start from (point A)')} position={cmd.fromPosition || 'center'} onChange={pos => updateCommand({ fromPosition: pos } as any)} />
            {ctx?.sceneId && <CanvasPickButton sceneId={ctx.sceneId} commandIndex={ctx.commandIndex} field="fromPosition" label={t('moveChar.pickA', 'Pick point A on canvas')} />}
        </>}

        <FormField label={t('moveChar.duration', 'Duration (seconds)')}><NumberField mode="required" value={cmd.duration} default={1} min={0.01} step={0.1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n) && n >= 0) updateCommand({ duration: n } as any); }} /></FormField>
        <FormField label={t('tween.easing')}>
            <Select value={cmd.easing || 'easeInOutCubic'} onChange={e => updateCommand({ easing: e.target.value } as any)}>
                {easingOptions(t)}
            </Select>
        </FormField>

        <div className="mt-2 pt-2 border-t border-[var(--border-subtle)]">
            <p className="text-[10px] mb-1" style={{ color: 'var(--text-muted)' }}>{t('moveChar.extrasHint', 'Optional — also change these during the move (blank = unchanged):')}</p>
            <div className="grid grid-cols-3 gap-1">
                <FormField label={t('moveChar.scale', 'Scale')}><TextInput type="number" min="0.1" step="0.05" value={cmd.scale ?? ''} onChange={e => setOpt('scale', e.target.value)} placeholder="–" /></FormField>
                <FormField label={t('moveChar.opacity', 'Opacity')}><TextInput type="number" min="0" max="1" step="0.05" value={cmd.opacity ?? ''} onChange={e => setOpt('opacity', e.target.value)} placeholder="–" /></FormField>
                <FormField label={t('moveChar.rotation', 'Rotation°')}><TextInput type="number" step="1" value={cmd.rotation ?? ''} onChange={e => setOpt('rotation', e.target.value)} placeholder="–" /></FormField>
            </div>
            <div className="flex items-center gap-1 mt-1">
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{t('moveChar.fit', 'Fit:')}</span>
                <button type="button" onClick={() => updateCommand({ scale: computeCharacterFitScale('height', { width: project.gameResolution?.width || 1920, height: project.gameResolution?.height || 1080 }) } as any)} className="text-[10px] px-2 py-0.5 rounded bg-[var(--bg-secondary)] hover:bg-sky-600/70">{t('moveChar.fitHeight', 'Height')}</button>
                <button type="button" onClick={() => updateCommand({ scale: computeCharacterFitScale('width', { width: project.gameResolution?.width || 1920, height: project.gameResolution?.height || 1080 }) } as any)} className="text-[10px] px-2 py-0.5 rounded bg-[var(--bg-secondary)] hover:bg-sky-600/70">{t('moveChar.fitWidth', 'Width')}</button>
                <button type="button" onClick={() => updateCommand({ scale: 1 } as any)} className="text-[10px] px-2 py-0.5 rounded bg-[var(--bg-secondary)] hover:bg-sky-600/70">{t('moveChar.fitReset', '100%')}</button>
            </div>
        </div>
    </>;
};

const TimerGroup: React.FC<{ groupId: InspectorGroupId; command: VNCommand; updateCommand: UpdateCommand; project: VNProject; t: any; ctx?: GroupCtx }> = ({ groupId, command, updateCommand, project, t, ctx }) => {
    if (groupId !== 'content') return null;
    const c = command as any;
    const inParallel = inParallelEvent(project, ctx);
    const blocks = !!c.blockEngine && !inParallel;
    const numberVars = (Object.values(project.variables || {}) as any[]).filter(v => v.type === 'number');
    if (command.type === CommandType.StopTimer) {
        const knownTimerIds = collectTimerIds(project);
        return <>
            <FormField label={t('timer.idStop', 'Timer to stop (blank = default)')}>
                <TextInput value={c.timerId || ''} onChange={e => updateCommand({ timerId: e.target.value } as any)} placeholder="default" list="flourish-timer-ids" />
            </FormField>
            <datalist id="flourish-timer-ids">
                {knownTimerIds.map(id => <option key={id} value={id} />)}
            </datalist>
            <p className="text-[10px] -mt-1" style={{ color: 'var(--text-muted)' }}>{t('timer.idStopHint', 'Stops this timer wherever it was started. Pick from names you’ve already used to avoid typos.')}</p>
        </>;
    }
    const mode = c.mode === 'stopwatch' ? 'stopwatch' : 'countdown';
    const steps = c.clockMode !== 'seconds';
    const inSeconds = !steps || c.changeBy === undefined || c.changeBy === 1;
    return <>
        <FormField label={t('timer.mode', 'Mode')}>
            <Select value={mode} onChange={e => updateCommand({ mode: e.target.value } as any)}>
                <option value="countdown">{t('timer.countdownTo', 'Countdown (to {{n}})', { n: c.countTo ?? 0 })}</option>
                <option value="stopwatch">{t('timer.stopwatch', 'Stopwatch (count up)')}</option>
            </Select>
        </FormField>
        {mode === 'countdown'
            ? <div className="grid grid-cols-2 gap-1">
                <FormField label={inSeconds ? t('timer.startFrom', 'Count down from (seconds)') : t('timer.startFromValue', 'Count down from')}><NumberField mode="required" value={c.duration} default={10} min={1} step={1} onChange={n => { if (n === undefined) return; updateCommand({ duration: n } as any); }} /></FormField>
                <FormField label={t('timer.countTo', 'Count down to')}><NumberField mode="required" value={c.countTo} default={0} step={1} onChange={n => { if (n === undefined) return; updateCommand({ countTo: n || undefined } as any); }} /></FormField>
            </div>
            : <>
                <FormField label={inSeconds ? t('timer.from', 'Start at (seconds)') : t('timer.fromValue', 'Start at')}><NumberField mode="required" value={c.from} default={0} min={0} step={1} onChange={n => { if (n === undefined) return; updateCommand({ from: n } as any); }} /></FormField>
                <FormField label={inSeconds ? t('timer.cap', 'Stop at (seconds; 0 = run until stopped)') : t('timer.capValue', 'Stop at (0 = run until stopped)')}><NumberField mode="required" value={c.duration} default={0} min={0} step={1} onChange={n => { if (n === undefined) return; updateCommand({ duration: n } as any); }} /></FormField>
            </>}
        <div className="grid grid-cols-2 gap-1">
            <FormField label={t('timer.interval', 'Tick every (seconds)')}><NumberField mode="required" value={c.interval} default={1} min={0.1} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ interval: n } as any); }} /></FormField>
            {steps && <FormField label={t('timer.changeBy', 'Change by each tick')}><NumberField mode="required" value={c.changeBy} default={1} min={0.01} step={1} onChange={n => { if (n === undefined || !(n > 0)) return; updateCommand({ changeBy: n === 1 ? undefined : n } as any); }} /></FormField>}
        </div>
        <FormField label={t('timer.id', 'Timer name (Stop Timer uses it)')}><TextInput value={c.timerId || ''} onChange={e => updateCommand({ timerId: e.target.value } as any)} placeholder="default" list="flourish-timer-ids" /></FormField>
        <datalist id="flourish-timer-ids">
            {collectTimerIds(project).map(id => <option key={id} value={id} />)}
        </datalist>
        <TimerSharedNote project={project} timerId={c.timerId} />
        {inParallel && <p className="text-[10px]" style={{ color: 'var(--text-muted)' }} data-testid="timer-parallel-note">{t('timer.parallelNote', 'In a Parallel event it starts only if it isn’t already running.')}</p>}
        <TimerScreensNote />
        {c.variableId && (project.variables as any)[c.variableId] && <p className="text-[10px]" style={{ color: 'var(--text-muted)' }} data-testid="timer-variable-note">{t('timer.variableNote', 'While it runs, {{name}} holds this timer’s time.', { name: (project.variables as any)[c.variableId].name })}</p>}
        <CollapsibleSection title={t('timer.secEnd', 'When it ends')} defaultOpen>
            <label className="flex items-center gap-1 mt-1">
                <input type="checkbox" disabled={blocks} checked={!!c.loop && !blocks} onChange={e => updateCommand({ loop: e.target.checked } as any)} className="h-4 w-4 rounded bg-[var(--bg-secondary)] border-[var(--border-default)]" />
                <span className="text-sm">{t('timer.loop', 'Loop (restart when it finishes)')}</span>
            </label>
            {!inParallel && <label className="flex items-start gap-1 mt-2">
                <input type="checkbox" checked={!!c.blockEngine} onChange={e => updateCommand({ blockEngine: e.target.checked || undefined, ...(e.target.checked ? { keepAcrossGames: undefined, rememberBetweenSessions: undefined } : {}) } as any)} className="h-4 w-4 mt-0.5 rounded bg-[var(--bg-secondary)] border-[var(--border-default)]" />
                <span className="text-sm">{t('timer.blockEngine', 'Pause the story until it finishes')}</span><HelpTip topic={t('timer.blockEngine', 'Pause the story until it finishes')}><p>{t('timer.blockEngineHint', 'Buttons and hot spots still work, so the player can beat the clock. A button that changes scene, or Stop Timer, ends the wait.')}</p></HelpTip>
            </label>}
            <div className="mt-2 pt-2 border-t border-[var(--border-subtle)]">
                <UIActionsListEditor actions={c.onComplete || []} project={project} onChange={(acts) => updateCommand({ onComplete: acts } as any)} label={t('timer.onComplete', 'When it finishes, run')} />
            </div>
        </CollapsibleSection>
        <CollapsibleSection title={t('timer.secShow', 'Show the time')} summary={c.showOnScreen ? t('timer.onScreenShort', 'On screen') : c.variableId ? (project.variables as any)[c.variableId]?.name || '?' : t('hc.noneLower', 'none')}>
            <TimerOnScreenFields value={c} onChange={patch => updateCommand(patch as any)} countdown={mode === 'countdown'} />
            <FormField label={t('timer.variable', 'Show on a number variable (optional)')}>
                <SearchableSelect
                    options={[{ value: '', label: t('timer.noneVar', '(none — the timer still runs)') }, ...numberVars.map(v => ({ value: v.id, label: v.name }))]}
                    value={c.variableId || ''}
                    onChange={(v) => updateCommand({ variableId: v } as any)}
                    placeholder={t('timer.pickVar', 'Optional: a number variable to tick')} />
            </FormField>
            <p className="text-[10px] -mt-1 mb-1" style={{ color: 'var(--text-muted)' }}>{t('timer.varHint', 'Optional — only needed to show the timer (a Meter, {var} text or conditions). The timer works without it.')}</p>
            <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{t('timer.tip', 'Tip: bind a Meter element to this variable for a visual bar, or write {VarName} in text.')}</p>
        </CollapsibleSection>
        <CollapsibleSection title={t('timer.secMore', 'More options')}>
            <TimerLifecycleFields value={inParallel ? { ...c, blockEngine: undefined } : c} onChange={updateCommand} />
            <label className="flex items-start gap-1 mt-1">
                <input type="checkbox" checked={!!c.resume} onChange={e => updateCommand({ resume: e.target.checked || undefined } as any)} className="h-4 w-4 mt-0.5 rounded bg-[var(--bg-secondary)] border-[var(--border-default)]" />
                <span className="text-sm">{t('timer.resume', 'Continue where it stopped')}</span><HelpTip topic={t('timer.resume', 'Continue where it stopped')}><p>{t('timer.resumeHint', 'If this timer was stopped earlier, continue from where it was (needs the number variable above). Otherwise it starts over.')}</p></HelpTip>
            </label>
            {!blocks && <>
                <label className="flex items-start gap-1 mt-1">
                    <input type="checkbox" checked={!!c.keepAcrossGames} onChange={e => updateCommand({ keepAcrossGames: e.target.checked || undefined } as any)} className="h-4 w-4 mt-0.5 rounded bg-[var(--bg-secondary)] border-[var(--border-default)]" />
                    <span className="text-sm">{t('timer.keepAcrossGames', 'Keep running in a new game')}</span><HelpTip topic={t('timer.keepAcrossGames', 'Keep running in a new game')}><p>{t('timer.keepAcrossGamesHint', 'Starting a new game or loading a save normally stops all timers. Tick this to keep this one running.')}</p></HelpTip>
                </label>
                <label className="flex items-start gap-1 mt-1">
                    <input type="checkbox" checked={!!c.rememberBetweenSessions} onChange={e => updateCommand({ rememberBetweenSessions: e.target.checked || undefined } as any)} className="h-4 w-4 mt-0.5 rounded bg-[var(--bg-secondary)] border-[var(--border-default)]" />
                    <span className="text-sm">{t('timer.rememberSessions', 'Keep running after the game is closed')}</span><HelpTip topic={t('timer.rememberSessions', 'Keep running after the game is closed')}><p>{t('timer.rememberSessionsHint', 'Keeps its progress after the player closes the game and continues next time. It doesn’t count while the game is closed.')}</p></HelpTip>
                </label>
            </>}
        </CollapsibleSection>
    </>;
};

const SetTimeOfDayGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; t: any }> = ({ groupId, cmd, updateCommand, t }) => {
    if (groupId !== 'content') return null;
    const mode = cmd.mode === 'advance' ? 'advance' : 'set';
    return <>
        <FormField label={t('timeOfDay.mode', 'Action')}>
            <Select value={mode} onChange={e => updateCommand({ mode: e.target.value } as any)}>
                <option value="set">{t('timeOfDay.set', 'Set time to…')}</option>
                <option value="advance">{t('timeOfDay.advance', 'Advance by…')}</option>
            </Select>
        </FormField>
        {mode === 'set'
            ? <FormField label={t('timeOfDay.hour', 'Hour (0–24)')}><NumberField mode="required" value={cmd.hour} default={18} min={0} max={24} step={0.5} onChange={n => { if (n === undefined) return; updateCommand({ hour: n } as any); }} /></FormField>
            : <FormField label={t('timeOfDay.hours', 'Advance by (hours; negative = back)')}><NumberField mode="required" value={cmd.hours} default={1} step={0.5} onChange={n => { if (n === undefined) return; updateCommand({ hours: n } as any); }} /></FormField>}
        <FormField label={t('timeOfDay.transition', 'Transition (seconds)')}><NumberField mode="required" value={cmd.transitionDuration} default={2} min={0} step={0.5} onChange={n => { if (n === undefined) return; updateCommand({ transitionDuration: n } as any); }} /></FormField>
        <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{t('timeOfDay.hint', 'Drives the Day/Night color grade — enable it in Settings → Day / Night.')}</p>
    </>;
};

const PlayMovieGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    const isOverlay = cmd.displayMode === 'overlay';
    const videoAssets = [
        ...assetValues(project.videos),
        ...assetValues(project.backgrounds).filter((a: any) => a.isVideo || a.videoUrl),
        ...assetValues(project.images).filter((a: any) => a.isVideo || a.videoUrl),
    ] as any[];
    switch (groupId) {
        case 'content':
            return <>
                <FormField label={t('movie.video')}>
                    <Select value={cmd.videoId} onChange={e => updateCommand({ videoId: e.target.value } as any)}>
                        <option value="">{videoAssets.length === 0 ? t('movie.noVideos') : t('movie.selectVideo', 'Select a video…')}</option>
                        {videoAssets.map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </Select>
                </FormField>
                <VideoTrimFields className="mt-2" start={cmd.trimStart} end={cmd.trimEnd}
                    onChange={patch => updateCommand(patch as any)} />
                <FormField label={t('f06.movie.failure','If fullscreen video cannot play')}><Select value={cmd.failureBehavior ?? ''} onChange={e=>updateCommand({failureBehavior:e.target.value || undefined} as any)}><option value="">{t('f06.movie.stopFailure','Show an error with Retry / Return to title')}</option><option value="continue">{t('f06.movie.continueFailure','Skip the failed video and continue the story')}</option></Select></FormField>
                <p className="text-xs text-[var(--text-secondary)]">{t('f06.movie.failureHelp','By default the story stops if the video is missing or can’t play. Choose Continue only if the story still makes sense without it.')}</p>
                <FormField label={t('movie.displayMode')}>
                    <Select value={cmd.displayMode || 'fullscreen'} onChange={e => {
                        const mode = e.target.value as 'fullscreen' | 'overlay';
                        updateCommand({ displayMode: mode } as any);
                    }}>
                        <option value="fullscreen">{t('movie.fullscreen')}</option>
                        <option value="overlay">{t('movie.overlay')}</option>
                    </Select>
                </FormField>
                <div className="flex items-center gap-1 mt-2">
                    <input id="grp-movie-loop" type="checkbox" checked={cmd.loop ?? false} onChange={e => updateCommand({ loop: e.target.checked } as any)} className="h-4 w-4" />
                    <label htmlFor="grp-movie-loop" className="text-sm">{t('movie.loopContinuously')}</label>
                    {!isOverlay && cmd.loop && cmd.waitsForCompletion && <p role="alert" className="text-sm text-amber-300">{t('f06.movie.loopWait', 'A looping movie never ends on its own. Turn off looping or waiting, or let players skip it. A Stop Movie after it can’t run during the wait.')}</p>}
                </div>
                {!isOverlay && cmd.holdLastFrame && cmd.waitsForCompletion && <p className="text-sm text-amber-300">{t('f06.movie.holdWait','Holding the last frame means this movie never finishes. Allow skipping or turn off waiting so the story can continue.')}</p>}
                {!cmd.loop && (
                    <div className="flex items-center gap-1 mt-2">
                        <input id="grp-movie-hold" type="checkbox" checked={cmd.holdLastFrame ?? false} onChange={e => updateCommand({ holdLastFrame: e.target.checked } as any)} className="h-4 w-4" />
                        <label htmlFor="grp-movie-hold" className="text-sm">{t('movie.holdLastFrame')}</label>
                    </div>
                )}
                <div className="grid grid-cols-2 gap-1 mt-2">
                    <FormField label={t('movie.transition')}>
                        <Select value={cmd.transition || 'instant'} onChange={e => updateCommand({ transition: e.target.value === 'instant' ? undefined : e.target.value } as any)}>
                            <option value="instant">{t('movie.transNone')}</option>
                            <option value="fade">{t('movie.transFade')}</option>
                            <option value="dissolve">{t('movie.transDissolve')}</option>
                            <option value="slide">{t('movie.transSlide')}</option>
                            <option value="iris-in">{t('movie.transIris')}</option>
                            <option value="wipe-right">{t('movie.transWipe')}</option>
                        </Select>
                    </FormField>
                    {cmd.transition && cmd.transition !== 'instant' && (
                        <FormField label={t('shared.durationSec')}>
                            <NumberField mode="required" value={cmd.transitionDuration} default={0.5} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ transitionDuration: Number.isFinite(n) ? n : undefined } as any); }} />
                        </FormField>
                    )}
                </div>
                {!isOverlay && (
                    <div className="flex items-center gap-1 mt-2">
                        <input id="grp-movie-wait" type="checkbox" checked={cmd.waitsForCompletion} onChange={e => updateCommand({ waitsForCompletion: e.target.checked } as any)} className="h-4 w-4" />
                        <label htmlFor="grp-movie-wait" className="text-sm">{t('movie.waitForCompletion')}</label>
                    </div>
                )}
                {!isOverlay && (
                    <div className="flex items-center gap-1 mt-2">
                        <input id="grp-movie-block" type="checkbox" checked={!!cmd.blockInput} onChange={e => updateCommand({ blockInput: e.target.checked } as any)} className="h-4 w-4" />
                        <label htmlFor="grp-movie-block" className="text-sm">{t('movie.blockInput', "Players can't skip it (no clicking through)")}</label>
                    </div>
                )}
            </>;
        case 'transform':
            if (!isOverlay) return <p className="text-sm">{t('f06.movie.fullscreen', 'Fullscreen playback covers the game and uses Fit inside. Choose Placed video to edit position, size, layer, opacity and parallax. Your placed-video settings are kept while fullscreen is selected.')}</p>;
            return <>
                <FormField label={t('movie.displaySizing')}>
                    <Select value={cmd.objectFit || 'cover'} onChange={e => {
                        const val = e.target.value as 'cover' | 'contain' | 'fill' | 'custom';
                        updateCommand({ objectFit: val } as any);
                    }}>
                        <option value="cover">{t('movie.cover')}</option>
                        <option value="contain">{t('movie.contain')}</option>
                        <option value="fill">{t('movie.fill')}</option>
                        <option value="custom">{t('movie.custom')}</option>
                    </Select>
                </FormField>
                {cmd.objectFit === 'custom' && <>
                    <div className="grid grid-cols-2 gap-1">
                        <FormField label={t('shared.xPosition')}><NumberField mode="required" value={cmd.x} default={0} min={0} max={100} step={1} onChange={n => { if (n === undefined) return; updateCommand({ x: n } as any); }} /></FormField>
                        <FormField label={t('shared.yPosition')}><NumberField mode="required" value={cmd.y} default={0} min={0} max={100} step={1} onChange={n => { if (n === undefined) return; updateCommand({ y: n } as any); }} /></FormField>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                        <FormField label={t('shared.widthPercent')}><NumberField mode="required" value={cmd.width} default={100} min={1} max={100} step={1} onChange={n => { if (n === undefined) return; updateCommand({ width: n } as any); }} /></FormField>
                        <FormField label={t('shared.heightPercent')}><NumberField mode="required" value={cmd.height} default={100} min={1} max={100} step={1} onChange={n => { if (n === undefined) return; updateCommand({ height: n } as any); }} /></FormField>
                    </div>
                </>}
                <ParallaxDepthControl value={cmd.parallaxDepth} onChange={n => updateCommand({ parallaxDepth: n } as any)} />
            </>;
        case 'appearance':
            if (!isOverlay) return <p className="text-sm">{t('f06.movie.fullscreenOpacity', 'Fullscreen playback is fully opaque. Choose Placed video to change opacity.')}</p>;
            return <FormField label={t('movie.opacity', { value: Math.round((cmd.opacity ?? 1) * 100) })}>
                <RangeInput min="0" max="1" step="0.01" value={cmd.opacity ?? 1} onChange={e => updateCommand({ opacity: parseFloat(e.target.value) } as any)} className="w-full" />
            </FormField>;
        default:
            return null;
    }
};

const genOptId = () => `opt-${Math.random().toString(36).substring(2, 9)}`;
const ChoiceGroup: React.FC<{ groupId: InspectorGroupId; cmd: any; updateCommand: UpdateCommand; project: VNProject; t: any }> = ({ groupId, cmd, updateCommand, project, t }) => {
    if (groupId !== 'content') return null;
    const updateOption = (index: number, updated: any) => {
        const newOptions = [...cmd.options];
        newOptions[index] = { ...newOptions[index], ...updated };
        if (newOptions[index].actions) delete (newOptions[index] as any).targetSceneId;
        updateCommand({ options: newOptions } as any);
    };
    const addOption = () => {
        const firstSceneId = Object.keys(project.scenes)[0];
        updateCommand({ options: [...cmd.options, { id: genOptId(), text: 'New Option', actions: [{ type: UIActionType.JumpToScene, targetSceneId: firstSceneId || '', sameScene: 'restart' }] }] } as any);
    };
    const removeOption = (index: number) => updateCommand({ options: cmd.options.filter((_: any, i: number) => i !== index) } as any);
    const setAction = (oi: number, ai: number, newAction: VNUIAction) => {
        const opt = cmd.options[oi];
        const newActions = [...(opt.actions || [])];
        newActions[ai] = newAction;
        updateOption(oi, { actions: newActions });
    };
    const addAnyAction = (oi: number) => {
        const opt = cmd.options[oi];
        updateOption(oi, { actions: [...(opt.actions || []), { type: UIActionType.None }] });
    };
    const removeAction = (oi: number, ai: number) => updateOption(oi, { actions: (cmd.options[oi].actions || []).filter((_: any, i: number) => i !== ai) });

    return <div>
        <ChoiceLayoutSelect layout={cmd.layout} onChange={l => updateCommand({ layout: l } as any)} />
        {cmd.options.map((opt: any, i: number) => {
            const mo = ('targetSceneId' in opt && !('actions' in opt))
                ? { id: opt.id || genOptId(), text: opt.text, conditions: opt.conditions, actions: [{ type: UIActionType.JumpToScene, targetSceneId: opt.targetSceneId }] }
                : { ...opt, id: opt.id || genOptId(), actions: opt.actions || [] };
            return (
                <div key={mo.id} className="p-1 border border-[var(--border-subtle)] rounded-md mb-2">
                    <FormField label={`Option ${i + 1} Text`}><TextInput value={mo.text} onChange={e => updateOption(i, { text: e.target.value })} /></FormField>
                    <h4 className="font-bold text-xs mt-3 mb-1 text-[var(--text-secondary)]">{t('choice.conditions')}</h4>
                    <p className="text-xs text-[var(--text-muted)] mb-2">{t('choice.conditionsHint')}</p>
                    <ConditionsEditor conditions={mo.conditions} project={project} onChange={(cs) => updateOption(i, { conditions: cs })} />
                    <h4 className="font-bold text-xs mt-3 mb-1 text-[var(--text-secondary)]">{t('choice.actions')}</h4>
                    <div className="space-y-1.5">
                        {(mo.actions || []).map((action: any, ai: number) => (
                            <ActionCard key={ai} action={action} index={ai} inChoice ownedList={{actions:mo.actions||[],index:ai,onChange:actions=>updateOption(i,{actions})}}
                                onActionChange={(na) => setAction(i, ai, na)} onRemove={() => removeAction(i, ai)} />
                        ))}
                        <div className="flex gap-1 pt-1">
                            <button onClick={() => addAnyAction(i)} className="text-xs bg-sky-600 hover:bg-sky-700 px-2 py-1 rounded flex items-center gap-1">{t('choice.addAction')}</button>
                        </div>
                    </div>
                    <ChoiceOptionAppearance option={mo} layout={cmd.layout} project={project} onChange={patch => updateOption(i, patch)} />
                    <button onClick={() => removeOption(i)} className="text-red-400 hover:text-red-300 text-xs mt-3">{t('choice.removeOption')}</button>
                </div>
            );
        })}
        <button onClick={addOption} className="text-sky-400 hover:text-sky-300 mt-2 flex items-center gap-1 text-xs"><PlusIcon className="w-4 h-4" />{t('choice.addOption')}</button>

        {(() => {
            const options = (cmd.options ?? []) as any[];
            const mayAllHide = !options.length || options.every(o => !!o.conditions?.length);
            const resolved = ['continue', 'option'].includes(cmd.emptyChoice?.type);
            if (!mayAllHide && !cmd.emptyChoice) return null;
            return (
        <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <FormField label={t('choice.emptyTitle', 'When no options are available')}>
                <Select value={cmd.emptyChoice?.type ?? ''} onChange={e => updateCommand({ emptyChoice: e.target.value ? { ...cmd.emptyChoice, type: e.target.value } : undefined } as any)}>
                    <option value="">{t('choice.emptyUnresolved', 'Not set')}</option>
                    <option value="continue">{t('choice.emptyContinue', 'Continue to the next command')}</option>
                    <option value="option">{t('choice.emptyOption', 'Show a backup option')}</option>
                </Select>
            </FormField>
            {mayAllHide && !resolved && <p className="text-xs text-amber-300">{t('choice.emptyHint', 'Every option has conditions, so they could all be hidden at once. Choose what happens then.')}</p>}
            {cmd.emptyChoice?.type === 'option' && <>
                <TextInput aria-label={t('choice.fallbackText', 'Backup option text')} value={cmd.emptyChoice.option?.text ?? ''} onChange={e => updateCommand({ emptyChoice: { type: 'option', option: { id: `${cmd.id}-fallback`, actions: [], ...cmd.emptyChoice?.option, text: e.target.value } } } as any)} />
                <UIActionsListEditor inChoice project={project} actions={cmd.emptyChoice.option?.actions ?? []} onChange={actions => updateCommand({ emptyChoice: { type: 'option', option: { id: `${cmd.id}-fallback`, text: '', ...cmd.emptyChoice?.option, actions } } } as any)} label={t('choice.fallbackActions', 'Backup option actions')} />
            </>}
        </div>
            );
        })()}
        <div className="mt-3 pt-2 border-t border-[var(--border-subtle)]">
            <FormField label={t('choice.timeLimit', 'Time limit (seconds; 0 = none)')}>
                <NumberField mode="required" value={cmd.timeLimit} default={0} min={0} step={1} onChange={n => { if (n === undefined) return; updateCommand({ timeLimit: n } as any); }} />
            </FormField>
            {(cmd.timeLimit ?? 0) > 0 && <>
                <label className="flex items-center gap-1 mt-1">
                    <input type="checkbox" checked={cmd.showTimer !== false} onChange={e => updateCommand({ showTimer: e.target.checked } as any)} className="h-4 w-4 rounded bg-[var(--bg-secondary)] border-[var(--border-default)]" />
                    <span className="text-sm">{t('choice.showTimer', 'Show a countdown bar')}</span>
                </label>
                <FormField label={t('choice.onTimeout', 'When time runs out')}>
                    <Select value={cmd.timeoutBehavior || 'option'} onChange={e => updateCommand({ timeoutBehavior: e.target.value } as any)}>
                        <option value="option">{t('choice.timeoutPick', 'Auto-pick an option')}</option>
                        <option value="actions">{t('choice.timeoutRun', 'Run actions')}</option>
                    </Select>
                </FormField>
                {(cmd.timeoutBehavior || 'option') === 'option'
                    ? <FormField label={t('choice.timeoutOption', 'Option to auto-pick')}>
                        <Select value={cmd.timeoutOptionId || ''} onChange={e => updateCommand({ timeoutOptionId: e.target.value } as any)}>
                            <option value="">{t('choice.timeoutFirst', '(first available option)')}</option>
                            {cmd.options.map((o: any, i: number) => <option key={o.id || i} value={o.id}>{o.text || `Option ${i + 1}`}</option>)}
                        </Select>
                    </FormField>
                    : <UIActionsListEditor inChoice actions={cmd.timeoutActions || []} project={project} onChange={acts => updateCommand({ timeoutActions: acts } as any)} label={t('choice.timeoutActions', 'Timeout actions')} />}
            </>}
        </div>
    </div>;
};

const NicheCommandGroup: React.FC<{ groupId: InspectorGroupId; command: VNCommand; updateCommand: UpdateCommand; project: VNProject; t: any; ctx?: GroupCtx }> = ({ groupId, command, updateCommand, project, t, ctx }) => {
    if (groupId !== 'content') return null;
    const cmd = command as any;
    switch (command.type) {
        case CommandType.BranchStart:
            return <>
                <FormField label={t('branch.name')}><TextInput value={cmd.name} onChange={e => updateCommand({ name: e.target.value } as any)} /></FormField>
                <FormField label={t('branch.color')}>
                    <div className="flex gap-1 items-center">
                        <ColorInput value={cmd.color} onChange={val => updateCommand({ color: val } as any)} className="w-12 h-10" />
                        <TextInput value={cmd.color} onChange={e => updateCommand({ color: e.target.value } as any)} placeholder="#38bdf8" className="flex-grow" />
                    </div>
                </FormField>
            </>;
        case CommandType.BranchEnd: {
            const cmds = containerCommands(project, ctx);
            const matchingStart = cmds.find(c => c.type === CommandType.BranchStart && (c as any).branchId === cmd.branchId) as any;
            return <p className="text-xs text-[var(--text-secondary)]">{t('branch.endInfo', { name: matchingStart?.name || t('branch.unknownBranch') })}</p>;
        }
        case CommandType.BranchElseIf:
            return <p className="text-xs text-[var(--text-secondary)]">
                {t('branch.elseIfInfo', 'Runs when its conditions are true and nothing above matched.')}
            </p>;
        case CommandType.BranchElse:
            return <p className="text-xs text-[var(--text-secondary)]">
                {t('branch.elseInfo', 'Runs when nothing above matched. It has no conditions of its own.')}
            </p>;
        case CommandType.Group:
            return <>
                <FormField label={t('group.name')}><TextInput value={cmd.name || ''} onChange={e => updateCommand({ name: e.target.value } as any)} placeholder={t('group.namePlaceholder')} /></FormField>
                <p className="text-xs text-[var(--text-secondary)] mt-2">{t('group.contains', { count: cmd.commandIds?.length || 0 })}</p>
            </>;
        case CommandType.RunScript: {
            const scripts = Object.values(project.scripts || {});
            const selectedScript = cmd.scriptId ? (project.scripts || {})[cmd.scriptId] : null;
            return <>
                <FormField label={t('runScript.script')}>
                    <Select value={cmd.scriptId} onChange={e => updateCommand({ scriptId: e.target.value } as any)}>
                        <option value="">{t('runScript.selectScript')}</option>
                        {scripts.map((s: any) => <option key={s.id} value={s.id}>{s.name}{!s.enabled ? t('runScript.disabled') : ''}</option>)}
                    </Select>
                </FormField>
                {scripts.length === 0 && <p className="text-xs text-amber-400">{t('runScript.noScripts')}</p>}
                {selectedScript && <div className="text-xs p-2 rounded mt-1" style={{ background: 'var(--bg-primary)', color: 'var(--text-secondary)' }}>
                    <p><strong>{t('runScript.trigger')}</strong> {(selectedScript as any).trigger}</p>
                    {(selectedScript as any).description && <p className="mt-0.5">{(selectedScript as any).description}</p>}
                </div>}
                {selectedScript && (selectedScript as any).params && (selectedScript as any).params.length > 0 && (
                    <div className="mt-1">
                        <h4 className="font-bold text-xs mb-1 text-[var(--text-secondary)]">{t('hc.arguments', 'Arguments')}</h4>
                        {(selectedScript as any).params.map((p: any) => {
                            const argVal = cmd.arguments?.[p.id];
                            const current = argVal !== undefined ? argVal : p.defaultValue;
                            const setArg = (v: any) => updateCommand({ arguments: { ...(cmd.arguments || {}), [p.id]: v } } as any);
                            return (
                                <FormField key={p.id} label={`${p.name} (${p.type})`}>
                                    {p.type === 'boolean' ? (
                                        <Select value={String(current)} onChange={e => setArg(e.target.value === 'true')}>
                                            <option value="false">false</option>
                                            <option value="true">true</option>
                                        </Select>
                                    ) : (
                                        <TextInput type={p.type === 'number' ? 'number' : 'text'} value={String(current ?? '')} onChange={e => setArg(p.type === 'number' ? (parseFloat(e.target.value) || 0) : e.target.value)} />
                                    )}
                                    {p.description && <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{p.description}</span>}
                                </FormField>
                            );
                        })}
                    </div>
                )}
            </>;
        }
        case CommandType.StopParticles: {
            const prior = [
                ...containerCommands(project, ctx).filter((c: any, i: number) => c.type === CommandType.SpawnParticles && (!ctx || i < ctx.commandIndex)),
                ...Object.values(project.scenes || {}).flatMap((sc: any) => (sc.id === ctx?.sceneId ? [] : (sc.commands || []))).filter((c: any) => c.type === CommandType.SpawnParticles),
                ...Object.values((project as any).commonEvents || {}).flatMap((ev: any) => (ev.id === ctx?.commonEventId ? [] : (ev.commands || []))).filter((c: any) => c.type === CommandType.SpawnParticles),
            ];
            const emitters = prior.map((c: any) => {
                const tag = c.particleTag || `particles_${c.id}`;
                const preset = c.config?.preset && c.config.preset !== 'none' ? c.config.preset : 'particles';
                return { tag, label: c.particleTag ? c.particleTag : `${preset} (${c.id.slice(0, 6)})` };
            });
            if (cmd.particleTag && !emitters.some((e: any) => e.tag === cmd.particleTag)) emitters.push({ tag: cmd.particleTag, label: cmd.particleTag });
            return <>
                <FormField label={t('particles.particleTag')}>
                    <Select value={cmd.particleTag || ''} onChange={e => updateCommand({ particleTag: e.target.value } as any)}>
                        <option value="">{t('particles.stopAll')}</option>
                        {emitters.map((em: any, i: number) => <option key={`${em.tag}-${i}`} value={em.tag}>{em.label}</option>)}
                    </Select>
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('particles.stopTagHint')}</span>
                </FormField>
                <FormField label={t('particles.fadeDurationSec')}>
                    <NumberField mode="required" value={cmd.fadeDuration} default={0} min={0} step={0.1} onChange={n => { if (n === undefined) return; updateCommand({ fadeDuration: n } as any); }} />
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('particles.fadeInstant')}</span>
                </FormField>
            </>;
        }
        case CommandType.CallCommonEvent: {
            const commonEvents = Object.values(project.commonEvents || {});
            const selectedCE: any = cmd.commonEventId ? (project.commonEvents || {})[cmd.commonEventId] : null;
            return <>
                <FormField label={t('callCommonEvent.commonEvent')}>
                    <Select value={cmd.commonEventId || ''} onChange={e => updateCommand({ commonEventId: e.target.value } as any)}>
                        <option value="">{t('callCommonEvent.selectCommonEvent')}</option>
                        {commonEvents.map((ce: any) => <option key={ce.id} value={ce.id}>{ce.name}{!ce.enabled ? t('callCommonEvent.disabled') : ''}</option>)}
                    </Select>
                </FormField>
                {commonEvents.length === 0 && <p className="text-xs text-amber-400">{t('callCommonEvent.noCommonEvents')}</p>}
                <EventArgumentsEditor project={project} call={cmd} onChange={patch => updateCommand(patch as any)} />
                {selectedCE && <div className="text-xs p-2 rounded mt-1" style={{ background: 'var(--bg-primary)', color: 'var(--text-secondary)' }}>
                    <p><strong>{t('callCommonEvent.trigger')}</strong> {selectedCE.trigger}</p>
                    <p><strong>{t('callCommonEvent.commands')}</strong> {selectedCE.commands?.length || 0}</p>
                    {selectedCE.description && <p className="mt-0.5">{selectedCE.description}</p>}
                </div>}
            </>;
        }
        default:
            return null;
    }
};

export function summarizeGroup(groupId: InspectorGroupId, command: VNCommand, project: VNProject): string {
    const assetName = (map: Record<string, any>, id?: string | null) => (id && map[id]?.name) || '';
    if (groupId === 'conditions') {
        const n = (command as any).conditions?.length || 0;
        const live = (command as any).liveConditions ? ' · live' : '';
        return n ? `${n} condition(s)${live}` : 'none';
    }
    if (command.type === CommandType.Dialogue) {
        const cmd = command as DialogueCommand;
        switch (groupId) {
            case 'content': {
                const who = cmd.characterId ? (characterEffectLabel(project.characters[cmd.characterId]) || '') : 'Narrator';
                const txt = startOfText(cmd.text || '', 24);
                return [(cmd as any).append && '⤷ adds on', who, txt && `“${txt}${cmd.text.length > 24 ? '…' : ''}”`].filter(Boolean).join(' · ');
            }
            case 'effects': return textEffectsSummary(cmd, effectSampleCharacter(project, cmd));
            case 'logic': return (cmd as any).conditions?.length ? `${(cmd as any).conditions.length} condition(s)` : '';
        }
    }
    if (command.type === CommandType.ShowButton) {
        const cmd = command as ShowButtonCommand;
        switch (groupId) {
            case 'content': return cmd.text || '';
            case 'transform': return `${cmd.x},${cmd.y} · ${cmd.width}×${cmd.height}%${cmd.rotation ? ` · ↻${cmd.rotation}°` : ''}`;
            case 'appearance': return `${cmd.fontSize ?? 18}px · ${cmd.backgroundColor || '#6366f1'}`;
            case 'media': return assetName(project.images as any, cmd.image?.id) || 'none';
            case 'logic': {
                const n = (cmd.actions?.length || 0) + (cmd.onClick && cmd.onClick.type !== UIActionType.None ? 1 : 0);
                const c = cmd.showConditions?.length || 0;
                return [n ? `${n} action(s)` : '', c ? `${c} show-cond` : ''].filter(Boolean).join(' · ') || 'none';
            }
            case 'animation': return `${cmd.transition} · ${cmd.duration}s`;
            case 'audio': return assetName(project.audio as any, cmd.clickSound) || 'none';
        }
    }
    if (command.type === CommandType.ShowText) {
        const cmd = command as ShowTextCommand;
        switch (groupId) {
            case 'content': { const txt = startOfText(cmd.text || '', 24); return txt ? `“${txt}${cmd.text.length > 24 ? '…' : ''}”` : ''; }
            case 'transform': return `${cmd.x},${cmd.y}${cmd.rotation ? ` · ↻${cmd.rotation}°` : ''}`;
            case 'appearance': return `${cmd.fontSize ?? 16}px · ${cmd.color || '#fff'}`;
            case 'effects': {
                const on = [cmd.textShadow?.enabled && 'shadow', cmd.textGradient?.enabled && 'gradient', cmd.textBorder?.enabled && 'border'].filter(Boolean);
                return on.length ? on.join(' · ') : 'none';
            }
            case 'animation': return `${cmd.transition} · ${cmd.duration}s`;
        }
    }
    if (command.type === CommandType.ShowImage) {
        const cmd = command as ShowImageCommand;
        switch (groupId) {
            case 'content': return assetName(project.images as any, cmd.imageId) || assetName(project.backgrounds as any, cmd.imageId) || 'none';
            case 'transform': return `${cmd.x},${cmd.y} · ${cmd.width}×${cmd.height}${cmd.rotation ? ` · ↻${cmd.rotation}°` : ''}`;
            case 'appearance': return `${Math.round((cmd.opacity ?? 1) * 100)}%`;
            case 'animation': return `${cmd.transition} · ${cmd.duration}s`;
        }
    }
    if (command.type === CommandType.ShowCharacter) {
        const cmd = command as ShowCharacterCommand;
        const posStr = (p: any) => (p && typeof p === 'object') ? `${p.x},${p.y}` : (p || 'center');
        switch (groupId) {
            case 'content': { const cn = characterEffectLabel(project.characters[cmd.characterId]) || '—'; const en = project.characters[cmd.characterId]?.expressions?.[cmd.expressionId]?.name || ''; return en ? `${cn} · ${en}` : cn; }
            case 'transform': return `${posStr(cmd.position)} · ${cmd.scale ?? 1}x`;
            case 'effects': { const n = cmd.visualEffects?.length || (cmd.visualEffect && cmd.visualEffect.type !== 'none' ? 1 : 0); return n ? `${n} effect(s)` : 'none'; }
            case 'animation': return `${cmd.transition} · ${cmd.duration}s`;
        }
    }
    if (command.type === CommandType.SetBackground) {
        const cmd = command as any;
        if (groupId === 'content') return cmd.backgroundColor || assetName(project.backgrounds as any, cmd.backgroundId) || assetName(project.images as any, cmd.backgroundId) || 'none';
        if (groupId === 'animation') return `${cmd.transition} · ${cmd.duration}s`;
    }
    if (command.type === CommandType.PlayMusic || command.type === CommandType.PlaySoundEffect) {
        if (groupId === 'audio') {
            const c = command as any;
            const name = assetName(project.audio as any, c.audioId) || 'none';
            const adj = c.audioAdjust;
            const bits: string[] = [];
            if (adj?.speed !== undefined && adj.speed !== 1) bits.push(`${adj.speed}×`);
            if (adj?.reverse && command.type === CommandType.PlaySoundEffect) bits.push('reversed');
            if (c.ambient && command.type === CommandType.PlaySoundEffect) bits.push('background');
            return bits.length ? `${name} · ${bits.join(' ')}` : name;
        }
    }
    if (command.type === CommandType.StopMusic) {
        if (groupId === 'audio') return `fade ${(command as any).fadeDuration ?? 0}s`;
    }
    if (command.type === CommandType.StopSoundEffect) {
        if (groupId === 'audio') { const c = command as any; return c.audioId ? (assetName(project.audio as any, c.audioId) || '') : 'all'; }
    }
    if (command.type === CommandType.SetVariable) {
        if (groupId === 'logic') return summarizeSetVariable(project, command as any);
    }
    if (command.type === CommandType.Jump) {
        if (groupId === 'content') return project.scenes[(command as any).targetSceneId]?.name || '—';
    }
    if (command.type === CommandType.Wait) {
        if (groupId === 'content') {
            const c = command as any;
            if (c.waitForItems) { const n = (c.targetItemIds || []).filter(Boolean).length; return `until ${c.itemsMode === 'any' ? 'any' : 'all'} of ${n} item${n === 1 ? '' : 's'}`; }
            return c.waitIndefinitelyForInput ? 'until input' : c.waitForInput ? `${c.duration}s or click` : `${c.duration}s`;
        }
    }
    if (command.type === CommandType.TextInput) {
        if (groupId === 'content') { const c = command as any; const n = project.variables[c.variableId]?.name || '?'; return `→ ${n}`; }
    }
    if (command.type === CommandType.HideCharacter) {
        const c = command as HideCharacterCommand;
        if (groupId === 'content') return characterEffectLabel(project.characters[c.characterId]) || '—';
        if (groupId === 'animation') return `${c.transition} · ${c.duration}s`;
    }
    if (command.type === CommandType.HideText || command.type === CommandType.HideImage || command.type === CommandType.HideButton
        || command.type === CommandType.HideHotSpot) {
        const c = command as any;
        if (groupId === 'content') return c.targetCommandId ? '→ target' : 'no target';
        if (groupId === 'animation') return `${c.transition} · ${c.duration}s`;
    }
    if (command.type === CommandType.Choice) {
        if (groupId === 'content') { const n = (command as any).options?.length || 0; return `${n} option${n === 1 ? '' : 's'}`; }
    }
    if (command.type === CommandType.PlayMovie) {
        const c = command as any;
        if (groupId === 'content') { const v = project.videos[c.videoId] || (project.backgrounds as any)[c.videoId] || (project.images as any)?.[c.videoId]; return v ? `${v.name} · ${c.displayMode || 'fullscreen'}` : 'no video'; }
        if (groupId === 'transform') return c.objectFit || 'cover';
        if (groupId === 'appearance') return `${Math.round((c.opacity ?? 1) * 100)}%`;
    }
    if (command.type === CommandType.ShowHotSpot) {
        const c = command as any;
        if (groupId === 'content') return `${c.name || 'spot'} · ${c.trigger || 'click'}`;
        if (groupId === 'appearance') return c.visible ? 'visible' : 'invisible';
        if (groupId === 'logic') { const n = c.actions?.length || 0; return `${n} action${n === 1 ? '' : 's'}`; }
    }
    if (command.type === CommandType.CreditRoll) {
        const c = command as any;
        if (groupId === 'content') { const n = c.entries?.length || 0; return `${n} entr${n === 1 ? 'y' : 'ies'}`; }
        if (groupId === 'logic') return `${c.scrollSpeed || 60} px/s`;
        if (groupId === 'media') { const n = (c.backgrounds?.length || 0) + (c.media?.length || 0); return n ? `${n} asset${n === 1 ? '' : 's'}` : 'none'; }
    }
    if (command.type === CommandType.SpawnParticles) {
        const c = command as any;
        if (groupId === 'content') { if(c.particleEffectId)return project.particleEffects?.[c.particleEffectId]?.name??'—'; const p = c.config?.preset; return p && p !== 'none' ? p : (c.particleTag || 'custom'); }
        if (groupId === 'effects') { const cfg = particleCommandConfig(project, c); return !cfg.sendTo && cfg.burstCount ? `${cfg.burstCount} once` : `density ${cfg.emitRate}`; }
    }
    if (command.type === CommandType.TweenElement) {
        const c = command as any;
        if (groupId === 'content') return `${c.targetType || '?'} · ${c.duration ?? 1}s`;
    }
    if (command.type === CommandType.MoveCharacter) {
        const c = command as any;
        if (groupId === 'content') { const to = typeof c.toPosition === 'object' ? `${c.toPosition.x},${c.toPosition.y}` : (c.toPosition || 'center'); return `→ ${to} · ${c.duration ?? 1}s`; }
    }
    if (groupId === 'content') {
        const c = command as any;
        switch (command.type) {
            case CommandType.ShakeScreen: return `×${c.intensity}${c.duration === 0 ? ' · persistent' : ''}`;
            case CommandType.TintScreen: return c.color || '';
            case CommandType.ColorGrade: {
                const who = c.target === 'character' ? (characterEffectLabel(project.characters[c.characterId]) ?? '?') : c.target === 'background' ? 'background' : 'scene';
                return c.clear ? `clear · ${who}` : `${c.preset || 'custom'} · ${who}`;
            }
            case CommandType.PanZoomScreen: return `${c.zoom}x @ ${c.panX},${c.panY}`;
            case CommandType.ResetScreenEffects: return `${c.duration}s`;
            case CommandType.FlashScreen: return c.color || '';
            case CommandType.AutoSave: return (c.slotNumber ?? 0) === 0 ? 'Continue slot' : `slot ${c.slotNumber}`;
            case CommandType.Lightning: return `${c.flashes ?? 2}× flash${c.thunderSfxId ? ' + thunder' : ''}`;
            case CommandType.Fireworks: return `${c.bursts ?? 3} burst${(c.bursts ?? 3) === 1 ? '' : 's'}${c.sfxId ? ' + boom' : ''}`;
            case CommandType.PlaceLights: return `${(c.lights || []).length} light${(c.lights || []).length === 1 ? '' : 's'}`;
            case CommandType.ClearLights: return 'clear lights';
            case CommandType.Flashlight: return c.enabled ? `on · r${c.radius ?? 22}%` : 'off';
            case CommandType.Spotlight: return c.enabled ? `on · ${c.beamWidth ?? 45}%${c.followMouse !== false ? ' · swivel' : ''}` : 'off';
            case CommandType.SetScreenOverlayEffect: return c.effectType || '';
            case CommandType.ShowScreen: return project.uiScreens[c.screenId]?.name || '—';
            case CommandType.HideScreen: return c.all ? 'all screens' : (project.uiScreens[c.screenId]?.name || 'most recent');
            case CommandType.Label:
            case CommandType.JumpToLabel: return c.labelId || '';
            case CommandType.BranchStart: return c.name || '';
            case CommandType.Group: return `${c.name || 'Group'} · ${c.commandIds?.length || 0}`;
            case CommandType.RunScript: return (project.scripts as any)?.[c.scriptId]?.name || '—';
            case CommandType.StopParticles: return c.particleTag || 'all';
            case CommandType.CallCommonEvent: return (project.commonEvents as any)?.[c.commonEventId]?.name || '—';
        }
    }
    return '';
}
