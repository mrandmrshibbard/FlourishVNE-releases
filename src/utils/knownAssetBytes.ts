import {refToRelPath} from './assetStore';
export function knownAssetBytes(url:string|null|undefined,projectId?:string,sizes:Record<string,number>={}):number|undefined {
 if(!url)return undefined;
 if(url.startsWith('data:')){
  const comma=url.indexOf(',');if(comma<0)return undefined;const payload=url.slice(comma+1);
  if(url.slice(0,comma).includes(';base64')){
   const clean=payload.replace(/\s/g,'');if(!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)||clean.length%4)return undefined;
   return clean.length*3/4-(clean.endsWith('==')?2:clean.endsWith('=')?1:0);
  }
  try{return new TextEncoder().encode(decodeURIComponent(payload)).length;}catch{return undefined;}
 }
 const store=/^flourish-asset:\/\/([^/]+)\//.exec(url);
 if(store){try{if(decodeURIComponent(store[1])!==projectId)return undefined;}catch{return undefined;}}
 const rel=refToRelPath(url),value=rel?sizes[rel]:undefined;return typeof value==='number'&&Number.isFinite(value)&&value>=0?value:undefined;
}
