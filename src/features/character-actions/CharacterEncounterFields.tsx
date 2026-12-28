import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { UIActionType, type CallCommonEventAction, type VNUIAction } from '../../types/shared';
import type { CharacterEncounterOptions, CharacterShowContent } from './contracts';
import { characterEncounterIssue } from './validation';
import { CharacterAreaEditor, characterButton as button, characterInput as input } from './CharacterVisualEditor';
import SearchableSelect from '../../components/ui/SearchableSelect';
import EventArgumentsEditor from '../../components/variables/EventArgumentsEditor';
import { NumberField } from '../../components/ui/NumberField';
import { ClickFeedbackFields } from '../pointer-feedback/PointerFeedbackEditor';
import { EncounterPreview } from './EncounterPreview';
import { assetValues } from '../../utils/assetFolders';

export type RenderCharacterActions = (actions: VNUIAction[], onChange: (actions: VNUIAction[]) => void, label?: string, ordered?: boolean) => React.ReactNode;

export function CharacterEncounterFields({ project, content, onChange, renderActions }: {
    project: VNProject; content: CharacterShowContent; onChange: (value: CharacterEncounterOptions | undefined) => void; renderActions: RenderCharacterActions;
}) {
    const { t } = useTranslation('ui'), tr = (key: string) => t('characterAction.' + key);
    const [areaOpen, setAreaOpen] = useState(false), [more, setMore] = useState(false), [preview, setPreview] = useState(false), value = content.encounter;
    const patch = (next: Partial<CharacterEncounterOptions>) => onChange({ ...value, version: 1, ...next });
    if (value && characterEncounterIssue(value)) return <div role="alert" className="space-y-2">
        <p>{tr('invalid')}</p><button type="button" className={button} onClick={() => onChange(undefined)}>{tr('removeEncounter')}</button>
    </div>;
    const interaction = value?.interaction;
    const clickPatch = (next: Partial<NonNullable<typeof interaction>>) => patch({ interaction: { ...interaction!, ...next } });
    const simple = !interaction?.actions.length || interaction.actions.length === 1 && interaction.actions[0].type === UIActionType.CallCommonEvent;
    const call = simple && interaction?.actions[0] as CallCommonEventAction | undefined;
    const event = call ? project.commonEvents?.[call.commonEventId] : undefined;
    return <div className="space-y-3" data-character-encounter-fields>
        <button type="button" className={button} onClick={() => setPreview(true)}>{tr('tryEncounter')}</button>
        {preview && <EncounterPreview project={project} content={content} onClose={() => setPreview(false)} />}
        {value && <p className="text-sm text-[var(--text-secondary)]">{tr('saveRestore')}</p>}
        <details className="rounded border border-[var(--border-default)] p-3"><summary className="cursor-pointer">{tr('chance')}</summary><div className="mt-3 space-y-3">
        <label className="flex gap-2"><input type="checkbox" checked={!!value?.chance} onChange={e => patch({ chance: e.target.checked ? { percent: 30, frequency: 'visit' } : undefined })} />{tr('chance')}</label>
        {value?.chance && <div className="grid grid-cols-2 gap-2">
            <NumberField label={tr('percent')} mode="required" unit="pct" min={0} max={100} step={1} value={value.chance.percent} onChange={percent => { if (percent !== undefined) patch({ chance: { ...value.chance!, percent } }); }} />
            <label>{tr('frequency')}<select className={input} value={value.chance.frequency} onChange={e => patch({ chance: { ...value.chance!, frequency: e.target.value as 'visit' | 'activation' } })}><option value="visit">{tr('visit')}</option><option value="activation">{tr('activation')}</option></select></label>
        </div>}
        <label className="flex gap-2"><input type="checkbox" checked={!!value?.keepIfShown} onChange={e => patch({ keepIfShown: e.target.checked || undefined })} />{tr('keep')}</label>
        </div></details>
        <label className="flex gap-2"><input type="checkbox" checked={!!interaction} onChange={e => patch({ interaction: e.target.checked ? { actions: [] } : undefined })} />{tr('onClick')}</label>
        {interaction && <div className="space-y-3 rounded border border-[var(--border-default)] p-3">
            {simple && !more && <>
                <label className="block">{t('actionEditor.commonEvent')}<SearchableSelect value={call?.commonEventId ?? ''} options={[{ value: '', label: tr('chooseClick') }, ...Object.values(project.commonEvents ?? {}).map(e => ({ value: e.id, label: e.name }))]}
                    onChange={commonEventId => clickPatch({ actions: commonEventId ? [{ ...call, type: UIActionType.CallCommonEvent, commonEventId, arguments: undefined, argumentVariables: undefined }] : [] })} /></label>
                {call && <EventArgumentsEditor project={project} call={call} onChange={patch => clickPatch({ actions: [{ ...call, ...patch }] })} />}
                {call && (!event || event.enabled === false || !event.commands.length) && <p role="alert">{tr('eventUnavailable')}</p>}
            </>}
            <details open={!simple || more} onToggle={e => setMore(e.currentTarget.open)}><summary className="cursor-pointer">{tr('moreActions')}</summary>
                {(!simple || more) && <div className="mt-2">{renderActions(interaction.actions, actions => clickPatch({ actions }), tr('onClick'), true)}</div>}
            </details>
            {!interaction.actions.length && <p className="text-sm">{tr('chooseClick')}</p>}
            <label className="block">{tr('label')}<input className={input} value={interaction.label ?? ''} onChange={e => clickPatch({ label: e.target.value || undefined })} /></label>
            <button type="button" className={button} onClick={() => setAreaOpen(true)}>{tr('editArea')}</button>
            <details><summary className="cursor-pointer">{tr('clickFeedback')}</summary><div className="mt-2 space-y-2">
                <label>{tr('cursor')}<select className={input} value={interaction.hoverCursor ?? 'auto'} onChange={e => clickPatch({ hoverCursor: e.target.value as any })}>
                    {['auto', 'hand', 'arrow', 'custom'].map(key => <option key={key} value={key}>{tr('cursor_' + key)}</option>)}
                </select></label>
                {interaction.hoverCursor === 'custom' && <SearchableSelect value={interaction.hoverCursorImage?.id ?? ''} options={[{ value: '', label: tr('chooseImage') }, ...assetValues(project.images).map(i => ({ value: i.id, label: i.name }))]} onChange={id => clickPatch({ hoverCursorImage: id ? { id, type: 'image' } : undefined })} />}
                <label>{tr('clickSound')}<SearchableSelect value={interaction.clickSoundId ?? ''} options={[{ value: '', label: tr('defaultSound') }, ...assetValues(project.audio).map(a => ({ value: a.id, label: a.name }))]} onChange={clickSoundId => clickPatch({ clickSoundId: clickSoundId || undefined })} /></label>
                <label>{tr('highlight')}<input className={input} placeholder="#5eead4" value={interaction.highlightColor ?? ''} onChange={e => clickPatch({ highlightColor: e.target.value || undefined })} /></label>
                <ClickFeedbackFields value={interaction} onPatch={clickPatch} />
            </div></details>
            {areaOpen && <CharacterAreaEditor project={project} content={content} onApply={area => clickPatch({ area })} onClose={() => setAreaOpen(false)} />}
        </div>}
        {value && <button type="button" className={button} onClick={() => onChange(undefined)}>{tr('removeEncounter')}</button>}
    </div>;
}
