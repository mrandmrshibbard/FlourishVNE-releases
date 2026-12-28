import React, { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { CharacterShowContent } from './contracts';
import { ProjectProvider } from '../../contexts/ProjectContext';
import { makePresentationReviewProject } from '../../utils/uiPlaySample';
import { EffectDialog } from '../dialogue-effects/TextEffectEditor';
import { characterButton } from './CharacterVisualEditor';
const LivePreview = lazy(() => import('../../components/LivePreview'));
export interface EncounterSampleRequest { content: CharacterShowContent; trigger: number; method: 'show' | 'chance' | 'visit'; outline: boolean; sceneId: string; }
export function makeEncounterSample(source: VNProject, id: string): VNProject {
    const p = makePresentationReviewProject(source, true, id);
    p.scenes['encounter-sample'] = { id: 'encounter-sample', name: 'Encounter sample', inTransition: 'instant',
        commands: [{ id: 'encounter-hold', type: 'Wait', duration: 86400 }] } as any;
    p.startSceneId = 'encounter-sample'; p.ui.gameHudScreenId = undefined;
    Object.values(p.commonEvents ?? {}).forEach(event => { if (event.trigger !== 'called') event.enabled = false; });
    return p;
}
export function EncounterPreview({ project, content, onClose }: { project: VNProject; content: CharacterShowContent; onClose: () => void }) {
    const { t } = useTranslation('ui'), tr = (key: string) => t('characterAction.' + key);
    const [sample, setSample] = useState(() => makeEncounterSample(project, crypto.randomUUID()));
    const [request, setRequest] = useState({ trigger: 0, method: 'show' as EncounterSampleRequest['method'], outline: false });
    const run = (method: EncounterSampleRequest['method']) => setRequest(r => ({ ...r, method, trigger: r.trigger + 1 }));
    return <EffectDialog title={tr('tryEncounter')} preview onClose={onClose} footer={<>
        <button type="button" className={characterButton} onClick={() => run('show')}>{tr('sampleShow')}</button>
        <button type="button" className={characterButton} onClick={() => run('chance')}>{tr('sampleChance')}</button>
        <button type="button" className={characterButton} onClick={() => run('visit')}>{tr('sampleVisit')}</button>
        <button type="button" className={characterButton} onClick={() => { setSample(makeEncounterSample(project, crypto.randomUUID())); setRequest(r => ({ ...r, trigger: 0 })); }}>{tr('sampleReset')}</button>
        <label className="flex items-center gap-2"><input type="checkbox" checked={request.outline} onChange={e => setRequest(r => ({ ...r, outline: e.target.checked }))} />{tr('sampleArea')}</label>
    </>}>
        <p className="text-sm">{tr('sampleHint')}</p>
        <p className="text-sm">{tr('saveRestore')}</p>
        <div className="relative w-full bg-slate-950" style={{ height: 'min(55vh, 480px)', contain: 'layout paint' }}>
            <Suspense fallback={<p>{tr('tryEncounter')}</p>}><ProjectProvider key={sample.id} initialProject={sample} authoring={false}>
                <LivePreview hideCloseButton onClose={onClose} startAt={{ sceneId: 'encounter-sample', index: 0 }}
                    encounterSample={{ ...request, content, sceneId: 'encounter-sample' }} />
            </ProjectProvider></Suspense>
        </div>
    </EffectDialog>;
}
