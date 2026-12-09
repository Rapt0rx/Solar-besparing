// V2.9 design helpers. Calendar days use South African reporting dates.
import {number} from "./model.js";
const DAY=86400000;
const INCOMPLETE_COVERAGE_SECONDS=86400*.95;
export function prepaidMonth(history,month){
 const m=history.months.find(r=>r.month===month);
 return {used:m?.withinMonthUse??null,cross:m?.crossMonthUse??null,unresolved:m?.unresolved??0,last:history.last??null};
}
export function productionHistory(days,today){
 const byDate=new Map(days.filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d.day)&&Number.isFinite(Date.parse(d.day))).map(d=>[d.day,d]));
 const first=[...byDate.keys()].sort()[0];if(!first||!today||today<first)return [];
 const points=[];
 for(let t=Date.parse(first),end=Date.parse(today);t<=end;t+=DAY){
  const day=new Date(t).toISOString().slice(0,10),r=byDate.get(day),seconds=number(r?.pv_above_seconds?.[0]),coverage=number(r?.pv_covered_seconds);
  const hours=seconds!==null&&seconds>=0&&seconds<=86400&&coverage!==null&&coverage>0&&seconds<=coverage+1e-6?seconds/3600:null;
  points.push({day,hours,coverage,partial:hours!==null&&coverage<INCOMPLETE_COVERAGE_SECONDS});
 }
 return points;
}
export function historySegments(points){
 const segments=[];let segment=[];
 for(const p of points){if(p.hours===null){if(segment.length)segments.push(segment);segment=[]}else segment.push(p)}
 if(segment.length)segments.push(segment);return segments;
}
const svg=(tag,attrs={})=>{const node=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));return node};
const display=(v)=>v.toLocaleString("en-ZA",{maximumFractionDigits:2,minimumFractionDigits:2});
export function renderProductionHistory(days,today){
 const host=document.getElementById("sunChart"),range=document.getElementById("sunRange"),slider=document.getElementById("sunInspect"),readout=document.getElementById("sunReadout"),caption=document.getElementById("sunCaption");
 const all=productionHistory(days,today),count=Number(range.value),points=count>0?all.slice(-count):all;
 host.replaceChildren();slider.disabled=!points.length;slider.min="0";slider.max=String(Math.max(0,points.length-1));readout.textContent="";document.getElementById("sunDaySummary").replaceChildren();
 if(!points.length){caption.textContent="No solar production history.";slider.value="0";slider.oninput=null;return}
 const latest=points.findLastIndex(p=>p.hours!==null),W=640,H=230,L=39,R=15,T=12,B=35,x=i=>L+i/Math.max(1,points.length-1)*(W-L-R),y=v=>T+(24-v)/24*(H-T-B);
 const graph=svg("svg",{viewBox:"0 0 640 230",role:"img","aria-label":"Daily observed solar production hours above 100 watts",class:"sun-line-svg"});
 const label=(str,xx,yy,anchor)=>{const a=svg("text",{x:xx,y:yy,"text-anchor":anchor,class:"sun-axis"});a.textContent=str;graph.append(a)};
 for(const h of [0,6,12,18,24]){graph.append(svg("line",{x1:L,y1:y(h),x2:W-R,y2:y(h),class:"sun-grid"}));label(h+"h",L-7,y(h)+4,"end")}
 const indices=[...new Set([0,Math.round((points.length-1)/2),points.length-1])];
 for(const i of indices)label(points[i].day.slice(5).replace("-","/"),x(i),H-12,i===0?"start":i===points.length-1?"end":"middle");
 const index=new Map(points.map((p,i)=>[p.day,i]));
 for(const segment of historySegments(points)){graph.append(svg("polyline",{points:segment.map(p=>x(index.get(p.day))+","+y(p.hours)).join(" "),class:"sun-series"}));if(segment.length===1&&!segment[0].partial)graph.append(svg("circle",{cx:x(index.get(segment[0].day)),cy:y(segment[0].hours),r:3,class:"sun-point"}))}
 for(const p of points.filter(p=>p.partial))graph.append(svg("circle",{cx:x(index.get(p.day)),cy:y(p.hours),r:3,class:"sun-partial"}));
 const cursor=svg("line",{x1:L,x2:L,y1:T,y2:H-B,class:"sun-cursor"}),dot=svg("circle",{cx:L,cy:T,r:5,class:"sun-selected"});graph.append(cursor,dot);
 function select(i){i=Math.max(0,Math.min(points.length-1,i));const p=points[i];slider.value=String(i);cursor.setAttribute("x1",x(i));cursor.setAttribute("x2",x(i));dot.setAttribute("cx",x(i));dot.setAttribute("cy",p.hours===null?T:y(p.hours));dot.setAttribute("visibility",p.hours===null?"hidden":"visible");readout.textContent=p.day+" · "+(p.hours===null?"No imported production hours":display(p.hours)+" h"+(" · "+display(p.coverage/864)+"% coverage"+(p.partial?" · incomplete":"")));renderDailySummary(document.getElementById("sunDaySummary"),p.hours===null?null:days.find(d=>d.day===p.day))}
 graph.addEventListener("click",event=>{const rect=graph.getBoundingClientRect(),scale=Math.min(rect.width/W,rect.height/H);if(!scale)return;const px=(event.clientX-rect.left-(rect.width-W*scale)/2)/scale;select(Math.round((px-L)/(W-L-R)*Math.max(1,points.length-1)))});
 slider.oninput=()=>select(Number(slider.value));host.append(graph);select(latest<0?points.length-1:latest);
 caption.textContent=all[0].day+" – "+today+" · "+all.filter(p=>p.hours!==null).length+" recorded days. Hollow markers indicate coverage below 95%. Missing days are blank.";
}

/** Compare only same calendar-day positions with complete coverage on both sides. */
export function monthComparison(days,month,valueKey,coverageKey,today){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month||""))return null;
 const year=Number(month.slice(0,4)),mon=Number(month.slice(5)),prev=new Date(Date.UTC(year,mon-2,1)).toISOString().slice(0,7);
 const max=Math.min(new Date(Date.UTC(year,mon,0)).getUTCDate(),new Date(Date.UTC(year,mon-1,0)).getUTCDate());
 const elapsed=month===today?.slice(0,7)?Math.min(max,Number(today.slice(8))-1):month>today?.slice(0,7)?0:max;
 const map=new Map(days.map(r=>[r.day,r]));let current=0,previous=0,pairs=0;
 for(let j=1;j<=elapsed;j++){
  const suffix="-"+String(j).padStart(2,"0"),a=map.get(month+suffix),b=map.get(prev+suffix);
  const av=number(a?.[valueKey]),bv=number(b?.[valueKey]);
  if(av===null||bv===null||av<0||bv<0||number(a?.[coverageKey])!==86400||number(b?.[coverageKey])!==86400)continue;
  current+=av;previous+=bv;pairs++;
 }
 return pairs?{current,previous,pairs,elapsed,previousMonth:prev,pct:previous===0?null:(current-previous)/previous*100}:null;
}
/** Daily summary keeps missing readings separate from actual zero. */
export function dailySummary(day){
 if(!day)return [];
 const n=key=>number(day[key]),secs=number(day.pv_above_seconds?.[0]);
 return [
  ["Solar generated",n("pv_kwh"),"kWh","sun"],["Home consumption",n("load_kwh"),"kWh","home"],
  ["Grid imported",n("grid_import_kwh"),"kWh","gridpower"],
  ["Solar production time",secs===null?null:secs/3600,"h","sun"],
  ["Battery charged",n("battery_positive_kwh"),"kWh","battery"],["Battery discharged",n("battery_negative_kwh"),"kWh","battery"],
  ["Solar coverage",n("pv_covered_seconds")===null?null:n("pv_covered_seconds")/864,"%","sun"]
 ];
}
export function renderDailySummary(host,day){
 host.replaceChildren();
 if(!day)return;
 const heading=document.createElement("strong");heading.textContent=day.day;host.append(heading);
 const grid=document.createElement("div");grid.className="day-summary";
 for(const [name,value,unit,cls] of dailySummary(day)){
  const row=document.createElement("div"),label=document.createElement("span"),num=document.createElement("strong");
  label.textContent=name;num.className=cls;num.textContent=value===null?"—":display(value)+" "+unit;row.append(label,num);grid.append(row);
 }
 host.append(grid);
}
export function reportRange(days,month,period,custom,anchor=null){
 const sorted=[...days].sort((a,b)=>a.day.localeCompare(b.day));
 const first=sorted[0]?.day,last=sorted.at(-1)?.day;
 if(!first)return {rows:[],start:null,end:null};
 let start,end;
 if(period==="custom"&&custom){({start,end}=custom)}
 else if(period==="all"){start=first;end=last}
 else if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month||""))return {rows:[],start:null,end:null};
 else if(period==="year"){start=month.slice(0,4)+"-01-01";end=month.slice(0,4)+"-12-31"}
 else if(period==="month"){start=month+"-01";end=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).toISOString().slice(0,10)}
 else{
  end=anchor&&anchor.slice(0,7)===month&&anchor>=first&&anchor<=last?anchor:sorted.filter(d=>d.day.slice(0,7)===month).at(-1)?.day;
  if(!end)return {rows:[],start:null,end:null};
  start=period==="week"?new Date(Date.parse(end)-6*DAY).toISOString().slice(0,10):end;
 }
 return {rows:sorted.filter(d=>d.day>=start&&d.day<=end),start,end};
}

/** Health reflects imported data, not a live Pi connection. SAST calendar, grace until 02:15. */
export function importHealth(days,now=Date.now()){
 const local=new Date(now+7200000),today=local.toISOString().slice(0,10),dueDate=new Date(Date.parse(today)-DAY*(local.getUTCHours()*60+local.getUTCMinutes()<135?2:1)).toISOString().slice(0,10);
 const sorted=[...days].sort((a,b)=>a.day.localeCompare(b.day)),unique=new Set(sorted.map(r=>r.day)),latest=sorted.at(-1),first=sorted[0]?.day;
 const pending=[];if(first)for(let stamp=Date.parse(first);stamp<=Date.parse(dueDate);stamp+=DAY){const day=new Date(stamp).toISOString().slice(0,10);if(!unique.has(day))pending.push(day)}
 const coverage=latest?number(latest.pv_covered_seconds):null,values=sorted.map(r=>number(r.pv_covered_seconds)).filter(v=>v!==null);
 return {latest:latest?.day??null,latestCoverage:coverage===null?null:coverage/864,averageCoverage:values.length?values.reduce((s,v)=>s+v,0)/values.length/864:null,pending,duplicateDays:sorted.length-unique.size,dueDate,status:!latest?"No daily history":pending.length||latest.day<dueDate||sorted.length!==unique.size?"Review imports":coverage===null||coverage<82080?"Latest day has limited coverage":"Daily summaries up to date"};
}
/** Move an anchored day/week by a calendar interval without inventing data. */
export function moveReportAnchor(days,anchor,step){
 const ordered=days.map(r=>r.day).sort(),first=ordered[0],last=ordered.at(-1);
 if(!first||!last||!anchor||!Number.isFinite(Date.parse(anchor)))return null;
 const target=new Date(Date.parse(anchor)+step*DAY).toISOString().slice(0,10);
 return target<first?first:target>last?last:target;
}
