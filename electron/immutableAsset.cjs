const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const hash=data=>createHash('sha256').update(data).digest('hex');
const segment=value=>String(value||'bin').replace(/[^a-zA-Z0-9_-]/g,'_');
function writeImmutableAsset(directory,{type,ext,data},writeAtomic){
 const bytes=Buffer.from(data),digest=hash(bytes),rel=path.posix.join('assets',segment(type),`${digest}.${segment(ext)}`);
 const destination=path.join(directory,rel);
 if(fs.existsSync(destination)){
  if(hash(fs.readFileSync(destination))!==digest)throw Error('The stored asset revision is damaged. The incoming bytes and original project have not been replaced.');
 }else writeAtomic(destination,bytes);
 return rel;
}
const isImmutableAsset=rel=>/^assets\/[a-zA-Z0-9_-]+\/[a-f0-9]{64}\.[a-zA-Z0-9_-]+$/.test(String(rel).replaceAll('\\','/'));
module.exports={writeImmutableAsset,isImmutableAsset};
