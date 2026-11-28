// All amounts represent ZAR, all energy kWh. No live readings or billing claims.
const n=v=>v===null||v===undefined||v===""||!Number.isFinite(Number(v))?null:Number(v);
const nonneg=v=>n(v)!==null&&n(v)>=0;
const DAY=86400000;
const monthOf=t=>{const ms=Date.parse(t);return Number.isFinite(ms)?new Date(ms+7200000).toISOString().slice(0,7):null};
const total=(rows,key)=>{const x=rows.filter(r=>nonneg(r[key]));return x.length?x.reduce((s,r)=>s+n(r[key]),0):null};
export function tariffRates(tariffs,month){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return null;
 const r=tariffs.filter(t=>t.effective_from?.slice(0,7)===month).sort((a,b)=>n(a.block_start_kwh)-n(b.block_start_kwh));
 if(r.length!==4||r.some((t,i)=>n(t.block_start_kwh)!==[0,50,350,600][i]||!nonneg(t.rate_zar_per_kwh)||n(t.rate_zar_per_kwh)<=0))return null;
 return {verified:r.every(t=>t.verified===true),rates:r.map(t=>n(t.rate_zar_per_kwh))};
}
export function quote(tariffs,month,prior,value,mode){
 const t=tariffRates(tariffs,month);
 if(!t||!nonneg(prior)||!nonneg(value)||!["money","units"].includes(mode)||n(prior)>1e7||n(value)>1e7)return null;
 let position=n(prior),remaining=n(value);const blocks=[];
 for(let i=0;i<4;i++){
  const upper=[50,350,600,Infinity][i],room=Math.max(0,upper-position),rate=t.rates[i];
  const units=Math.min(room,mode==="money"?remaining/rate:remaining),cost=units*rate;
  if(units>0)blocks.push({block:i+1,units,rate,cost});
  position+=units;remaining=Math.max(0,remaining-(mode==="money"?cost:units));
  if(remaining<1e-9)break;
 }
 return {units:blocks.reduce((s,b)=>s+b.units,0),cost:blocks.reduce((s,b)=>s+b.cost,0),blocks,verified:t.verified,month};
}
export function purchaseAnalysis(purchases,months=[]){
 const known=purchases.filter(p=>nonneg(p.paid_zar)),receipts=known.filter(p=>p.receipt_purchased_at);
 const groups=new Map(months.map(m=>[m.month,{month:m.month,energy:m,purchases:[]}]));
 for(const p of purchases){const month=monthOf(p.receipt_purchased_at||p.recorded_at);if(!month)continue;if(!groups.has(month))groups.set(month,{month,energy:null,purchases:[]});groups.get(month).purchases.push(p)}
 const monthly=[...groups.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(g=>({...g,paid:total(g.purchases,"paid_zar"),units:total(g.purchases,"units_kwh"),unknown:g.purchases.filter(p=>!nonneg(p.paid_zar)).length,receipts:g.purchases.filter(p=>p.receipt_purchased_at&&nonneg(p.paid_zar)).length}));
 return {paid:total(known,"paid_zar"),receiptPaid:total(receipts,"paid_zar"),receiptUnits:total(receipts,"units_kwh"),known:known.length,receipts:receipts.length,unknown:purchases.length-known.length,monthly};
}
export function prepaidForecast(meters,purchases,now=Date.now()){
 const r=meters.filter(m=>m.meter_type==="electricity"&&nonneg(m.reading)&&Number.isFinite(Date.parse(m.recorded_at))).map(m=>({t:Date.parse(m.recorded_at),balance:n(m.reading)})).sort((a,b)=>a.t-b.t);
 const latest=r.at(-1);if(!latest)return {status:"No meter readings"};
 const age=Math.max(0,(now-latest.t)/DAY),base={balance:latest.balance,asOf:new Date(latest.t).toISOString(),age,rate:null,span:null,daysLeft:null,emptyAt:null,status:"Insufficient recent meter history"};
 // Use meter-entry timestamps, not receipt purchase times, for balance discontinuities.
 // Stop at top-up or any upward balance jump; use up to 30 days of uninterrupted records.
 const topups=purchases.map(p=>Date.parse(p.recorded_at)).filter(Number.isFinite).sort((a,b)=>a-b);
 const lastTopup=topups.filter(t=>t<=latest.t).at(-1)??-Infinity;
 let first=latest,count=1;
 for(let i=r.length-2;i>=0;i--){const a=r[i],b=r[i+1];if(a.t<lastTopup||latest.t-a.t>30*DAY||b.balance>a.balance+1e-8)break;first=a;count++}
 const span=(latest.t-first.t)/DAY,used=Math.max(0,first.balance-latest.balance);
 if(span<7||count<3){if(age>7)return {...base,span,count,status:"Reading older than 7 days — update balance"};if(latest.balance===0)return {...base,span,count,daysLeft:0,emptyAt:base.asOf,status:"Recorded balance was zero"};return {...base,span,count}}
 const rate=used/span,result={...base,rate,span,count,used,from:new Date(first.t).toISOString()};
 if(age>7)return {...result,status:"Reading older than 7 days — update balance"};
 if(latest.balance===0)return {...result,daysLeft:0,emptyAt:base.asOf,status:"Recorded balance was zero"};
 if(rate<0.1)return {...result,status:"Very low recorded usage — depletion date unreliable"};
 const daysLeft=latest.balance/rate;
 if(latest.t+daysLeft*DAY<=now)return {...result,status:"Projected depletion is in the past — record a new balance"};
 if(daysLeft>365)return {...result,status:"Projection exceeds one year — date withheld"};
 return {...result,daysLeft,emptyAt:new Date(latest.t+daysLeft*DAY).toISOString(),status:"Illustrative estimate from last reading, assuming unchanged use"};
}
export function roiProjection(fin,cost){
 const c=n(cost),s=n(fin.saving),a=n(fin.annual);
 if(c===null||c<=0)return {remaining:null,remainingYears:null};
 const remaining=s===null?null:Math.max(0,c-s);
 return {remaining,remainingYears:remaining!==null&&a!==null&&a>0?remaining/a:null};
}
