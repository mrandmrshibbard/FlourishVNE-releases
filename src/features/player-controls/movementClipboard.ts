import type { MovementControl, PlayerControls } from './types';
export function copyMovementControls(controls: PlayerControls | undefined, ids: Map<string,string>, source: {kind:'scene'|'screen';id:string}, destination: string, fresh:()=>string) {
    const controlIds=new Map<string,string>();
    const movements=(controls?.movements ?? []).flatMap(control => {
        const target=control.target;
        const id=source.kind==='screen' && target.kind==='element' && target.screenId===source.id ? target.elementId
            :source.kind==='scene' && target.kind==='command' && target.sceneId===source.id && !target.commonEventId ? target.commandId : undefined;
        const next=id && ids.get(id);if(!next)return [];
        const copy=structuredClone(control);copy.id=fresh();controlIds.set(control.id,copy.id);
        copy.target=target.kind==='element'?{...target,elementId:next,screenId:destination}:{...target,commandId:next,sceneId:destination} as MovementControl['target'];
        return [copy];
    });
    return {movements,controlIds};
}
