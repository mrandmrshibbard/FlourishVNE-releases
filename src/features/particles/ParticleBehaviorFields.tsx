import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { SpawnParticlesCommand, VNParticleConfig } from '../scene/types';
import { NumberField } from '../../components/ui/NumberField';
import UIActionsListEditor from '../../components/ui/UIActionsListEditor';
import { orderedActions } from '../player-controls/model';
import { CharacterSpotFields } from './CharacterSpotFields';
import { CHARACTER_SPOTS } from './characterSpot';

const field = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-2 text-sm';

export function ParticleCharacterFields({ value, onPatch }: { value: Partial<VNParticleConfig>; onPatch: (patch: Partial<VNParticleConfig>) => void }) {
    const { t } = useTranslation('properties'), tp = (k: string, d: string) => t('particles.' + k, d);
    return <div className="space-y-1" data-testid="particle-characters">
        <label className="flex gap-2 items-center"><input type="checkbox" checked={!!value.pulse} onChange={e => onPatch({ pulse: e.target.checked || undefined })} />{tp('pulse', 'Glow on and off (like fireflies)')}</label>
        <label className="flex gap-2 items-center"><input type="checkbox" checked={!!value.lightCharacters} onChange={e => onPatch({ lightCharacters: e.target.checked || undefined, ...(e.target.checked ? {} : { lightStrength: undefined, lightReach: undefined }) })} />{tp('lightCharacters', 'Light up characters')}</label>
        {value.lightCharacters && <div className="grid grid-cols-2 gap-2 pl-6">
            <label className="block">{tp('lightStrength', 'Strength (%)')}<NumberField mode="optional" value={value.lightStrength === undefined ? undefined : Math.round(value.lightStrength * 100)} default={60} min={0} max={100} step={5} onChange={n => onPatch({ lightStrength: n === undefined ? undefined : n / 100 })} /></label>
            <label className="block">{tp('lightReach', 'Reach (% of screen)')}<NumberField mode="optional" value={value.lightReach} default={10} min={2} max={60} step={1} onChange={n => onPatch({ lightReach: n })} /></label>
        </div>}
        {value.lightCharacters && <p className="pl-6 text-xs text-[var(--text-muted)]">{tp('lightCharactersHint', 'Each particle brightens characters near it, in its own color. Best for glowing effects like fireflies, magic and embers.')}</p>}
        {(value.pulse || value.lightCharacters) && <label className="flex gap-2 items-center"><input type="checkbox" checked={value.halo !== false} onChange={e => onPatch({ halo: e.target.checked ? undefined : false })} />{tp('halo', 'Soft glow around each one')}</label>}
        <label className="block">{tp('aroundCharacters', 'Around characters')}<select className={field} value={value.aroundCharacters ?? ''} onChange={e => onPatch({ aroundCharacters: (e.target.value || undefined) as VNParticleConfig['aroundCharacters'] })}>
            <option value="">{tp('passThrough', 'Pass through')}</option><option value="bounce">{tp('bounce', 'Bounce off')}</option><option value="flow">{tp('flow', 'Flow around')}</option>
        </select></label>
    </div>;
}

export function ParticleStartFields({ project, value, onPatch }: { project: VNProject; value: Partial<VNParticleConfig>; onPatch: (patch: Partial<VNParticleConfig>) => void }) {
    const { t } = useTranslation('properties'), tp = (k: string, d: string) => t('particles.' + k, d);
    const from = value.startFrom;
    const characters = Object.values(project.characters ?? {}).sort((a, b) => a.name.localeCompare(b.name));
    return <div className="space-y-2" data-testid="particle-start">
        <label className="block">{tp('startFrom', 'Start from')}<select className={field} value={from?.id ?? ''} onChange={e => {
            const id = e.target.value;
            onPatch({ startFrom: id ? { ...(from ?? CHARACTER_SPOTS.head), kind: 'character', id } : undefined });
        }}>
            <option value="">{tp('startArea', 'The emission area')}</option>
            {from && !project.characters?.[from.id] && <option value={from.id}>{tp('startMissing', '(missing character)')}</option>}
            {characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
        {from && <>
            <CharacterSpotFields key={from.id} value={from} fallbackY={CHARACTER_SPOTS.head.y} onChange={p => onPatch({ startFrom: { ...from, ...p } })} inputClass={field} labelClass="block" />
            <p className="text-xs text-[var(--text-muted)]">{tp('startHint', 'They keep coming from this spot and follow the character. Particles / second sets how many.')}</p>
        </>}
    </div>;
}

export function ParticleAmountFields({ value, onPatch }: { value: Partial<VNParticleConfig>; onPatch: (patch: Partial<VNParticleConfig>) => void }) {
    const { t } = useTranslation('properties'), tp = (k: string, d: string) => t('particles.' + k, d);
    const once = !!value.burstCount;
    return <div className="space-y-2" data-testid="particle-amount">
        <label className="block">{tp('amount', 'How many')}<select className={field} value={once ? 'once' : 'stream'} onChange={e => onPatch({ burstCount: e.target.value === 'once' ? (value.burstCount || 20) : undefined })}>
            <option value="stream">{tp('amountStream', 'Keep coming (per second)')}</option>
            <option value="once">{tp('amountOnce', 'A set number, once')}</option>
        </select></label>
        {once && <>
            <label className="block">{tp('burstCount', 'Number of particles')}<NumberField mode="required" value={value.burstCount} default={20} min={1} max={200} step={1} onChange={n => { if (n === undefined) return; onPatch({ burstCount: Math.max(1, Math.min(200, Math.round(n))) }); }} /></label>
            <p className="text-xs text-[var(--text-muted)]">{tp('amountOnceHint', 'They all come out at once. The effect ends by itself when they’re gone.')}</p>
        </>}
    </div>;
}

function sceneOf(project: VNProject, commandId: string) {
    return Object.values(project.scenes).find(s => s.commands.some(c => c.id === commandId));
}

export function ParticleSendFields({ project, command, value, onPatch, onCommand }: {
    project: VNProject; command: SpawnParticlesCommand; value: Partial<VNParticleConfig>;
    onPatch: (patch: Partial<VNParticleConfig>) => void; onCommand: (patch: Partial<SpawnParticlesCommand>) => void;
}) {
    const { t } = useTranslation('properties'), tp = (k: string, d: string) => t('particles.' + k, d);
    const scene = sceneOf(project, command.id);
    const commands = scene?.commands ?? [];
    const characters = [...new Set(commands.filter((c: any) => c.type === 'ShowCharacter' && c.characterSource !== 'player' && c.characterId).map((c: any) => c.characterId as string))];
    const options: Array<{ key: string; label: string; target: NonNullable<VNParticleConfig['sendTo']> }> = [
        ...characters.map(id => ({ key: 'character:' + id, label: project.characters[id]?.name ?? id, target: { kind: 'character' as const, id } })),
        ...commands.filter((c: any) => c.type === 'ShowImage').map((c: any, i) => ({ key: 'picture:' + c.id, label: tp('picture', 'Picture') + ' · ' + (c.name || project.images[c.imageId]?.name || project.backgrounds?.[c.imageId]?.name || String(i + 1)), target: { kind: 'picture' as const, id: c.id } })),
        ...commands.filter((c: any) => c.type === 'ShowHotSpot').map((c: any, i) => ({ key: 'hotspot:' + c.id, label: tp('hotspot', 'Hot spot') + ' · ' + (c.name || String(i + 1)), target: { kind: 'hotspot' as const, id: c.id } })),
    ];
    const current = value.sendTo ? value.sendTo.kind + ':' + value.sendTo.id : '';
    return <div className="space-y-2" data-testid="particle-send">
        <label className="block">{tp('sendTo', 'Send to')}<select className={field} value={current} onChange={e => {
            const row = options.find(o => o.key === e.target.value);
            if (row) onPatch({ sendTo: row.target });
            else { onPatch({ sendTo: undefined, sendCount: undefined, flightTime: undefined, skimTime: undefined }); onCommand({ arrive: undefined, arriveActions: undefined }); }
        }}>
            <option value="">{tp('sendNowhere', 'Nowhere (drift as usual)')}</option>
            {value.sendTo && !options.some(o => o.key === current) && <option value={current}>{tp('sendMissing', 'Not in this scene')}</option>}
            {options.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select></label>
        {value.sendTo && <>
            <div className="grid grid-cols-3 gap-2">
                <label className="block">{tp('sendCount', 'How many')}<NumberField mode="optional" value={value.sendCount} min={1} max={200} step={1} placeholder={tp('sendStream', 'Stream')} onChange={n => onPatch({ sendCount: n })} /></label>
                <label className="block">{tp('flightTime', 'Flight (s)')}<NumberField mode="optional" value={value.flightTime} default={1.2} min={0.1} max={10} step={0.1} onChange={n => onPatch({ flightTime: n })} /></label>
                <label className="block">{tp('skimTime', 'Skim (s)')}<NumberField mode="optional" value={value.skimTime} default={0.6} min={0} max={10} step={0.1} onChange={n => onPatch({ skimTime: n })} /></label>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{tp('sendHint', 'Particles fly from the emitter to it, skim around its outline and fade. Leave How many blank for a steady stream.')}</p>
            <label className="block">{tp('arrive', 'Run the actions')}<select className={field} value={command.arrive ?? 'all'} onChange={e => onCommand({ arrive: e.target.value === 'each' ? 'each' : undefined })}>
                <option value="all">{tp('arriveAll', 'Once, when all have arrived')}</option><option value="each">{tp('arriveEach', 'As each one arrives')}</option>
            </select></label>
            {!value.sendCount && (command.arrive ?? 'all') === 'all' && <p role="status" className="text-xs text-amber-300">{tp('arriveAllStream', 'A steady stream never finishes. Set How many, or run the actions as each one arrives.')}</p>}
            <p className="text-sm font-medium">{tp('whenArrive', 'When they arrive')}</p>
            <UIActionsListEditor project={project} actions={command.arriveActions ?? orderedActions([])} onChange={arriveActions => onCommand({ arriveActions: arriveActions.length ? arriveActions : undefined })} orderedParent />
        </>}
    </div>;
}
