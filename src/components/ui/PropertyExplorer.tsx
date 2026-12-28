import React, { useEffect, createContext, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

export const PropertyQuery = createContext('');
export default function PropertyExplorer({children}: {children: React.ReactNode}) {
    const {t} = useTranslation('ui');
    const [query,setQuery]=useState(''), [matches,setMatches]=useState(0);
    const root=useRef<HTMLDivElement>(null);
    useEffect(()=>{
        const el=root.current;
        if(!el||typeof ResizeObserver==='undefined')return;
        const ro=new ResizeObserver(()=>el.toggleAttribute('data-narrow',el.clientWidth<320));
        ro.observe(el);
        return ()=>ro.disconnect();
    },[]);
    useLayoutEffect(()=>{
        let count=0;
        const needle=query.toLocaleLowerCase().trim();
        for(const field of root.current?.querySelectorAll<HTMLElement>('[data-form-field]') ?? []) {
            const label=field.querySelector('label')?.textContent ?? '';
            const match=!!needle && label.toLocaleLowerCase().includes(needle);
            field.toggleAttribute('data-property-match',match);
            if(match)count++;
        }
        setMatches(count);
    },[query,children]);
    return <PropertyQuery.Provider value={query}><div className="mb-3 space-y-1">
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('f10.findProperty','Find a property by its label')} aria-label={t('f10.findProperty','Find a property by its label')} className="w-full p-2 rounded bg-[var(--bg-primary)] border border-[var(--border-default)]" />
        {query && <div className="text-sm" role="status">{t('f10.propertyMatches','{{count}} matching fields. Groups are expanded while you search.',{count:matches})}<button type="button" className="underline ml-2" disabled={!matches} onClick={()=>root.current?.querySelector('[data-property-match]')?.scrollIntoView({block:'center'})}>{t('f10.firstMatch','Go to first match')}</button></div>}
    </div><div ref={root} className="vn-inspector">{children}</div></PropertyQuery.Provider>;
}
