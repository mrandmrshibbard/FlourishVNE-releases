const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const hash = text => createHash('sha256').update(text).digest('hex');
function createDraftRecoveryStore(directory) {
  const root = path.resolve(directory);
  let queue = Promise.resolve();
  const serial = work => { const job = queue.then(work); queue = job.catch(()=>{}); return job; };
  const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(id);
  const file = name => {
    const target = path.resolve(root,name);
    if (path.dirname(target) !== root) throw Error('Invalid recovery location.');
    return target;
  };
  const list = async () => {
    await fs.mkdir(root,{recursive:true});
    const records = new Map(), errors = [], validFiles = new Set();
    for(const name of await fs.readdir(root)) {
      if(!name.endsWith('.json'))continue;
      try {
        const value = JSON.parse(await fs.readFile(file(name),'utf8'));
        if(value.format!==1 || !validId(value.id) || !Number.isSafeInteger(value.revision) || value.revision<1 || name!==`${value.id}.${value.revision}.json` || typeof value.discarded!=='boolean' || typeof value.data!=='string' || hash(value.data)!==value.sha256) throw Error('Checksum or format mismatch');
        validFiles.add(name);
        if(!records.has(value.id)||records.get(value.id).revision<value.revision)records.set(value.id,value);
      } catch(error) { errors.push({file:name,message:String(error)}); }
    }
    return {records:[...records.values()].filter(v=>!v.discarded),errors,latest:records,validFiles};
  };
  return {
    list: () => serial(async()=>{const {records,errors}=await list();return {records,errors};}),
    put: record => serial(async()=>{
      if(!validId(record.id)||!Number.isSafeInteger(record.revision)||record.revision<1||typeof record.data!=='string')throw Error('Invalid recovery record.');
      const before=await list(),previous=before.latest.get(record.id);
      if(previous&&previous.revision>=record.revision) {
        if(previous.revision===record.revision&&previous.data===record.data&&!!previous.discarded===!!record.discarded)return previous;
        throw Error('A newer recovery revision already exists.');
      }
      const value={format:1,id:record.id,revision:record.revision,data:record.data,discarded:!!record.discarded,savedAt:Date.now(),sha256:hash(record.data)};
      const destination=file(`${record.id}.${record.revision}.json`);
      const temp=file(`${record.id}.${randomUUID()}.tmp`);
      try {
        const handle=await fs.open(temp,'wx');
        try { await handle.writeFile(JSON.stringify(value));await handle.sync(); } finally { await handle.close(); }
        await fs.link(temp,destination);await fs.unlink(temp);
        const keep=new Set([path.basename(destination),...(!record.discarded&&previous?[`${record.id}.${previous.revision}.json`]:[])]);
        for(const name of await fs.readdir(root)) {
          if(before.validFiles.has(name)&&name.startsWith(record.id+'.')&&/^.+\.\d+\.json$/.test(name)&&!keep.has(name))await fs.unlink(file(name)).catch(()=>{});
        }
      } catch(error) { await fs.unlink(temp).catch(()=>{});throw error; }
      return value;
    }),
  };
}
module.exports={createDraftRecoveryStore};
