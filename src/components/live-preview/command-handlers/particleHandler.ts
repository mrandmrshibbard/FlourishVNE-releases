import {SpawnParticlesCommand,StopParticlesCommand} from '../../../features/scene/types';
import {CommandContext,CommandResult} from './types';
import {modernParticles,particleCommandConfig,particleOwnerKey,particleSlot,PARTICLE_LIMITS} from '../../../features/particles/model';

export function handleSpawnParticles(command:SpawnParticlesCommand,context:CommandContext):CommandResult {
    const owner=context.movementOwner??{kind:'scene' as const,id:context.playerState.currentSceneId};
    if(command.particleEffectId&&!context.project.particleEffects?.[command.particleEffectId]){
        console.warn('[Flourish particles] Missing linked effect');return {advance:true};
    }
    const resolved=particleCommandConfig(context.project,command),modern=modernParticles(resolved);
    const tag=command.particleTag||`particles_${command.id}`,key=modern?particleSlot(owner,tag):tag;
    const current=context.playerState.stageState.particleEffects??{};
    if(modern&&!current[key]&&Object.values(current).filter(e=>modernParticles(e.config)).length>=PARTICLE_LIMITS.emitters){console.warn('[Flourish particles] Emitter limit reached');return {advance:true};}
    const duration=modern?Math.max(0,Math.min(86400,Number.isFinite(command.duration)?command.duration:0)):command.duration||0;
    const burst=modern&&!resolved.sendTo&&Number.isFinite(resolved.burstCount)&&resolved.burstCount!>0;
    const remainingMs=burst?Math.round((resolved.lifetime+.5)*1000):duration>0?duration*1000:undefined;
    const particleEntry={instanceId:crypto.randomUUID(),tag,config:modern?{...resolved,layer:command.layer??resolved.layer}:command.particleEffectId?resolved:command.config,startTime:Date.now(),duration,
        ...(modern&&command.arriveActions?.length?{arrive:command.arrive==='each'?'each':'all',arriveActions:command.arriveActions}:{}),
        ...(modern?{owner}:{}),...(remainingMs!==undefined?{remainingMs}:{}),
        ...((command.emitRateVariableId||command.windVariableId||command.gravityVariableId||command.opacityVariableId)?{varBindings:{emitRate:command.emitRateVariableId??null,wind:command.windVariableId??null,gravity:command.gravityVariableId??null,opacity:command.opacityVariableId??null}}:{}),
    };
    if(!modern&&duration>0&&false){
        const timeout=window.setTimeout(()=>context.setPlayerState(p=>{
            if(!p||p.stageState.particleEffects?.[key]?.instanceId!==particleEntry.instanceId)return p;
            const {[key]:_,...remaining}=p.stageState.particleEffects;return {...p,stageState:{...p.stageState,particleEffects:remaining}};
        }),duration*1000);context.activeEffectTimeoutsRef.current.push(timeout);
    }
    return {advance:true,stagePatch:prev=>({particleEffects:{...prev.particleEffects,[key]:particleEntry}})};
}

export function handleStopParticles(command:StopParticlesCommand,context:CommandContext):CommandResult {
    const owner=context.movementOwner??{kind:'scene' as const,id:context.playerState.currentSceneId},effects={...context.playerState.stageState.particleEffects};
    const chosen=Object.keys(effects).filter(key=>{
        const effect=effects[key];return (!command.particleTag||effect.tag===command.particleTag||key===command.particleTag)
            &&(!modernParticles(effect.config)||effect.owner&&particleOwnerKey(effect.owner)===particleOwnerKey(owner));
    });
    const legacy:Record<string,string|undefined>={};
    for(const key of chosen){const effect=effects[key];if(command.fadeDuration>0){
        const modern=modernParticles(effect.config),duration=modern?Math.min(60,command.fadeDuration):command.fadeDuration;
        effects[key]={...effect,fadingOut:true,fadeOutDuration:duration,fadeOutStartedAt:Date.now(),...((modern||true)?{fadeRemainingMs:duration*1000}:{})};
        if(!modern)legacy[key]=effect.instanceId;
    }else delete effects[key];}
    if(command.fadeDuration>0&&false&&Object.keys(legacy).length){
        const timeout=window.setTimeout(()=>context.setPlayerState(p=>{if(!p)return p;const next={...p.stageState.particleEffects};for(const [key,instance]of Object.entries(legacy))if(next[key]?.instanceId===instance)delete next[key];return {...p,stageState:{...p.stageState,particleEffects:next}};}),command.fadeDuration*1000);
        context.activeEffectTimeoutsRef.current.push(timeout);
    }
    return {advance:true,stagePatch:()=>({particleEffects:effects})};
}
