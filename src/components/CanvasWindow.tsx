import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../contexts/ProjectContext';
import StagingArea from './StagingArea';
import MenuEditor from './menu-editor/MenuEditor';
import InGameUIEditor from './InGameUIEditor';
import { CommandRadialProvider } from './inspector/CommandRadialContext';
import { ElementRadialProvider } from './menu-editor/ElementRadialContext';
import { EditorContext, onEditorContextUpdate, syncEditorContext } from '../utils/windowManager';


const DEFAULT_CONTEXT: EditorContext = {
    activeTab: 'scenes',
    uiEditorMode: 'screens',
    activeSceneId: '',
    selectedCommandIndex: null,
    activeMenuScreenId: null,
    selectedUIElementIds: [],
    activeCharacterId: null,
    selectedVariableId: null,
};

const CanvasWindow: React.FC = () => {
    const { t } = useTranslation('components');
    const { project } = useProject();
    const [ctx, setCtx] = useState<EditorContext>(() => {
        const seed = (window as any).__FLOURISH_EDITOR_CONTEXT__;
        return seed ? { ...DEFAULT_CONTEXT, ...seed } : DEFAULT_CONTEXT;
    });
    const ctxRef = useRef<EditorContext>(ctx);
    ctxRef.current = ctx;
    const isFocusedRef = useRef<boolean>(typeof document !== 'undefined' ? document.hasFocus() : false);

    useEffect(() => {
        onEditorContextUpdate((incoming) => {
            if (isFocusedRef.current) return;
            (window as any).__FLOURISH_EDITOR_CONTEXT__ = incoming;
            setCtx({ ...DEFAULT_CONTEXT, ...incoming });
        });
    }, []);

    useEffect(() => {
        const onFocus = () => { isFocusedRef.current = true; };
        const onBlur = () => { isFocusedRef.current = false; };
        window.addEventListener('focus', onFocus);
        window.addEventListener('blur', onBlur);
        return () => { window.removeEventListener('focus', onFocus); window.removeEventListener('blur', onBlur); };
    }, []);

    const applySelection = (patch: Partial<EditorContext>) => {
        const next = { ...ctxRef.current, ...patch };
        ctxRef.current = next;
        (window as any).__FLOURISH_EDITOR_CONTEXT__ = next;
        setCtx(next);
        if (isFocusedRef.current) syncEditorContext(next);
    };

    const sceneValid = ctx.activeTab === 'scenes' && !!(project.scenes && project.scenes[ctx.activeSceneId]);
    const uiValid = ctx.activeTab === 'ui' && ctx.uiEditorMode === 'screens'
        && !!ctx.activeMenuScreenId && !!(project.uiScreens && project.uiScreens[ctx.activeMenuScreenId]);
    const inGameActive = ctx.activeTab === 'ui' && ctx.uiEditorMode === 'ingame';

    return (
        <div className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--bg-primary)]">
            {sceneValid ? (
                <CommandRadialProvider
                    activeSceneId={ctx.activeSceneId}
                    setSelectedCommandIndex={(i) => applySelection({ selectedCommandIndex: i })}
                >
                    <StagingArea
                        bare
                        project={project}
                        activeSceneId={ctx.activeSceneId}
                        selectedCommandIndex={ctx.selectedCommandIndex}
                        className="h-full w-full"
                        style={{ height: '100%' }}
                    />
                </CommandRadialProvider>
            ) : uiValid ? (
                <ElementRadialProvider
                    activeScreenId={ctx.activeMenuScreenId as string}
                    selectElement={(id) => applySelection({ selectedUIElementIds: id ? [id] : [] })}
                >
                    <MenuEditor
                        activeScreenId={ctx.activeMenuScreenId as string}
                        selectedElementIds={ctx.selectedUIElementIds}
                        setSelectedElementIds={(ids) => applySelection({ selectedUIElementIds: ids })}
                        isPlaying={false}
                    />
                </ElementRadialProvider>
            ) : inGameActive ? (
                <div className="flex-1 min-h-0">
                    <InGameUIEditor project={project} showTree={false} showProperties={false} />
                </div>
            ) : (
                <div className="h-full flex items-center justify-center p-6 text-center text-xs text-[var(--text-secondary)]">
                    {t('canvasWindow.empty', { defaultValue: 'Select a scene or UI screen in the editor to see its canvas.' })}
                </div>
            )}
        </div>
    );
};

export default CanvasWindow;
