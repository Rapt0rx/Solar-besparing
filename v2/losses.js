const n=v=>v===null||v===undefined||v===""||!Number.isFinite(Number(v))?null:Number(v);
export function summarizeLosses(days){
 const keys=["covered_seconds","pv_kwh","load_kwh","grid_import_kwh","grid_reverse_kwh","charge_kwh","discharge_kwh","residual_kwh","negative_residual_kwh","full_daylight_seconds","scenario_seconds","opportunity_kwh"];
 const daily=days.filter(d=>d.loss_analysis&&n(d.loss_analysis.covered_seconds)>0&&n(d.loss_analysis.covered_seconds)<=86400&&keys.slice(0,11).every(k=>n(d.loss_analysis[k])!==null)).map(d=>({day:d.day,...d.loss_analysis}));
 const sum=k=>{const a=daily.map(d=>n(d[k])).filter(v=>v!==null);return a.length?a.reduce((x,y)=>x+y,0):null};
 const totals=Object.fromEntries(keys.map(k=>[k,sum(k)]));
 const input=totals.pv_kwh===null?null:totals.pv_kwh+totals.grid_import_kwh+totals.discharge_kwh;
 const comparable=daily.filter(d=>n(d.covered_seconds)===86400&&n(d.start_soc)!==null&&n(d.end_soc)!==null&&Math.abs(n(d.start_soc)-n(d.end_soc))<=2&&n(d.charge_kwh)>0);
 const c=comparable.reduce((s,d)=>s+n(d.charge_kwh),0),out=comparable.reduce((s,d)=>s+n(d.discharge_kwh),0);
 return {...totals,days:daily.length,opportunityDays:daily.filter(d=>n(d.opportunity_kwh)!==null).length,missingDays:days.length-daily.length,daily,meanResidualW:totals.covered_seconds>0?totals.residual_kwh*3600000/totals.covered_seconds:null,residualShare:input>0?totals.residual_kwh/input:null,throughputRatio:totals.charge_kwh>0?totals.discharge_kwh/totals.charge_kwh:null,comparableDays:comparable.length,comparableRatio:c>0?out/c:null};
}
export function opportunityValue(kwh,rate){const k=n(kwh),r=n(rate);return k!==null&&r!==null&&k>=0&&r>=0&&r<=1000?k*r:null}
