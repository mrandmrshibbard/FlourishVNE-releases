import { characterEffectLabel } from '../../features/dialogue-effects/groups';
import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { expressionLabel } from '../../features/character/poseVersions';
export default function PlayerCharacterTargets({ project, kind, values, onChange }: { project: VNProject; kind:'poses'|'animations'|'expressions'; values?:Record<string,string|null>; onChange:(v:Record<string,string|null>)=>void }) {
    const {t}=useTranslation('properties');
    return <div className="space-y-2 text-sm"><p>{t('character.playerTargets','The player could be any of these characters. Choose what happens for each one.')}</p>
        {Object.values(project.characters).map(c=><label className="block" key={c.id}>{characterEffectLabel(c)}
            <select className="w-full bg-[var(--bg-primary)] border p-2" value={values?.[c.id]===undefined?'__inherit__':values[c.id]??''} onChange={e=>{const next={...values};if(e.target.value==='__inherit__')delete next[c.id];else next[c.id]=e.target.value||null;onChange(next);}}>
                <option value="__inherit__">{t('character.playerTargetInherit','Same as above')}</option>
                {kind!=='expressions'&&<option value="">{kind==='poses'?t('character.defaultPose','Default (normal art)'):t('character.stopAnimation','None (stop the current one)')}</option>}
                {Object.values(c[kind]??{}).map((v:any)=><option key={v.id} value={v.id}>{kind==='expressions'?expressionLabel(c,v,t('ui:movement.poseDefault','Default')):v.name}</option>)}
            </select>
        </label>)}
    </div>;
}
