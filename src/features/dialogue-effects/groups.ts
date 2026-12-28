import { textEffectStackIssue, textClusters, textWords, MAX_TEXT_EFFECT_ROWS, type TextEffectStack } from './model';

export interface TextEffectGroup { id: string; mode: 'add' | 'replace'; stack: TextEffectStack; }
export interface TextEffectGroups { version: 1; groups: TextEffectGroup[]; }
export interface GroupRange { id: string; start: number; end: number; }
export const MAX_TEXT_EFFECT_GROUPS = 64;
export const characterEffectLabel = (character?: {name?:string;nameTextEffectGroups?:TextEffectGroups}) =>
    character?.nameTextEffectGroups === undefined ? character?.name ?? '' : groupTextView(character.name??'',character.nameTextEffectGroups).text;
export const groupTagMatcher = () => /\[(\/?)fx ([A-Za-z0-9_-]{1,80})\]/g;
const record = (v: any) => !!v && typeof v === 'object' && !Array.isArray(v);

export function textEffectGroupsIssue(value: unknown): string | undefined {
    if (value === undefined) return;
    const v = value as TextEffectGroups;
    if (!record(v) || v.version !== 1 || !Array.isArray(v.groups)) return 'format';
    const ids = new Set<string>();
    for (const g of v.groups) {
        if (!record(g) || typeof g.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(g.id) || ids.has(g.id)
            || !['add','replace'].includes(g.mode) || textEffectStackIssue(g.stack)) return 'group';
        ids.add(g.id);
    }
}

export function groupTextView(raw: string, groups?: TextEffectGroups) {
    const issue = textEffectGroupsIssue(groups);
    if (groups === undefined || issue) return { text: raw, ranges: [] as GroupRange[], markers: [] as {start:number;end:number;id:string;close:boolean}[], issue };
    const ids = new Set(groups.groups.map(g => g.id)), seen = new Set<string>();
    const markers: {start:number;end:number;id:string;close:boolean}[] = [], ranges: GroupRange[] = [];
    let text = '', last = 0, open: { id:string; start:number } | undefined, malformed = false;
    for (const m of raw.matchAll(groupTagMatcher())) {
        if (!ids.has(m[2])) { malformed = true; continue; }
        text += raw.slice(last,m.index); last = m.index! + m[0].length;
        const close = !!m[1]; markers.push({start:m.index!,end:last,id:m[2],close});
        if (close) {
            if (!open || open.id !== m[2]) malformed = true;
            else { ranges.push({ id:open.id,start:open.start,end:text.length }); open=undefined; }
        } else {
            if (open || seen.has(m[2])) malformed = true;
            seen.add(m[2]); open = {id:m[2],start:text.length};
        }
    }
    text += raw.slice(last);
    if (open || seen.size !== ids.size || ranges.some(r=>groupSelectionIssue(text,r.start,r.end))) malformed = true;
    return malformed ? { text:raw,ranges:[],markers:[],issue:'markers' } : { text,ranges,markers,issue:undefined };
}
export function groupedTextIssue(raw: string, groups?: TextEffectGroups) { return groupTextView(raw,groups).issue; }
export function stripGroupPrefix(raw: string, end: number, groups?: TextEffectGroups): string {
    const view=groupTextView(raw,groups);let text='',last=0;
    for(const m of view.markers){if(m.start>=end)break;text+=raw.slice(last,m.start);last=m.end;}
    return text+raw.slice(last,end);
}
export function groupBudgetIssue(group: TextEffectGroup, base: TextEffectStack): boolean {
    return !!textEffectStackIssue(group.stack) || group.mode==='add'&&(!base || !Array.isArray(base.effects))
        || group.stack.effects.length + (group.mode === 'add' ? base.effects.length : 0) > MAX_TEXT_EFFECT_ROWS;
}
export function writeGroupText(text: string, ranges: readonly GroupRange[]): string {
    let raw='',last=0;
    for(const r of [...ranges].sort((a,b)=>a.start-b.start)) {
        raw+=text.slice(last,r.start)+`[fx ${r.id}]`+text.slice(r.start,r.end)+`[/fx ${r.id}]`; last=r.end;
    }
    return raw+text.slice(last);
}
export function groupSelectionIssue(text: string, start: number, end: number, ranges: readonly GroupRange[] = []): string | undefined {
    if(start>=end || !text.slice(start,end).trim())return 'selection';
    const bounds = new Set([0,...textClusters(text).map(c=>c.end)]);
    if(!bounds.has(start)||!bounds.has(end))return 'boundary';
    for(const word of textWords(text)) if(/[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Mongolian}\p{Script=Nko}]/u.test(word.segment)) {
        const a=word.index,b=a+word.segment.length;
        if(start>a&&start<b||end>a&&end<b)return 'boundary';
    }
    for(const m of text.matchAll(/\{[^}]+\}|\[[^\]\r\n]*\]/g)) {
        const a=m.index!,b=a+m[0].length;
        if(start>a&&start<b||end>a&&end<b)return 'boundary';
    }
    if(ranges.some(r=>start<r.end&&end>r.start))return 'overlap';
}
export function editGroupText(raw: string, groups: TextEffectGroups | undefined, next: string) {
    const view=groupTextView(raw,groups);
    if(!groups||view.issue)return {text:next,textEffectGroups:groups};
    let start=0,end=view.text.length,newEnd=next.length;
    while(start<end&&start<newEnd&&view.text[start]===next[start])start++;
    while(end>start&&newEnd>start&&view.text[end-1]===next[newEnd-1]){end--;newEnd--;}
    const delta=newEnd-end;
    const ranges=view.ranges.flatMap(r=>{
        if(end<=r.start)return [{...r,start:r.start+delta,end:r.end+delta}];
        if(start>=r.end)return [r];
        if(start>=r.start&&end<=r.end)return [{...r,end:r.end+delta}];
        return [];
    }).filter(r=>r.end>r.start);
    const ids=new Set(ranges.map(r=>r.id));
    return {text:writeGroupText(next,ranges),textEffectGroups:{...groups,groups:groups.groups.filter(g=>ids.has(g.id))}};
}

export function appendGroupText(left: {text:string;textEffectGroups?:TextEffectGroups}, right: {text:string;textEffectGroups?:TextEffectGroups}) {
    if(!right.textEffectGroups)return {text:right.text,textEffectGroups:left.textEffectGroups};
    if(groupedTextIssue(left.text,left.textEffectGroups)||groupedTextIssue(right.text,right.textEffectGroups))
        return {text:right.text,textEffectGroups:left.textEffectGroups??right.textEffectGroups};
    const ids=new Set(left.textEffectGroups?.groups.map(g=>g.id)??[]),mapping=new Map<string,string>();
    const incoming=right.textEffectGroups.groups.map(g=>{let id=g.id;while(ids.has(id))id=crypto.randomUUID();ids.add(id);mapping.set(g.id,id);return {...g,id};});
    const text=right.text.replace(groupTagMatcher(),(whole,slash,id)=>mapping.has(id)?`[${slash}fx ${mapping.get(id)}]`:whole);
    return {text,textEffectGroups:{version:1 as const,groups:[...(left.textEffectGroups?.groups??[]),...incoming]}};
}
