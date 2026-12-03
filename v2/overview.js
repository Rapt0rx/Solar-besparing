// Historical monthly dashboard. SAST calendar boundaries; no extrapolation.
const DAY=86400000,SHIFT=7200000;
const n=v=>v===null||v===undefined||v===""||typeof v==="boolean"||!Number.isFinite(Number(v))?null:Number(v);
const monthOf=t=>Number.isFinite(t)?new Date(t+SHIFT).toISOString().slice(0,7):null;
export function monthBounds(month){
 if(typeof month!=="string"||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return null;
 const y=Number(month.slice(0,4)),m=Number(month.slice(5,7));
 if(y<2000||y>2100)return null;
 return {start:Date.UTC(y,m-1,1)-SHIFT,end:Date.UTC(y,m,1)-SHIFT};
}
export function overviewMonths(days,meters){
 const months=[...days.map(d=>d.day?.slice(0,7)),...meters.filter(r=>!r.excluded_from_reporting).map(r=>monthOf(Date.parse(r.recorded_at)))].filter(m=>monthBounds(m)).sort();
 if(!months.length)return [];
 const first=monthBounds(months[0]).start,last=monthBounds(months.at(-1)).start,result=[];
 for(let t=first;t<=last&&result.length<1212;){const m=monthOf(t);result.push(m);t=monthBounds(m).end}
 return result.reverse();
}
export function preferredMonth(days,months){
 const energyMonths=days.filter(d=>["pv","load","grid_import"].some(k=>n(d[k+"_kwh"])!==null)).map(d=>d.day?.slice(0,7)).filter(m=>months.includes(m)).sort();
 return energyMonths.at(-1)||months[0]||null;
}
export function monthlyOverview(days,waterIntervals,month){
 const b=monthBounds(month);
 if(!b)return null;
 const calendarDays=(b.end-b.start)/DAY;
 const selected=days.filter(d=>d.day?.slice(0,7)===month);
 const energy=(value,coverage)=>{
  const rows=selected.filter(d=>n(d[value])!==null&&n(d[value])>=0&&n(d[coverage])>0&&n(d[coverage])<=86400);
  return {value:rows.length?rows.reduce((s,d)=>s+n(d[value]),0):null,observedDays:rows.reduce((s,d)=>s+n(d[coverage]),0)/86400,completeDays:rows.filter(d=>n(d[coverage])===86400).length,recordedDays:rows.length};
 };
 let water=0,seconds=0,estimated=false,intervals=0,unresolved=0;
 for(const r of waterIntervals){
  const start=r.before?.t,end=r.after?.t;
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)continue;
  const overlap=Math.max(0,Math.min(end,b.end)-Math.max(start,b.start));
  if(!overlap)continue;
  const used=n(r.use);
  if(used===null||used<0){unresolved++;continue}
  water+=used*overlap/(end-start);seconds+=overlap/1000;intervals++;
  if(overlap<end-start)estimated=true;
 }
 return {month,calendarDays,solar:energy("pv_kwh","pv_covered_seconds"),home:energy("load_kwh","load_covered_seconds"),grid:energy("grid_import_kwh","grid_covered_seconds"),water:{value:intervals?water:null,average:seconds>0?water/(seconds/86400):null,observedDays:seconds/86400,estimated,intervals,unresolved}};
}
