// Historical utility reconciliation. Original timestamps and receipt dates are never shifted.
const DAY=86400000,EPS=1e-7;
const n=v=>v===null||v===undefined||v===""||typeof v==="boolean"||!Number.isFinite(Number(v))?null:Number(v);
const nonnegative=v=>n(v)!==null&&n(v)>=0;
const stamp=v=>typeof v==="string"?Date.parse(v):NaN;
const localMonth=t=>new Date(t+7200000).toISOString().slice(0,7);
const sortedMeters=(rows,kind)=>rows.filter(r=>r.meter_type===kind&&!r.excluded_from_reporting&&nonnegative(r.reading)&&Number.isFinite(stamp(r.recorded_at))).map(r=>({t:stamp(r.recorded_at),time:r.recorded_at,balance:n(r.reading)})).sort((a,b)=>a.t-b.t);
const knownSum=(rows,key)=>{const known=rows.filter(r=>n(r[key])!==null);return known.length?known.reduce((s,r)=>s+n(r[key]),0):null};
export function utilityHistory(meters,purchases){
 const electricity=sortedMeters(meters,"electricity"),water=sortedMeters(meters,"water");
 const loads=purchases.filter(p=>!p.excluded_from_reporting&&Number.isFinite(stamp(p.recorded_at))).map(p=>({...p,t:stamp(p.recorded_at),units:n(p.units_kwh),paid:nonnegative(p.paid_zar)?n(p.paid_zar):null})).sort((a,b)=>a.t-b.t);
 const byTime=new Map();
 for(const p of loads){if(!byTime.has(p.t))byTime.set(p.t,[]);byTime.get(p.t).push(p)}
 const meterTimes=new Set(electricity.map(r=>r.t));
 const intervals=[],linked=new Map();
 let li=0;
 for(let i=1;i<electricity.length;i++){
  const before=electricity[i-1],after=electricity[i],days=(after.t-before.t)/DAY;
  while(li<loads.length&&loads[li].t<=before.t)li++;
  const candidates=[];
  while(li<loads.length&&loads[li].t<=after.t)candidates.push(loads[li++]);
  const known=candidates.every(p=>p.units!==null&&p.units>0&&!p.estimated_units&&meterTimes.has(p.t));
  const loaded=known?candidates.reduce((s,p)=>s+p.units,0):null;
  const netRise=after.balance-before.balance;
  const calculated=loaded===null?null:before.balance+loaded-after.balance;
  const status=days<=0?"Duplicate or invalid meter time":!known?"Unverified or unmatched loading":calculated< -EPS?"Unexplained balance increase":"Reconciled";
  const use=status==="Reconciled"?Math.max(0,calculated):null;
  const row={before,after,days,loaded,netRise,use,rate:use!==null&&days>0?use/days:null,status,crossMonth:localMonth(before.t)!==localMonth(after.t),month:localMonth(after.t)};
  intervals.push(row);
  for(const p of candidates)linked.set(p,row);
 }
 const opening=electricity[0]||null,last=electricity.at(-1)||null;
 const loadedRows=loads.map(p=>{
  const row=linked.get(p),atOpening=opening&&p.t===opening.t,exact=meterTimes.has(p.t),receipt=stamp(p.receipt_purchased_at);
  const issue=!exact?"No matching meter reading":p.estimated_units||p.units===null||p.units<=0?"Unverified units":atOpening?"Opening balance — no prior reading":row?row.status:"Outside active meter history";
  return {...p,before:row?.before.balance??null,after:exact?(atOpening?opening.balance:row?.after.balance??null):null,netRise:row&&exact?row.netRise:null,intervalUse:row&&exact?row.use:null,status:issue,receiptAfterLoad:Number.isFinite(receipt)&&receipt>p.t,receiptMonth:Number.isFinite(receipt)?localMonth(receipt):null,loadMonth:localMonth(p.t)};
 });
 const resolved=intervals.filter(r=>r.use!==null),unresolved=intervals.length-resolved.length;
 const knownUse=knownSum(resolved,"use"),observedDays=resolved.reduce((s,r)=>s+r.days,0);
 const waterIntervals=[];
 for(let i=1;i<water.length;i++){
  const before=water[i-1],after=water[i],days=(after.t-before.t)/DAY,delta=after.balance-before.balance,ok=days>0&&delta>=0;
  waterIntervals.push({before,after,days,use:ok?delta:null,rate:ok?delta/days:null,status:ok?"Observed change":"Decrease/reset — unresolved"});
 }
 const validWater=waterIntervals.filter(r=>r.use!==null),waterUse=knownSum(validWater,"use"),waterDays=validWater.reduce((s,r)=>s+r.days,0);
 const monthly=new Map();
 const month=m=>{if(!monthly.has(m))monthly.set(m,{month:m,used:[],cross:[],loads:[],cash:[],unknownCash:0,undatedCash:0,unresolved:0});return monthly.get(m)};
 for(const r of intervals){const m=month(r.month);if(r.use===null)m.unresolved++;else if(r.crossMonth)m.cross.push(r);else m.used.push(r)}
 for(const p of loadedRows){month(p.loadMonth).loads.push(p);const m=month(p.receiptMonth||p.loadMonth);if(p.paid!==null)m.cash.push(p);else m.unknownCash++;if(!p.receiptMonth&&p.paid!==null)m.undatedCash++}
 const months=[...monthly.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(m=>({month:m.month,withinMonthUse:knownSum(m.used,"use"),crossMonthUse:knownSum(m.cross,"use"),loadedUnits:knownSum(m.loads.filter(p=>p.units>0&&!p.estimated_units),"units"),knownPaid:knownSum(m.cash,"paid"),unknownCash:m.unknownCash,undatedCash:m.undatedCash,unresolved:m.unresolved,withinCount:m.used.length,crossCount:m.cross.length}));
 return {electricity,water,opening,last,intervals,loadedRows,knownUse,observedDays,averageUse:knownUse!==null&&observedDays>0?knownUse/observedDays:null,unresolved,resolved:resolved.length,waterIntervals,waterUse,waterDays,waterAverage:waterUse!==null&&waterDays>0?waterUse/waterDays:null,waterUnresolved:waterIntervals.length-validWater.length,months};
}
export function entryPreview(meters,{kind,time,reading,units}){
 if(!["electricity","topup","water"].includes(kind)||typeof time!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(time))return null;
 const t=Date.parse(time+"+02:00"),b=n(reading),u=kind==="topup"?n(units):0;
 if(!Number.isFinite(t)||b===null||b<0||u===null||u<0||(kind==="topup"&&u<=0))return null;
 const rows=sortedMeters(meters,kind==="water"?"water":"electricity");
 if(rows.some(r=>r.t===t))return {status:"duplicate",message:"A reading already exists at this timestamp; review before saving."};
 const previous=rows.filter(r=>r.t<t).at(-1),next=rows.find(r=>r.t>t);
 if(!previous)return {status:"opening",message:"No prior active reading; this establishes an opening balance.",previous:null,next:next?.time??null};
 const change=kind==="water"?b-previous.balance:previous.balance+u-b;
 return {status:change< -EPS?"unresolved":"ok",previous:previous.balance,previousTime:previous.time,next:next?.time??null,change:change< -EPS?null:Math.max(0,change),message:change< -EPS?(kind==="water"?"Water meter decreased; check for a reset or typing error.":"Balance exceeds prior balance plus recorded loaded units; check the reading and token amount."):"Estimated change between the preceding reading and this entry; not an instantaneous usage figure."};
}
