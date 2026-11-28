// Historical metrics derived from gap-aware daily summaries; no extrapolation.
const n=v=>v===null||v===undefined||v===""||!Number.isFinite(Number(v))?null:Number(v);
const valid=v=>n(v)!==null&&n(v)>=0;
const cover=(r,k)=>n(r[k])===86400;
const sum=(r,k)=>r.length?r.reduce((s,d)=>s+n(d[k]),0):null;
const avg=(r,k)=>r.length?sum(r,k)/r.length:null;
const ratio=(a,b)=>a!==null&&b!==null&&b>0?a/b:null;
const pct=v=>v===null?null:100*v;
const dailySoc=r=>valid(r.soc_min_pct)&&valid(r.soc_max_pct)&&n(r.soc_min_pct)<=n(r.soc_max_pct)&&n(r.soc_max_pct)<=100;
const batteryPair=r=>valid(r.battery_positive_kwh)&&valid(r.battery_negative_kwh)&&n(r.battery_covered_seconds)>0&&n(r.battery_covered_seconds)<=86400;
const socPair=r=>valid(r.soc_full_seconds)&&valid(r.soc_covered_seconds)&&n(r.soc_covered_seconds)>0&&n(r.soc_covered_seconds)<=86400&&n(r.soc_full_seconds)<=n(r.soc_covered_seconds);
const mpptPair=r=>valid(r.mppt1_kwh)&&valid(r.mppt2_kwh)&&cover(r,"mppt1_covered_seconds")&&cover(r,"mppt2_covered_seconds");
export function performance(days,capacity={}){
 const pv=days.filter(r=>valid(r.pv_kwh)&&n(r.pv_covered_seconds)>0&&n(r.pv_covered_seconds)<=86400),fullPv=pv.filter(r=>cover(r,"pv_covered_seconds"));
 const peak=days.filter(r=>valid(r.pv_peak_w)).sort((a,b)=>n(b.pv_peak_w)-n(a.pv_peak_w))[0]||null;
 const best=fullPv.slice().sort((a,b)=>n(b.pv_kwh)-n(a.pv_kwh))[0]||null;
 const battery=days.filter(batteryPair),fullBattery=battery.filter(r=>cover(r,"battery_covered_seconds"));
 const soc=days.filter(socPair),socFull=days.filter(r=>dailySoc(r)&&cover(r,"soc_covered_seconds"));
 const positive=sum(battery,"battery_positive_kwh"),negative=sum(battery,"battery_negative_kwh");
 const socSeconds=sum(soc,"soc_covered_seconds"),fullSeconds=sum(soc,"soc_full_seconds");
 const mppt=days.filter(mpptPair),m1=sum(mppt,"mppt1_kwh"),m2=sum(mppt,"mppt2_kwh"),mpptTotal=m1===null?null:m1+m2;
 const solarCapacity=n(capacity.pv),batteryCapacity=n(capacity.battery),mppt1Capacity=n(capacity.mppt1),mppt2Capacity=n(capacity.mppt2);
 const pvAvg=avg(fullPv,"pv_kwh"),throughput=positive===null?null:positive+negative;
 const fullThroughput=fullBattery.length?sum(fullBattery,"battery_positive_kwh")+sum(fullBattery,"battery_negative_kwh"):null;
 return {days:days.length,solar:{energy:sum(pv,"pv_kwh"),days:pv.length,fullDays:fullPv.length,average:pvAvg,best,peak,observedHours:sum(pv,"pv_covered_seconds")===null?null:sum(pv,"pv_covered_seconds")/3600,specificYield:ratio(pvAvg,solarCapacity),capacityFactor:pct(ratio(pvAvg,solarCapacity>0?solarCapacity*24:null)),peakToRated:pct(ratio(peak?n(peak.pv_peak_w)/1000:null,solarCapacity))},
 battery:{positive,negative,throughput,days:battery.length,fullDays:fullBattery.length,averageThroughput:ratio(fullThroughput,fullBattery.length),socHours:socSeconds===null?null:socSeconds/3600,fullHours:fullSeconds===null?null:fullSeconds/3600,fullFraction:pct(ratio(fullSeconds,socSeconds)),socFullDays:socFull.length,meanDailySwing:socFull.length?socFull.reduce((s,r)=>s+n(r.soc_max_pct)-n(r.soc_min_pct),0)/socFull.length:null,observedMin:days.filter(dailySoc).length?Math.min(...days.filter(dailySoc).map(r=>n(r.soc_min_pct))):null,observedMax:days.filter(dailySoc).length?Math.max(...days.filter(dailySoc).map(r=>n(r.soc_max_pct))):null,throughputEquivalent:ratio(throughput,batteryCapacity>0?2*batteryCapacity:null)},
 mppt:{days:mppt.length,m1,m2,share:pct(ratio(m1,mpptTotal)),difference:pct(ratio(mpptTotal===null?null:Math.abs(m1-m2),mpptTotal)),yield1:ratio(avg(mppt,"mppt1_kwh"),mppt1Capacity),yield2:ratio(avg(mppt,"mppt2_kwh"),mppt2Capacity),daily:mppt.map(r=>({day:r.day,m1:n(r.mppt1_kwh),m2:n(r.mppt2_kwh),share:pct(ratio(n(r.mppt1_kwh),n(r.mppt1_kwh)+n(r.mppt2_kwh)))}))}};
}
