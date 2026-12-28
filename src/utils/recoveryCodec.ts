export function encodeRecovery(value: unknown): string {
    const encode = (v: any): any => {
        if (v === undefined) return ['undefined'];
        if (v === null) return ['null'];
        if (Array.isArray(v)) return ['array',v.map(encode)];
        if (typeof v === 'object') return ['object',Object.entries(v).map(([k,x])=>[k,encode(x)])];
        if (typeof v === 'number') return ['number',Object.is(v,-0)?'-0':String(v)];
        if (typeof v === 'string' || typeof v === 'boolean') return [typeof v,v];
        throw new Error('This draft contains an unsupported recovery value.');
    };
    return JSON.stringify(encode(value));
}
export function decodeRecovery(text: string): any {
    const decode = (v: any,depth=0): any => {
        if (depth > 200 || !Array.isArray(v)) throw new Error('Invalid recovery data.');
        switch (v[0]) {
            case 'undefined': if(v.length===1)return undefined;break;
            case 'null': if(v.length===1)return null;break;
            case 'string': if(v.length===2&&typeof v[1]==='string')return v[1];break;
            case 'boolean': if(v.length===2&&typeof v[1]==='boolean')return v[1];break;
            case 'number': if(v.length===2&&typeof v[1]==='string'&&/^(?:-?(?:\d+(?:\.\d+)?(?:e[+-]?\d+)?|Infinity)|NaN)$/i.test(v[1]))return Number(v[1]);break;
            case 'array': if(v.length===2&&Array.isArray(v[1]))return v[1].map(x=>decode(x,depth+1));break;
            case 'object': {
                if(v.length!==2||!Array.isArray(v[1]))break;
                const result:Record<string,unknown>={};
                for(const entry of v[1]) {
                    if(!Array.isArray(entry)||entry.length!==2||typeof entry[0]!=='string'||Object.hasOwn(result,entry[0]))throw new Error('Invalid recovery object.');
                    Object.defineProperty(result,entry[0],{value:decode(entry[1],depth+1),enumerable:true,writable:true,configurable:true});
                }
                return result;
            }
        }
        throw new Error('Unsupported or damaged recovery data.');
    };
    return decode(JSON.parse(text));
}
