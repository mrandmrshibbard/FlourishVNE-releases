import React from 'react';
import type {VNProject} from '../../types/project';
import type {UIAsset} from '../../features/ui/types';
import {resolveFieldUrl} from '../../utils/assetStore';
import TrimmedVideo from './TrimmedVideo';

export default function SystemMedia({project,asset,alt='',style,className,controls=false}:{project:VNProject;asset:UIAsset|null|undefined;alt?:string;style?:React.CSSProperties;className?:string;controls?:boolean}){
 if(!asset)return null;
 const entry=(project.videos?.[asset.id]??project.images?.[asset.id]??project.backgrounds?.[asset.id]) as any;
 const video=asset.type==='video'||!!entry?.videoUrl;
 const url=resolveFieldUrl(project.id,video?entry?.videoUrl:entry?.imageUrl);
 if(!url)return null;
 return video?<TrimmedVideo src={url} trimStart={entry?.trimStart} trimEnd={entry?.trimEnd} autoPlay muted loop playsInline controls={controls} aria-label={alt||undefined} className={className} style={style}/>:<img src={url} alt={alt} draggable={false} className={className} style={style}/>;
}
