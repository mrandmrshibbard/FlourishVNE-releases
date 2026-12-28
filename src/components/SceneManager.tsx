import React, { useCallback, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import SceneManagerList, { SceneManagerProps } from './SceneManagerList';
import SceneFlowMap from './scene-flow/SceneFlowMap';
import ErrorBoundary from './ErrorBoundary';

const VIEW_KEY = 'flourish:sceneManagerView';
type SceneView = 'list' | 'map';

const SceneManager: React.FC<SceneManagerProps> = (props) => {
    const { t } = useTranslation(['scenes']);
    const [view, setView] = useState<SceneView>(() => {
        try { return localStorage.getItem(VIEW_KEY) === 'map' ? 'map' : 'list'; } catch { return 'list'; }
    });

    const switchView = useCallback((v: SceneView) => {
        setView(v);
        try { localStorage.setItem(VIEW_KEY, v); } catch {  }
    }, []);

    useEffect(() => {
        const open = (event: Event) => { if ((event as CustomEvent).detail?.[0] === 'scenes') switchView('list'); };
        const restore=(event:Event)=>switchView((event as CustomEvent).detail==='map'?'map':'list');
        window.addEventListener('flourish:scene-view',restore);window.addEventListener('flourish:reference-location', open);
        return () => {window.removeEventListener('flourish:reference-location', open);window.removeEventListener('flourish:scene-view',restore);};
    }, [switchView]);
    const toggle = (
        <button
            onClick={() => switchView(view === 'list' ? 'map' : 'list')}
            title={view === 'list'
                ? t('flowMap.switchToMapHint', 'See how your scenes connect')
                : t('flowMap.switchToListHint', 'Back to the scene list')}
            className="text-[10px] px-2 py-0.5 rounded-md border transition-colors hover:bg-[var(--bg-tertiary)] flex items-center gap-1 flex-shrink-0"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        >
            {view === 'list' ? t('flowMap.mapView', '🗺 Story map') : t('flowMap.listView', '↩ List')}
        </button>
    );

    const mapFailed = (
        <div role="alert" className="m-4 p-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] text-sm text-[var(--text-primary)] flex flex-col items-start gap-3">
            <p>{t('flowMap.failed', 'The story map couldn’t be drawn. Nothing in your story was changed.')}</p>
            {toggle}
        </div>
    );

    return view === 'map'
        ? <ErrorBoundary key={props.project.id} fallback={mapFailed}>
            <SceneFlowMap {...props} headerSlot={toggle} onOpenScene={(id) => { props.setActiveSceneId(id); props.setSelectedCommandIndex(null); switchView('list'); }} />
        </ErrorBoundary>
        : <SceneManagerList {...props} headerSlot={toggle} />;
};

export default SceneManager;
