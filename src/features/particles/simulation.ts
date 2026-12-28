import type {VNParticleConfig} from '../scene/types';
import {PARTICLE_LIMITS} from './model';
export interface CosmeticParticle {x:number;y:number;vx:number;vy:number;size:number;color:string;life:number;maxLife:number;rotation:number;rotationSpeed:number;opacity:number;
    back?:boolean;
    seed?:number;
    send?:{phase:'fly'|'skim';t:number;sx:number;sy:number;angle:number;bend:number;dir:number}}
export function particlePulse(p:Pick<CosmeticParticle,'seed'|'life'|'maxLife'>,config:Pick<VNParticleConfig,'pulse'>){
    if(!config.pulse)return 1;
    const seed=p.seed??.5,period=2.4+seed*1.8,age=Math.max(0,p.maxLife-p.life),c=((age+seed*period*.73)/period)%1,on=.42;
    if(c>=on)return 0;const s=Math.sin(Math.PI*c/on);return s*s;
}
export interface ParticleEllipse {cx:number;cy:number;rx:number;ry:number}
export interface ParticleWorld {target?:ParticleEllipse|null;obstacles?:ParticleEllipse[]}
export class ParticleBudget {
    counts=new Map<object,number>();
    register(owner:object){if(this.counts.has(owner))return true;if(this.counts.size>=PARTICLE_LIMITS.emitters)return false;this.counts.set(owner,0);return true;}
    total(){return [...this.counts.values()].reduce((n,count)=>n+count,0);}
    release(owner:object){this.counts.delete(owner);}
}
export class ParticleEmitter {
    particles:CosmeticParticle[]=[];fraction=0;fade=1;
    sent=0;arrived=0;burstDone=false;
    lastTarget:ParticleEllipse|null=null;
    resend=0;
    restoreSend(progress:{sent:number;arrived:number}|undefined,config:VNParticleConfig){
        if(!progress||!config.sendTo)return;
        this.sent=Math.max(0,Math.floor(progress.sent));this.arrived=Math.min(this.sent,Math.max(0,Math.floor(progress.arrived)));
        if(config.sendCount)this.burstDone=this.sent>0;
        this.resend=this.sent-this.arrived;
    }
    constructor(readonly budget:ParticleBudget,readonly random:()=>number=Math.random){}
    emit(count:number,config:VNParticleConfig,width:number,height:number,resend=false){
        if(!this.budget.register(this))return;
        const limit=Math.min(PARTICLE_LIMITS.burst,Math.max(0,Math.floor(count)),PARTICLE_LIMITS.perEmitter-this.particles.length,PARTICLE_LIMITS.total-this.budget.total());
        const between=(a:number,b:number)=>a+this.random()*(b-a);
        for(let i=0;i<limit;i++){
            const rad=between(config.directionMin,config.directionMax)*Math.PI/180,speed=between(config.speedMin,config.speedMax);
            this.particles.push({x:between(config.emitterX-config.emitterWidth/2,config.emitterX+config.emitterWidth/2)*width/100,y:between(config.emitterY-config.emitterHeight/2,config.emitterY+config.emitterHeight/2)*height/100,
                vx:Math.cos(rad)*speed,vy:-Math.sin(rad)*speed,size:between(config.sizeMin,config.sizeMax),color:config.colors[Math.floor(this.random()*config.colors.length)],life:config.lifetime,maxLife:config.lifetime,rotation:config.upright?0:between(0,360),rotationSpeed:config.rotationSpeed*(this.random()>.5?1:-1),opacity:config.opacity,...(config.weave?{back:this.random()>=Math.max(0,Math.min(1,config.weaveFront??.5))}:{}),
                ...(config.sendTo?{send:{phase:'fly' as const,t:0,sx:0,sy:0,angle:0,bend:(this.random()-.5)*2,dir:this.random()>.5?1:-1}}:{}),
                ...(config.pulse||config.lightCharacters?{seed:this.random()}:{})});
            const last=this.particles[this.particles.length-1];if(last?.send){last.send.sx=last.x;last.send.sy=last.y;if(!resend)this.sent++;}
        }
        this.budget.counts.set(this,this.particles.length);
    }
    step(seconds:number,config:VNParticleConfig,width:number,height:number,fading=false,fadeSeconds=1,world?:ParticleWorld):number{
        if(!this.budget.register(this))return 0;
        const dt=Math.max(0,Math.min(.1,seconds));let arrivedNow=0;
        if(fading)this.fade=Math.max(0,this.fade-dt/Math.max(.001,fadeSeconds));
        if(!fading&&this.resend>0&&config.sendTo){const n=this.resend;this.resend=0;this.emit(n,config,width,height,true);}
        if(fading){}
        else if(config.sendTo&&config.sendCount){if(!this.burstDone){this.burstDone=true;this.emit(config.sendCount,config,width,height);}}
        else if(!config.sendTo&&config.burstCount){if(!this.burstDone){this.burstDone=true;this.emit(config.burstCount,config,width,height);}}
        else{this.fraction+=config.emitRate*dt;const count=Math.floor(this.fraction);this.fraction-=count;this.emit(count,config,width,height);}
        if(world?.target)this.lastTarget=world.target;
        const target=world?.target??this.lastTarget,obstacles=config.aroundCharacters?world?.obstacles??[]:[];
        const flight=Math.max(.1,config.flightTime??1.2),skim=Math.max(0,config.skimTime??.6);
        this.particles=this.particles.filter(p=>{
            if(this.fade<=0)return false;
            p.rotation+=p.rotationSpeed*dt;
            if(p.send&&target){
                const s=p.send;
                if(s.phase==='fly'){
                    s.t=Math.min(1,s.t+dt/flight);const u=s.t*s.t*(3-2*s.t);
                    const a0=Math.atan2(s.sy-target.cy,s.sx-target.cx),ex=target.cx+Math.cos(a0)*target.rx,ey=target.cy+Math.sin(a0)*target.ry;
                    const mx=(s.sx+ex)/2,my=(s.sy+ey)/2,len=Math.hypot(ex-s.sx,ey-s.sy),nx=-(ey-s.sy)/(len||1),ny=(ex-s.sx)/(len||1),cx=mx+nx*s.bend*len*.35,cy=my+ny*s.bend*len*.35;
                    p.x=(1-u)*(1-u)*s.sx+2*(1-u)*u*cx+u*u*ex;p.y=(1-u)*(1-u)*s.sy+2*(1-u)*u*cy+u*u*ey;
                    if(s.t>=1){s.phase='skim';s.t=0;s.angle=a0;arrivedNow++;this.arrived++;}
                    return true;
                }
                s.t+=dt;s.angle+=s.dir*Math.PI*1.6*dt;
                p.x=target.cx+Math.cos(s.angle)*target.rx*1.04;p.y=target.cy+Math.sin(s.angle)*target.ry*1.04;
                p.opacity=config.opacity*Math.max(0,1-s.t/Math.max(.001,skim));
                return s.t<skim;
            }
            if(p.send){
                const s=p.send;
                p.vy+=config.gravity*dt;p.vx+=config.wind*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
                if(s.phase==='fly'){s.t=Math.min(1,s.t+dt/flight);if(s.t>=1){s.phase='skim';s.t=0;arrivedNow++;this.arrived++;}return true;}
                s.t+=dt;p.opacity=config.opacity*Math.max(0,1-s.t/Math.max(.001,skim));return s.t<skim;
            }
            p.life-=dt;if(p.life<=0)return false;
            p.vy+=config.gravity*dt;p.vx+=config.wind*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
            if(!p.back)for(const o of obstacles){
                const dx=(p.x-o.cx)/o.rx,dy=(p.y-o.cy)/o.ry,d=Math.hypot(dx,dy);
                if(d>=1||d===0)continue;
                p.x=o.cx+dx/d*o.rx;p.y=o.cy+dy/d*o.ry;
                let nx=dx/o.rx,ny=dy/o.ry;const nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl;
                const vn=p.vx*nx+p.vy*ny;
                if(vn<0){if(config.aroundCharacters==='bounce'){p.vx-=1.8*vn*nx;p.vy-=1.8*vn*ny;}else{p.vx-=vn*nx;p.vy-=vn*ny;}}
            }
            return true;
        });
        this.budget.counts.set(this,this.particles.length);
        return arrivedNow;
    }
    allArrived(){return this.burstDone&&this.sent>0&&this.arrived>=this.sent&&this.resend===0;}
    needsFrame(config:VNParticleConfig,fading=false){return this.particles.length>0||!fading&&((!config.sendTo&&config.burstCount?false:config.emitRate>0)||this.resend>0||!!(config.sendTo?config.sendCount:config.burstCount)&&!this.burstDone);}
    dispose(){this.particles=[];this.budget.release(this);}
}
