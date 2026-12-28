import {PARTICLE_LIMITS} from './model';
export type ParticleImageStatus='loading'|'ready'|'missing'|'unsupported'|'limit';
export interface ParticleImage {status:ParticleImageStatus;width:number;height:number;source?:CanvasImageSource;tints:Map<string,HTMLCanvasElement>;bytes:number;refs:number;controller:AbortController;dispose?:()=>void;
    frames?:CanvasImageSource[];frameEnds?:number[];duration?:number}
const checkedDimensions=new WeakMap<Blob,{width:number;height:number;animated?:boolean}>();
export const MAX_PARTICLE_FRAMES=240;

export function particleImageDimensions(bytes:Uint8Array,format:'png'|'jpeg'|'webp'|'gif'):{width:number;height:number}|undefined {
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if(format==='png'&&bytes.length>=24)return {width:view.getUint32(16),height:view.getUint32(20)};
    if(format==='gif')return bytes.length>=10?{width:view.getUint16(6,true),height:view.getUint16(8,true)}:undefined;
    if(format==='jpeg'){
        let pos=2;
        while(pos+3<bytes.length){if(bytes[pos++]!==255)return;while(bytes[pos]===255)pos++;const marker=bytes[pos++];
            if(marker===0xd9||marker===0xda)return;if(marker===0x01||marker>=0xd0&&marker<=0xd8)continue;
            if(pos+2>bytes.length)return;const length=view.getUint16(pos);if(length<2||pos+length>bytes.length)return;
            if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=7)return {width:view.getUint16(pos+5),height:view.getUint16(pos+3)};pos+=length;
        }
    }
    if(format==='webp')for(let pos=12;pos+8<=bytes.length;){
        const kind=String.fromCharCode(...bytes.slice(pos,pos+4)),length=view.getUint32(pos+4,true),data=pos+8;if(data+length>bytes.length)return;
        if(kind==='VP8X'&&length>=10){const u24=(at:number)=>bytes[at]+bytes[at+1]*256+bytes[at+2]*65536;return {width:u24(data+4)+1,height:u24(data+7)+1};}
        if(kind==='VP8L'&&length>=5&&bytes[data]===0x2f){const bits=view.getUint32(data+1,true);return {width:(bits&0x3fff)+1,height:((bits>>>14)&0x3fff)+1};}
        if(kind==='VP8 '&&length>=10&&bytes[data+3]===0x9d&&bytes[data+4]===1&&bytes[data+5]===0x2a)return {width:view.getUint16(data+6,true)&0x3fff,height:view.getUint16(data+8,true)&0x3fff};
        pos=data+length+(length%2);
    }
}

export function staticParticleFormat(bytes:Uint8Array):'png'|'jpeg'|'webp'|undefined {
    const text=(start:number,length:number)=>String.fromCharCode(...bytes.slice(start,start+length));
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if(bytes.length>24&&text(1,3)==='PNG'){
        for(let pos=8;pos+12<=bytes.length;){const length=view.getUint32(pos),kind=text(pos+4,4);if(kind==='acTL')return;if(kind==='IEND')return 'png';if(length>bytes.length-pos-12)return;pos+=12+length;}
        return;
    }
    if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'jpeg';
    if(bytes.length>20&&text(0,4)==='RIFF'&&text(8,4)==='WEBP'){
        for(let pos=12;pos+8<=bytes.length;){const kind=text(pos,4),length=view.getUint32(pos+4,true);if(kind==='ANIM'||kind==='ANMF'||kind==='VP8X'&&(bytes[pos+8]&2))return;if(length>bytes.length-pos-8)return;pos+=8+length+(length%2);}
        return 'webp';
    }
}
function gifFrames(bytes:Uint8Array):number|undefined {
    if(bytes.length<13)return;
    let pos=13,frames=0;
    if(bytes[10]&0x80)pos+=3*(2<<(bytes[10]&7));
    const skipBlocks=()=>{while(pos<bytes.length){const size=bytes[pos++];if(!size)return true;pos+=size;}return false;};
    while(pos<bytes.length){
        const kind=bytes[pos++];
        if(kind===0x3b)return frames;
        if(kind===0x21){pos++;if(!skipBlocks())return;continue;}
        if(kind!==0x2c||pos+9>bytes.length)return;
        const flags=bytes[pos+8];pos+=9;if(flags&0x80)pos+=3*(2<<(flags&7));
        pos++;if(!skipBlocks())return;
        if(++frames>=2)return frames;
    }
    return frames||undefined;
}
export function particleImageFormat(bytes:Uint8Array):{format:'png'|'jpeg'|'webp'|'gif';animated:boolean}|undefined {
    const text=(start:number,length:number)=>String.fromCharCode(...bytes.slice(start,start+length));
    const still=staticParticleFormat(bytes);
    if(still)return {format:still,animated:false};
    if(bytes.length>24&&text(1,3)==='PNG'){
        const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
        for(let pos=8;pos+12<=bytes.length;){const length=view.getUint32(pos),kind=text(pos+4,4);if(kind==='acTL')return {format:'png',animated:true};if(length>bytes.length-pos-12)return;pos+=12+length;}
        return;
    }
    if(bytes.length>20&&text(0,4)==='RIFF'&&text(8,4)==='WEBP')return {format:'webp',animated:true};
    if(text(0,6)==='GIF87a'||text(0,6)==='GIF89a'){const frames=gifFrames(bytes);return frames?{format:'gif',animated:frames>1}:undefined;}
}
async function decodeFrames(blob:Blob,width:number,height:number,budget:number,signal:AbortSignal):Promise<{frames:ImageBitmap[];frameEnds:number[];duration:number}|undefined>{
    const Decoder=(globalThis as any).ImageDecoder;
    if(typeof Decoder!=='function'||!(await Decoder.isTypeSupported?.(blob.type).catch(()=>false)??true))return;
    const decoder=new Decoder({data:await blob.arrayBuffer(),type:blob.type});
    const frames:ImageBitmap[]=[],frameEnds:number[]=[];
    try{
        await decoder.tracks.ready;
        const count=Math.max(1,Math.min(MAX_PARTICLE_FRAMES,decoder.tracks.selectedTrack?.frameCount??1));
        if(width*height*4*count>budget)throw Error('limit');
        let at=0;
        for(let i=0;i<count;i++){
            if(signal.aborted)break;
            const {image}=await decoder.decode({frameIndex:i});
            try{frames.push(await createImageBitmap(image));at+=Math.max(20,(image.duration??100000)/1000);frameEnds.push(at);}finally{image.close?.();}
        }
        return {frames,frameEnds,duration:at};
    }catch(error){frames.forEach(f=>f.close());throw error;}
    finally{decoder.close?.();}
}
export async function checkParticleImage(url:string,signal?:AbortSignal){
    if(!url||/^(?:https?:)?\/\//i.test(url))throw Error('missing');
    const response=await fetch(url,{signal});if(!response.ok)throw Error('missing');
    const blob=await response.blob();if(blob.size>32*1024*1024)throw Error('limit');
    const bytes=new Uint8Array(await blob.arrayBuffer()),kind=particleImageFormat(bytes);if(!kind)throw Error('unsupported');
    const dimensions=particleImageDimensions(bytes,kind.format);if(!dimensions||!dimensions.width||!dimensions.height)throw Error('unsupported');
    if(Math.max(dimensions.width,dimensions.height)>PARTICLE_LIMITS.imageSide||dimensions.width*dimensions.height*4>PARTICLE_LIMITS.imageBytes)throw Error('limit');
    const checked=new Blob([blob],{type:'image/'+kind.format});checkedDimensions.set(checked,{...dimensions,animated:kind.animated});return checked;
}
export function frameIndexAt(image:Pick<ParticleImage,'frames'|'frameEnds'|'duration'>,timeMs?:number):number {
    if(!image.frames||image.frames.length<2||!image.frameEnds||!image.duration||timeMs===undefined||!Number.isFinite(timeMs))return 0;
    const t=((timeMs%image.duration)+image.duration)%image.duration,i=image.frameEnds.findIndex(end=>t<end);
    return i<0?image.frames.length-1:i;
}
export class ParticleImageCache {
    readonly entries=new Map<string,ParticleImage>(); private listeners=new Set<()=>void>(); private bytes=0;
    subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
    private changed(){this.listeners.forEach(listener=>listener());}
    acquire(url:string):()=>void {
        let entry=this.entries.get(url);
        if(entry){entry.refs++;return()=>this.release(url);}
        entry={status:'loading',width:0,height:0,tints:new Map(),bytes:0,refs:1,controller:new AbortController()};
        this.entries.set(url,entry);
        if(this.entries.size>PARTICLE_LIMITS.images){entry.status='limit';this.changed();return()=>this.release(url);}
        const current=entry;
        void checkParticleImage(url,entry.controller.signal).then(async blob=>{
            if(current.controller.signal.aborted)return;
            const dimensions=checkedDimensions.get(blob)!,reserved=dimensions.width*dimensions.height*4;
            if(this.bytes+reserved>PARTICLE_LIMITS.imageBytes)throw Error('limit');
            current.bytes=reserved;this.bytes+=reserved;
            if(dimensions.animated){
                const anim=await decodeFrames(blob,dimensions.width,dimensions.height,PARTICLE_LIMITS.imageBytes-(this.bytes-reserved),current.controller.signal);
                if(anim){
                    if(current.controller.signal.aborted||!anim.frames.length){anim.frames.forEach(f=>f.close());return;}
                    const first=anim.frames[0],bytes=first.width*first.height*4*anim.frames.length;
                    Object.assign(current,{status:'ready',width:first.width,height:first.height,source:first,frames:anim.frames,frameEnds:anim.frameEnds,duration:anim.duration,bytes,dispose:()=>anim.frames.forEach(f=>f.close())});
                    this.bytes+=bytes-reserved;this.changed();return;
                }
            }
            const bitmap=await createImageBitmap(blob);
            if(current.controller.signal.aborted){bitmap.close();return;}
            const bytes=bitmap.width*bitmap.height*4;
            if(bitmap.width>PARTICLE_LIMITS.imageSide||bitmap.height>PARTICLE_LIMITS.imageSide||this.bytes-reserved+bytes>PARTICLE_LIMITS.imageBytes){bitmap.close();throw Error('limit');}
            Object.assign(current,{status:'ready',width:bitmap.width,height:bitmap.height,source:bitmap,bytes,dispose:()=>bitmap.close()});this.bytes+=bytes-reserved;this.changed();
        }).catch(error=>{if(!current.controller.signal.aborted){this.bytes-=current.bytes;current.bytes=0;current.status=['unsupported','limit'].includes(error.message)?error.message:'missing';this.changed();}});
        return()=>this.release(url);
    }
    private release(url:string){const entry=this.entries.get(url);if(!entry||--entry.refs>0)return;entry.controller.abort();entry.dispose?.();this.bytes-=entry.bytes;entry.tints.clear();this.entries.delete(url);}
    get(url:string,color?:string,timeMs?:number):{source:CanvasImageSource;width:number;height:number}|undefined {
        const entry=this.entries.get(url);if(!entry?.source||entry.status!=='ready')return;
        const index=frameIndexAt(entry,timeMs),source=entry.frames?.[index]??entry.source;
        if(!color)return {source,width:entry.width,height:entry.height};
        const key=entry.frames?color+'#'+index:color;
        let canvas=entry.tints.get(key);
        if(!canvas){
            const bytes=entry.width*entry.height*4;
            if(entry.tints.size>=8*(entry.frames?.length??1)||this.bytes+bytes>PARTICLE_LIMITS.imageBytes)return;
            canvas=document.createElement('canvas');canvas.width=entry.width;canvas.height=entry.height;
            const ctx=canvas.getContext('2d');if(!ctx)return;
            ctx.drawImage(source,0,0);ctx.globalCompositeOperation='source-in';ctx.fillStyle=color;ctx.fillRect(0,0,canvas.width,canvas.height);
            entry.tints.set(key,canvas);entry.bytes+=bytes;this.bytes+=bytes;
        }
        return {source:canvas,width:entry.width,height:entry.height};
    }
    dispose(){for(const [url,entry]of this.entries){entry.refs=1;this.release(url);}this.listeners.clear();}
    memoryBytes(){return this.bytes;}
}
