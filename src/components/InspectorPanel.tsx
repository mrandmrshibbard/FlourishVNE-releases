import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../contexts/ProjectContext';
import { VNID } from '../types';
import { NavigationTab } from './NavigationTabs';
import Panel from './ui/Panel';
import PropertiesInspector from './PropertiesInspector';
import ScreenInspector from './menu-editor/ScreenInspector';
import UIElementInspector from './menu-editor/UIElementInspector';
import { HotSpotProperties, InteractiveElementProperties } from './interactive-elements/InteractiveElementInspectors';
import { isHotSpotElement, isInteractiveElement } from '../utils/interactiveElements';
import { VNUIElement, UIElementType } from '../features/ui/types';

export interface InspectorPanelProps {
    activeTab: NavigationTab;
    uiEditorMode: 'screens' | 'ingame';
    activeSceneId: VNID;
    selectedCommandIndex: number | null;
    branchIfIndex?: number | null;
    setSelectedCommandIndex: (i: number | null) => void;
    activeMenuScreenId: VNID | null;
    selectedUIElementIds: VNID[];
    setSelectedUIElementIds: (ids: VNID[]) => void;
    activeCharacterId: VNID | null;
    selectedVariableId: VNID | null;
    setSelectedVariableId: (id: VNID | null) => void;
    onOpenInSystems: (sel: { system: 'items' | 'inventory' | 'stats'; id?: VNID }) => void;
    onOpenCharacters?: (charId: VNID) => void;
}

const InspectorPanel: React.FC<InspectorPanelProps> = ({
    activeTab,
    uiEditorMode,
    activeSceneId,
    selectedCommandIndex,
    branchIfIndex,
    setSelectedCommandIndex,
    activeMenuScreenId,
    selectedUIElementIds,
    setSelectedUIElementIds,
    activeCharacterId,
    selectedVariableId,
    setSelectedVariableId,
    onOpenInSystems,
    onOpenCharacters,
}) => {
    const { t } = useTranslation('editorTools');
    const { project, dispatch } = useProject();

    if (activeTab === 'ui' && uiEditorMode === 'ingame') return null;
    if (activeTab === 'ui' && !activeMenuScreenId && uiEditorMode === 'screens') {
        return <Panel title={t('visualNovelEditor.propertiesTitle')} style={{ width: 'var(--inspector-width)' }} className="flex-shrink-0">
            <p className="text-xs text-slate-400">{t('visualNovelEditor.selectUiScreenHint')}</p>
        </Panel>;
    }
    if (activeTab === 'characters') {
        return null;
    }
    if (activeTab === 'ui' && activeMenuScreenId) {
        const activeScreen = project.uiScreens[activeMenuScreenId];
        if (selectedUIElementIds.length > 0 && activeScreen) {
            const lastId = selectedUIElementIds[selectedUIElementIds.length - 1];
            const selectedElement = activeScreen.elements[lastId] as VNUIElement | undefined;

            if (selectedElement) {
                const targetable = (Object.values(activeScreen.elements || {}) as VNUIElement[])
                    .filter(isInteractiveElement)
                    .map(el => ({ id: el.id, name: el.name }));
                const dragTagOptions = Array.from(new Set([
                    ...(Object.values(activeScreen.elements || {}) as VNUIElement[]).map(el => (el as any).dragTag),
                    ...(Object.values(project.items || {}) as any[]).map(it => it.dragTag),
                ].filter((tag): tag is string => !!tag)));
                const deleteSelectedElement = () => {
                    dispatch({ type: 'DELETE_UI_ELEMENT', payload: { screenId: activeMenuScreenId, elementId: lastId } });
                    setSelectedUIElementIds([]);
                };
                if (isHotSpotElement(selectedElement)) {
                    return (
                        <HotSpotProperties
                            spot={selectedElement}
                            project={project}
                            screenId={activeMenuScreenId}
                            targetableElements={targetable}
                            dragTagOptions={dragTagOptions}
                            onUpdate={(patch) => dispatch({
                                type: 'UPDATE_UI_ELEMENT',
                                payload: { screenId: activeMenuScreenId, elementId: lastId, updates: patch as Partial<VNUIElement> },
                            })}
                            onDelete={deleteSelectedElement}
                        />
                    );
                }
                if (isInteractiveElement(selectedElement) && selectedElement.type !== UIElementType.Item) {
                    return (
                        <InteractiveElementProperties
                            element={selectedElement}
                            project={project}
                            targetableElements={targetable}
                            dragTagOptions={dragTagOptions}
                            onUpdate={(patch) => dispatch({
                                type: 'UPDATE_UI_ELEMENT',
                                payload: { screenId: activeMenuScreenId, elementId: lastId, updates: patch },
                            })}
                            onDelete={deleteSelectedElement}
                        />
                    );
                }
            }
            return <UIElementInspector screenId={activeMenuScreenId} elementId={lastId} setSelectedElementId={(id) => setSelectedUIElementIds(id ? [id] : [])} onOpenSystems={onOpenInSystems} onOpenCharacters={onOpenCharacters} />;
        }
        return <ScreenInspector screenId={activeMenuScreenId} />;
    }
    if (activeTab === 'variables') return null;
    if (activeTab === 'scenes' && selectedVariableId) {
        return <PropertiesInspector
            activeSceneId={activeSceneId}
            selectedCommandIndex={null}
            branchIfIndex={branchIfIndex}
            setSelectedCommandIndex={setSelectedCommandIndex}
            selectedVariableId={selectedVariableId}
            setSelectedVariableId={setSelectedVariableId}
        />;
    }
    if (activeTab === 'scenes' && selectedCommandIndex !== null) {
        return <PropertiesInspector
            activeSceneId={activeSceneId}
            selectedCommandIndex={selectedCommandIndex}
            branchIfIndex={branchIfIndex}
            setSelectedCommandIndex={setSelectedCommandIndex}
        />;
    }
    if (activeTab === 'scenes') {
        return <PropertiesInspector
            activeSceneId={activeSceneId}
            selectedCommandIndex={null}
            setSelectedCommandIndex={setSelectedCommandIndex}
            isConfigScene={true}
        />;
    }
    return null;
};

export default InspectorPanel;
