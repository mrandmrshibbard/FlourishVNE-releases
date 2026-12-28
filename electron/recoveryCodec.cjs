function encodeRecovery(value) {
    const encode = v => {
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

module.exports={encodeRecovery};
