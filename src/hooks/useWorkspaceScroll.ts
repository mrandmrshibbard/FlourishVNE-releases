import { useLayoutEffect, useRef } from 'react';
import { recallValue, rememberValue } from './useRememberedState';

export function useWorkspaceScroll(projectId: string, location: string) {
    const ref = useRef<HTMLElement>(null);
    useLayoutEffect(() => {
        const root = ref.current;
        if (!root) return;
        const key = 'scroll.' + location;
        const positions = recallValue<Record<string,[number,number]>>(projectId,key) ?? {};
        const address = (element: HTMLElement) => {
            const parts: number[] = [];
            for(let e: HTMLElement | null = element; e && e !== root; e=e.parentElement) parts.unshift(Array.prototype.indexOf.call(e.parentElement?.children ?? [],e));
            return parts.join('.');
        };
        const restore = () => {
            for(const element of [root,...Array.from(root.querySelectorAll<HTMLElement>('*'))]) {
                const saved=positions[address(element)];
                if(saved) {element.scrollLeft=saved[0];element.scrollTop=saved[1];}
            }
        };
        const save = (event: Event) => {const element=event.target;if(element instanceof HTMLElement && root.contains(element)){positions[address(element)]=[element.scrollLeft,element.scrollTop];rememberValue(projectId,key,positions);}};
        restore();
        const observer = new MutationObserver(restore); observer.observe(root,{childList:true,subtree:true});
        const stop = () => observer.disconnect();
        root.addEventListener('wheel',stop,{passive:true});root.addEventListener('pointerdown',stop);root.addEventListener('keydown',stop);root.addEventListener('scroll',save,true);
        return ()=>{observer.disconnect();root.removeEventListener('wheel',stop);root.removeEventListener('pointerdown',stop);root.removeEventListener('keydown',stop);root.removeEventListener('scroll',save,true);};
    },[projectId,location]);
    return ref;
}
