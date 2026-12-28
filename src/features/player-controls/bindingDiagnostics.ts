import type { VNProject } from '../../types/project';
import type { PlayerControls, PlayerKeyBinding } from './types';
import { reservedKey } from './inputDispatcher';
import { movementKeys } from './movementModel';
import { duplicatePlayerKeyBinding } from '../../utils/duplicateContent';

export const displayControlKey = (key: PlayerKeyBinding['key'], space: string) => key.value === ' ' || key.value === 'Space' ? space : key.mode === 'code' ? key.value.replace(/^Key/, '').replace(/^Digit/, '') : key.value.length === 1 ? key.value.toUpperCase() : key.value;

export function controlOwners(project: VNProject) {
    return [
        { id: 'global', name: '', controls: project.playerControls },
        ...Object.values(project.scenes).map(s => ({ id: 'scene:' + s.id, name: s.name, controls: s.playerControls })),
        ...Object.values(project.uiScreens).map(s => ({ id: 'screen:' + s.id, name: s.name, controls: s.playerControls })),
    ];
}
export const sameKey = (a: PlayerKeyBinding, b: PlayerKeyBinding) => a.key.mode === b.key.mode && a.key.value.toLowerCase() === b.key.value.toLowerCase();
export function bindingWarnings(project: VNProject, ownerId: string, binding: PlayerKeyBinding, controls?: PlayerControls): { key: string; name?: string }[] {
    const result: { key: string; name?: string }[] = [];
    if (!binding.key.value || reservedKey(binding.key.value)) result.push({ key: 'reserved' });
    const typed = binding.key.mode === 'key' ? binding.key.value.toLowerCase() : ({ Space: ' ', Enter: 'Enter', KeyH: 'h', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', PageUp: 'PageUp', PageDown: 'PageDown' } as Record<string, string>)[binding.key.value]?.toLowerCase();
    if ([' ', 'enter'].includes(typed ?? '')) result.push({ key: 'waitConflict' });
    if (['h', 'arrowup', 'arrowdown', 'pageup', 'pagedown'].includes(typed ?? '')) result.push({ key: 'storyConflict' });
    for (const owner of controlOwners(project)) {
        if (owner.id !== ownerId && owner.id.startsWith('scene:') && ownerId.startsWith('scene:')) continue;
        for(const movement of (owner.id===ownerId?controls:owner.controls)?.movements ?? [])if(movement.id!==binding.id && movement.enabled!==false && Object.values(movementKeys(movement)).some(key=>sameKey({key} as PlayerKeyBinding,binding)))result.push({key:'conflict',name:movement.name || owner.name});
        for (const other of (owner.id === ownerId ? controls : owner.controls)?.bindings ?? []) {
            if (other.id === binding.id || other.enabled === false) continue;
            if (sameKey(other, binding)) result.push({ key: 'conflict', name: other.name });
            else if (other.key.mode !== binding.key.mode) result.push({ key: 'layoutConflict' });
        }
    }
    for (const screen of Object.values(project.uiScreens)) if (typed && screen.openHotkey?.toLowerCase() === typed) result.push({ key: 'hotkeyConflict', name: screen.name });
    if (typed && project.ui.phoneOpenHotkey?.toLowerCase() === typed) result.push({ key: 'phoneConflict' });
    const commands = ownerId.startsWith('scene:') ? project.scenes[ownerId.slice(6)]?.commands : Object.values(project.scenes).flatMap(s => s.commands);
    if (typed && JSON.stringify(commands ?? []).toLowerCase().includes('"togglekey":"' + typed + '"')) result.push({ key: 'effectConflict' });
    return result.filter((r, i) => result.findIndex(x => x.key === r.key && x.name === r.name) === i);
}

export function duplicateBinding(binding: PlayerKeyBinding, name: string): PlayerKeyBinding {
    const copy = duplicatePlayerKeyBinding(binding, () => crypto.randomUUID()); copy.name = name; return copy;
}
