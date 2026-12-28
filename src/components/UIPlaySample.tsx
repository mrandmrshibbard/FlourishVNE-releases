import React, {useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../types/project';
import {ProjectProvider} from '../contexts/ProjectContext';
import LivePreview from './LivePreview';
import {makeUIPlaySample, UIPlaySampleKind} from '../utils/uiPlaySample';

export default function UIPlaySample({project,onClose,preview}:{project:VNProject;onClose:()=>void;preview?:{backgroundId?:string|null;characterId?:string|null;speakerId?:string|null}}) {
    const {t}=useTranslation('ui');
    const [kind,setKind]=useState<UIPlaySampleKind>('dialogue');
    const [text,setText]=useState(t('f06.sample.text','This is sample dialogue. Click to finish typing, then continue. Open Log to check the previous lines.'));
    const [speaker,setSpeaker]=useState(preview?.speakerId && project.characters[preview.speakerId] ? preview.speakerId : '');
    const [playing,setPlaying]=useState<VNProject|null>(null);
    const playArea=useRef<HTMLDivElement>(null);
    return createPortal(<div className="fixed inset-0 z-[100000] bg-[var(--bg-primary)] flex flex-col" role="dialog" aria-modal="true" aria-label={t('f06.sample.title','Try the UI in play')}>
        <div className="p-3 flex items-center gap-3 border-b border-[var(--border-default)]">
            <strong>{t('f06.sample.title','Try the UI in play')}</strong>
            <p className="text-sm flex-1">{t('f06.sample.isolated','Sample dialogue and player saves are separate from your project and its test saves. Close this window to return to editing.')}</p>
            {playing && <button onClick={()=>setPlaying(null)} className="underline">{t('f06.sample.another','Choose another sample')}</button>}
            {!playing && <button onClick={onClose} className="rounded border px-3 py-2">{t('f06.sample.close','Close sample')}</button>}
        </div>
        {playing ? <div ref={playArea} className="relative flex-1 min-h-0" style={{contain:'layout paint'}}><ProjectProvider key={playing.id} initialProject={playing} authoring={false}><LivePreview onClose={onClose} hideCloseButton startAt={{sceneId:'ui-sample',index:0}} editorExit={{within:playArea,label:t('f06.sample.close','Close sample')}} /></ProjectProvider></div> : <div className="p-4 max-w-2xl space-y-4">
            <label className="block">{t('f06.sample.kind','Sample')}<select className="block w-full bg-[var(--bg-secondary)] p-2" value={kind} onChange={e=>setKind(e.target.value as UIPlaySampleKind)}>
                <option value="dialogue">{t('f06.sample.dialogue','Dialogue, typing and history')}</option><option value="long">{t('f06.sample.long','Long dialogue')}</option><option value="choices">{t('f06.sample.choices','Five choices')}</option><option value="input">{t('f06.sample.input','Text input')}</option>
            </select></label>
            <label className="block">{t('f06.sample.speaker','Speaker')}<select className="block w-full bg-[var(--bg-secondary)] p-2" value={speaker} onChange={e=>setSpeaker(e.target.value)}><option value="">{t('f06.sample.narrator','Narrator')}</option>{Object.values(project.characters).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="block">{t('f06.sample.words','Sample text')}<textarea className="block w-full bg-[var(--bg-secondary)] p-2" rows={5} value={text} onChange={e=>setText(e.target.value)} /></label>
            <button className="rounded bg-sky-800 px-4 py-2" onClick={()=>setPlaying(makeUIPlaySample(project,kind,kind==='long'?Array(12).fill(text).join('\n\n'):text,speaker || null,crypto.randomUUID(),{backgroundId:preview?.backgroundId,characterId:preview?.characterId}))}>{t('f06.sample.play','Play sample')}</button>
        </div>}
    </div>,document.body);
}
