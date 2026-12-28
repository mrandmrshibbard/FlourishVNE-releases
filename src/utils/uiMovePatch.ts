export function uiMovePatch(current:{width:number;height:number},next:{x:number;y:number;width:number;height:number},keys:{x:string;y:string;width:string;height:string},widthScale=1,heightScale=1):Record<string,number> {
    const patch:Record<string,number>={[keys.x]:next.x,[keys.y]:next.y};
    if(Math.abs(next.width-current.width)>0.0001)patch[keys.width]=next.width*widthScale;
    if(Math.abs(next.height-current.height)>0.0001)patch[keys.height]=next.height*heightScale;
    return patch;
}
