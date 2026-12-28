import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNCharacter } from '../character/types';
import type { VNProject } from '../../types/project';
import { VariableTokenButton } from '../../components/variables/VariableTokenButton';
import { SelectedTextTools } from './SelectedTextTools';
import { editGroupText, groupTextView } from './groups';

export function CharacterNameField({character,project,onChange,inline=false}:{character:VNCharacter;project:VNProject;onChange:(patch:Partial<VNCharacter>)=>void;inline?:boolean}) {
    const {t}=useTranslation('ui'),ref=useRef<HTMLInputElement>(null),[codes,setCodes]=useState(false);
    const groups=character.nameTextEffectGroups,view=groupTextView(character.name,groups),shown=codes||view.issue?character.name:view.text;
    const patch=(value:{text:string;textEffectGroups?:typeof groups})=>onChange({name:value.text,nameTextEffectGroups:value.textEffectGroups});
    const change=(name:string)=>groups&&!codes&&!view.issue?patch(editGroupText(character.name,groups,name)):onChange({name});
    return <div className={inline?'min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1':'min-w-0 space-y-1'}>
        <div className="flex items-center gap-2"><input ref={ref} aria-label={t('textEffects.name')} value={shown} onChange={e=>change(e.target.value)}
            className="min-w-0 w-48 bg-transparent text-base font-bold border-b border-[var(--border-default)]"/>
            <VariableTokenButton targetRef={ref} value={shown} onChange={change} label={inline?t('variables:token.label','Variable'):undefined}/></div>
        <SelectedTextTools value={character.name} groups={groups} source={{textEffect:character.nameTextEffect,textEffects:character.nameTextEffects}}
            project={project} character={character} name targetRef={ref} onChange={patch} identity={project.id+':'+character.id} codes={codes} onCodes={setCodes} className={inline?'':'mt-2'}/>
    </div>;
}
