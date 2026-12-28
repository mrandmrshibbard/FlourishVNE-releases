export interface WorkflowAction {id:string;action:string;context:string;timestamp:Date;duration?:number;success:boolean;}
export interface WorkflowPattern {id:string;actions:string[];frequency:number;averageDuration:number;lastOccurred:Date;}
export interface WorkflowStats {totalActions:number;retainedActions:number;elapsedMs:number;averageActionTime:number;mostCommonActions:Array<{action:string;count:number}>;commonPatterns:WorkflowPattern[];efficiencyScore:number;}
export class WorkflowTracker {
  private static instance:WorkflowTracker;
  private actions:WorkflowAction[]=[];
  private startedAt=Date.now();
  private total=0;
  private current?:{action:string;context:string;started:number};
  private constructor(){}
  public static getInstance(){return this.instance??=(new WorkflowTracker());}
  public startAction(action:string,context:string){this.current={action,context,started:Date.now()};}
  public endAction(success=true){if(!this.current)return;const {action,context,started}=this.current;this.current=undefined;this.record(action,context,success,Date.now()-started);}
  public trackAction(action:string,context:string){this.record(action,context,true);}
  private record(action:string,context:string,success:boolean,duration?:number){
    const now=Date.now(),last=this.actions.at(-1);
    if(last&&last.action===action&&last.context===context&&now-last.timestamp.getTime()<500){last.timestamp=new Date(now);return;}
    this.total++;this.actions.push({id:String(this.total),action,context,timestamp:new Date(now),duration,success});
    if(this.actions.length>1000)this.actions.shift();
  }
  public getStatistics():WorkflowStats{
    const counts=new Map<string,number>(),patterns=new Map<string,WorkflowPattern>();let gaps=0;
    this.actions.forEach((entry,i)=>{counts.set(entry.action,(counts.get(entry.action)??0)+1);if(i)gaps+=entry.timestamp.getTime()-this.actions[i-1].timestamp.getTime();if(i<2)return;const actions=this.actions.slice(i-2,i+1).map(a=>a.action),key=actions.join('->'),old=patterns.get(key);if(old){old.frequency++;old.lastOccurred=entry.timestamp;}else patterns.set(key,{id:key,actions,frequency:1,averageDuration:0,lastOccurred:entry.timestamp});});
    return {totalActions:this.total,retainedActions:this.actions.length,elapsedMs:Math.max(0,Date.now()-this.startedAt),averageActionTime:this.actions.length>1?gaps/(this.actions.length-1):0,mostCommonActions:[...counts].map(([action,count])=>({action,count})).sort((a,b)=>b.count-a.count).slice(0,5),commonPatterns:[...patterns.values()].filter(p=>p.frequency>1).sort((a,b)=>b.frequency-a.frequency).slice(0,5),efficiencyScore:100};
  }
  public getOptimizationSuggestions():string[]{return [];}
  public clearData(){this.actions=[];this.total=0;this.startedAt=Date.now();this.current=undefined;}
}
export const workflowTracker=WorkflowTracker.getInstance();
export default workflowTracker;
