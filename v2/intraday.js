// Historical raw telemetry, fetched only by explicit user action.
export const fields=["pv_w","load_w","grid_w","battery_w","soc_pct","grid_v","mppt1_w","mppt2_w"];
export const groups={
 power:{unit:"kW",factor:1000,series:[["pv_w","Solar","var(--sun)"],["load_w","Home","var(--home)"],["battery_w","Battery","var(--bat)"],["grid_w","Grid","var(--grid)"]]},
 solar:{unit:"kW",factor:1000,series:[["pv_w","Solar","var(--sun)"]]},
 mppt:{unit:"kW",factor:1000,series:[["mppt1_w","MPPT 1","var(--sun)"],["mppt2_w","MPPT 2","var(--mppt2)"]]},
 battery:{unit:"kW",factor:1000,series:[["battery_w","Battery (signed)","var(--bat)"]]},
 soc:{unit:"%",factor:1,series:[["soc_pct","Battery SOC","var(--bat)"]]},
 voltage:{unit:"V",factor:1,series:[["grid_v","Grid voltage","var(--grid)"]]}
};
const DAY=86400000,MIN=60000;
const val=x=>typeof x==="number"&&Number.isFinite(x)?x:null;
export function bounds(day){
 if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error("Choose a valid historical date.");
 const t=Date.parse(day+"T00:00:00+02:00");
 if(!Number.isFinite(t)||new Date(t+7200000).toISOString().slice(0,10)!==day)throw Error("Invalid date.");
 return {start:t,end:t+DAY};
}
export function timeLabel(minute){const m=Math.max(0,Math.min(1440,Math.round(minute)));return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")}
export async function fetchDay(api,day,isCurrent=()=>true,source="original"){
 if(!["original","recovery"].includes(source))throw Error("Invalid telemetry source.");
 const table=source==="recovery"?"solar_telemetry_recovery":"solar_telemetry";
 const {start,end}=bounds(day),rows=[];let cursor=null;
 for(let page=0;page<41;page++){
  if(!isCurrent())return null;
  const params=[["select",["recorded_at",...fields].join(",")],["order","recorded_at.asc"],["limit","500"],["recorded_at","lt."+new Date(end).toISOString()],["recorded_at",cursor===null?"gte."+new Date(start).toISOString():"gt."+cursor]];
  const chunk=await api(table+"?"+params.map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&"));
  if(!isCurrent())return null;
  if(!Array.isArray(chunk)||chunk.length>500)throw Error("Unexpected telemetry response.");
  if(!chunk.length)return rows;
  for(const raw of chunk){
   const t=Date.parse(raw.recorded_at);
   if(!Number.isFinite(t)||t<start||t>=end||(rows.length&&t<=rows.at(-1).t))throw Error("Unordered or out-of-range telemetry.");
   const row={t,minute:(t-start)/MIN};for(const k of fields){if(raw[k]!==null&&val(raw[k])===null)throw Error("Invalid sensor response.");row[k]=val(raw[k]);}
   rows.push(row);if(rows.length>20000)throw Error("Too many readings for a single day.");
  }
  cursor=chunk.at(-1).recorded_at;
 }
 throw Error("Day exceeds chart pagination limit.");
}
export function visibleRows(rows,start,hours){return rows.filter(r=>r.minute>=start&&r.minute<=start+hours*60)}
export function segments(rows,key){
 const result=[];let current=[],prev=null;
 for(const row of rows){
  const v=val(row[key]);
  if(v===null||(prev!==null&&row.t-prev>120000)){if(current.length)result.push(current);current=[];}
  if(v!==null){current.push([row.minute,v]);prev=row.t;}else prev=null;
 }
 if(current.length)result.push(current);return result;
}
export function axis(rows,group){
 if(group.unit==="%")return [0,100];
 let min=0,max=0;for(const r of rows)for(const [key] of group.series){const v=val(r[key]);if(v!==null){min=Math.min(min,v/group.factor);max=Math.max(max,v/group.factor);}}
 if(min===max)return [0,1];
 const rough=(max-min)/4,base=10**Math.floor(Math.log10(rough)),step=([1,2,2.5,5,10].find(x=>x*base>=rough)||10)*base;
 return [Math.floor(min/step)*step,Math.ceil(max/step)*step];
}
export function nearest(rows,minute){
 if(!rows.length)return -1;let lo=0,hi=rows.length-1;
 while(lo<hi){const m=(lo+hi)>>1;if(rows[m].minute<minute)lo=m+1;else hi=m}
 return lo>0&&Math.abs(rows[lo-1].minute-minute)<=Math.abs(rows[lo].minute-minute)?lo-1:lo;
}
const svgNS="http://www.w3.org/2000/svg";
const fmt=(n,d=2)=>n===null?"—":n.toLocaleString("en-ZA",{maximumFractionDigits:d,minimumFractionDigits:0});
export function mountIntraday(api){
 const $=id=>document.getElementById(id);
 const ui={date:$("rawDate"),source:$("rawSource"),load:$("rawLoad"),prev:$("rawPrev"),next:$("rawNext"),group:$("rawGroup"),zoom:$("rawZoom"),pan:$("rawPan"),panLabel:$("rawPanLabel"),pick:$("rawPick"),graph:$("rawGraph"),legend:$("rawLegend"),readout:$("rawReadout"),status:$("rawStatus"),meta:$("rawMeta"),inspectLabel:$("rawInspectLabel")};
 let rows=[],visible=[],day="",first="",last="",seq=0,active=false,marker=null,chartX=null,loadedSource="original";
 const element=(name,text,cls)=>{const n=document.createElement(name);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 function svg(name,attrs,parent){const n=document.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(parent)parent.append(n);return n}
 function note(message,error=false){ui.status.textContent=message;ui.status.classList.toggle("error",error)}
 function clearPlot(){rows=[];visible=[];day="";marker=null;chartX=null;for(const n of [ui.graph,ui.legend,ui.readout])n.replaceChildren();ui.meta.textContent="";ui.inspectLabel.textContent="No reading selected";ui.pick.disabled=true;ui.zoom.disabled=true;ui.pan.disabled=true;ui.panLabel.textContent="Full day";}
 function buttons(){ui.load.disabled=!first||!last||active;ui.prev.disabled=!first||!ui.date.value||ui.date.value<=first||active;ui.next.disabled=!last||!ui.date.value||ui.date.value>=last||active;ui.date.disabled=active||!first}
 function setBounds(days){first=days[0]?.day||"";last=days.at(-1)?.day||"";ui.date.min=first;ui.date.max=last;if(!ui.date.value||ui.date.value<first||ui.date.value>last){seq++;active=false;clearPlot();ui.date.value=last;note("Select a date and load its recorded readings.")}buttons()}
 function reset(){seq++;active=false;first="";last="";ui.date.value="";ui.date.min="";ui.date.max="";ui.source.value="original";loadedSource="original";ui.group.value="power";ui.zoom.value="24";ui.pan.value="0";ui.pick.value="0";clearPlot();note("Select a date and load its recorded readings.");buttons()}
 function inspect(i){
  const r=visible[i];if(!r){ui.readout.replaceChildren();ui.inspectLabel.textContent="No recorded readings in this window";if(marker)marker.setAttribute("visibility","hidden");return}
  ui.pick.value=String(i);const group=groups[ui.group.value]||groups.power;
  const stamp=new Date(r.t+7200000).toISOString().slice(11,19);
  ui.inspectLabel.textContent=stamp+" SAST · "+(loadedSource==="recovery"?"recovered minute mean":"original sample");
  const title=element("strong",day+" · "+stamp),grid=element("div",undefined,"raw-values");
  for(const [key,label,color] of group.series){const box=element("div"),name=element("span",label,"small"),value=element("strong",r[key]===null?"No reading":fmt(r[key]/group.factor,group.unit==="kW"?3:2)+" "+group.unit);value.style.color=color;box.append(name,value);grid.append(box)}
  ui.readout.replaceChildren(title,grid);
  if(marker&&chartX){const x=chartX(r.minute);marker.setAttribute("x1",x);marker.setAttribute("x2",x);marker.setAttribute("visibility","visible")}
 }
 function draw(preferred=null){
  if(!day)return;const group=groups[ui.group.value]||groups.power,hours=Number(ui.zoom.value)||24,maxPan=1440-hours*60;
  ui.pan.max=String(maxPan);ui.pan.value=String(Math.max(0,Math.min(maxPan,Number(ui.pan.value)||0)));ui.pan.disabled=maxPan===0||!rows.length;ui.zoom.disabled=!rows.length;
  const start=Number(ui.pan.value),end=start+hours*60;ui.panLabel.textContent=timeLabel(start)+" – "+timeLabel(end)+" SAST";visible=visibleRows(rows,start,hours);
  ui.legend.replaceChildren(...group.series.map(([k,label,color])=>{const box=element("span"),dot=element("i");dot.style.background=color;box.append(dot,element("span",label));return box}));
  ui.graph.replaceChildren();marker=null;chartX=null;
  if(!visible.length){ui.graph.append(element("p","No recorded samples in this window.","small"));ui.pick.disabled=true;inspect(-1);return}
  const W=640,H=280,L=53,R=15,T=12,B=36,[low,high]=axis(visible,group),x=m=>L+(m-start)/(end-start)*(W-L-R),y=v=>T+(high-v/group.factor)/(high-low)*(H-T-B);
  const s=svg("svg",{viewBox:"0 0 "+W+" "+H,role:"img","aria-label":"Historical "+group.unit+" chart, "+day},ui.graph);
  for(let i=0;i<=4;i++){const a=low+(high-low)*i/4,yy=y(a*group.factor);svg("line",{x1:L,x2:W-R,y1:yy,y2:yy,stroke:"var(--line)","stroke-width":1},s);const l=svg("text",{x:L-7,y:yy+4,"text-anchor":"end",fill:"var(--mut)","font-size":15},s);l.textContent=fmt(a,2)}
  for(let i=0;i<=4;i++){const m=start+(end-start)*i/4,xx=x(m);svg("line",{x1:xx,x2:xx,y1:T,y2:H-B,stroke:"var(--line)","stroke-width":1},s);const l=svg("text",{x:xx,y:H-15,"text-anchor":i===0?"start":i===4?"end":"middle",fill:"var(--mut)","font-size":15},s);l.textContent=timeLabel(m)}
  if(low<0&&high>0)svg("line",{x1:L,x2:W-R,y1:y(0),y2:y(0),stroke:"#718096","stroke-dasharray":"4 4"},s);
  let observed=false;
  for(const [key,label,color] of group.series){
   const parts=segments(visible,key);if(parts.length)observed=true;
   const path=parts.map(part=>part.map(([m,v],i)=>(i?"L":"M")+x(m).toFixed(2)+" "+y(v).toFixed(2)).join(" ")+(part.length===1?" l0.01 0":"")).join(" ");
   if(path)svg("path",{d:path,fill:"none",stroke:color,"stroke-width":1.5,"stroke-linecap":"round","stroke-linejoin":"round","vector-effect":"non-scaling-stroke"},s);
  }
  if(!observed){const l=svg("text",{x:W/2,y:H/2,"text-anchor":"middle",fill:"var(--mut)","font-size":18},s);l.textContent="Selected sensors have no readings"}
  marker=svg("line",{x1:L,x2:L,y1:T,y2:H-B,stroke:"var(--ink)","stroke-width":1,"stroke-dasharray":"4 4",visibility:"hidden"},s);chartX=x;
  s.addEventListener("click",e=>{const b=s.getBoundingClientRect();if(!b.width)return;const px=(e.clientX-b.left)*W/b.width;if(px<L||px>W-R)return;const m=start+(px-L)/(W-L-R)*(end-start);const i=nearest(visible,m);if(i>=0)inspect(i)});
  ui.pick.min="0";ui.pick.max=String(visible.length-1);ui.pick.disabled=visible.length<2;inspect(nearest(visible,preferred===null?visible[0].minute:preferred));
 }
 async function load(){
  const selected=ui.date.value;if(!first||!last||selected<first||selected>last){note("Choose a date within the available history.",true);return}
  try{bounds(selected)}catch(e){note(e.message,true);return}
  const id=++seq,source=ui.source.value;active=true;clearPlot();buttons();note("Loading historical readings…");
  try{const result=await fetchDay(api,selected,()=>id===seq,source);if(id!==seq||result===null)return;rows=result;day=selected;loadedSource=source;ui.zoom.value="24";ui.pan.value="0";
   if(!rows.length){note(source==="recovery"?"No separate gap-recovery readings for this date.":"No raw telemetry was recorded on this date.");return}
   const firstTime=new Date(rows[0].t+7200000).toISOString().slice(11,19),lastTime=new Date(rows.at(-1).t+7200000).toISOString().slice(11,19);
   ui.meta.textContent=rows.length.toLocaleString("en-ZA")+" timestamps · "+firstTime+" – "+lastTime+" SAST · "+(source==="recovery"?"Recovered minute means only; original readings remain separate":rows[0].minute>2||rows.at(-1).minute<1438?"Partial day span":"Day span covered; gaps may remain");
   note("");draw();
  }catch(e){if(id===seq)note("Could not load date: "+e.message,true)}
  finally{if(id===seq){active=false;buttons()}}
 }
 function move(delta){try{const b=bounds(ui.date.value),target=new Date(b.start+7200000+delta*DAY).toISOString().slice(0,10);if(target>=first&&target<=last){ui.date.value=target;return load()}}catch(e){note(e.message,true)}}
 ui.load.addEventListener("click",load);ui.prev.addEventListener("click",()=>move(-1));ui.next.addEventListener("click",()=>move(1));
 ui.date.addEventListener("change",()=>{seq++;active=false;clearPlot();note("Load the selected historical day.");buttons()});
 ui.source.addEventListener("change",()=>{seq++;active=false;clearPlot();note("Load the selected data source.");buttons()});
 ui.group.addEventListener("change",()=>draw(visible[Number(ui.pick.value)]?.minute??null));
 ui.zoom.addEventListener("change",()=>{const selected=visible[Number(ui.pick.value)]?.minute??720;const h=Number(ui.zoom.value);ui.pan.value=String(Math.max(0,Math.min(1440-h*60,Math.round(selected-h*30))));draw(selected)});
 ui.pan.addEventListener("input",()=>draw());ui.pick.addEventListener("input",()=>inspect(Number(ui.pick.value)));
 reset();return {setBounds,reset,load};
}
