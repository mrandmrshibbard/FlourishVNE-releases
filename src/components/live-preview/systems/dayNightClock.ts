export function advanceDayNightHour(hour:number,elapsedSeconds:number,secondsPerHour:number):number{
    if(!Number.isFinite(hour)||!Number.isFinite(elapsedSeconds)||elapsedSeconds<0||!Number.isFinite(secondsPerHour)||secondsPerHour<=0)return hour;
    return ((hour+elapsedSeconds/secondsPerHour)%24+24)%24;
}
export function stepDayNightHour(hour:number,secondsPerHour:number):number{
    if(!Number.isFinite(hour)||!Number.isFinite(secondsPerHour)||secondsPerHour<=0)return hour;
    return Math.round(((hour+0.25/secondsPerHour)%24+24)%24*1e9)/1e9;
}
export function foregroundClockElapsed(previous:number,now:number,active:boolean):number{
    const elapsed=(now-previous)/1000;
    return active&&elapsed>=0&&elapsed<=2?elapsed:0;
}
