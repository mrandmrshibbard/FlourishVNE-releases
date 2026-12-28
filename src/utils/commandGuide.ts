import { CommandType, type VNCommand } from '../features/scene/types';
import { getCommandGroups, commandGroupLabel } from '../components/inspector/inspectorGroups';

export function commandGuide(type: CommandType, t: any) {
    return {
        name: t(`commands:names.${type}`, type.replace(/([a-z])([A-Z])/g,'$1 $2')),
        description: t(`components:helpPanel.commands.${type}.desc`),
        example: t(`components:helpPanel.commands.${type}.example`),
        groups: getCommandGroups({type} as VNCommand).map(group => {const label=commandGroupLabel(type,group);return t(`ui:${label.i18nKey}`,label.fallback);}),
    };
}
