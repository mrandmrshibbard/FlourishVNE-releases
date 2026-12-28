import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ProjectProvider, useProject } from '../../contexts/ProjectContext';
import { makePresentationReviewProject } from '../../utils/uiPlaySample';
import LivePreview from '../../components/LivePreview';
import { useModalFocus } from '../../components/ui/useModalFocus';
import { movementTargets, type ControlOwner } from './movementTargets';
import { targetKey } from './model';

export default function TryControls({ owner, movementId, arrivalId, onClose }: { owner: ControlOwner; movementId: string; arrivalId?:string; onClose: () => void }) {
    const { project } = useProject(), { t } = useTranslation('ui');
    const [revision, setRevision] = useState(0), [focused, setFocused] = useState(false);
    const [fullscreen,setFullscreen]=useState<Element|null>(document.fullscreenElement);
    useEffect(()=>{const update=()=>setFullscreen(document.fullscreenElement);document.addEventListener('fullscreenchange',update);return()=>document.removeEventListener('fullscreenchange',update);},[]);
    const focus = useModalFocus(true, onClose);
    useEffect(() => {
        const update = (event: Event) => {
            const target=event.target instanceof Element ? event.target : document.activeElement;
            setFocused(!!target?.closest('[data-vn-player]') && !target.closest('[data-controls-preview-chrome],[data-editor-preview-exit]'));
        };
        const blur=()=>setFocused(false);
        document.addEventListener('focusin',update);document.addEventListener('pointerdown',update);window.addEventListener('blur',blur);
        return ()=>{document.removeEventListener('focusin',update);document.removeEventListener('pointerdown',update);window.removeEventListener('blur',blur);};
    }, []);
    const sample = useMemo(() => { const p = makePresentationReviewProject(project, true, crypto.randomUUID()); p.id = 'controls-preview:' + crypto.randomUUID(); return p; }, [project, revision]);
    const controls = owner.kind === 'scene' ? sample.scenes[owner.id!]?.playerControls : owner.kind === 'screen' ? sample.uiScreens[owner.id!]?.playerControls : sample.playerControls;
    const control = controls?.movements?.find(m => m.id === movementId) ?? (owner.kind==='scene'?sample.playerControls?.movements?.find(m=>m.id===movementId):undefined);
    const row = control && movementTargets(sample, owner).find(r => targetKey(r.target) === targetKey(control.target));
    const scene = owner.kind === 'scene' ? owner.id! : sample.startSceneId;
    const restart = () => { setFocused(false); setRevision(v => v + 1); };
    const toolbar=<div data-vn-no-advance data-controls-preview-chrome style={{ position: 'fixed', top: 12, left: 12, zIndex: 2147483646, background: '#172033', color: '#fff', border: '2px solid #fff', borderRadius: 8, padding: 10 }}>
        <div>{focused ? t('movement.sampleHint') : t('movement.focusHint')}</div><div className="flex gap-3 mt-2"><button type="button" onClick={restart}>{t('movement.restart')}</button><button type="button" onClick={restart}>{t('movement.resetSample')}</button></div>
    </div>;
    return createPortal(<div ref={focus} role="dialog" aria-modal="true" aria-label={t('movement.try')} className="fixed inset-0 z-[2147483600]">
        <ProjectProvider key={sample.id} initialProject={sample} authoring={false}>
            <LivePreview arrivalDiagnostics={!!arrivalId} hideCloseButton onClose={onClose} editorExit={{within:focus,label:t('movement.exit')}} startScreenId={owner.kind === 'screen' ? owner.id : undefined} startAt={owner.kind === 'scene' && scene ? { sceneId: scene, index: Math.max(row?.commandIndex??-1,arrivalId?sample.scenes[scene]?.commands.findIndex(c=>c.id===arrivalId)??-1:-1)+1 } : undefined} />
        </ProjectProvider>
        {fullscreen?createPortal(toolbar,fullscreen):toolbar}
    </div>, document.body);
}
