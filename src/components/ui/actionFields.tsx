import MovementSpeedFields from './MovementSpeedFields';
import ChangeMusicFields from './ChangeMusicFields';
import { carryOptions, carriedLabel } from '../../features/player-controls/carry';
import { targetKey } from '../../features/player-controls/model';
import VisualActionFields from '../../features/player-controls/VisualActionFields';
import { CommandType } from '../../features/scene/types';
import { EventLabelsContext } from './eventLabels';
import { useCharacterAuthoring } from '../../features/character-actions/AuthoringGate';
import { CharacterActionDraft, type CharacterAction } from '../../features/character-actions/CharacterActionEditor';
import { isCharacterAction } from '../../features/character-actions/authoring';
import { useDialogueAuthoring } from '../../features/dialogue-actions/AuthoringGate';
import { DialogueActionDraft } from '../../features/dialogue-actions/DialogueActionEditor';
import { ORDERED_ACTION_AUTHORING_ENABLED } from '../../features/player-controls/authoring';
import TimerLifecycleFields, { TimerScreensNote } from '../TimerLifecycleFields';
import PoseSelectionHint from '../character-poses/PoseSelectionHint';
import ItemOutcomeFields from './ItemOutcomeFields';
import { eventVariableDefinitions } from '../../utils/eventExecution';
import EventArgumentsEditor from '../variables/EventArgumentsEditor';
import VariableWriteRulesEditor from '../variables/VariableWriteRulesEditor';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { diceFields } from '../../utils/dice';
import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { VNUIAction, UIActionType, RESET_ALL_VARIABLES } from '../../types/shared';
import { VNVariable, VNSetVariableOperator } from '../../features/variables/types';
import { VNScene } from '../../features/scene/types';
import { VNUIScreen } from '../../features/ui/types';
import { resolveBoolLabels } from '../../features/variables/booleanLabels';
import VariablePicker from '../variables/VariablePicker';
import ValueCalcEditor, { DEFAULT_CALC } from '../variables/ValueCalcEditor';
import { assetOptionGroups } from '../../features/assets/assetOptions';
import { characterOptions } from '../../features/character/characterOptions';
import { animationChoices, animationChoiceId } from '../../features/character/poseVersions';
import { FormField, Select, TextInput, RangeInput } from './Form';
import { NumberField } from './NumberField';
import { VideoPlacementFields } from './VideoRectPicker';
import type { ActionTargetableElement } from './UIActionsListEditor';
import { collectTimerIds } from '../../utils/actionMeta';
import { startingValue } from '../../utils/runtimeRules';
import TimerSharedNote from './TimerSharedNote';
import TimerOnScreenFields from './TimerOnScreenFields';
import AudioAdjustFields from './AudioAdjustFields';
import { sameSceneOf } from '../live-preview/runtime/sameScene';
import SearchableSelect from './SearchableSelect';
import { assetValues } from '../../utils/assetFolders';
import { AchievementPicker } from '../../features/steam/AchievementPicker';

export interface ActionFieldsOptions {
    targetableElements?: ActionTargetableElement[];
    variant?: 'form' | 'compact';
    ordered?: boolean;
    inChoice?: boolean;
    renderActionList?: (actions: VNUIAction[], onChange: (actions: VNUIAction[]) => void, label?: string, ordered?: boolean) => React.ReactNode;
}

const ActionFields: React.FC<{
    action: VNUIAction;
    project: VNProject;
    onChange: (next: VNUIAction) => void;
    options?: ActionFieldsOptions;
}> = ({ action, project, onChange, options }) => {
    const { t } = useTranslation('ui');
    const dialogueEnabled = useDialogueAuthoring(), [dialogueOpen,setDialogueOpen] = React.useState(false);
    const characterEnabled = useCharacterAuthoring(), [characterOpen,setCharacterOpen] = React.useState(false);
    const eventLabels = React.useContext(EventLabelsContext), labelListId = React.useId();
    const variant = options?.variant ?? 'form';
    const targets = options?.targetableElements || [];
    const a = action as any;
    const set = (patch: Record<string, unknown>) => onChange({ ...action, ...patch } as VNUIAction);

    const inputCls = 'w-full bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-1 py-0.5 text-white text-[10px]';
    const borderByColor: Record<string, string> = { sky: 'border-sky-500/30', purple: 'border-purple-500/30', amber: 'border-amber-500/30' };

    const group = (color: string, children: React.ReactNode) => variant === 'form'
        ? <div className="space-y-2 p-2 border border-slate-700 rounded">{children}</div>
        : <div className={`ml-3 mt-1 mb-2 p-1.5 border-l-2 ${borderByColor[color] || borderByColor.sky} space-y-1`}>{children}</div>;

    const field = (label: string, control: React.ReactNode) => variant === 'form'
        ? <FormField label={label}>{control}</FormField>
        : <>{control}</>;

    const sel = (value: string, onCh: (v: string) => void, children: React.ReactNode) => variant === 'form'
        ? <Select value={value} onChange={e => onCh(e.target.value)}>{children}</Select>
        : <select value={value} onChange={e => onCh(e.target.value)} className={inputCls}>{children}</select>;

    const searchSel = (value: string, onCh: (v: string) => void,
        options: { value: string; label: string; group?: string }[], placeholder: string) => (
        <SearchableSelect value={value} onChange={onCh} options={options} placeholder={placeholder}
            className={variant === 'compact' ? 'text-[10px]' : undefined} />
    );

    const txt = (value: string, onCh: (v: string) => void, opts?: { type?: string; min?: number; placeholder?: string; list?: string }) => variant === 'form'
        ? <TextInput type={opts?.type} value={value} onChange={e => onCh(e.target.value)} placeholder={opts?.placeholder} list={opts?.list} />
        : <input type={opts?.type || 'text'} min={opts?.min} value={value} onChange={e => onCh(e.target.value)} placeholder={opts?.placeholder} className={inputCls} list={opts?.list} />;

    const elementsByScreen = Object.values(project.uiScreens).map((s: VNUIScreen) => ({
        screenId: s.id, screenName: s.name,
        elements: Object.values(s.elements || {}).map((el: any) => ({ id: el.id as VNID, name: (el.name || el.type) as string })),
    })).filter(g => g.elements.length > 0);
    const numericVariables = Object.values(project.variables).filter((v: VNVariable) => v.type === 'number');

    if (isCharacterAction(action)) return <div className="space-y-2 text-sm">
        {!characterEnabled ? <p>{t('characterAction.pending')}</p> : <>
            <button type="button" className="rounded border border-[var(--border-default)] bg-[var(--bg-tertiary)] px-3 py-2" onClick={()=>setCharacterOpen(true)}>{t('characterAction.edit')}</button>
            {characterOpen&&<CharacterActionDraft action={action as CharacterAction} project={project} onApply={onChange} onClose={()=>setCharacterOpen(false)} renderActions={options?.renderActionList ?? (()=>null)}/>}
        </>}
    </div>;

    if (action.type === UIActionType.DisplayDialogue) return <div className="space-y-2 text-sm">
        {!dialogueEnabled ? <p>{t('dialogueAction.pending')}</p> : <>
            <button type="button" className="rounded border border-[var(--border-default)] bg-[var(--bg-tertiary)] px-3 py-2" onClick={()=>setDialogueOpen(true)}>{t('dialogueAction.edit')}</button>
            {dialogueOpen&&<DialogueActionDraft action={action as import('../../types/shared').DisplayDialogueAction} project={project} onApply={onChange} onClose={()=>setDialogueOpen(false)}/>}
        </>}
    </div>;

    if (a.visualId && (action.type === UIActionType.HideImage || action.type === UIActionType.PlayVideo)) return <>
        <VisualActionFields action={action} project={project} onChange={onChange} ordered={options?.ordered} />
        <button type="button" onClick={() => set({ visualId: undefined })}>{t('visualActions.useExisting')}</button>
        {action.type === UIActionType.PlayVideo && options?.renderActionList?.(a.onEndActions ?? [], onEndActions => set({ onEndActions }), t('actionEditor.videoOnEnd', 'When the video ends, run'))}
    </>;
    switch (action.type) {
        case UIActionType.ChangeBackground:
        case UIActionType.ShowImage:
            return <VisualActionFields action={action} project={project} onChange={onChange} ordered={options?.ordered} />;
        case UIActionType.RunActionList:
            return <>{options?.renderActionList?.(a.actions ?? [], actions => set({ actions }), t('orderedActions.title', 'Actions in order'), true)}</>;
        case UIActionType.GoToScreen:
            return group('sky', field(t('actionEditor.targetScreen', 'Target screen'), sel(a.targetScreenId || '', v => set({ targetScreenId: v }), <>
                {Object.values(project.uiScreens).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </>)));
        case UIActionType.ToggleScreen:
            return group('sky', field(t('actionEditor.screenToToggle', 'Screen to toggle'), sel(a.targetScreenId || '', v => set({ targetScreenId: v }), <>
                <option value="">{t('actionsList.selectScreen', 'Select a screen…')}</option>
                {Object.values(project.uiScreens).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </>)));
        case UIActionType.HidePhone:
            return <p className="text-[11px] text-[var(--text-muted)]">{t('actionEditor.hidePhoneDuringCall', 'During a call, the call goes on unseen until the phone is shown again.')}</p>;
        case UIActionType.OpenPhoneApp:
            return group('sky', field(t('actionEditor.phoneApp', 'Phone app'), sel(a.appId || 'chat', v => set({ appId: v }), <>
                <option value="chat">{t('actionEditor.phoneAppChat', 'Messages')}</option>
                <option value="contacts">{t('actionEditor.phoneAppContacts', 'Contacts')}</option>
                <option value="history">{t('actionEditor.phoneAppHistory', 'Recents')}</option>
                <option value="gallery">{t('actionEditor.phoneAppGallery', 'Gallery')}</option>
                <option value="map">{t('actionEditor.phoneAppMap', 'Map')}</option>
                <option value="settings">{t('actionEditor.phoneAppSettings', 'Settings')}</option>
            </>)));
        case UIActionType.ShowMap:
            return group('sky', field(t('actionEditor.whichMap', 'Map'), sel(a.mapId || '', v => set({ mapId: v }), <>
                <option value="">{t('actionEditor.selectMap', 'Select a map…')}</option>
                {Object.values((project as any).maps || {}).map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </>)));
        case UIActionType.ShowMiniGame:
            return group('sky', field(t('actionEditor.whichMiniGame', 'Mini game'), sel(a.gameId || '', v => set({ gameId: v }), <>
                <option value="">{t('actionEditor.selectMiniGame', 'Select a mini game…')}</option>
                {Object.values((project as any).miniGames || {}).map((g: any) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </>)));
        case UIActionType.ShowElement:
        case UIActionType.HideElement: {
            const verb = action.type === UIActionType.ShowElement ? t('actionEditor.elementToShow', 'Element to show') : t('actionEditor.elementToHide', 'Element to hide');
            return group('sky', field(verb, sel(a.targetElementId || '', v => set({ targetElementId: v }), <>
                <option value="">{t('actionEditor.selectElement', 'Select an element…')}</option>
                {elementsByScreen.map(g => <optgroup key={g.screenId} label={g.screenName}>
                    {g.elements.map(el => <option key={el.id} value={el.id}>{el.name}</option>)}
                </optgroup>)}
            </>)));
        }
        case UIActionType.HideImage: {

            const screenPictures = Object.values(project.uiScreens).map((s: VNUIScreen) => ({
                id: s.id,
                name: s.name,
                pictures: Object.values(s.elements || {})
                    .filter((el: any) => el.type === 'Image' || el.type === 'draggableImageElement')
                    .map((el: any) => ({ id: el.id as VNID, name: (el.name || el.type) as string })),
            })).filter(g => g.pictures.length > 0);
            const scenePictures = Object.values(project.scenes as any).map((sc: any) => ({
                id: sc.id,
                name: sc.name,
                pictures: (sc.commands || [])
                    .filter((cc: any) => cc.type === 'ShowImage')
                    .map((cc: any) => ({
                        id: cc.id as VNID,
                        name: (project.images as any)[cc.imageId]?.name
                            || (project.backgrounds as any)[cc.imageId]?.name
                            || t('actionEditor.unnamedImage', 'Untitled image'),
                    })),
            })).filter((g: any) => g.pictures.length > 0);
            const hasAny = screenPictures.length > 0 || scenePictures.length > 0;
            return group('sky', <>
                {ORDERED_ACTION_AUTHORING_ENABLED && <button type="button" onClick={() => set({ visualId: Object.keys(project.controlVisuals ?? {})[0] || '__choose_picture__', destination: 'owner' })}>{t('visualActions.usePicture')}</button>}
                {field(t('actionEditor.imageToHide', 'Picture to hide'), sel(a.targetCommandId || '', v => set({ targetCommandId: v }), <>
                    <option value="">{t('actionEditor.selectImage', 'Select a picture…')}</option>
                    {screenPictures.map(g => <optgroup key={`scr-${g.id}`} label={g.name}>
                        {g.pictures.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </optgroup>)}
                    {scenePictures.map((g: any) => <optgroup key={`scn-${g.id}`} label={`${g.name} — ${t('actionEditor.inScene', 'in the story')}`}>
                        {g.pictures.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </optgroup>)}
                </>))}
                {!hasAny && (
                    <p className="text-[10px] text-[var(--text-muted)]">
                        {t('actionEditor.noPictures', 'No pictures yet — add a picture to a screen, or a Show Image command to a scene.')}
                    </p>
                )}
            </>);
        }
        case UIActionType.JumpToScene:
            return group('sky', <>
                {field(t('actionEditor.targetScene', 'Target scene'), sel(a.targetSceneId || '', v => set({ targetSceneId: v }), <>
                    <option value="">{t('actionsList.selectScene', 'Select a scene…')}</option>
                    {Object.values(project.scenes).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </>))}
                {field(t('actionEditor.jumpTransition', 'Scene transition'), sel(a.transition || '', v => set({ transition: v || undefined }), <>
                    <option value="">{t('actionEditor.jumpTransitionDefault', "Use the scene's setting")}</option>
                    <option value="fade">{t('actionEditor.jumpTransitionFade', 'Fade to black')}</option>
                    <option value="dissolve">{t('actionEditor.jumpTransitionDissolve', 'Dissolve')}</option>
                    <option value="iris-out">{t('actionEditor.jumpTransitionIris', 'Iris (closing circle)')}</option>
                    <option value="wipe-right">{t('actionEditor.jumpTransitionWipe', 'Wipe')}</option>
                    <option value="slide-left">{t('actionEditor.jumpTransitionSlide', 'Slide')}</option>
                    <option value="instant">{t('actionEditor.jumpTransitionInstant', 'Instant (no effect)')}</option>
                    {Object.values(project.customTransitions ?? {}).length > 0 && (
                        <optgroup label={t('actionEditor.jumpTransitionYours', 'Your transitions')}>
                            {Object.values(project.customTransitions ?? {}).map((ct: any) => <option key={ct.id} value={`custom:${ct.id}`}>{ct.name}</option>)}
                        </optgroup>
                    )}
                </>))}
                {(() => {
                    const label = t('actionEditor.sameScene', 'If the player is already there');
                    const pick = sel(sameSceneOf(a, !!options?.ordered || !!options?.inChoice), v => set({ sameScene: v }), <>
                        <option value="restart">{t('actionEditor.sameSceneRestart', 'Start it again')}</option>
                        <option value="carryOn">{t('actionEditor.sameSceneCarryOn', 'Carry on from here')}</option>
                        <option value="clear">{t('actionEditor.sameSceneClear', 'Clear the stage, then carry on')}</option>
                    </>);
                    return variant === 'form' ? field(label, pick)
                        : <label className="block text-[10px] text-[var(--text-secondary)]">{label}{pick}</label>;
                })()}
            </>);
        case UIActionType.JumpToLabel: {
            const labels: Array<{ labelId: string; sceneName: string }> = [];
            Object.values(project.scenes).forEach((scene: VNScene) => scene.commands.forEach((cmd: any) => {
                if (cmd.type === CommandType.Label && cmd.labelId) labels.push({ labelId: cmd.labelId, sceneName: scene.name });
            }));
            const picked = a.targetLabel || '', none = labels.length === 0 && eventLabels.length === 0;
            const known = eventLabels.includes(picked) || labels.some(l => l.labelId === picked);
            const inScenes = labels.map((l, i) => <option key={i} value={l.labelId}>{l.labelId} · {l.sceneName}</option>);
            return group('sky', variant === 'form'
                ? field(t('actionEditor.targetLabel', 'Target label'), sel(picked, v => set({ targetLabel: v }), <>
                    {!known && <option value={picked}>{picked ? t('actionEditor.labelGone', '“{{label}}” (no such label)', { label: picked })
                        : none ? t('actionEditor.noLabels', 'No labels') : t('actionEditor.pickLabel', 'Pick a label…')}</option>}
                    {eventLabels.length > 0 && <optgroup label={t('actionEditor.thisEvent', 'This event')}>
                        {eventLabels.map(l => <option key={l} value={l}>{l}</option>)}
                    </optgroup>}
                    {eventLabels.length > 0 && labels.length > 0 ? <optgroup label={t('actionEditor.inScenes', 'In scenes')}>{inScenes}</optgroup> : inScenes}
                </>))
                : <>
                    {txt(picked, v => set({ targetLabel: v }), { placeholder: t('actionsList.labelName', 'Label name'), list: labelListId })}
                    <datalist id={labelListId}>
                        {eventLabels.map(l => <option key={l} value={l}>{t('actionEditor.thisEvent', 'This event')}</option>)}
                        {labels.filter(l => !eventLabels.includes(l.labelId)).map((l, i) => <option key={i} value={l.labelId}>{l.sceneName}</option>)}
                    </datalist>
                </>);
        }
        case UIActionType.SetVariable: {
            const variable = a.variableId ? eventVariableDefinitions(project)[a.variableId] : null;
            const isNum = variable?.type === 'number';
            const charOpts = characterOptions(project);
            const assetGroups = assetOptionGroups(project);
            const varSelect = (
                <VariablePicker value={a.variableId || ''} onChange={(v, picked) => {
                    const nv = picked ?? eventVariableDefinitions(project)[v];
                    let op = a.operator || 'set';
                    if (nv?.type !== 'number' && (op === 'add' || op === 'subtract' || op === 'random' || op === 'addRandom' || op === 'subtractRandom')) op = 'set';
                    let value = a.value;
                    if (nv?.type === 'boolean' ? typeof value !== 'boolean' : typeof value === 'boolean') value = startingValue(nv?.type);
                    const strip = nv?.type !== 'number' && (a as any).valueSource
                        ? { valueSource: undefined, valueVariableId: undefined, calc: undefined }
                        : {};
                    set({ variableId: v, operator: op, value, ...strip } as any);
                }} />
            );
            const opSelect = sel(a.operator || 'set', v => set({ operator: v as VNSetVariableOperator }), <>
                <option value="set">{t('actionsList.setTo', 'Set to')}</option>
                {isNum && <option value="add">{t('actionsList.addOp', 'Add')}</option>}
                {isNum && <option value="subtract">{t('actionsList.subtract', 'Subtract')}</option>}
                {isNum && <option value="random">{t('actionsList.random', 'Random')}</option>}
                {isNum && <option value="addRandom">{t('actionsList.addRandom', 'Add random')}</option>}
                {isNum && <option value="subtractRandom">{t('actionsList.subtractRandom', 'Subtract random')}</option>}
            </>);
            const isRandomOp = a.operator === 'random' || a.operator === 'addRandom' || a.operator === 'subtractRandom';
            const dice = (a as any).randomMode === 'dice';
            const d = { count: (a as any).diceCount, sides: (a as any).diceSides, bonus: (a as any).diceBonus };
            const randomHowRow = isRandomOp && isNum ? (
                <div className="flex gap-1 mt-1 items-center">
                    {sel(dice ? 'dice' : 'range', v => set((v === 'dice' ? diceFields({ count: 2, sides: 6 }) : { randomMode: undefined, diceCount: undefined, diceSides: undefined, diceBonus: undefined }) as any), <>
                        <option value="range">{t('actionsList.randomRange', 'Range')}</option>
                        <option value="dice">{t('actionsList.randomDice', 'Roll dice')}</option>
                    </>)}
                    {dice && <>
                        <input type="number" aria-label={t('actionsList.diceCount', 'Dice')} title={t('actionsList.diceCount', 'Dice')} value={d.count ?? 2} min={1} max={20} onChange={e => set(diceFields({ ...d, count: Number(e.target.value) }) as any)} className={inputCls} style={{ width: '3rem' }} />
                        <span className="text-[10px] text-slate-400">d</span>
                        <input type="number" aria-label={t('actionsList.diceSides', 'Sides')} title={t('actionsList.diceSides', 'Sides')} value={d.sides ?? 6} min={2} max={100} onChange={e => set(diceFields({ ...d, sides: Number(e.target.value) }) as any)} className={inputCls} style={{ width: '3.5rem' }} />
                        <span className="text-[10px] text-slate-400">+</span>
                        <input type="number" aria-label={t('actionsList.diceBonus', 'Plus')} title={t('actionsList.diceBonus', 'Plus')} value={d.bonus ?? 0} onChange={e => set(diceFields({ ...d, bonus: Number(e.target.value) }) as any)} className={inputCls} style={{ width: '3.5rem' }} />
                    </>}
                </div>
            ) : null;
            const randomRangeRow = isRandomOp && isNum && !dice ? (
                <div className="flex gap-1 mt-1">
                    <label className="flex-1 flex items-center gap-1 text-[9px] text-slate-400 min-w-0">
                        <span className="shrink-0">{t('actionsList.min', 'Min')}</span>
                        <input type="number" value={a.randomMin ?? (a.operator === 'random' ? variable?.min ?? 0 : 0)} onChange={e => set({ randomMin: Number(e.target.value) })} className={inputCls} style={{ minWidth: '3rem' }} />
                    </label>
                    <label className="flex-1 flex items-center gap-1 text-[9px] text-slate-400 min-w-0">
                        <span className="shrink-0">{t('actionsList.max', 'Max')}</span>
                        <input type="number" value={a.randomMax ?? (a.operator === 'random' ? variable?.max ?? 100 : 100)} onChange={e => set({ randomMax: Number(e.target.value) })} className={inputCls} style={{ minWidth: '3rem' }} />
                    </label>
                </div>
            ) : null;
            const valueMode: 'typed' | 'variable' | 'calc' =
                (a as any).valueSource === 'variable' ? 'variable' : (a as any).valueSource === 'calc' ? 'calc' : 'typed';
            const showModeSelect = isNum && !isRandomOp;
            const setValueMode = (mode: string) => {
                if (mode === 'typed') set({ valueSource: undefined, valueVariableId: undefined, calc: undefined } as any);
                else if (mode === 'variable') set({ valueSource: 'variable', calc: undefined } as any);
                else set({ valueSource: 'calc', valueVariableId: undefined, calc: (a as any).calc ?? DEFAULT_CALC } as any);
            };
            const modeSelect = showModeSelect ? sel(valueMode, setValueMode, <>
                <option value="typed">{t('actionsList.valueModeTyped', 'A value I type')}</option>
                <option value="variable">{t('actionsList.valueModeVariable', "Another variable's value")}</option>
                <option value="calc">{t('actionsList.valueModeCalc', 'A calculation')}</option>
            </>) : null;
            const otherVarPicker = showModeSelect && valueMode === 'variable' ? (
                <VariablePicker value={(a as any).valueVariableId || ''} onChange={v => set({ valueVariableId: v } as any)} allowedTypes={['number']} />
            ) : null;
            const calcEditor = showModeSelect && valueMode === 'calc' ? (
                <ValueCalcEditor calc={(a as any).calc} onChange={calc => set({ calc } as any)} project={project} />
            ) : null;
            const valueCtl = (isRandomOp && isNum) || (showModeSelect && valueMode !== 'typed') ? null
            : variable?.type === 'boolean' ? sel(a.value === false ? 'false' : 'true', v => set({ value: v === 'true' }), <>
                <option value="true">{resolveBoolLabels(variable, t('actionsList.true', 'Yes'), t('actionsList.false', 'No')).yes}</option>
                <option value="false">{resolveBoolLabels(variable, t('actionsList.true', 'Yes'), t('actionsList.false', 'No')).no}</option>
            </>) : (
                <>
                    <input type={isNum ? 'number' : 'text'} value={String(a.value ?? '')} placeholder={t('actionsList.value', 'Value')}
                        onChange={e => set({ value: isNum ? Number(e.target.value) : e.target.value })} className={inputCls} />
                    {!isNum && (charOpts.length > 0 || assetGroups.length > 0) && (
                        <select className={inputCls} value=""
                            onChange={e => { if (e.target.value) set({ value: e.target.value }); }}>
                            <option value="">{t('actionsList.orPick', '…or pick a character / asset')}</option>
                            {charOpts.length > 0 && (
                                <optgroup label={t('actionsList.charactersGroup', 'Characters')}>
                                    {charOpts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </optgroup>
                            )}
                            {assetGroups.map(g => (
                                <optgroup key={g.label} label={g.label}>
                                    {g.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </optgroup>
                            ))}
                        </select>
                    )}
                </>
            );
            if (variant === 'form') {
                return group('sky', <>
                    {field(t('actionEditor.variable', 'Variable'), varSelect)}
                    {field(t('actionEditor.operator', 'Operator'), opSelect)}
                    {modeSelect && field(t('actionEditor.valueMode', 'What value?'), modeSelect)}
                    {isRandomOp && isNum
                        ? <div className="grid grid-cols-2 gap-2">
                            <FormField label={t('actionEditor.min', 'Min')}><NumberField mode="required" value={a.randomMin} default={a.operator === 'random' ? variable?.min ?? 0 : 0} onChange={n => { if (n === undefined) return; set({ randomMin: n }); }} /></FormField>
                            <FormField label={t('actionEditor.max', 'Max')}><NumberField mode="required" value={a.randomMax} default={a.operator === 'random' ? variable?.max ?? 100 : 100} onChange={n => { if (n === undefined) return; set({ randomMax: n }); }} /></FormField>
                          </div>
                        : otherVarPicker ? field(t('actionEditor.valueOtherVariable', 'Which variable?'), otherVarPicker)
                        : calcEditor ? calcEditor
                        : field(t('actionEditor.value', 'Value'), valueCtl)}
                    <VariableWriteRulesEditor project={project} spec={a as any} onChange={patch => set(patch as any)} />
                </>);
            }
            return group('sky', <>
                {varSelect}
                <div className="flex gap-1">{opSelect}{valueCtl}</div>
                {modeSelect && <div className="mt-1">{modeSelect}</div>}
                {otherVarPicker && <div className="mt-1">{otherVarPicker}</div>}
                {calcEditor && <div className="mt-1">{calcEditor}</div>}
                {randomHowRow}
                {randomRangeRow}
                <VariableWriteRulesEditor project={project} spec={a as any} onChange={patch => set(patch as any)} />
            </>);
        }
        case UIActionType.ResetVariable:
            return group('sky', field(t('actionEditor.variableToReset', 'Variable to reset'), sel(a.variableId || '', v => set({ variableId: v }), <>
                <option value={RESET_ALL_VARIABLES}>{t('actionsList.allVariableScopes', 'All variables (including permanent and system)')}</option>
                <option value="">{t('actionsList.selectVariable', 'Select a variable…')}</option>
                {Object.values(project.variables).map((v: VNVariable) => <option key={v.id} value={v.id}>{v.name} ({v.type})</option>)}
            </>)));
        case UIActionType.PlaySound:
            return group('purple', <>
                {field(t('actionEditor.audio', 'Audio'),
                    searchSel(a.audioId || '', v => set({ audioId: v }),
                        [{ value: '', label: t('actionsList.selectAudio', 'Select audio…') },
                         ...assetValues(project.audio).map((au: any) => ({ value: au.id, label: au.name }))],
                        t('actionsList.selectAudio', 'Select audio…')))}
                <div className="flex items-center gap-1">
                    <span className="text-[10px] text-[var(--text-secondary)]">{t('actionsList.volume', 'Volume')}</span>
                    <RangeInput min={0} max={1} step={0.01} value={a.volume ?? 1} onChange={e => set({ volume: parseFloat(e.target.value) })} className="flex-1 accent-[var(--accent-lavender)]" />
                </div>
                <label className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)]">
                    <input type="checkbox" checked={a.loop ?? false} onChange={e => set({ loop: e.target.checked })} />
                    {t('actionsList.loop', 'Loop')}
                </label>
                <AudioAdjustFields value={a.audioAdjust} onChange={next => set({ audioAdjust: next })} allowReverse project={project} audioId={a.audioId || null} />
            </>);
        case UIActionType.StopSound:
            return group('purple', <>
                {field(t('actionEditor.soundToStop', 'Sound to stop'),
                    searchSel(a.audioId || '', v => set({ audioId: v || null }),
                        [{ value: '', label: t('actionEditor.allSounds', 'All playing sounds') },
                         ...assetValues(project.audio).map((au: any) => ({ value: au.id, label: au.name }))],
                        t('actionEditor.allSounds', 'All playing sounds')))}
                {field(t('actionsList.fadeSeconds', 'Fade (seconds)'), txt(String(a.fadeDuration ?? 0), v => set({ fadeDuration: Math.max(0, parseFloat(v) || 0) }), { type: 'number', min: 0 }))}
                <p className="text-[10px] text-[var(--text-muted)]">{t('actionEditor.stopSoundHint', 'Stops sound effects — background music has its own Stop Music action.')}</p>
            </>);
        case UIActionType.PlayVideo: {
            const videoOptions = [
                ...assetValues(project.videos).map((v: any) => ({ value: v.id, label: v.name, group: t('actionEditor.groupVideos', 'Videos') })),
                ...assetValues(project.backgrounds).filter((v: any) => v.isVideo || v.videoUrl).map((v: any) => ({ value: v.id, label: v.name, group: t('actionEditor.groupBackgrounds', 'Backgrounds') })),
                ...assetValues(project.images).filter((v: any) => v.isVideo || v.videoUrl).map((v: any) => ({ value: v.id, label: v.name, group: t('actionEditor.groupImages', 'Images') })),
            ];
            return group('purple', <>
                {ORDERED_ACTION_AUTHORING_ENABLED && (a.placement === 'scene' || a.placement === 'screen') && <button type="button" onClick={() => set({ visualId: Object.keys(project.controlVisuals ?? {})[0] || '__choose_picture__', destination: a.placement })}>{t('visualActions.usePicture')}</button>}
                {field(t('actionEditor.video', 'Video'),
                    searchSel(a.videoId || '', v => set({ videoId: v || null }), videoOptions,
                        t('actionEditor.selectVideo', 'Select a video…')))}
                <label className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)]">
                    <input type="checkbox" checked={a.loop ?? false} onChange={e => set({ loop: e.target.checked })} />
                    {t('actionsList.loop', 'Loop')}
                </label>
                <label className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)]">
                    <input type="checkbox" checked={a.blockInput ?? false} disabled={a.loop ?? false} onChange={e => set({ blockInput: e.target.checked })} />
                    {t('actionEditor.videoBlockInput', "Players can't skip it (no clicking through)")}
                </label>
                {field(t('actionEditor.videoSizing', 'Display sizing'),
            <Select value={(a as any).objectFit || ''} onChange={e => set({ objectFit: (e.target.value || undefined) } as any)}>
                <option value="">{t('actionEditor.videoFitContain', 'Fit inside (may letterbox)')}</option>
                <option value="cover">{t('actionEditor.videoFitCover', 'Fill the screen (may crop)')}</option>
                <option value="fill">{t('actionEditor.videoFitFill', 'Stretch to fit')}</option>
                <option value="custom">{t('actionEditor.videoFitCustom', 'Custom (place & size it)')}</option>
            </Select>)}
        <VideoPlacementFields a={a as any} set={set as any} project={project} />
        {field(t('actionEditor.videoPlacement', 'Layer placement'), <Select value={a.placement || 'overlay'} onChange={e => set({ placement: e.target.value })}>
            <option value="overlay">{t('actionEditor.videoAbove', 'Above screens (existing behavior)')}</option>
            <option value="screen">{t('actionEditor.videoScreen', 'Among screen elements')}</option>
            <option value="scene">{t('actionEditor.videoScene', 'Among scene images and characters')}</option>
        </Select>)}
        {a.placement === 'screen' && field(t('actionEditor.videoScreenTarget', 'Screen'), <Select value={a.screenId || ''} onChange={e => set({ screenId: e.target.value || undefined })}>
            <option value="">{t('actionEditor.videoOwnScreen', 'This action\'s screen (or current screen)')}</option>
            {Object.values(project.uiScreens || {}).map((s: VNUIScreen) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>)}
        {(a.placement === 'screen' || a.placement === 'scene') && <>
            <NumberField label={t('actionEditor.videoLayer', 'Video layer')} mode="optional" value={a.layer} default={0} onChange={n => set({ layer: n })} />
            <p className="text-xs text-[var(--text-secondary)]">{t('actionEditor.videoLayerHelp', 'Higher layers appear in front within the selected screen or scene. Screens remain separate from scene layers. Use Custom sizing for a transparent backdrop.')}</p>
        </>}
        {(a.loop ?? false) && <p className="text-[10px] text-[var(--text-muted)]">{t('actionEditor.videoLoopBlockHint', 'A looping video always stays skippable — otherwise it could never be closed.')}</p>}
                {options?.renderActionList
                    ? <div className="mt-1">{options.renderActionList((a.onEndActions as VNUIAction[]) || [], (acts) => set({ onEndActions: acts }), t('actionEditor.videoOnEnd', 'When the video ends, run'))}</div>
                    : null}
            </>);
        }
        case UIActionType.PlayMusic:
            return group('purple', <>
                {field(t('actionEditor.music', 'Music'),
                    searchSel(a.audioId || '', v => set({ audioId: v }),
                        [{ value: '', label: t('actionsList.selectAudio', 'Select audio…') },
                         ...assetValues(project.audio).map((au: any) => ({ value: au.id, label: au.name }))],
                        t('actionsList.selectAudio', 'Select audio…')))}
                <div className="flex items-center gap-1">
                    <span className="text-[10px] text-[var(--text-secondary)]">{t('actionsList.volume', 'Volume')}</span>
                    <RangeInput min={0} max={1} step={0.01} value={a.volume ?? 1} onChange={e => set({ volume: parseFloat(e.target.value) })} className="flex-1 accent-[var(--accent-lavender)]" />
                </div>
                {field(t('actionsList.fadeSeconds', 'Fade (seconds)'), txt(String(a.fadeDuration ?? 1), v => set({ fadeDuration: Math.max(0, parseFloat(v) || 0) }), { type: 'number', min: 0 }))}
                <label className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)]">
                    <input type="checkbox" checked={a.loop ?? true} onChange={e => set({ loop: e.target.checked })} />
                    {t('actionsList.loop', 'Loop')}
                </label>
                <AudioAdjustFields value={a.audioAdjust} onChange={next => set({ audioAdjust: next })} allowReverse={false} project={project} audioId={a.audioId || null} />
            </>);
        case UIActionType.ChangeMusic:
            return group('purple', <ChangeMusicFields value={a} onChange={patch => set(patch as any)} project={project} />);
        case UIActionType.StopMusic:
            return group('purple', <>
                {field(t('actionsList.fadeSeconds', 'Fade (seconds)'), txt(String(a.fadeDuration ?? 1), v => set({ fadeDuration: Math.max(0, parseFloat(v) || 0) }), { type: 'number', min: 0 }))}
            </>);
        case UIActionType.RemoveFlashlight:
            return group('amber', <p className="text-xs text-[var(--text-secondary)]">{t('components:helpPanel.commands.RemoveFlashlight.desc')}</p>);
        case UIActionType.ShowFlashlight:
            return group('amber', <>
                {field(t('actionsList.radius', 'Radius %'), <RangeInput min={8} max={60} value={a.radius ?? 22} onChange={e => set({ radius: parseInt(e.target.value, 10) })} className="flex-1 accent-[var(--accent-lavender)]" />)}
                {field(t('actionsList.darkness', 'Darkness'), <RangeInput min={0.2} max={1} step={0.05} value={a.darkness ?? 0.85} onChange={e => set({ darkness: parseFloat(e.target.value) })} className="flex-1 accent-[var(--accent-lavender)]" />)}
                {field(t('actionsList.color', 'Color'), txt(a.color ?? '#000000', v => set({ color: v })))}
                {field(t('actionsList.toggleKey', 'Toggle key'), txt(a.toggleKey ?? '', v => set({ toggleKey: v || undefined }), { placeholder: 'f' }))}
            </>);
        case UIActionType.ShowSpotlight:
            return group('amber', <>
                {field(t('actionsList.beamWidth', 'Beam width %'), <RangeInput min={5} max={100} value={a.beamWidth ?? 45} onChange={e => set({ beamWidth: parseInt(e.target.value, 10) })} className="flex-1 accent-[var(--accent-lavender)]" />)}
                {field(t('actionsList.sourceWidth', 'Source width %'), <RangeInput min={0} max={60} value={a.sourceWidth ?? 8} onChange={e => set({ sourceWidth: parseInt(e.target.value, 10) })} className="flex-1 accent-[var(--accent-lavender)]" />)}
                {field(t('actionsList.darkness', 'Darkness'), <RangeInput min={0.2} max={1} step={0.05} value={a.intensity ?? 0.85} onChange={e => set({ intensity: parseFloat(e.target.value) })} className="flex-1 accent-[var(--accent-lavender)]" />)}
                {field(t('actionsList.color', 'Beam color'), txt(a.color ?? '#fff3d6', v => set({ color: v })))}
                <label className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)]"><input type="checkbox" checked={a.followMouse !== false} onChange={e => set({ followMouse: e.target.checked })} />{t('actionsList.swivel', 'Swivel toward the mouse')}</label>
                {field(t('actionsList.toggleKey', 'Toggle key'), txt(a.toggleKey ?? '', v => set({ toggleKey: v || undefined }), { placeholder: 'f' }))}
            </>);
        case UIActionType.CycleLayerAsset: {
            const character = a.characterId ? project.characters[a.characterId] : undefined;
            const availableLayers = character ? Object.values(character.layers) : [];
            return group('purple', <>
                {field(t('actionEditor.character', 'Character'), sel(a.characterId || '', v => {
                    const nc = project.characters[v];
                    set({ characterId: v, layerId: nc ? Object.keys(nc.layers)[0] || '' : '' });
                }, <>
                    <option value="">—</option>
                    {Object.values(project.characters).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </>))}
                {a.characterId && field(t('actionEditor.layer', 'Layer'), sel(a.layerId || '', v => set({ layerId: v }), <>
                    {availableLayers.map((layer: any) => <option key={layer.id} value={layer.id}>{layer.name}</option>)}
                </>))}
                {field(t('actionEditor.indexVariable', 'Index variable'), sel(a.variableId || '', v => set({ variableId: v }), <>
                    <option value="">—</option>
                    {numericVariables.map((v: VNVariable) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </>))}
                {field(t('actionEditor.direction', 'Direction'), sel(a.direction || 'next', v => set({ direction: v as 'next' | 'prev' }), <>
                    <option value="next">{t('actionEditor.dirNext', 'Next')}</option>
                    <option value="prev">{t('actionEditor.dirPrev', 'Previous')}</option>
                </>))}
            </>);
        }
        case UIActionType.ChangePose: {
            const poseChar = a.characterId ? project.characters[a.characterId] : undefined;
            const poses = poseChar ? Object.values(poseChar.poses || {}) : [];
            return group('purple', <>
                {field(t('actionEditor.character', 'Character'), sel(a.characterId || '', v => set({ characterId: v, poseId: null }), <>
                    <option value="">—</option>
                    {Object.values(project.characters).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </>))}
                {field(t('actionEditor.pose', 'Pose'), sel(a.poseId || '', v => set({ poseId: v || null }), <>
                    <option value="">{t('actionEditor.poseDefault', 'Default pose')}</option>
                    {poses.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </>))}
                <PoseSelectionHint character={poseChar} poseId={a.poseId}/>
                <p className="text-[10px] col-span-2" style={{ color: 'var(--text-muted)' }}>
                    {t('actionEditor.changePoseHint', 'Only works while that character is on stage. Their outfit and position stay exactly as they are.')}
                </p>
            </>);
        }
        case UIActionType.ChangeCharacter: {
            const incoming = a.toCharacterId ? project.characters[a.toCharacterId] : undefined;
            return group('purple', <>
                {field(t('actionEditor.swapFrom', 'Replace who is on stage'), sel(a.fromCharacterId || '', v => set({ fromCharacterId: v }), <>
                    <option value="">—</option>
                    {Object.values(project.characters).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </>))}
                {field(t('actionEditor.swapTo', 'With this character'), sel(a.toCharacterId || '', v => set({ toCharacterId: v, expressionId: null, poseId: null }), <>
                    <option value="">—</option>
                    {Object.values(project.characters).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </>))}
                {incoming && field(t('actionEditor.expression', 'Expression'), sel(a.expressionId || '', v => set({ expressionId: v || null }), <>
                    <option value="">{t('actionEditor.expressionFirst', 'Their first expression')}</option>
                    {Object.values(incoming.expressions || {}).map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </>))}
                {incoming && field(t('actionEditor.pose', 'Pose'), sel(a.poseId || '', v => set({ poseId: v || null }), <>
                    <option value="">{t('actionEditor.poseDefault', 'Default pose')}</option>
                    {Object.values(incoming.poses || {}).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </>))}
                <p className="text-[10px] col-span-2" style={{ color: 'var(--text-muted)' }}>
                    {t('actionEditor.changeCharacterHint', 'The newcomer takes over the same spot — same position and size as the character they replace.')}
                </p>
            </>);
        }
        case UIActionType.PlayCharacterAnimation: {
            const animChar = a.characterId ? project.characters[a.characterId] : undefined;
            const anims = animationChoices(animChar as any);
            return group('purple', <>
                {field(t('actionEditor.character', 'Character'), sel(a.characterId || '', v => set({ characterId: v, animationId: null }), <>
                    <option value="">—</option>
                    {Object.values(project.characters).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </>))}
                {field(t('actionEditor.animation', 'Animation'), sel(animationChoiceId(anims, a.animationId) ?? a.animationId ?? '', v => set({ animationId: v || null }), <>
                    <option value="">{t('actionEditor.animationStop', 'Stop the current animation')}</option>
                    {anims.map(an => <option key={an.id} value={an.id}>{an.name}</option>)}
                </>))}
                {anims.some(an => an.ids.length > 1) && <p className="text-[10px] col-span-2" style={{ color: 'var(--text-muted)' }} data-testid="action-animation-per-pose">{t('actionEditor.animPerPose', 'Each pose plays its own version.')}</p>}
                {a.animationId && <label className={`flex items-center gap-1 col-span-2 ${variant === 'form' ? 'text-xs text-slate-300' : 'text-[10px] text-[var(--text-secondary)]'}`} title={t('actionEditor.holdStillHint', 'Walking and wandering wait until a one-time animation ends, or until a looping one is stopped.')}>
                    <input type="checkbox" checked={a.holdStill === true} onChange={e => set({ holdStill: e.target.checked || undefined })} />{t('actionEditor.holdStill', 'Stop moving while it plays')}
                </label>}
                {a.animationId && <label className={`flex items-center gap-1 col-span-2 ${variant === 'form' ? 'text-xs text-slate-300' : 'text-[10px] text-[var(--text-secondary)]'}`} title={t('actionEditor.waitUntilEndsHint', 'The next action waits for a one-time animation to finish. A repeating one never ends, so nothing waits.')}>
                    <input type="checkbox" checked={a.waitUntilEnds === true} onChange={e => set({ waitUntilEnds: e.target.checked || undefined })} />{t('actionEditor.waitUntilEnds', 'Wait until it ends')}
                </label>}
                <p className="text-[10px] col-span-2" style={{ color: 'var(--text-muted)' }}>
                    {t('actionEditor.playCharacterAnimationHint', 'Plays one of the character\'s own animations (made in the Animation Studio). Only works while they are on stage.')}
                </p>
            </>);
        }
        case UIActionType.PickUp:
        case UIActionType.PutDown: {
            const pickUp = a.type === UIActionType.PickUp, options = carryOptions(project).filter(o => !(pickUp && o.target.kind === 'character' && o.target.characterId === a.characterId));
            const value = a.carried ? targetKey(a.carried) : '';
            return group('purple', <>
                {pickUp && field(t('actionEditor.carrier', 'Who picks it up'), sel(a.characterId || '', v => set({ characterId: v }), <>
                    <option value="">—</option>
                    {Object.values(project.characters).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </>))}
                {field(pickUp ? t('actionEditor.carried', 'What it picks up') : t('actionEditor.putDownWhat', 'What to put down'), sel(value, v => set({ carried: options.find(o => o.key === v)?.target }), <>
                    <option value="">—</option>
                    {value && !options.some(o => o.key === value) && <option value={value}>{carriedLabel(project, a.carried)}</option>}
                    {options.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
                </>))}
                <p className="text-[10px] col-span-2" style={{ color: 'var(--text-muted)' }}>
                    {pickUp ? t('actionEditor.pickUpHint', 'It rides along wherever the carrier goes. Only works while both are on stage.') : t('actionEditor.putDownHint', 'It stays where it is.')}
                </p>
            </>);
        }
        case UIActionType.ChangeMovementSpeed:
            return group('purple', <MovementSpeedFields value={a} onChange={patch => set(patch as any)} project={project} />);
        case UIActionType.ChangeAnimationSpeed:
            return group('purple', <MovementSpeedFields kind="animation" value={a} onChange={patch => set(patch as any)} project={project} />);
        case UIActionType.CharacterMovement:
            return group('purple', <>
                {field(t('actionEditor.character', 'Character'), sel(a.characterId || '', v => set({ characterId: v }), <>
                    <option value="">—</option>
                    {Object.values(project.characters).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </>))}
                {field(t('actionEditor.moving', 'Moving'), sel(a.moving === 'start' ? 'start' : 'stop', v => set({ moving: v === 'start' ? 'start' : undefined }), <>
                    <option value="stop">{t('actionEditor.movingStop', 'Stop moving')}</option>
                    <option value="start">{t('actionEditor.movingStart', 'Move again')}</option>
                </>))}
                <p className="text-[10px] col-span-2" style={{ color: 'var(--text-muted)' }}>
                    {t('actionEditor.characterMovementHint', 'For wandering or moving with keys. Only works while they are on stage.')}
                </p>
            </>);
        case UIActionType.OpenURL:
            return group('sky', <>
                {field(t('actionEditor.url', 'URL'), txt(a.url || '', v => set({ url: v }), { placeholder: t('actionEditor.urlPlaceholder', 'https://…') }))}
                <label className={`flex items-center gap-1 ${variant === 'form' ? 'text-xs text-slate-300' : 'text-[10px] text-[var(--text-secondary)]'}`}>
                    <input type="checkbox" checked={a.newTab !== false} onChange={e => set({ newTab: e.target.checked })} />
                    {t('actionEditor.openNewTab', 'Open in a new tab')}
                </label>
            </>);
        case UIActionType.CloseScreen:
            return group('sky', field(t('actionEditor.screenToClose', 'Screen to close'),
                sel(a.targetScreenId || '', v => set({ targetScreenId: v || undefined }), <>
                    <option value="">{t('actionEditor.closeThisScreen', 'The screen this button is on')}</option>
                    {Object.values(project.uiScreens).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </>)));
        case UIActionType.SetFullscreen:
            return group('sky', field(t('actionEditor.fullscreenMode', 'What this button does'),
                sel(a.mode || 'toggle', v => set({ mode: v }), <>
                    <option value="toggle">{t('actionEditor.fullscreenToggle', 'Switch between full screen and windowed')}</option>
                    <option value="on">{t('actionEditor.fullscreenOn', 'Go full screen')}</option>
                    <option value="off">{t('actionEditor.fullscreenOff', 'Leave full screen (windowed)')}</option>
                </>)));
        case UIActionType.HideTextBox:
            return group('sky', <p className={variant === 'form' ? 'text-xs text-[var(--text-secondary)]' : 'text-[10px] text-[var(--text-secondary)]'}>
                {t('actionEditor.hideTextBoxHint', 'Hides the text box, its name tag and the Quick Menu so the player can see the scene. Any click or key brings them back.')}
            </p>);
        case UIActionType.UnlockAchievement:
            return group('purple', <AchievementPicker project={project} value={a.achievementId} onChange={id => set({ achievementId: id })} selectClassName={inputCls} />);
        case UIActionType.QuickSave:
        case UIActionType.QuickLoad:
            return group('sky', <p className={variant === 'form' ? 'text-xs text-[var(--text-secondary)]' : 'text-[10px] text-[var(--text-secondary)]'}>
                {a.type === UIActionType.QuickSave
                    ? t('actionEditor.quickSaveHint', 'Saves to the quick save slot (the same as F5). It never replaces the player’s numbered saves.')
                    : t('actionEditor.quickLoadHint', 'Loads the quick save (the same as F9).')}
            </p>);
        case UIActionType.OpenLanguageScreen:
            return group('sky', <p className={variant === 'form' ? 'text-xs text-[var(--text-secondary)]' : 'text-[10px] text-[var(--text-secondary)]'}>
                {t('actionEditor.openLanguageScreenHint', 'Opens your game\'s language screen. A button with this hides itself while the game has only one language.')}
            </p>);
        case UIActionType.SetLanguage: {
            const langs = ((project as any).localization?.languages || []) as { code: string; name: string }[];
            const sourceLanguage = (project as any).localization?.sourceLanguage || 'en';
            return group('sky', <>
                {field(t('actionEditor.language', 'Language'), sel(a.languageCode ?? '', v => set({ languageCode: v }), <>
                    <option value="">{t('actionEditor.languageOriginal', 'The language the game is written in')}</option>
                    {langs.map(l => <option key={l.code} value={l.code}>{l.name} ({l.code})</option>)}
                </>))}
                {!langs.length && (
                    <p className={variant === 'form' ? 'text-xs text-amber-400' : 'text-[10px] text-amber-400'}>
                        {t('actionEditor.noLanguagesYet', 'No languages added yet — add one in Translate your game first.')}
                    </p>
                )}
                {a.languageCode === sourceLanguage && (
                    <p className={variant === 'form' ? 'text-xs text-slate-400' : 'text-[10px] text-[var(--text-secondary)]'}>
                        {t('actionEditor.languageIsSource', 'This is the language the game is written in.')}
                    </p>
                )}
            </>);
        }
        case UIActionType.CallCommonEvent:
            return group('sky', <> {field(t('actionEditor.commonEvent', 'Common Event'), sel(a.commonEventId || '', v => set({ commonEventId: v }), <>
                <option value="">{t('actionEditor.selectCommonEvent', 'Select a common event…')}</option>
                {Object.values((project as any).commonEvents || {}).map((ce: any) => <option key={ce.id} value={ce.id}>{ce.name}{!ce.enabled ? ' (disabled)' : ''}</option>)}
            </>))}<EventArgumentsEditor project={project} call={a as any} onChange={patch => set(patch as any)} /></>);
        case UIActionType.PlayAnimation:
            return group('purple', <>
                {field(t('actionEditor.targetElement', 'Target element'), sel(a.targetElementId || '', v => set({ targetElementId: v }), <>
                    <option value="">{t('actionsList.selectElement', 'Select an element…')}</option>
                    {targets.map(el => <option key={el.id} value={el.id}>{el.name}</option>)}
                </>))}
                <div className="flex gap-1">
                    {sel(a.animation || 'shake', v => set({ animation: v }), <>
                        {['shake', 'bounce', 'pulse', 'spin', 'fadeIn', 'fadeOut', 'slideIn', 'glow'].map(an => <option key={an} value={an}>{t('actionsList.anim.' + an, an)}</option>)}
                    </>)}
                    <input type="number" value={a.duration ?? 500} min={100} step={100} placeholder="ms" onChange={e => set({ duration: Number(e.target.value) })} className={inputCls} />
                </div>
            </>);
        case UIActionType.ChangeImage: {
            const imageAssets = assetValues(project.images).concat(assetValues(project.backgrounds) as any[]);
            return group('purple', <>
                {field(t('actionEditor.targetElement', 'Target element'), sel(a.targetElementId || '', v => set({ targetElementId: v }), <>
                    <option value="">{t('actionsList.selectElement', 'Select an element…')}</option>
                    {targets.map(el => <option key={el.id} value={el.id}>{el.name}</option>)}
                </>))}
                {field(t('actionsList.selectImage', 'Image'), sel(a.newImageId || '', v => set({ newImageId: v }), <>
                    <option value="">{t('actionsList.selectImage', 'Select an image…')}</option>
                    {imageAssets.map((img: any) => <option key={img.id} value={img.id}>{img.name || img.id}</option>)}
                </>))}
            </>);
        }
        case UIActionType.SaveGame:
        case UIActionType.LoadGame:
        case UIActionType.DeleteSave:
            return group('sky', <>
                {field(t('actionEditor.saveSlot', 'Save slot'), <input type="number" min={0} max={99} value={a.slotNumber ?? 1}
                    onChange={e => { const slot = Number(e.target.value); if (e.target.value !== '' && Number.isInteger(slot) && slot >= 0 && slot <= 99) set({ slotNumber: slot }); }} className={variant === 'form' ? 'w-full bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-2 py-1 text-white text-xs' : inputCls + ' w-16'} />)}
                <p className="text-xs text-[var(--text-muted)]">{t('actionEditor.autosaveSlot', 'Slot 0 is the autosave. Manual slots start at 1.')}</p>
                {action.type === UIActionType.DeleteSave && <p className="text-[10px] text-[var(--text-muted)]">{t('actionsList.deleteSaveHint', 'Erases this slot (Save + Load). Shows the “Erase Save” confirmation first.')}</p>}
            </>);
        case UIActionType.SaveSlotsNextPage:
        case UIActionType.SaveSlotsPrevPage: {
            const gridOptions: { id: string; label: string }[] = [];
            for (const screen of Object.values(project.uiScreens || {}) as any[]) {
                for (const elx of Object.values(screen?.elements || {}) as any[]) {
                    if (elx?.type === 'SaveSlotGrid') gridOptions.push({ id: elx.id, label: `${screen.name} › ${elx.name || 'Save slots'}` });
                }
            }
            return group('sky', <>
                {field(t('actionEditor.saveSlotsTarget', 'Which slot grid'), sel(a.targetElementId || '', v => set({ targetElementId: v || null }), <>
                    <option value="">{t('actionEditor.saveSlotsAnyGrid', 'The slot grid on the open screen')}</option>
                    {gridOptions.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                </>))}
                <p className="text-[10px] text-[var(--text-muted)]">{t('actionEditor.saveSlotsPageHint', 'Turns the save/load slots one page. Tip: hide the built-in arrows on the slot grid to use your own buttons.')}</p>
            </>);
        }
        case UIActionType.GiveItem:
        case UIActionType.UseItem:
        case UIActionType.DestroyItem:
        case UIActionType.CarryItem: {
            const itemArr = Object.values(project.items || {}) as any[];
            const showQty = (action.type === UIActionType.GiveItem || action.type === UIActionType.DestroyItem) && !a.all;
            return group('amber', <>
                {field(t('actionEditor.item', 'Item'), sel(a.itemId || '', v => set({ itemId: v }), <>
                    <option value="">{itemArr.length === 0 ? t('actionsList.noItems', 'No items defined (Systems → Items)') : t('actionsList.selectItem', 'Select an item…')}</option>
                    {itemArr.map(it => <option key={it.id} value={it.id}>{it.name}</option>)}
                </>))}
                {action.type === UIActionType.DestroyItem && <label className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)]">
                    <input type="checkbox" checked={!!a.all} onChange={e => set({ all: e.target.checked || undefined })} /> {t('actionsList.destroyAll', 'Remove all')}
                </label>}
                {showQty && (variant === 'form'
                    ? <FormField label={t('actionsList.quantity', 'Quantity')}><NumberField mode="required" value={a.quantity} default={1} onChange={n => { if (n === undefined) return; set({ quantity: Math.max(1, n) }); }} /></FormField>
                    : <div className="flex items-center gap-1"><span className="text-[10px] text-[var(--text-secondary)]">{t('actionsList.quantity', 'Quantity')}</span>
                        <input type="number" min={1} value={a.quantity ?? 1} onChange={e => set({ quantity: Math.max(1, parseInt(e.target.value, 10) || 1) })} className={inputCls + ' w-16'} /></div>)}
                {action.type === UIActionType.UseItem && <ItemOutcomeFields project={project} value={a} onChange={set}/>}
            </>);
        }
        case UIActionType.RestockCollection: {
            const collArr = Object.values(project.itemCollections || {}) as any[];
            return group('amber', field(t('actionEditor.itemList', 'Item list'), sel(a.collectionId || '', v => set({ collectionId: v }), <>
                <option value="">{collArr.length === 0 ? t('actionsList.noCollections', 'No item lists defined (Systems → Inventory)') : t('actionsList.selectCollection', 'Select an item list…')}</option>
                {collArr.map(col => <option key={col.id} value={col.id}>{col.name}</option>)}
            </>)));
        }
        case UIActionType.BuyItem:
        case UIActionType.SellItem: {
            const itemArr = Object.values(project.items || {}) as any[];
            const collArr = Object.values(project.itemCollections || {}) as any[];
            return group('amber', <>
                {field(t('actionEditor.item', 'Item'), sel(a.itemId || '', v => set({ itemId: v }), <>
                    <option value="">{itemArr.length === 0 ? t('actionsList.noItems', 'No items defined (Systems → Items)') : t('actionsList.selectItem', 'Select an item…')}</option>
                    {itemArr.map(it => <option key={it.id} value={it.id}>{it.name}</option>)}
                </>))}
                {field(action.type === UIActionType.BuyItem ? t('actionsList.shopBuyFrom', 'Shop list to buy from') : t('actionsList.shopSellTo', 'Shop list to sell to'), sel(a.collectionId || '', v => set({ collectionId: v }), <>
                    <option value="">{collArr.length === 0 ? t('actionsList.noCollections', 'No item lists defined (Systems → Inventory)') : t('actionsList.selectCollection', 'Select an item list…')}</option>
                    {collArr.map(col => <option key={col.id} value={col.id}>{col.name}</option>)}
                </>))}
                <ItemOutcomeFields project={project} value={a} trade onChange={set}/>
            </>);
        }
        case UIActionType.BuySelectedItem:
        case UIActionType.SellSelectedItem: {
            const collArr = Object.values(project.itemCollections || {}) as any[];
            return group('amber', <>
                {field(action.type === UIActionType.BuySelectedItem ? t('actionsList.shopBuyFrom', 'Shop list to buy from') : t('actionsList.shopSellTo', 'Shop list to sell to'), sel(a.collectionId || '', v => set({ collectionId: v }), <>
                    <option value="">{collArr.length === 0 ? t('actionsList.noCollections', 'No item lists defined (Systems → Inventory)') : t('actionsList.selectCollection', 'Select an item list…')}</option>
                    {collArr.map(col => <option key={col.id} value={col.id}>{col.name}</option>)}
                </>))}
                <p className="text-[10px] text-[var(--text-muted)]">{t('actionsList.selectedItemHint', 'Acts on the item the player has selected in the grid.')}</p>
                <ItemOutcomeFields project={project} value={a} trade onChange={set}/>
            </>);
        }
        case UIActionType.UseSelectedItem: return <ItemOutcomeFields project={project} value={a} onChange={set}/>;
        case UIActionType.StartTimer: {
            const mode = a.mode === 'stopwatch' ? 'stopwatch' : 'countdown';
            const steps = a.clockMode !== 'seconds';
            const inSeconds = !steps || a.changeBy === undefined || a.changeBy === 1;
            return group('purple', <>
                {field(t('actionEditor.timerId', 'Timer name (Stop Timer uses it)'), txt(a.timerId || '', v => set({ timerId: v }), { placeholder: 'default' }))}
                <TimerSharedNote project={project} timerId={a.timerId} className="col-span-2" />
                {field(t('actionEditor.timerMode', 'Mode'), sel(mode, v => set({ mode: v }), <>
                    <option value="countdown">{t('actionEditor.timerCountdownTo', 'Countdown (to {{n}})', { n: a.countTo ?? 0 })}</option>
                    <option value="stopwatch">{t('actionEditor.timerStopwatch', 'Stopwatch (count up)')}</option>
                </>))}
                {mode === 'countdown'
                    ? <>
                        {field(inSeconds ? t('actionEditor.timerFromCountdown', 'Count down from (seconds)') : t('actionEditor.timerFromValue', 'Count down from'), txt(String(a.duration ?? 10), v => set({ duration: parseInt(v, 10) || 0 }), { type: 'number', min: 1 }))}
                        {field(t('actionEditor.timerCountTo', 'Count down to'), <NumberField mode="required" value={a.countTo} default={0} step={1} onChange={n => { if (n === undefined) return; set({ countTo: n || undefined }); }} />)}
                    </>
                    : <>
                        {field(inSeconds ? t('actionEditor.timerStart', 'Start at (seconds)') : t('actionEditor.timerStartValue', 'Start at'), txt(String(a.from ?? 0), v => set({ from: parseInt(v, 10) || 0 }), { type: 'number', min: 0 }))}
                        {field(inSeconds ? t('actionEditor.timerCap', 'Stop at (seconds; 0 = until stopped)') : t('actionEditor.timerCapValue', 'Stop at (0 = until stopped)'), txt(String(a.duration ?? 0), v => set({ duration: parseInt(v, 10) || 0 }), { type: 'number', min: 0 }))}
                    </>}
                <TimerLifecycleFields value={a} onChange={set} />
                {field(t('actionEditor.timerInterval', 'Tick every (seconds)'), txt(String(a.interval ?? 1), v => set({ interval: parseFloat(v) || 1 }), { type: 'number', min: 0.1 }))}
                {steps && field(t('actionEditor.timerChangeBy', 'Change by each tick'), <NumberField mode="required" value={a.changeBy} default={1} min={0.01} step={1} onChange={n => { if (n === undefined || !(n > 0)) return; set({ changeBy: n === 1 ? undefined : n }); }} />)}
                <TimerScreensNote />
                <div className="col-span-2" data-testid="action-timer-on-screen"><TimerOnScreenFields value={a} onChange={set} countdown={mode === 'countdown'} /></div>
                {field(t('actionEditor.timerVariable', 'Show on number variable (optional)'), sel(a.variableId || '', v => set({ variableId: v || undefined }), <>
                    <option value="">{t('actionEditor.timerNoVar', '(none — just runs)')}</option>
                    {numericVariables.map((v: VNVariable) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </>))}
                <label className={`flex items-center gap-1 ${variant === 'form' ? 'text-xs text-slate-300' : 'text-[10px] text-[var(--text-secondary)]'}`}>
                    <input type="checkbox" checked={!!a.loop} onChange={e => set({ loop: e.target.checked })} />
                    {t('actionEditor.timerLoop', 'Loop')}
                </label>
                <label className={`flex items-center gap-1 ${variant === 'form' ? 'text-xs text-slate-300' : 'text-[10px] text-[var(--text-secondary)]'}`}>
                    <input type="checkbox" checked={!!a.resume} onChange={e => set({ resume: e.target.checked || undefined })} />
                    {t('actionEditor.timerResume', 'Can Restart (requires variable)')}
                </label>
                <label className={`flex items-center gap-1 ${variant === 'form' ? 'text-xs text-slate-300' : 'text-[10px] text-[var(--text-secondary)]'}`}>
                    <input type="checkbox" checked={!!a.keepAcrossGames} onChange={e => set({ keepAcrossGames: e.target.checked || undefined })} />
                    {t('actionEditor.timerKeepAcrossGames', 'Keep running in a new game')}
                </label>
                <label className={`flex items-center gap-1 ${variant === 'form' ? 'text-xs text-slate-300' : 'text-[10px] text-[var(--text-secondary)]'}`}>
                    <input type="checkbox" checked={!!a.rememberBetweenSessions} onChange={e => set({ rememberBetweenSessions: e.target.checked || undefined })} />
                    {t('actionEditor.timerRememberSessions', 'Keep running after the game is closed')}
                </label>
                {options?.renderActionList
                    ? <div className="mt-1">{options.renderActionList((a.onComplete as VNUIAction[]) || [], (acts) => set({ onComplete: acts }), t('actionEditor.timerOnComplete', 'When it finishes, run'))}</div>
                    : null}
                <p className="text-[10px] text-[var(--text-muted)]">{t('actionEditor.timerBlockHint', 'To pause the story until it finishes, use the Start Timer command instead.')}</p>
            </>);
        }
        case UIActionType.StopTimer:
            return group('purple', <>
                {field(t('actionEditor.timerIdStop', 'Timer to stop (blank = default)'), txt(a.timerId || '', v => set({ timerId: v }), { placeholder: 'default', list: 'flourish-timer-ids-action' }))}
                <datalist id="flourish-timer-ids-action">
                    {collectTimerIds(project).map(id => <option key={id} value={id} />)}
                </datalist>
                <p className="text-[10px] text-[var(--text-muted)]">{t('actionEditor.timerIdStopHint', 'Timers are global — this stops the timer no matter which scene started it.')}</p>
            </>);
        case UIActionType.SetTimeOfDay: {
            const mode = a.mode === 'advance' ? 'advance' : 'set';
            return group('purple', <>
                {field(t('actionEditor.todMode', 'Action'), sel(mode, v => set({ mode: v }), <>
                    <option value="set">{t('actionEditor.todSet', 'Set time to…')}</option>
                    <option value="advance">{t('actionEditor.todAdvance', 'Advance by…')}</option>
                </>))}
                {mode === 'set'
                    ? field(t('actionEditor.todHour', 'Hour (0–24)'), txt(String(a.hour ?? 12), v => set({ hour: parseFloat(v) || 0 }), { type: 'number', min: 0 }))
                    : field(t('actionEditor.todHours', 'Advance by (hours)'), txt(String(a.hours ?? 1), v => set({ hours: parseFloat(v) || 0 }), { type: 'number' }))}
                {field(t('actionEditor.todTransition', 'Transition (seconds)'), txt(String(a.transitionDuration ?? 2), v => set({ transitionDuration: parseFloat(v) || 0 }), { type: 'number', min: 0 }))}
            </>);
        }
        default:
            return null;
    }
};

export default ActionFields;
