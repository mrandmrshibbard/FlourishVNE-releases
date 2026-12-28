import { rectPoints, type Point } from './movementModel';

export interface ArrivalShape { shape: 'rect' | 'circle' | 'poly'; width: number; height: number; points?: number[] }
const cross = (a: Point, b: Point, c: Point) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const edges = (p: Point[]) => p.map((a,i) => [a,p[(i+1)%p.length]] as const);
function distance(p: Point, a: Point, b: Point) {
    const dx=b.x-a.x,dy=b.y-a.y, t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
function contains(p: Point, polygon: Point[], tolerance=1e-7) {
    if(edges(polygon).some(([a,b])=>distance(p,a,b)<=tolerance))return true;
    let inside=false;
    for(const [a,b] of edges(polygon))if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    return inside;
}
function segments(a:Point,b:Point,c:Point,d:Point,tolerance:number) {
    if(Math.min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b))<=tolerance+1e-7)return true;
    return cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0;
}
export function convexHull(points:Point[]):Point[] {
    const sorted=[...points].sort((a,b)=>a.x-b.x||a.y-b.y), unique=sorted.filter((p,i)=>!i||p.x!==sorted[i-1].x||p.y!==sorted[i-1].y);
    if(unique.length<3)return unique;
    const half=(ps:Point[])=>{const out:Point[]=[];for(const p of ps){while(out.length>1&&cross(out.at(-2)!,out.at(-1)!,p)<=0)out.pop();out.push(p);}return out.slice(0,-1);};
    return [...half(unique),...half([...unique].reverse())];
}
export function shapePolygon(shape:ArrivalShape):Point[] {
    const points=shape.points;
    return shape.shape==='poly'&&points&&points.length>=6&&points.length%2===0&&points.every(Number.isFinite)
        ? Array.from({length:points.length/2},(_,i)=>({x:points[i*2]*shape.width/100,y:points[i*2+1]*shape.height/100}))
        : rectPoints({x:0,y:0,width:shape.width,height:shape.height});
}
export function intersectsShape(points:Point[],shape:ArrivalShape,tolerance=0):boolean {
    if(!points.length||shape.width<=0||shape.height<=0||!points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return false;
    if(shape.shape==='circle') {
        const rx=shape.width/2+tolerance,ry=shape.height/2+tolerance;
        const normalized=points.map(p=>({x:(p.x-shape.width/2)/rx,y:(p.y-shape.height/2)/ry}));
        return normalized.some(p=>Math.hypot(p.x,p.y)<=1+1e-7)||edges(normalized).some(([a,b])=>distance({x:0,y:0},a,b)<=1+1e-7)
            || normalized.length>2&&contains({x:0,y:0},normalized);
    }
    const polygon=shapePolygon(shape);
    return points.some(p=>contains(p,polygon,tolerance))||points.length>2&&polygon.some(p=>contains(p,points,tolerance))
        || edges(points).some(([a,b])=>edges(polygon).some(([c,d])=>segments(a,b,c,d,tolerance)));
}
export function detectionPoints(footprint:Point[],mode:'center'|'footprint'):Point[] {
    return mode==='center' ? [{x:footprint.reduce((n,p)=>n+p.x,0)/footprint.length,y:footprint.reduce((n,p)=>n+p.y,0)/footprint.length}] : footprint;
}
export function sweptEntry(from:Point[],to:Point[],shape:ArrivalShape) { return intersectsShape(convexHull([...from,...to]),shape); }
