import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { UIActionType, type ShowCharacterAction, type HideCharacterAction } from '../../types/shared';
import type { ShowCharacterCommand } from '../scene/types';
import { characterEffectLabel } from '../dialogue-effects/groups';
import { EffectDialog } from '../dialogue-effects/TextEffectEditor';
import { replaceOwnedActionDraft } from '../dialogue-actions/authoringDraft';
import type { OwnedDialogueList } from '../dialogue-actions/OwnedActionList';
import { useCharacterAuthoring } from './AuthoringGate';
import { characterActionIssue, characterEncounterIssue } from './validation';
import { CharacterPlacementEditor, characterButton as button, characterInput as input } from './CharacterVisualEditor';
import { CharacterEncounterFields, type RenderCharacterActions } from './CharacterEncounterFields';
import type { CharacterEncounterOptions } from './contracts';
import { characterCustomPosition } from './geometry';
import { expressionLabel, firstExpressionId } from '../character/poseVersions';
import { NumberField } from '../../components/ui/NumberField';
import SearchableSelect from '../../components/ui/SearchableSelect';
import PlayerCharacterTargets from '../../components/inspector/PlayerCharacterTargets';
import { PlayerPicksNote } from '../../components/inspector/PlayerExpressionFields';
import { PositionInputs, OrientationFields, CharacterVisualEffectsEditor } from '../../components/inspector/fields';

export type CharacterAction = ShowCharacterAction | HideCharacterAction;
export function CharacterActionContentFields({ action, project, onChange, renderActions }: {
    action: CharacterAction; project: VNProject; onChange: (action: CharacterAction) => void; renderActions: RenderCharacterActions;
}) {
    const { t } = useTranslation('ui'), tr = (key: string) => t('characterAction.' + key), [placing, setPlacing] = useState(false);
    const patch = (value: object) => onChange({ ...action, ...value });
    const show = action.type === UIActionType.ShowCharacter ? action : undefined;
    const character = project.characters[action.characterId];
    const startPose = character?.startPoseId ? character.poses?.[character.startPoseId] : undefined;
    const player = action.characterSource === 'player';
    const stage = project.gameResolution ?? { width: 1920, height: 1080 };
    const section = (label: string, children: React.ReactNode) => <details className="rounded border border-[var(--border-default)] p-3"><summary className="cursor-pointer">{label}</summary><div className="mt-3 space-y-3">{children}</div></details>;
    return <div className="space-y-3" data-character-action-fields>
        <p className="text-sm">{tr('sceneHint')}</p>
        <label>{t('properties:shared.character')}<SearchableSelect value={player ? '__player__' : action.characterId} options={[{ value: '', label: tr('chooseCharacter') }, { value: '__player__', label: t('dialogueAction.player') }, ...Object.values(project.characters).map(c => ({ value: c.id, label: characterEffectLabel(c) }))]}
            onChange={id => patch(id === '__player__' ? { characterSource: 'player' } : { characterSource: 'fixed', characterId: id, ...(show ? { expressionId: firstExpressionId(project.characters[id]), poseId: undefined, layerOverrides: undefined } : {}) })} /></label>
        {player && <><p className="text-sm">{tr('playerPreviewHint')}</p><label>{tr('previewCharacter')}<SearchableSelect value={action.characterId} options={[{ value: '', label: tr('chooseCharacter') }, ...Object.values(project.characters).map(c => ({ value: c.id, label: characterEffectLabel(c) }))]} onChange={characterId => patch({ characterId })} /></label></>}
        {show && <>
            <label>{t('properties:shared.expression')}<SearchableSelect value={show.expressionId} options={[{ value: '', label: tr('defaultExpression') }, ...Object.values(character?.expressions ?? {}).map(e => ({ value: e.id, label: expressionLabel(character, e, t('movement.poseDefault')) }))]} onChange={expressionId => patch({ expressionId })} /></label>
            <PlayerPicksNote project={project} character={character} player={player} />
            {player && Object.keys(project.characters).length > 1 && section(t('properties:character.playerExpressionEach', 'Different for some characters'), <PlayerCharacterTargets project={project} kind="expressions" values={show.playerExpressionIds}
                onChange={ids => patch({ playerExpressionIds: Object.keys(ids).length ? ids : undefined })} />)}
            <label>{t('properties:character.pose')}<SearchableSelect value={show.poseId ?? ''} options={[
                ...(startPose ? [{ value: '', label: t('properties:character.startingPose', { pose: startPose.name }) }, { value: 'default', label: t('properties:character.defaultPose') }] : [{ value: '', label: t('properties:character.defaultPose') }]),
                ...Object.values(character?.poses ?? {}).map(p => ({ value: p.id, label: p.name }))]} onChange={poseId => patch({ poseId: poseId || undefined })} /></label>
            {!!Object.keys(character?.layers ?? {}).length && section(tr('layers'), Object.values(character.layers).map(layer => <label key={layer.id} className="block">{layer.name}
                <SearchableSelect value={Object.prototype.hasOwnProperty.call(show.layerOverrides ?? {}, layer.id) ? show.layerOverrides![layer.id] ?? '__hidden__' : '__expression__'}
                    options={[{ value: '__expression__', label: tr('useExpression') }, { value: '__hidden__', label: tr('hideLayer') }, ...Object.values(layer.assets).map(a => ({ value: a.id, label: a.name }))]}
                    onChange={id => { const overrides = { ...show.layerOverrides }; if (id === '__expression__') delete overrides[layer.id]; else overrides[layer.id] = id === '__hidden__' ? null : id; patch({ layerOverrides: Object.keys(overrides).length ? overrides : undefined }); }} />
            </label>))}
            <button type="button" className={button} onClick={() => setPlacing(true)}>{tr('place')}</button>
            {action.transition !== 'slide' && <PositionInputs label={t('properties:shared.position')} position={show.position} customPosition={characterCustomPosition(show.position, stage)} onChange={position => patch({ position })} />}
            {section(tr('sizeAndOrientation'), <>
                <NumberField label={tr('size')} mode="optional" unit="pct" value={show.scale === undefined ? undefined : show.scale * 100} min={1} step={5} default={100} onChange={scale => patch({ scale: scale === undefined ? undefined : scale / 100 })} />
                <OrientationFields rotationLabel={t('properties:shared.rotation')} rotation={show.rotation} flipX={show.inverted} flipY={show.flipY} onChange={p => patch({ ...('rotation' in p ? { rotation: p.rotation } : {}), ...('flipX' in p ? { inverted: p.flipX } : {}), ...('flipY' in p ? { flipY: p.flipY } : {}) })} />
                <NumberField label={tr('layer')} mode="optional" value={show.layer} step={1} placeholderText="0" onChange={layer => patch({ layer })} />
                <NumberField label={tr('parallax')} mode="optional" value={show.parallaxDepth} step={.1} onChange={parallaxDepth => patch({ parallaxDepth })} />
                <label className="flex gap-2"><input type="checkbox" checked={!!show.keepPosition} onChange={e => patch({ keepPosition: e.target.checked || undefined })} />{t('properties:character.keepPosition')}</label>
            </>)}
            {section(tr('effects'), <CharacterVisualEffectsEditor cmd={show as unknown as ShowCharacterCommand} updateCommand={patch} />)}
        </>}
        {section(tr('transition'), <>
            <select aria-label={tr('transition')} className={input} value={action.transition} onChange={e => patch({ transition: e.target.value })}>{['instant', 'fade', 'dissolve', 'slide', 'iris-in', 'wipe-right', 'cross-fade'].map(value => <option key={value} value={value}>{value === 'cross-fade' ? tr('crossFade') : t('properties:transitions.' + ({ 'iris-in': 'iris', 'wipe-right': 'wipe' }[value] ?? value))}</option>)}</select>
            {action.transition !== 'instant' && <NumberField label={t('properties:shared.durationSec')} mode="required" unit="s" min={0} step={.1} value={action.duration} onChange={duration => { if (duration !== undefined) patch({ duration }); }} />}
            {action.transition === 'slide' && <><PositionInputs label={t('properties:shared.startPosition')} position={action.startPosition} customPosition={characterCustomPosition(action.startPosition ?? show?.position ?? 'center', stage)} automatic={{ label: show ? t('properties:f06.position.fromSide', 'From the side (automatic)') : t('properties:f06.position.fromHere', 'Where they are (automatic)'), onPick: () => patch({ startPosition: undefined }) }} onChange={startPosition => patch({ startPosition })} /><PositionInputs label={t('properties:shared.endPosition')} position={action.endPosition ?? show?.position ?? 'off-right'} customPosition={characterCustomPosition(action.endPosition ?? show?.position ?? 'off-right', stage)} onChange={endPosition => patch({ endPosition })} /></>}
            <label className="flex gap-2"><input type="checkbox" checked={action.waitForTransition !== false} onChange={e => patch({ waitForTransition: e.target.checked })} />{tr('wait')}</label>
        </>)}
        {show && <CharacterEncounterFields project={project} content={show} onChange={encounter => patch({ encounter })} renderActions={renderActions} />}
        {placing && show && <CharacterPlacementEditor project={project} content={show} onApply={patch} onClose={() => setPlacing(false)} />}
    </div>;
}

export function CharacterActionDraft({ action, project, list, onApply, onClose, renderActions }: {
    action: CharacterAction; project: VNProject; list?: OwnedDialogueList; onApply?: (action: CharacterAction) => void; onClose: () => void; renderActions: RenderCharacterActions;
}) {
    const { t } = useTranslation('ui'), [draft, setDraft] = useState(() => structuredClone(action)), [initial] = useState(() => JSON.stringify(list?.actions ?? action));
    const [projectId] = useState(project.id), [groupId] = useState(() => crypto.randomUUID()), [review, setReview] = useState(false);
    const stale = project.id !== projectId || initial !== JSON.stringify(list?.actions ?? action), issue = characterActionIssue(draft);
    let prepared: ReturnType<typeof replaceOwnedActionDraft> | undefined, needsReview = false, invalidList = false;
    if (list && !stale) try {
        const options = { orderedParent: list.ordered, newId: () => groupId };
        needsReview = replaceOwnedActionDraft(list.actions, draft, list.index, options).status === 'review-order';
        prepared = replaceOwnedActionDraft(list.actions, draft, list.index, { ...options, convertLegacy: review });
    } catch { invalidList = true; }
    return <EffectDialog title={t(action.type === UIActionType.ShowCharacter ? 'actions.showCharacter' : 'actions.hideCharacter')} onClose={onClose} footer={<>
        <button type="button" className={button} onClick={onClose}>{t('textEffects.cancel')}</button>
        <button type="button" className={button} disabled={!!issue || stale || invalidList || prepared?.status === 'review-order'} onClick={() => { if (list && prepared?.status === 'ready') list.onChange(prepared.actions); else if (!list) onApply?.(draft); onClose(); }}>{t('textEffects.apply')}</button></>}>
        {draft.version === 1 && draft.destination === 'scene' && issue !== 'position' && issue !== 'unsupported' && <CharacterActionContentFields action={draft} project={project} onChange={setDraft} renderActions={renderActions} />}
        {needsReview && <label className="flex gap-2 rounded border border-amber-500 p-3"><input type="checkbox" checked={review} onChange={e => setReview(e.target.checked)} />{t('dialogueAction.orderReview')}</label>}
        {stale && <p role="alert">{t('dialogueAction.stale')}</p>}{(issue || invalidList) && <p role="alert">{t('characterAction.invalid')}</p>}
    </EffectDialog>;
}

export function CharacterEncounterCommand({ command, project, onApply, renderActions }: {
    command: ShowCharacterCommand; project: VNProject; onApply: (patch: { encounter: CharacterEncounterOptions | undefined }) => void; renderActions: RenderCharacterActions;
}) {
    const enabled = useCharacterAuthoring(), { t } = useTranslation('ui'), [open, setOpen] = useState(false);
    if (!enabled) return command.encounter ? <p>{t('characterAction.pending')}</p> : null;
    return <><button type="button" className={button} onClick={() => setOpen(true)}>{t('characterAction.commandEdit')}</button>
        {open && <EncounterCommandDraft command={command} project={project} onApply={onApply} renderActions={renderActions} onClose={() => setOpen(false)} />}</>;
}
function EncounterCommandDraft({ command, project, onApply, onClose, renderActions }: Parameters<typeof CharacterEncounterCommand>[0] & { onClose: () => void }) {
    const { t } = useTranslation('ui'), [draft, setDraft] = useState(() => structuredClone(command.encounter));
    const [initial] = useState(() => JSON.stringify(command)), [projectId] = useState(project.id);
    const stale = initial !== JSON.stringify(command) || project.id !== projectId;
    return <EffectDialog title={t('characterAction.commandEdit')} onClose={onClose} footer={<>
        <button type="button" className={button} onClick={onClose}>{t('textEffects.cancel')}</button>
        <button type="button" className={button} disabled={stale || !!(draft && characterEncounterIssue(draft))} onClick={() => { if (JSON.stringify(draft) !== JSON.stringify(command.encounter)) onApply({ encounter: draft }); onClose(); }}>{t('textEffects.apply')}</button></>}>
        <CharacterEncounterFields content={{ ...command, encounter: draft }} project={project} onChange={setDraft} renderActions={renderActions} />
        {stale && <p role="alert">{t('dialogueAction.stale')}</p>}
    </EffectDialog>;
}
