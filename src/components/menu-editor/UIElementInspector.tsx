import {ClickFeedbackFields} from '../../features/pointer-feedback/PointerFeedbackEditor';
import MovementEditor from '../../features/player-controls/MovementEditor';
import TouchControlsFields from '../../features/player-controls/TouchControlsFields';
import PropertyExplorer from '../ui/PropertyExplorer';
import React from 'react';
import { useTranslation } from 'react-i18next';
import Panel from '../ui/Panel';
import { useProject } from '../../contexts/ProjectContext';
import { VNID } from '../../types';
import { VNCondition, VNConditionOperator, VNTextAlign } from '../../types/shared';
import { VNUIElement, UIElementType, UIButtonElement, UITextElement, UIImageElement, UISaveSlotGridElement, UISettingsSliderElement, UISettingsToggleElement, UICharacterPreviewElement, UITextInputElement, UIDropdownElement, UICheckboxElement, UIAssetCyclerElement, UICGGalleryElement, DropdownOption, GameSetting, GameToggleSetting, AssetCondition } from '../../features/ui/types';
import { VNVariable, VNVariableType } from '../../features/variables/types';
import { VNCharacter, VNCharacterLayer, VNLayerAsset } from '../../features/character/types';
import { VNProject } from '../../types/project';
import { FormField, TextInput, Select, ColorInput } from '../ui/Form';
import { TrashIcon, XMarkIcon, PlusIcon } from '../icons';
import FontEditor from '../ui/FontEditor';
import ActionEditor from './ActionEditor';
import AssetSelector from '../ui/AssetSelector';
import ConditionsEditor from '../ui/ConditionsEditor';
import CollapsibleSection from '../ui/CollapsibleSection';
import { INSPECTOR_GROUPS } from '../inspector/inspectorGroups';
import { ElementGroupFields, getElementGroups, summarizeElementGroup } from '../inspector/ElementGroupFields';
import StyleLinkRow from '../themes/StyleLinkRow';
import { overridesFromEdit } from '../../features/themes/styles';

const UIElementInspector: React.FC<{
    screenId: VNID;
    elementId: VNID;
    setSelectedElementId: (id: VNID | null) => void;
    onOpenSystems?: (sel: { system: 'items' | 'inventory' | 'stats'; id?: VNID }) => void;
    onOpenCharacters?: (charId: VNID) => void;
}> = ({ screenId, elementId, setSelectedElementId, onOpenSystems, onOpenCharacters }) => {
    const { t } = useTranslation('ui');
    const { project, dispatch } = useProject();
    const screen = project.uiScreens[screenId];
    const element = screen?.elements[elementId];


    const updateElement = React.useCallback((updates: Partial<VNUIElement>) => {
        const own = element ? overridesFromEdit(element, updates as Record<string, unknown>) : null;
        dispatch({ type: 'UPDATE_UI_ELEMENT', payload: { screenId, elementId, updates: own ? { ...updates, styleOverrides: own } : updates }});
    }, [dispatch, elementId, screenId, element]);


    const handleDelete = () => {
        dispatch({ type: 'DELETE_UI_ELEMENT', payload: { screenId, elementId } });
        setSelectedElementId(null);
    };

    const systemsLink = React.useMemo((): { label: string; sel: { system: 'items' | 'inventory' | 'stats'; id?: VNID } } | null => {
        if (!element || !onOpenSystems) return null;
        if (element.type === UIElementType.Inventory) {
            const collectionId = (element as any).collectionId as VNID | undefined;
            return { label: collectionId ? 'Manage this item list in Systems →' : 'Manage items in Systems →', sel: { system: 'inventory', id: collectionId } };
        }
        if (element.type === UIElementType.Meter) {
            const varId = (element as any).variableId as VNID | undefined;
            const allStats = Object.values(project.stats || {}) as import('../../features/stats/types').VNStat[];
            const stat = varId ? allStats.find(s => Object.values(s.variableIds || {}).includes(varId)) : undefined;
            if (stat) return { label: `Manage "${stat.name}" stat in Systems →`, sel: { system: 'stats', id: stat.id } };
            return { label: 'Manage stats in Systems →', sel: { system: 'stats' } };
        }
        return null;
    }, [element, onOpenSystems, project.stats]);

    if (!element) return <Panel title={t('elementInspector.propsTitle')}>{t('elementInspector.notFound')}</Panel>;

    return (
        <Panel title={element.type===UIElementType.PlayerControls?t('movement.touchElement'):`Properties: ${element.type}`} className="w-[26rem] flex-shrink-0">
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2">
                {systemsLink && (
                    <button onClick={() => onOpenSystems!(systemsLink.sel)}
                        className="w-full text-left text-xs px-2.5 py-2 rounded-lg bg-[var(--accent-lavender)]/10 hover:bg-[var(--accent-lavender)]/20 text-[var(--accent-lavender)] border border-[var(--accent-lavender)]/30 transition-colors">
                        {systemsLink.label}
                    </button>
                )}
                <FormField label={t('elementInspector.elementName')}><TextInput value={element.name} onChange={e => updateElement({ name: e.target.value })} /></FormField>
                <StyleLinkRow element={element} screenId={screenId} />
                {['Image','CharacterPreview','draggableImageElement'].includes(element.type) && <MovementEditor owner={{kind:'screen',id:screenId}} target={{kind:'element',screenId,elementId}} />}
                {element.type === UIElementType.PlayerControls && <TouchControlsFields element={element} onChange={updateElement} />}
                <ClickFeedbackFields value={element} onPatch={updateElement}/>
                <PropertyExplorer>{getElementGroups(element).map(g => (
                    <CollapsibleSection
                        key={g}
                        title={t(INSPECTOR_GROUPS[g].i18nKey)}
                        glyph={INSPECTOR_GROUPS[g].glyph}
                        summary={summarizeElementGroup(element, g, project)}
                        defaultOpen={g === 'content'}
                    >
                        <ElementGroupFields groupId={g} element={element} project={project} screenId={screenId} updateElement={updateElement} onOpenCharacters={onOpenCharacters} />
                    </CollapsibleSection>
                ))}</PropertyExplorer>
            </div>
            <div className="pt-4 mt-auto">
                <button onClick={handleDelete} className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors">
                    <TrashIcon/> Delete Element
                </button>
            </div>
        </Panel>
    );
};

export default UIElementInspector;
