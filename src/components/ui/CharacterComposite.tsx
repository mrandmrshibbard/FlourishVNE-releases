import React from 'react';
import type { VNCharacter } from '../../features/character/types';
import { assetArtForPose, characterBaseArtForPose, resolvePoseId } from '../../features/character/poseArt';
import { firstPieceId } from '../../features/character/baseLayer';
import { layerBoxStyle, layerOrderForPose, poseHiddenLayerIds, resolveLayerBox, normalizeLayerBox } from '../../features/character/layout';
import { clipGroupsForStack } from '../../features/character/clipping';
import { resolveVideoTrim } from '../../utils/videoTrim';
import TrimmedVideo from './TrimmedVideo';
import ClipMask from './ClipMask';

export default function CharacterComposite({character, poseId, selection, resolveUrl = url=>url, bottom = false}: {
    character: VNCharacter; poseId?: string; selection: (layerId:string)=>string | null | undefined;
    resolveUrl?: (url:string)=>string; bottom?: boolean;
}) {
    const pose = resolvePoseId(character,poseId), hidden = poseHiddenLayerIds(character,pose);
    const pieces = [{id:'base',art:characterBaseArtForPose(character,pose),box:null},
        ...layerOrderForPose(character,pose).filter(l=>!hidden.has(l.id)).map(layer=>{
            const picked=selection(layer.id), id=picked===undefined && layer.isBase ? firstPieceId(layer) : picked, asset=id ? layer.assets[id] : null;
            return {id:layer.id,art:asset ? assetArtForPose(asset,pose) : null,box:asset ? normalizeLayerBox(resolveLayerBox(layer,asset,pose)) : null};
        })];
    const clips = clipGroupsForStack(character, pieces.map(p=>({layerId:p.id==='base' ? null : p.id, url:p.art?.imageUrl && !p.art.videoUrl ? resolveUrl(p.art.imageUrl) : '', box:p.box})));
    return <>{pieces.map(({id,art,box},i)=>{
        if(!art)return null;
        const style={zIndex:i,...(bottom ? {objectPosition:'bottom'} : {}),...layerBoxStyle(box)},trim=resolveVideoTrim({},art);
        const piece = art.videoUrl ? <TrimmedVideo key={id} src={resolveUrl(art.videoUrl)} autoPlay muted loop={!!art.loop} trimStart={trim.start} trimEnd={trim.end} playsInline className="absolute inset-0 w-full h-full object-contain pointer-events-none" style={style}/>
            : art.imageUrl ? <img key={id} src={resolveUrl(art.imageUrl)} alt="" className="absolute inset-0 w-full h-full object-contain pointer-events-none" style={style}/> : null;
        return clips?.[i] ? <ClipMask key={id} groups={clips[i]} zIndex={i} maskPosition={bottom ? 'center bottom' : 'center'}>{piece}</ClipMask> : piece;
    })}</>;
}
