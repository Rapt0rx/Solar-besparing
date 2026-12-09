import {prepaidMonth,renderProductionHistory,monthComparison,renderDailySummary,reportRange,importHealth,moveReportAnchor} from "./design.js?v=2.9.3";
import {URL as PROJECT_URL,PUBLIC_KEY} from "./config.js";
import {number,dayRange,summarize,entryPayload} from "./model.js";
import {financialModel} from "./finance.js";
import {quote,tariffRates,purchaseAnalysis,prepaidForecast,roiProjection} from "./financial-tools.js?v=2.4.3";
import {energyDetail} from "./detail.js";
import {overviewMonths,monthlyOverview,preferredMonth} from "./overview.js?v=2.6.0";
import {utilityHistory,entryPreview} from "./utilities.js?v=2.5.0";
import {summarizeLosses,opportunityValue} from "./losses.js?v=2.8.0";
import {parseTelemetry} from "./import.js";
import {mountIntraday} from "./intraday.js?v=2.9.2";
import {performance} from "./performance.js?v=2.5.1";
const $=id=>document.getElementById(id);
const getPref=k=>{try{return localStorage.getItem("solar-ui-"+k)}catch{return null}};
const setPref=(k,v)=>{try{localStorage.setItem("solar-ui-"+k,v)}catch{}};
function setTheme(v){document.documentElement.dataset.theme=v==="light"?"light":"dark";$("themeToggle").textContent=v==="light"?"Dark mode":"Light mode";setPref("theme",document.documentElement.dataset.theme)}
const state={session:null,epoch:0,period:"month",custom:null,anchor:null,lastRefresh:null,refreshError:false,sensor:"all",selectedDay:null,page:"home",solarTab:"analysis",overviewMonth:null,data:null,busy:false,refresh:null,loadId:0};
const fmt=(v,d=1)=>number(v)===null?"—":Number(v).toLocaleString("en-ZA",{minimumFractionDigits:d,maximumFractionDigits:d});
const money=v=>number(v)===null?"—":"R "+fmt(v,2);
const quantity=(v,unit,d=1)=>number(v)===null?"—":fmt(v,d)+" "+unit;
const localDate=t=>new Date(t).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg",dateStyle:"short",timeStyle:"short"});
const localNow=()=>new Date(Date.now()+7200000).toISOString().slice(0,16);
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function status(id,message,error=false){$(id).textContent=message;$(id).classList.toggle("error",error)}
function clearData(){$("lossRate").value="";$("lossValue").textContent="—";intraday.reset();resetPerformance();resetFinanceTools();state.data=null;state.anchor=null;state.lastRefresh=null;state.refreshError=false;$("systemHealth").replaceChildren();$("healthStatus").textContent="";$("periodAnchor").hidden=true;state.overviewMonth=null;state.solarTab="analysis";$("overviewMonth").replaceChildren();for(const id of ["monthlySolar","monthlyHome","monthlyGrid","monthlyPrepaid","monthlyBest","monthlyWater","monthlyAverage","waterPageWater","waterPageAverage"]){$(id).textContent="—";$(id+"Note").textContent=""}$("latestPrepaid").textContent="—";$("latestPrepaidNote").textContent="";$("sunReadout").textContent="";$("sunDaySummary").replaceChildren();for(const id of ["monthlySolarCompare","monthlyHomeCompare","monthlyGridCompare","monthlyPrepaidCompare","monthlyWaterCompare"])$(id).textContent="";$("sunCaption").textContent="";$("sunInspect").disabled=true;$("sunInspect").oninput=null;$("sunRange").value="0";$("mainCoverage").textContent="";$("mainPayback").textContent="—";$("mainPaybackRows").replaceChildren();$("mainRecoveryBar").style.width="0%";$("mainPaybackNote").textContent="";$("waterMonthNote").textContent="";state.period="month";state.custom=null;state.sensor="all";state.selectedDay=null;$("pageTitle").textContent="Main";$("dateFrom").value="";$("dateTo").value="";status("dateStatus","");$("heroSolar").textContent="—";$("savingHero").textContent="—";$("recoveryPct").textContent="—";$("recoveryBar").style.width="0%";for(const id of ["homeCards","homeFlow","heroRange","homeTrend","homeTrendLabel","dailyGraph","graphCaption","graphSelection","chartLegend","recoveryNote","quality","energyCards","energyChart","batteryStats","powerSummary","peakChart","sunChart","thresholdChart","bandChart","monthlyEnergy","socChart","mpptChart","voltageSummary","voltageChart","hourlyCaption","hourlyChart","financialCards","purchaseSummary","monthlyFinancialRows","forecastRows","utilityCards","meterRows","waterRows","purchaseRows","connection","systemSpecs","excludedRecords","unexplainedRows","lossCards","lossBalance","lossBattery","lossOpportunity","lossRows","lossNote","lossAdvice","utilityHistoryCards","utilityPeriod","utilityMonths","electricUsageChart","electricIntervals","utilityLoadRows","waterHistoryCards","waterUsageChart","waterIntervals","entryPreview","utilityWarnings"])$(id).replaceChildren();$("periodLabel").textContent="";status("appStatus","");status("entryStatus","")}
function signedOut(message=""){stopTelemetry=true;state.epoch++;$("telemetryFile").value="";$("importTelemetry").disabled=false;$("cancelTelemetry").hidden=true;$("importProgress").hidden=true;$("importProgress").value=0;status("importStatus","");state.session=null;state.refresh=null;state.busy=false;state.loadId++;clearData();$("app").hidden=true;$("nav").hidden=true;$("logout").hidden=true;$("settingsOpen").hidden=true;$("login").hidden=false;$("loginForm").reset();$("entryForm").reset();$("signIn").disabled=false;$("saveEntry").disabled=false;$("refresh").disabled=false;$("overviewRefresh").disabled=false;entryType();status("loginStatus",message,!!message)}
async function request(path,{method="GET",body,token}={}){
 const headers={apikey:PUBLIC_KEY,Accept:"application/json"};if(token)headers.Authorization="Bearer "+token;if(body!==undefined)headers["Content-Type"]="application/json";
 const response=await fetch(PROJECT_URL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(20000)});
 const raw=await response.text();let data;try{data=raw?JSON.parse(raw):null}catch{throw Error("Unexpected server response")}
 if(!response.ok){const e=new Error(response.status===401?"Session or credentials not accepted":data?.message||data?.msg||data?.error_description||"Request failed ("+response.status+")");e.status=response.status;throw e}return data
}
function sessionFrom(data){if(!data?.access_token||!data.refresh_token||!data.user?.id)throw Error("Incomplete sign-in response");return {...data,expiresAt:Date.now()+Math.max(0,Number(data.expires_in)||0)*1000}}
async function accessToken(){
 if(!state.session)throw Error("Sign in first");
 if(state.session.expiresAt>Date.now()+60000)return state.session.access_token;
 if(!state.refresh){const epoch=state.epoch,old=state.session;
  const pending=request("/auth/v1/token?grant_type=refresh_token",{method:"POST",body:{refresh_token:old.refresh_token}}).then(data=>{if(epoch!==state.epoch)throw Error("Session changed");const fresh=sessionFrom(data);if(fresh.user.id!==old.user.id)throw Error("Session identity changed");state.session=fresh;return fresh.access_token}).catch(e=>{if(epoch===state.epoch&&e.status&&e.status<500)signedOut("Session expired. Please sign in again.");throw e});
  state.refresh=pending;pending.finally(()=>{if(state.refresh===pending)state.refresh=null}).catch(()=>{});
 }return state.refresh
}
async function api(path,options={}){const epoch=state.epoch,token=await accessToken();if(epoch!==state.epoch)throw Error("Session changed");try{const result=await request("/rest/v1/"+path,{...options,token});if(epoch!==state.epoch)throw Error("Session changed");return result}catch(e){if(e.status===401&&epoch===state.epoch)signedOut("Session expired. Please sign in again.");throw e}}
async function list(table,select,order){const all=[];let offset=0;for(;;){const query=new URLSearchParams({select,order,limit:"500",offset:String(offset)});const rows=await api(table+"?"+query);if(!Array.isArray(rows))throw Error("Unexpected database response");all.push(...rows);if(!rows.length)return all;if(rows.length>500)throw Error("Unexpected page size");offset+=rows.length;if(offset>100000)throw Error("Reporting history exceeds preview limit")}}
function reconcileReporting(meters,purchases){return {meters:meters.filter(r=>!r.excluded_from_reporting),purchases:purchases.filter(r=>!r.excluded_from_reporting),excludedMeters:meters.filter(r=>r.excluded_from_reporting),excludedPurchases:purchases.filter(r=>r.excluded_from_reporting)}}
async function reload(){const epoch=state.epoch,id=++state.loadId;status("appStatus","Loading private Supabase data…");$("refresh").disabled=true;$("overviewRefresh").disabled=true;
 try{const [settings,days,meters,purchases,tariffs,hourly]=await Promise.all([
 list("solar_settings","installation_cost_zar,timezone,currency,pv_capacity_kwp,inverter_capacity_kw,inverter_model,battery_rated_kwh,battery_model,panel_count,panel_watts,panel_model,expected_daily_pv_kwh,specifications_source,mppt1_panels,mppt2_panels,mppt1_capacity_kwp,mppt2_capacity_kwp,battery_recommended_dod_pct,battery_recommended_energy_kwh,battery_nominal_voltage,battery_capacity_ah,battery_spec_source,battery_min_soc_pct","owner_id.asc"),
 list("solar_daily","day,pv_kwh,load_kwh,grid_import_kwh,pv_covered_seconds,load_covered_seconds,grid_covered_seconds,mppt1_kwh,mppt2_kwh,soc_min_pct,soc_max_pct,pv_peak_w,mppt1_covered_seconds,mppt2_covered_seconds,battery_positive_kwh,battery_negative_kwh,battery_covered_seconds,grid_reverse_kwh,pv_above_seconds,pv_band_kwh,soc_covered_seconds,soc_full_seconds,voltage_covered_seconds,voltage_low_seconds,loss_analysis","day.asc"),
 list("solar_meter_readings","meter_type,recorded_at,reading,unit,source,excluded_from_reporting,exclusion_reason","recorded_at.asc,meter_type.asc"),
 list("solar_purchases","recorded_at,units_kwh,paid_zar,estimated_units,source,receipt_purchased_at,excluded_from_reporting,exclusion_reason","recorded_at.asc"),
 list("solar_tariffs","effective_from,block_start_kwh,rate_zar_per_kwh,verified","effective_from.asc,block_start_kwh.asc"),
 list("solar_hourly_profile","source_from,source_to,hour,pv_mean_kw,load_mean_kw,soc_full_fraction,pv_covered_seconds,load_covered_seconds,soc_covered_seconds","source_to.asc,source_from.asc,hour.asc")
 ]);if(epoch!==state.epoch||id!==state.loadId)return false;
 state.data={settings:settings[0]||null,days,...reconcileReporting(meters,purchases),tariffs,hourly};const months=overviewMonths(days,state.data.meters);if(!months.includes(state.overviewMonth))state.overviewMonth=months.includes(getPref("month"))?getPref("month"):preferredMonth(days,months);seedSpecifications(state.data.settings);intraday.setBounds(days);state.lastRefresh=Date.now();state.refreshError=false;syncDates();render();status("appStatus",days.length?"Data through "+days.at(-1).day+" · refreshed "+localDate(Date.now()):"Connected · no daily data");return true
 }catch(e){if(epoch===state.epoch&&id===state.loadId){state.refreshError=true;status("appStatus","Could not refresh: "+e.message+(state.data?". Previous data remains on screen.":""),true);renderHealth()}return false}finally{if(epoch===state.epoch&&id===state.loadId){$("refresh").disabled=false;$("overviewRefresh").disabled=false}}}
function card(label,value,sub="",cls=""){const c=el("div",undefined,"card");c.append(el("small",label),el("div",value,"value "+cls));if(sub)c.append(el("small",sub));return c}
function cards(id,items){$(id).replaceChildren(...items.map(x=>card(...x)))}
function rows(id,items){$(id).replaceChildren(...items.map(([label,value])=>{const r=el("div",undefined,"row");r.append(el("span",label,"muted"),el("strong",value));return r}))}
function table(id,values){$(id).replaceChildren(...values.map(values=>{const r=el("tr");for(const value of values)r.append(el("td",value));return r}))}
function drawBars(id,groups,series,scale=null){
 const container=$(id);container.replaceChildren();
 if(!groups.length){container.append(el("p","No records for this period.","small"));return}
 const max=scale??groups.reduce((m,g)=>Math.max(m,...series.map(s=>Math.max(0,number(g[s.key])??0))),1e-9);
 const frag=document.createDocumentFragment();
 for(const g of groups){const box=el("div",undefined,"barrow");box.append(el("div",g.label,"small"));
 for(const s of series){const n=number(g[s.key]),line=el("div",undefined,"barlabel");line.append(el("span",s.label),el("span",quantity(n,s.unit,s.decimals??2)));box.append(line);
 if(n!==null){const track=el("div",undefined,"track"),bar=el("i",undefined,s.cls);bar.style.width=Math.max(0,Math.min(100,n/max*100))+"%";track.append(bar);box.append(track)}}
 frag.append(box)}container.append(frag)
}
const hours=v=>number(v)===null?null:Number(v)/3600;
const kw=v=>number(v)===null?null:Number(v)/1000;
let perfCapacity={};
let specsSeeded=false;
function configuredBatteryWindow(settings){
 const rated=number(settings?.battery_rated_kwh),min=number(settings?.battery_min_soc_pct);
 return rated!==null&&rated>0&&min!==null&&min>=0&&min<100?rated*(1-min/100):null;
}
function seedSpecifications(settings){
 if(specsSeeded)return;
 for(const [key,column,id] of [["pv","pv_capacity_kwp","perfPVCap"],["battery","battery_recommended_energy_kwh","perfBatCap"],["mppt1","mppt1_capacity_kwp","perfM1Cap"],["mppt2","mppt2_capacity_kwp","perfM2Cap"]]){
  const rating=key==="battery"?(configuredBatteryWindow(settings)??Number(settings?.[column])):Number(settings?.[column]);if(Number.isFinite(rating)&&rating>0){perfCapacity[key]=rating;$(id).value=String(rating)}
 }
 specsSeeded=true;
}
function resetPerformance(){
 specsSeeded=false;perfCapacity={};for(const id of ["perfPVCap","perfBatCap","perfM1Cap","perfM2Cap"])$(id).value="";
 for(const id of ["perfPeriod","perfSolar","perfBattery","perfSOC","perfMPPT","perfMPPTNote","perfMPPTDays","perfNormalized","perfStatus","perfSplit1","perfSplit2"])$(id).replaceChildren();
 $("perfSplit").hidden=true;$("perfSplit1").style.width="0%";$("perfSplit2").style.width="0%";
}
function renderPerformance(days){
 const p=performance(days,perfCapacity),s=p.solar,b=p.battery,m=p.mppt;
 $("perfPeriod").textContent=p.days+" recorded days · partial coverage excluded from complete-day comparisons";
 cards("perfSolar",[["Average full-day yield",quantity(s.average,"kWh",2),s.fullDays+" complete solar days","sun"],["Best complete day",quantity(s.best?.pv_kwh,"kWh",2),s.best?.day||"No complete days","sun"],["Highest observed peak",quantity(kw(s.peak?.pv_peak_w),"kW",3),s.peak?.day||"No peak data","sun"],["Recorded production",quantity(s.energy,"kWh",2),s.days+" observed days","sun"]]);
 cards("perfBattery",[["Total observed throughput",quantity(b.throughput,"kWh",2),b.days+" observed days","battery"],["Average full-day throughput",quantity(b.averageThroughput,"kWh",2),b.fullDays?b.fullDays+" complete power days":"No complete power days in range","battery"],["Energy charged",quantity(b.positive,"kWh",2),"Positive power · SOC evidence","battery"],["Energy discharged",quantity(b.negative,"kWh",2),"Negative power · SOC evidence","battery"]]);
 rows("perfSOC",[["Observed SOC range",b.observedMin===null?"—":fmt(b.observedMin,0)+"–"+fmt(b.observedMax,0)+"%"],["Mean daily SOC swing",quantity(b.meanDailySwing,"percentage points",1)],["Complete SOC days",String(b.socFullDays)],["Time at SOC ≥99%",quantity(b.fullHours,"h",2)],["Share of observed SOC time at ≥99%",quantity(b.fullFraction,"%",2)],["SOC observation time",quantity(b.socHours,"h",2)]]);
 cards("perfMPPT",[["MPPT 1 · complete days",quantity(m.m1,"kWh",2),m.days+" matched full days","sun"],["MPPT 2 · complete days",quantity(m.m2,"kWh",2),m.days+" matched full days","battery"],["MPPT 1 share",quantity(m.share,"%",2),"Share of combined output","sun"],["Relative output difference",quantity(m.difference,"%",2),"Absolute difference ÷ combined energy","battery"]]);
 $("perfSplit").hidden=m.share===null;
 $("perfSplit1").style.width=(m.share??0)+"%";$("perfSplit2").style.width=(m.share===null?0:100-m.share)+"%";
 $("perfSplit1").textContent=m.share===null?"":fmt(m.share,1)+"%";$("perfSplit2").textContent=m.share===null?"":fmt(100-m.share,1)+"%";
 $("perfMPPTNote").textContent=m.days?m.days+" comparable days; gold MPPT 1 · purple MPPT 2.":"No complete matched MPPT days in this period.";
 drawBars("perfMPPTDays",m.daily.slice().reverse().map(r=>({label:r.day,m1:r.m1,m2:r.m2})),[{key:"m1",label:"MPPT 1",unit:"kWh",cls:"pv"},{key:"m2",label:"MPPT 2",unit:"kWh",cls:"otherbar"}]);
 rows("perfNormalized",[["Specific daily solar yield",quantity(s.specificYield,"kWh/kWp",2)],["Solar capacity factor",quantity(s.capacityFactor,"%",2)],["Observed peak ÷ array rating",quantity(s.peakToRated,"%",2)],["Battery throughput equivalents",fmt(b.throughputEquivalent,2)],["MPPT 1 daily specific yield",quantity(m.yield1,"kWh/kWp",2)],["MPPT 2 daily specific yield",quantity(m.yield2,"kWh/kWp",2)]]);
}
function renderLossValue(){if(!state.data)return;const range=activeRange(state.data.days,state.period,state.custom);const m=summarizeLosses(range.rows);$("lossValue").textContent=money(opportunityValue(m.opportunity_kwh,$("lossRate").value))}
function renderLosses(days){
 const m=summarizeLosses(days);
 cards("lossCards",[["Net balance residual",quantity(m.residual_kwh,"kWh",2),"Not verified physical loss","sun"],["Mean residual power",quantity(m.meanResidualW,"W",0),"During aligned observations","battery"],["Potential unused solar scenario",quantity(m.opportunity_kwh,"kWh",2),m.opportunityDays+" days with scenario; not measured","sun"],["Matched observation time",quantity(hours(m.covered_seconds),"h",2),m.days+" days; "+m.missingDays+" without analysis","home"]]);
 rows("lossBalance",[["Solar input",quantity(m.pv_kwh,"kWh",2)],["Grid input",quantity(m.grid_import_kwh,"kWh",2)],["Battery discharge",quantity(m.discharge_kwh,"kWh",2)],["Household load",quantity(m.load_kwh,"kWh",2)],["Battery charging",quantity(m.charge_kwh,"kWh",2)],["Reverse grid power",quantity(m.grid_reverse_kwh,"kWh",3)],["Net unexplained residual",quantity(m.residual_kwh,"kWh",2)],["Negative interval residual magnitude",quantity(m.negative_residual_kwh,"kWh",2)],["Residual share of inputs",m.residualShare===null?"—":fmt(m.residualShare*100,2)+"%"]]);
 rows("lossBattery",[["Charge energy",quantity(m.charge_kwh,"kWh",2)],["Discharge energy",quantity(m.discharge_kwh,"kWh",2)],["Discharge / charge (not efficiency)",m.throughputRatio===null?"—":fmt(m.throughputRatio*100,2)+"%"],["Complete days with start/end SOC within 2 points",String(m.comparableDays)],["Comparable-day throughput ratio (proxy)",m.comparableRatio===null?"Insufficient comparable days":fmt(m.comparableRatio*100,2)+"%"],["True round-trip efficiency","Not independently measured"]]);
 rows("lossOpportunity",[["Full SOC during 08:00–16:00",quantity(hours(m.full_daylight_seconds),"h",2)],["Time with adequate reference",quantity(hours(m.scenario_seconds),"h",2)],["Reference-gap scenario",quantity(m.opportunity_kwh,"kWh",2)],["Days without scenario",String(m.days-m.opportunityDays)]]);
 table("lossRows",m.daily.slice().reverse().map(r=>[r.day,quantity(hours(r.covered_seconds),"h",2),fmt(r.residual_kwh,2),fmt(r.opportunity_kwh,2)]));
 $("lossNote").textContent="Aligned historical intervals and minute means; "+m.missingDays+" days without balance analysis. "+(m.days-m.opportunityDays)+" analyzed days have no unused-solar scenario. Historical scenario values retain their original reference. Recovered SOC endpoints are withheld where not comparable.";
 $("lossAdvice").textContent=m.opportunity_kwh>0?"Inspect full-battery hours in the 24-hour explorer. Consider moving flexible loads (e.g. pool pump, water heating, laundry) into sunny hours if safe and within equipment ratings. Actual benefit depends on demand and weather.":"No quantified reference gap for this selection; inspect historical solar and battery charts.";
 renderLossValue();
}
function renderDetail(days,hourly,s){
 const t=energyDetail(days),dayLabel=d=>d.day+([d.pv_covered_seconds,d.load_covered_seconds,d.grid_covered_seconds].some(v=>number(v)!==86400)?" · partial":"");
 const history=[...days].reverse();
 rows("powerSummary",[["Highest observed peak",t.peak?quantity(kw(t.peak.pv_peak_w),"kW",3)+" · "+t.peak.day:"—"],["Power duration records",t.aboveDays+" of "+days.length+" days"],["Energy band records",t.bandDays+" of "+days.length+" days"]]);
 drawBars("peakChart",history.map(d=>({label:dayLabel(d),peak:kw(d.pv_peak_w)})),[{key:"peak",label:"Peak",unit:"kW",cls:"pv"}]);
 renderProductionHistory(state.data.days,localNow().slice(0,10));
 const thresholdNames=["100 W","500 W","1 kW","2 kW","3 kW","4 kW","5 kW","6 kW","7 kW"];
 drawBars("thresholdChart",t.above?thresholdNames.map((label,i)=>({label,value:hours(t.above[i])})):[],[{key:"value",label:"Total observed",unit:"h",cls:"pv"}]);
 const bandNames=["0–<1 kW","1–<2 kW","2–<3 kW","3–<4 kW","4–<5 kW","5–<6 kW","6–<7 kW","7 kW and above"];
 drawBars("bandChart",t.bands?bandNames.map((label,i)=>({label,value:t.bands[i]})):[],[{key:"value",label:"Generated",unit:"kWh",cls:"pv"}]);
 table("monthlyEnergy",t.months.slice().reverse().map(m=>[m.month,String(m.days),fmt(m.pv,2),fmt(m.load,2),fmt(m.grid,2)]));
 rows("batteryStats",[["MPPT 1",quantity(s.mppt1,"kWh",2)],["MPPT 2",quantity(s.mppt2,"kWh",2)],["MPPT 1 share (equal coverage days)",t.mpptShare===null?"—":fmt(t.mpptShare*100,2)+"% · "+t.mpptDays+" days"],["Lowest observed battery SOC",quantity(s.socMin,"%",0)],["Highest observed battery SOC",quantity(s.socMax,"%",0)],["Time at SOC ≥99%",quantity(hours(t.fullSeconds),"h",2)],["SOC observation time",quantity(hours(t.socSeconds),"h",2)],["Battery positive power energy",quantity(t.batteryPositive,"kWh",2)],["Battery negative power energy",quantity(t.batteryNegative,"kWh",2)]]);
 const soc=$("socChart");soc.replaceChildren();
 for(const d of history){const box=el("div",undefined,"barrow"),mn=number(d.soc_min_pct),mx=number(d.soc_max_pct);box.append(el("div",d.day+(number(d.soc_covered_seconds)!==86400?" · incomplete SOC time":""),"small"));box.append(el("div",mn===null||mx===null?"Range unavailable":fmt(mn,0)+"–"+fmt(mx,0)+"%","barlabel"));
 if(mn!==null&&mx!==null&&mn>=0&&mx<=100&&mx>=mn){const track=el("div",undefined,"soc-range"),bar=el("i");bar.style.left=mn+"%";bar.style.width=(mx-mn)+"%";track.append(bar);box.append(track)}box.append(el("div","Time at ≥99%: "+quantity(hours(d.soc_full_seconds),"h",2),"small"));soc.append(box)}
 if(!history.length)soc.append(el("p","No battery records for this period.","small"));
 drawBars("mpptChart",history.map(d=>({label:d.day+(number(d.mppt1_covered_seconds)!==86400||number(d.mppt2_covered_seconds)!==86400?" · partial":""),m1:d.mppt1_kwh,m2:d.mppt2_kwh})),[{key:"m1",label:"MPPT 1",unit:"kWh",cls:"pv"},{key:"m2",label:"MPPT 2",unit:"kWh",cls:"otherbar"}]);
 rows("voltageSummary",[["Observed time below 50 V",quantity(hours(t.lowSeconds),"h",2)],["Voltage observation time",quantity(hours(t.voltageSeconds),"h",2)],["Reverse grid power energy",quantity(t.reverseGrid,"kWh",3)]]);
 drawBars("voltageChart",history.map(d=>({label:d.day+(number(d.voltage_covered_seconds)!==86400?" · incomplete":""),low:hours(d.voltage_low_seconds),covered:hours(d.voltage_covered_seconds)})),[{key:"low",label:"Below 50 V",unit:"h",cls:"gridbar"},{key:"covered",label:"Observed",unit:"h",cls:"batbar"}],24);
 const last=hourly.at(-1),profile=last?hourly.filter(r=>r.source_from===last.source_from&&r.source_to===last.source_to).sort((a,b)=>a.hour-b.hour):[];
 $("hourlyCaption").textContent=last?last.source_from+" – "+last.source_to+" · SAST · all recorded dates; independent of date filter":"Hourly history unavailable";
 drawBars("hourlyChart",profile.map(r=>({label:String(r.hour).padStart(2,"0")+":00",pv:r.pv_covered_seconds>0?r.pv_mean_kw:null,load:r.load_covered_seconds>0?r.load_mean_kw:null})),[{key:"pv",label:"Solar mean",unit:"kW",cls:"pv"},{key:"load",label:"Load mean",unit:"kW",cls:"use"}]);
 for(const [i,box] of Array.from($("hourlyChart").children).entries()){const r=profile[i];if(!r)continue;const fraction=number(r.soc_full_fraction);const p=r.soc_covered_seconds>0&&fraction!==null?fraction*100:null;box.append(el("div","SOC ≥99%: "+quantity(p,"%",1),"small"));if(p!==null){const track=el("div",undefined,"track"),bar=el("i",undefined,"batbar");bar.style.width=Math.min(100,Math.max(0,p))+"%";track.append(bar);box.append(track)}}
}
function activeRange(days,period,custom){return reportRange(days,state.overviewMonth,period,custom,state.anchor)}
function syncDates(){
 const days=state.data?.days||[],first=days[0]?.day||"",last=days.at(-1)?.day||"";
 for(const id of ["dateFrom","dateTo"]){$(id).min=first;$(id).max=last;$(id).disabled=!last}
 $("applyDates").disabled=!last;
 if(!last){$("dateFrom").value="";$("dateTo").value="";$("periodAnchor").hidden=true;return}
 const range=activeRange(days,state.period,state.custom);
 const anchored=["day","week"].includes(state.period);$("periodAnchor").hidden=!anchored;$("periodBack").disabled=!range.end||range.end<=first;$("periodForward").disabled=!range.end||range.end>=last;$("periodAnchorLabel").textContent=range.end?(state.period==="day"?range.end:range.start+" – "+range.end):"No recorded dates";
 $("dateFrom").value=!range.start?first:range.start<first?first:range.start>last?last:range.start;
 $("dateTo").value=!range.end?last:range.end>last?last:range.end<first?first:range.end;
}
const partialDay=d=>["pv_covered_seconds","load_covered_seconds","grid_covered_seconds"].some(k=>number(d[k])!==86400);
const chartSeries={all:[["pv_kwh","Solar","pv"],["load_kwh","Home","use"]],solar:[["pv_kwh","Solar","pv"]],load:[["load_kwh","Home","use"]],mppt:[["mppt1_kwh","MPPT 1","pv"],["mppt2_kwh","MPPT 2","otherbar"]]};
function selectChartDay(day,series){
 state.selectedDay=day.day;const out=$("graphSelection");renderDailySummary(out,day);
 if(state.sensor==="mppt")for(const [key,label] of series)out.append(el("span",label+" · "+quantity(day[key],"kWh",2),"small"));
 const incomplete=state.sensor==="mppt"?["mppt1_covered_seconds","mppt2_covered_seconds"].some(k=>number(day[k])!==86400):partialDay(day);
 out.append(el("span",incomplete?"Some selected sensor coverage is below 100%":"Full selected sensor coverage","small"));
 $("dailyGraph").querySelectorAll("button[data-day]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.day===day.day)));
}
function renderGraph(days){
 const series=chartSeries[state.sensor]||chartSeries.all,shown=days.slice(-60),legend=$("chartLegend"),out=$("dailyGraph");
 legend.replaceChildren(...series.map(([key,label,cls])=>{const span=el("span");span.append(el("i",undefined,cls),el("span",label));return span}));
 document.querySelectorAll("[data-sensor]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.sensor===state.sensor)));
 out.replaceChildren();$("graphSelection").replaceChildren();
 if(!shown.length){$("graphCaption").textContent="No daily readings in this period.";return}
 const max=Math.max(1,...shown.flatMap(d=>series.map(([k])=>number(d[k])??0))),columns=el("div",undefined,"chart-columns");
 for(const day of shown){
  const b=el("button",undefined,"chart-day");b.type="button";b.dataset.day=day.day;
  const bars=el("div",undefined,"column-bars");const accessible=[day.day];
  for(const [key,label,cls] of series){const v=number(day[key]),bar=el("i",undefined,v===null?"missing":cls);if(v!==null)bar.style.height=Math.max(0,Math.min(100,v/max*100))+"%";bars.append(bar);accessible.push(label+" "+quantity(v,"kWh",2))}
  const incomplete=state.sensor==="mppt"?["mppt1_covered_seconds","mppt2_covered_seconds"].some(k=>number(day[k])!==86400):partialDay(day);
  b.setAttribute("aria-label",accessible.join(", ")+(incomplete?", partial coverage":""));b.append(bars,el("span",day.day.slice(5)+(incomplete?" *":""),incomplete?"partial-mark":""));b.addEventListener("click",()=>selectChartDay(day,series));columns.append(b);
 }
 out.append(columns);
 $("graphCaption").textContent=(days.length>60?"Latest 60 recorded days in selected period; totals use full period. ":"")+"Scale 0–"+fmt(max,1)+" kWh. * Partial coverage. Swipe to scroll; select a day for values.";
 selectChartDay(shown.find(d=>d.day===state.selectedDay)||shown.at(-1),series);
 const chosen=Array.from(columns.children).find(b=>b.dataset.day===state.selectedDay);if(chosen&&out.clientWidth>0)out.scrollLeft=Math.max(0,chosen.offsetLeft-columns.offsetLeft-out.clientWidth/2+chosen.offsetWidth/2);
}
function renderHomeTrend(days){
 const recent=days.slice(-7),max=Math.max(1,...recent.map(d=>number(d.pv_kwh)??0));
 $("homeTrend").replaceChildren(...recent.map(d=>{const n=number(d.pv_kwh),b=el("i",undefined,n===null?"missing":"");b.style.height=n===null?"4px":Math.max(0,n/max*100)+"%";b.title=d.day+": "+quantity(n,"kWh",2);return b}));
 $("homeTrendLabel").textContent=recent.length>1?recent[0].day+" – "+recent.at(-1).day+" · latest "+recent.length+" recorded days":recent.length?recent[0].day+" · recorded generation":"No recorded generation";
}
function resetFinanceTools(){
 for(const id of ["financeEvidence","financeMonths","monthlyCashRows","forecastBasis","roiDetails","quoteMonth","quoteRows","quoteResult","quoteStatus","prepaidEstimate","prepaidNote","quoteHint"])$(id).replaceChildren();
 $("quotePrior").value="";$("quoteAmount").value="";$("quoteMode").value="money";$("quoteMonth").value="";$("quoteCalculate").disabled=true;
}
function updateQuoteHint(){
 if(!state.data)return;
 const month=$("quoteMonth").value,t=tariffRates(state.data.tariffs,month);
 const purchases=purchaseAnalysis(state.data.purchases).monthly.find(m=>m.month===month);
 $("quoteHint").textContent=t?(t.verified?"Cross-checked tariff":"Provisional tariff")+" · VAT-inclusive energy rates. "+(purchases&&purchases.units!==null?"Recorded purchases in this month: "+quantity(purchases.units,"kWh",2)+". This is historical evidence, not a confirmed current tariff position.":"No purchases recorded for this month."):"No complete tariff schedule for this month.";
}
function runQuote(){
 if(!state.data)return;
 const month=$("quoteMonth").value,prior=number($("quotePrior").value),amount=number($("quoteAmount").value),mode=$("quoteMode").value;
 $("quoteRows").replaceChildren();$("quoteResult").replaceChildren();
 const q=quote(state.data.tariffs,month,prior,amount,mode);
 if(!q){status("quoteStatus","Enter non-negative prior monthly units and a purchase amount, with a complete tariff month.",true);return}
 status("quoteStatus",(q.verified?"Cross-checked":"Provisional")+" energy tariff · estimate only");
 rows("quoteResult",[["Additional units",quantity(q.units,"kWh",2)],["Energy cost",money(q.cost)],["Average price",q.units>0?money(q.cost/q.units)+"/kWh":"—"]]);
 table("quoteRows",q.blocks.map(b=>[String(b.block),fmt(b.units,3),fmt(b.rate,4),money(b.cost)]));
}
function renderFinanceTools(d,fin,cost){
 const p=purchaseAnalysis(d.purchases,fin.months),roi=roiProjection(fin,cost),latest=prepaidForecast(d.meters,d.purchases);
 cards("financeEvidence",[["Receipt-backed spending",money(p.receiptPaid),p.receipts+" matched receipts","home"],["Receipt-backed units",quantity(p.receiptUnits,"kWh",2),"Confirmed units","battery"],["All known cash spending",money(p.paid),p.known+" recorded amounts","home"],["Unknown purchase amounts",String(p.unknown),"Excluded from cash totals","gridpower"]]);
 rows("roiDetails",[["Installation investment",money(cost)],["Modelled recovered amount",money(fin.saving)],["Remaining modelled investment",money(roi.remaining)],["Remaining years at annual scenario",roi.remainingYears===null?"—":fmt(roi.remainingYears,2)+" years"],["Simple total payback",fin.payback===null?"—":fmt(fin.payback,2)+" years"]]);
 drawBars("financeMonths",fin.months.map(m=>({label:m.month+(m.partial?" · partial":""),before:m.without,after:m.withSolar})),[{key:"before",label:"Without solar · estimate",unit:"ZAR",cls:"pv"},{key:"after",label:"With solar · estimate",unit:"ZAR",cls:"use"}]);
 table("monthlyCashRows",p.monthly.slice().reverse().map(m=>[m.month,m.purchases.length?money(m.paid):"No purchases recorded",quantity(m.units,"kWh",2),String(m.unknown),String(m.receipts)]));
 const verified=fin.forecast.filter(m=>tariffRates(d.tariffs,m.month)?.verified).length;
 rows("forecastBasis",[["Complete load/grid days",String(fin.fullDays)],["Average daily household use",quantity(fin.avgLoad,"kWh",2)],["Average daily grid import",quantity(fin.avgGrid,"kWh",3)],["Cross-checked forecast months",verified+" of "+fin.forecast.length],["Projected annual avoided cost",money(fin.annual)]]);
 const selected=$("quoteMonth").value,months=[...new Set(d.tariffs.map(t=>t.effective_from.slice(0,7)))].filter(m=>tariffRates(d.tariffs,m)).sort();
 const opts=months.map(m=>{const opt=el("option",m+(tariffRates(d.tariffs,m).verified?"":" · provisional"));opt.value=m;return opt});
 $("quoteMonth").replaceChildren(...opts);const preferred=d.days.at(-1)?.day.slice(0,7);
 $("quoteMonth").value=months.includes(selected)?selected:months.includes(preferred)?preferred:months.at(-1)||"";
 $("quoteCalculate").disabled=!months.length;updateQuoteHint();$("quoteRows").replaceChildren();$("quoteResult").replaceChildren();status("quoteStatus","");
 rows("prepaidEstimate",[["Last recorded balance",quantity(latest.balance,"kWh",2)],["Recorded at",latest.asOf?localDate(latest.asOf):"—"],["Observation interval",latest.span===null||latest.span===undefined?"—":fmt(latest.span,1)+" days"],["Recorded usage rate",quantity(latest.rate,"kWh/day",4)],["Estimated days from reading",latest.daysLeft==null?"—":fmt(latest.daysLeft,1)],["Estimated depletion date",latest.emptyAt?localDate(latest.emptyAt):"—"]]);
 $("prepaidNote").textContent=latest.status+(latest.from?" · From "+localDate(latest.from):"");
}
function updateEntryPreview(){
 const elp=$("entryPreview");
 elp.replaceChildren();
 if(!state.data)return;
 const kind=$("kind").value;
 const p=entryPreview(state.data.meters,{kind,time:$("when").value,reading:$("reading").value,units:$("units").value});
 if(!p)return;
 elp.append(el("div",p.message,p.status==="unresolved"||p.status==="duplicate"?"entry-warning":"small"));
 if(p.previous!==null&&p.previous!==undefined)elp.append(el("div","Previous reading: "+localDate(p.previousTime)+" · "+quantity(p.previous,kind==="water"?"raw units":"kWh",kind==="water"?0:2),"small"));
 if(p.change!==null&&p.change!==undefined)elp.append(el("strong",quantity(p.change,kind==="water"?"raw units":"kWh",kind==="water"?0:2)+" since previous reading"));
 if(p.next)elp.append(el("div","A later reading exists on "+localDate(p.next)+". Check both neighboring intervals after saving.","entry-warning"));
}
function renderUtilities(d){
 const u=utilityHistory(d.meters,d.purchases);
 $("utilityPeriod").textContent=u.opening&&u.last?localDate(u.opening.time)+" – "+localDate(u.last.time)+" · active PowerTrack history":"No active electricity readings";
 cards("utilityHistoryCards",[["Prepaid consumption",quantity(u.knownUse,"kWh",2),"Reconciled intervals only","home"],["Interval-average usage",quantity(u.averageUse,"kWh/day",2),fmt(u.observedDays,2)+" reconciled days","home"],["Opening balance",quantity(u.opening?.balance,"kWh",2),"First active reading","gridpower"],["Unresolved intervals",String(u.unresolved),u.resolved+" reconciled of "+u.intervals.length,"sun"]]);
 const warnings=[];
 if(u.unresolved)warnings.push(u.unresolved+" unresolved interval(s) excluded from consumption totals.");
 const conflicts=u.loadedRows.filter(p=>p.receiptAfterLoad).length;
 if(conflicts)warnings.push(conflicts+" receipt timestamp(s) follow their recorded loading timestamp. Original times retained; receipt time does not determine electricity availability.");
 const unmatched=u.loadedRows.filter(p=>p.status==="No matching meter reading"||p.status==="Unverified units").length;
 if(unmatched)warnings.push(unmatched+" loading record(s) need reconciliation.");
 $("utilityWarnings").replaceChildren(...warnings.map(w=>el("p",w,"entry-warning")));
 table("utilityMonths",u.months.slice().reverse().map(m=>[m.month,quantity(m.withinMonthUse,"kWh",2),quantity(m.crossMonthUse,"kWh",2),quantity(m.loadedUnits,"kWh",2),money(m.knownPaid),String(m.unknownCash),String(m.undatedCash),String(m.unresolved)]));
 drawBars("electricUsageChart",u.intervals.slice(-30).map(r=>({label:localDate(r.after.time)+(r.use===null?" · unresolved":""),rate:r.rate})),[{key:"rate",label:"Average over reading interval",unit:"kWh/day",cls:"use",decimals:2}]);
 table("electricIntervals",u.intervals.slice().reverse().map(r=>[localDate(r.before.time),localDate(r.after.time),fmt(r.before.balance,2),fmt(r.after.balance,2),fmt(r.loaded,2),fmt(r.use,2),fmt(r.days,3),r.status]));
 table("utilityLoadRows",u.loadedRows.slice().reverse().map(p=>[localDate(p.recorded_at),p.receipt_purchased_at?localDate(p.receipt_purchased_at):"Not recorded",fmt(p.units,2),fmt(p.before,2),fmt(p.after,2),fmt(p.netRise,2),fmt(p.intervalUse,2),money(p.paid),p.status+(p.receiptAfterLoad?" · receipt later than recorded load":"")]));
 cards("waterHistoryCards",[["Observed water use",quantity(u.waterUse,"raw units",0),"No litre conversion assumed","water-color"],["Interval-average change",quantity(u.waterAverage,"raw units/day",1),fmt(u.waterDays,2)+" reconciled days","water-color"],["Reading count",String(u.water.length),u.water.length?localDate(u.water[0].time)+" – "+localDate(u.water.at(-1).time):"No water readings"],["Unresolved intervals",String(u.waterUnresolved),"Decreases/resets not counted"]]);
 drawBars("waterUsageChart",u.waterIntervals.slice(-30).map(r=>({label:localDate(r.after.time)+(r.use===null?" · unresolved":""),rate:r.rate})),[{key:"rate",label:"Interval-average change",unit:"raw units/day",cls:"waterbar",decimals:1}]);
 table("waterIntervals",u.waterIntervals.slice().reverse().map(r=>[localDate(r.before.time),localDate(r.after.time),fmt(r.before.balance,0),fmt(r.after.balance,0),fmt(r.use,0),fmt(r.days,3),r.status]));
 updateEntryPreview();
}
function renderMonthly(){
 if(!state.data)return;
 const d=state.data,months=overviewMonths(d.days,d.meters),select=$("overviewMonth");
 if(!months.includes(state.overviewMonth))state.overviewMonth=preferredMonth(d.days,months);
 const current=Array.from(select.options||[]).map(o=>o.value);
 if(current.join(",")!==months.join(","))select.replaceChildren(...months.map(m=>{const o=el("option",new Date(m+"-01T12:00:00Z").toLocaleDateString("en-ZA",{month:"long",year:"numeric",timeZone:"Africa/Johannesburg"}));o.value=m;return o}));
 select.disabled=!months.length;select.value=state.overviewMonth||"";
 const monthIndex=months.indexOf(state.overviewMonth);$("monthPrev").disabled=monthIndex<0||monthIndex===months.length-1;$("monthNext").disabled=monthIndex<=0;
 const u=utilityHistory(d.meters,d.purchases),m=monthlyOverview(d.days,u.waterIntervals,state.overviewMonth);
 for(const [id,x] of [["monthlySolar",m?.solar],["monthlyHome",m?.home],["monthlyGrid",m?.grid]]){
  $(id).textContent=fmt(x?.value,2);
  $(id+"Note").textContent=x?.value==null?"No recorded data":fmt(x.observedDays,1)+" of "+m.calendarDays+" day-equivalents observed"+(x.completeDays<m.calendarDays?" · partial":"");
 }
 const today=localNow().slice(0,10);
 for(const [id,value,coverage] of [["monthlySolar","pv_kwh","pv_covered_seconds"],["monthlyHome","load_kwh","load_covered_seconds"],["monthlyGrid","grid_import_kwh","grid_covered_seconds"]]){
  const compare=monthComparison(d.days,state.overviewMonth,value,coverage,today),out=$(id+"Compare");
  out.textContent=compare===null?"No comparable previous-month days":(compare.pct===null?(compare.current===0?"No change (both zero)":"Previous period zero"): (compare.pct>0?"↑ ":compare.pct<0?"↓ ":"")+" "+fmt(Math.abs(compare.pct),1)+"%")+" vs prior month · "+compare.pairs+"/"+compare.elapsed+" matched full days";
 }
 const previousMonth=state.overviewMonth?new Date(Date.UTC(Number(state.overviewMonth.slice(0,4)),Number(state.overviewMonth.slice(5))-2,1)).toISOString().slice(0,7):null;
 const prevPrepaid=prepaidMonth(u,previousMonth);
 $("monthlyPrepaidCompare").textContent=prevPrepaid.used===null?"":"Prior month recorded: "+quantity(prevPrepaid.used,"kWh",2)+" (different reading intervals)";
 const prevWater=monthlyOverview(d.days,u.waterIntervals,previousMonth)?.water;
 $("monthlyWaterCompare").textContent=prevWater?.value==null?"":"Prior month recorded: "+fmt(prevWater.value,0)+" units (different reading intervals)";
 const prepaid=prepaidMonth(u,state.overviewMonth);
 $("monthlyPrepaid").textContent=fmt(prepaid.used,2);
 $("monthlyPrepaidNote").textContent=(prepaid.used===null?"No reconciled within-month intervals":"Within-month intervals only")+(prepaid.cross!==null?" · "+quantity(prepaid.cross,"kWh",2)+" cross-month excluded":"")+(prepaid.unresolved?" · "+prepaid.unresolved+" unresolved":"");
 $("latestPrepaid").textContent=quantity(prepaid.last?.balance,"kWh",2);$("latestPrepaidNote").textContent=prepaid.last?"Reading: "+localDate(prepaid.last.time):"No meter readings";
 const best=d.days.filter(r=>r.day?.slice(0,7)===state.overviewMonth&&number(r.pv_kwh)!==null&&number(r.pv_covered_seconds)>0).sort((a,b)=>Number(b.pv_kwh)-Number(a.pv_kwh)||a.day.localeCompare(b.day))[0];
 $("monthlyBest").textContent=fmt(best?.pv_kwh,2);
 $("monthlyBestNote").textContent=best?best.day+(Number(best.pv_covered_seconds)===86400?"":" · partial coverage"):"No recorded days";
 const cost=number(d.settings?.installation_cost_zar),fin=financialModel(d.days,d.tariffs,cost),selected=fin.months.find(x=>x.month===state.overviewMonth);
 const remaining=cost!==null&&cost>0&&fin.saving!==null?Math.max(0,cost-fin.saving):null;
 const monthly=fin.annual>0?fin.annual/12:null;
 const monthsLeft=remaining===null?null:remaining===0?0:monthly>0?Math.ceil(remaining/monthly):null;
 $("mainPayback").textContent=monthsLeft===null?"—":monthsLeft===0?"Recovered":Math.floor(monthsLeft/12)+" yr "+monthsLeft%12+" mo";
 rows("mainPaybackRows",[["Installation cost",money(cost)],["Selected month savings",money(selected?.saving)+(selected?.partial?" · partial":"")],["Projected monthly savings",money(monthly)],["Recorded savings to date",money(fin.saving)],["Remaining investment",money(remaining)],["Estimated recovery",fin.recovered===null?"—":fmt(fin.recovered*100,1)+"%"]]);
 $("mainRecoveryBar").style.width=(fin.recovered===null?0:Math.max(0,Math.min(100,fin.recovered*100)))+"%";
 $("mainPaybackNote").textContent="Modelled avoided grid costs. Remaining payback uses the seasonal annual forecast, based on "+fin.fullDays+" fully covered load/grid days. Provisional tariffs and seasonal assumptions; excludes maintenance, financing and replacement."+(fin.unpricedMonths?" "+fin.unpricedMonths+" unpriced month(s) excluded.":"");
 const w=m?.water;
 for(const prefix of ["monthly","waterPage"]){
  $(prefix+"Water").textContent=fmt(w?.value,0);
  $(prefix+"WaterNote").textContent=w?.value==null?"No reconciled intervals":(w.estimated?"Estimated month allocation · ":"")+fmt(w.observedDays,1)+" observed days";
  $(prefix+"Average").textContent=fmt(w?.average,1);
  $(prefix+"AverageNote").textContent=w?.average==null?"No recorded intervals":"Based on observed intervals only";
 }
 const msg="Water units are unconfirmed. Cross-month intervals are apportioned by elapsed time; no extrapolation to missing days."+(w?.unresolved?" "+w.unresolved+" unresolved interval(s) omitted.":"");
 $("mainCoverage").textContent=m?msg:"No historical records available.";
 $("waterMonthNote").textContent=m?msg:"No historical records available.";
}
function renderHealth(){
 const health=importHealth(state.data?.days||[]);
 $("healthStatus").textContent=state.refreshError?"Refresh failed — displayed data may be stale":health.status;
 rows("systemHealth",[
 ["Database connection",state.refreshError?"Refresh failed":state.lastRefresh?"Last refresh successful":"Not yet checked"],
 ["Latest imported day",health.latest||"—"],
 ["Latest PV coverage",quantity(health.latestCoverage,"%",2)],
 ["Historical PV coverage",quantity(health.averageCoverage,"%",2)],
 ["Completed dates missing",String(health.pending.length)],
 ["Duplicate daily summaries",String(health.duplicateDays)],
 ["Last app refresh",state.lastRefresh?localDate(state.lastRefresh):"—"],
 ["Scheduled import","00:15 SAST"],
 ["Actual Pi completion / source","Not yet reported by Pi"]
 ]);
 if(health.pending.length)$("systemHealth").append(el("p",health.pending.slice(0,30).join(", ")+(health.pending.length>30?" …":""),"small"));
}
function render(){if(!state.data)return;renderHealth();const d=state.data,range=activeRange(d.days,state.period,state.custom),s=summarize(range.rows),electric=d.meters.filter(r=>r.meter_type==="electricity"),water=d.meters.filter(r=>r.meter_type==="water"),latest=electric.at(-1),waterLast=water.at(-1);
 const periodText=range.end?range.start+" – "+range.end:"No daily history";
 $("periodLabel").textContent=periodText+(state.period==="custom"?" · custom dates":state.period==="month"?" · selected month":state.period==="year"?" · selected year":state.period==="all"?" · full history":state.period==="week"?" · selected 7-day period":" · selected day");
 document.querySelectorAll("[data-period]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.period===state.period)));
 const coverage=s.coverage===null?"—":fmt(s.coverage*100,2)+"%";
 const energyCards=[["Solar generated",quantity(s.pv,"kWh"),"Recorded range","sun"],["Home consumption",quantity(s.load,"kWh"),"Recorded range","home"],["Grid imported",quantity(s.grid,"kWh",2),"Recorded range","gridpower"],["Grid independence",coverage,s.coverageDays+" fully covered days","home"]];
 $("heroSolar").textContent=quantity(s.pv,"kWh",2);$("heroRange").textContent=periodText+" · "+s.count+" recorded day(s)"+(s.partial?" · "+s.partial+" partial":"");renderHomeTrend(d.days.filter(row=>range.end&&row.day<=range.end));
 cards("homeCards",[...energyCards.slice(1),["Battery maximum",quantity(s.socMax,"%",0),"Observed SOC in range","battery"]]);cards("energyCards",energyCards);
 renderGraph(range.rows);
 rows("homeFlow",[["Lifetime recorded generation",quantity(summarize(d.days).pv,"kWh",2)],["Latest prepaid balance",latest?quantity(latest.reading,"kWh",2):"—"],["Electricity reading date",latest?localDate(latest.recorded_at):"—"],["Latest water reading",waterLast?fmt(waterLast.reading,0)+" raw units":"—"]]);
 const calendarDays=range.end?Math.round((Date.parse(range.end)-Date.parse(range.start))/86400000)+1:0;
 rows("quality",[["Recorded days",String(s.count)],["Missing calendar days",String(Math.max(0,calendarDays-s.count))],["Partial / incomplete days",String(s.partial)],["Latest daily data",d.days.at(-1)?.day||"—"]]);
 const max=Math.max(1,...range.rows.flatMap(r=>[number(r.pv_kwh)||0,number(r.load_kwh)||0]));
 $("energyChart").replaceChildren(...range.rows.slice().reverse().map(r=>{const box=el("div",undefined,"barrow"),partial=["pv_covered_seconds","load_covered_seconds","grid_covered_seconds"].some(k=>number(r[k])!==86400);box.append(el("div",r.day+(partial?" · partial":""),"small"));for(const [key,label,cls] of [["pv_kwh","Solar","pv"],["load_kwh","Home","use"]]){const n=number(r[key]),line=el("div",undefined,"barlabel");line.append(el("span",label),el("span",quantity(n,"kWh")));box.append(line);if(n!==null){const t=el("div",undefined,"track"),i=el("i",undefined,cls);i.style.width=Math.max(0,Math.min(100,n/max*100))+"%";t.append(i);box.append(t)}}return box}));
 renderDetail(range.rows,d.hourly,s);renderPerformance(range.rows);renderLosses(range.rows);
 const known=d.purchases.filter(p=>number(p.paid_zar)!==null),spent=known.length?known.reduce((a,p)=>a+Number(p.paid_zar),0):null;
 const fin=financialModel(d.days,d.tariffs,d.settings?.installation_cost_zar);
 $("savingHero").textContent=money(fin.saving);$("recoveryPct").textContent=fin.recovered===null?"—":fmt(fin.recovered*100,2)+"%";$("recoveryBar").style.width=(fin.recovered===null?0:Math.max(0,Math.min(100,fin.recovered*100)))+"%";
 const cost=number(d.settings?.installation_cost_zar);renderFinanceTools(d,fin,cost);
 $("recoveryNote").textContent=(cost!==null&&fin.saving!==null?"Remaining modelled investment: "+money(Math.max(0,cost-fin.saving))+" · ":"")+(fin.unpricedMonths?fin.unpricedMonths+" months not priced":"Not cash recovery");
 cards("financialCards",[["System investment",money(cost),"All history"],["Known purchases",money(spent),"Recorded costs only"],["2027 annual scenario",money(fin.annual),"Provisional seasonal assumptions"],["Simple payback",fin.payback===null?"—":fmt(fin.payback,2)+" years","Cost ÷ projected annual saving"]]);
 rows("purchaseSummary",[["Purchase records",String(d.purchases.length)],["Receipts matched",String(d.purchases.filter(p=>p.receipt_purchased_at).length)],["Unknown purchase amounts",String(d.purchases.length-known.length)],["Estimated unit amounts",String(d.purchases.filter(p=>p.estimated_units).length)],["Recorded units",d.purchases.length?quantity(d.purchases.reduce((a,p)=>a+Number(p.units_kwh),0),"kWh",2):"—"],["Forecast basis",fin.fullDays+" fully covered days"],["Tariff entries",String(d.tariffs.length)],["Unverified tariff entries",String(d.tariffs.filter(t=>!t.verified).length)]]);
 table("monthlyFinancialRows",fin.months.slice().reverse().map(m=>[m.month+(m.partial?" · partial":""),money(m.without),money(m.withSolar),money(m.saving),m.verified?"Verified":"Unverified"]));
 table("forecastRows",fin.forecast.map(m=>[m.month,fmt(m.factor*100,0)+"%",money(m.saving),tariffRates(d.tariffs,m.month)?.verified?"Cross-checked":"Provisional / unavailable"]));
 renderMonthly();renderUtilities(d);cards("utilityCards",[["Electricity balance",latest?quantity(latest.reading,"kWh",2):"—",latest?localDate(latest.recorded_at):"No readings"]]);
 table("meterRows",electric.slice(-20).reverse().map(r=>[localDate(r.recorded_at),fmt(r.reading,2)]));table("waterRows",water.slice(-20).reverse().map(r=>[localDate(r.recorded_at),fmt(r.reading,0)]));table("purchaseRows",d.purchases.slice(-20).reverse().map(r=>[localDate(r.recorded_at),r.receipt_purchased_at?localDate(r.receipt_purchased_at):"Not recorded",fmt(r.units_kwh,2)+(r.estimated_units?" (est.)":""),money(r.paid_zar),number(r.paid_zar)!==null&&number(r.units_kwh)>0?money(Number(r.paid_zar)/Number(r.units_kwh)):"—",r.receipt_purchased_at?"Receipt":r.estimated_units?"Estimated":"Recorded"]));
 const equipment=d.settings;rows("systemSpecs",[["Solar array",quantity(equipment?.pv_capacity_kwp,"kWp",2)],["Panel specification",equipment?.panel_count&&equipment?.panel_watts?equipment.panel_count+" × "+equipment.panel_watts+" W · "+(equipment.panel_model||""):"—"],["Inverter rating",quantity(equipment?.inverter_capacity_kw,"kW",1)],["Inverter model",equipment?.inverter_model||"—"],["Rated battery storage",quantity(equipment?.battery_rated_kwh,"kWh",1)],["Configured minimum SOC",quantity(equipment?.battery_min_soc_pct,"%",0)],["Configured operating window (nominal)",quantity(configuredBatteryWindow(equipment),"kWh",1)],["Recommended battery energy (scenario)",quantity(equipment?.battery_recommended_energy_kwh,"kWh",1)],["Manufacturer recommended DoD",quantity(equipment?.battery_recommended_dod_pct,"%",0)],["Nominal battery voltage",quantity(equipment?.battery_nominal_voltage,"V",1)],["Battery capacity",quantity(equipment?.battery_capacity_ah,"Ah",0)],["Battery model",equipment?.battery_model||"—"],["MPPT 1",equipment?.mppt1_panels?equipment.mppt1_panels+" panels · "+quantity(equipment.mppt1_capacity_kwp,"kWp",3):"—"],["MPPT 2",equipment?.mppt2_panels?equipment.mppt2_panels+" panels · "+quantity(equipment.mppt2_capacity_kwp,"kWp",3):"—"],["Expected daily generation",quantity(equipment?.expected_daily_pv_kwh,"kWh",1)],["Installed cost",money(equipment?.installation_cost_zar)],["Source",equipment?.specifications_source||"Not confirmed"]]);
 const audit=[...d.excludedMeters.map(r=>[localDate(r.recorded_at),r.meter_type+" reading",quantity(r.reading,r.unit||"units",2),r.exclusion_reason||"Excluded"]),...d.excludedPurchases.map(r=>[localDate(r.recorded_at),"Inferred purchase",quantity(r.units_kwh,"kWh",2),r.exclusion_reason||"Excluded"])];table("excludedRecords",audit);
 const loaded=new Set(d.purchases.map(r=>Date.parse(r.recorded_at)));const unexplained=electric.slice(1).map((r,i)=>({r,prev:electric[i]})).filter(({r,prev})=>number(r.reading)!==null&&number(prev.reading)!==null&&Number(r.reading)>Number(prev.reading)&&!loaded.has(Date.parse(r.recorded_at)));table("unexplainedRows",unexplained.map(({r,prev})=>[localDate(prev.recorded_at),localDate(r.recorded_at),quantity(Number(r.reading)-Number(prev.reading),"kWh",2),"Unresolved — not a purchase"]));
 rows("connection",[["Source","Supabase"],["Daily summaries",String(d.days.length)],["Latest completed day",d.days.at(-1)?.day||"—"],["Electricity readings",String(electric.length)],["Water readings",String(water.length)],["Top-ups",String(d.purchases.length)],["Session","In memory only"]]);
}
function showSolarTab(tab){
 if(!["analysis","savings","electricity","system"].includes(tab))tab="analysis";
 state.solarTab=tab;
 document.querySelectorAll("[data-solar-panel]").forEach(n=>n.hidden=n.dataset.solarPanel!==tab);
 document.querySelectorAll("[data-solar-tab]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.solarTab===tab)));
 $("period").closest(".card").hidden=state.page!=="energy"||tab!=="analysis";
 $("monthToolbar").hidden=state.page==="readings"||(state.page==="energy"&&tab!=="analysis");
 if(state.page==="energy")$("pageTitle").textContent=tab==="system"?"Settings":"Solar";

 if(state.page==="energy"&&tab==="analysis"&&state.data)renderGraph(activeRange(state.data.days,state.period,state.custom).rows);
}
function page(name){
 if(!["home","energy","water","readings"].includes(name))name="home";
 state.page=name;$("pageTitle").textContent=({home:"Main",energy:"Solar",water:"Water",readings:"Readings"})[name];
 $("monthToolbar").hidden=name==="readings";
 document.querySelectorAll("[data-page]").forEach(n=>n.hidden=n.dataset.page!==name);
 document.querySelectorAll("[data-nav]").forEach(b=>{if(b.dataset.nav===name)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});

 showSolarTab(name==="energy"?"analysis":state.solarTab);window.scrollTo(0,0);
}
function entryType(){const k=$("kind").value,topup=k==="topup";document.querySelectorAll("[data-entry-kind]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.entryKind===k)));$("purchaseFields").hidden=!topup;$("units").required=topup;$("paid").required=topup;$("units").disabled=!topup;$("paid").disabled=!topup;$("readingLabel").textContent=k==="water"?"Water meter reading (raw units)":topup?"Meter balance after loading (kWh)":"Meter balance (kWh)";unitPrice()}
function unitPrice(){const u=number($("units").value),p=number($("paid").value);$("unitPrice").textContent=u>0&&p!==null&&p>=0?"Price: "+money(p/u)+"/kWh":""}
const intraday=mountIntraday(api);
$("lossRate").addEventListener("input",renderLossValue);
$("quoteCalculate").addEventListener("click",runQuote);
$("quoteMonth").addEventListener("change",()=>{updateQuoteHint();$("quoteRows").replaceChildren();$("quoteResult").replaceChildren();status("quoteStatus","")});
for(const id of ["quotePrior","quoteAmount","quoteMode"])$(id).addEventListener("input",()=>{$("quoteRows").replaceChildren();$("quoteResult").replaceChildren();status("quoteStatus","")});
$("perfApply").addEventListener("click",()=>{if(!state.data)return;const next={};for(const [key,id] of [["pv","perfPVCap"],["battery","perfBatCap"],["mppt1","perfM1Cap"],["mppt2","perfM2Cap"]]){const value=$(id).value;if(value===""){next[key]=null;continue}const v=Number(value);if(!Number.isFinite(v)||v<.01||v>100000){status("perfStatus","Enter positive valid capacities (0.01–100,000), or leave blank.",true);return}next[key]=v}perfCapacity=next;status("perfStatus","Calculated using entered specifications (session only).");renderPerformance(activeRange(state.data.days,state.period,state.custom).rows)});
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();if($("signIn").disabled)return;$("signIn").disabled=true;const epoch=++state.epoch;status("loginStatus","Signing in…");try{const password=$("password").value;$("password").value="";const data=await request("/auth/v1/token?grant_type=password",{method:"POST",body:{email:$("email").value.trim(),password}});if(epoch!==state.epoch)return;state.session=sessionFrom(data);$("loginForm").reset();$("login").hidden=true;$("app").hidden=false;$("nav").hidden=false;$("logout").hidden=false;$("settingsOpen").hidden=false;$("when").value=localNow();page("home");await reload()}catch(e){if(epoch===state.epoch)status("loginStatus",e.message,true)}finally{if(epoch===state.epoch)$("signIn").disabled=false}});
$("logout").addEventListener("click",()=>{const token=state.session?.access_token;signedOut();if(token)request("/auth/v1/logout?scope=local",{method:"POST",token}).catch(()=>{})});
$("period").addEventListener("click",e=>{const b=e.target.closest("[data-period]");if(b){state.period=b.dataset.period;state.custom=null;state.anchor=null;state.selectedDay=null;status("dateStatus","");syncDates();render()}});
$("applyDates").addEventListener("click",()=>{const start=$("dateFrom").value,end=$("dateTo").value,days=state.data?.days||[];if(!start||!end||start>end||!days.length||start<days[0].day||end>days.at(-1).day){status("dateStatus","Choose a valid range within the available history.",true);return}state.period="custom";state.custom={start,end};state.selectedDay=null;status("dateStatus","Custom range applied.");render()});
$("sensorTabs").addEventListener("click",e=>{const b=e.target.closest("[data-sensor]");if(b&&chartSeries[b.dataset.sensor]&&state.data){state.sensor=b.dataset.sensor;renderGraph(activeRange(state.data.days,state.period,state.custom).rows)}});
$("nav").addEventListener("click",e=>{const b=e.target.closest("[data-nav]");if(b)page(b.dataset.nav)});
$("solarSections").addEventListener("click",e=>{const b=e.target.closest("[data-solar-tab]");if(b)showSolarTab(b.dataset.solarTab)});
$("app").addEventListener("click",e=>{const b=e.target.closest("[data-jump]");if(b)page(b.dataset.jump)});
function chooseMonth(month){if(!Array.from($("overviewMonth").options).some(o=>o.value===month))return;state.overviewMonth=month;setPref("month",month);state.period="month";state.custom=null;state.anchor=null;state.selectedDay=null;syncDates();render()}
$("overviewMonth").addEventListener("change",()=>chooseMonth($("overviewMonth").value));
for(const [id,sign] of [["periodBack",-1],["periodForward",1]])$(id).addEventListener("click",()=>{if(!state.data||!["day","week"].includes(state.period))return;const range=activeRange(state.data.days,state.period,state.custom),next=moveReportAnchor(state.data.days,range.end,sign*(state.period==="week"?7:1));if(!next)return;state.anchor=next;state.overviewMonth=next.slice(0,7);setPref("month",state.overviewMonth);state.selectedDay=null;syncDates();render()});

for(const [id,step] of [["monthPrev",1],["monthNext",-1]])$(id).addEventListener("click",()=>{const select=$("overviewMonth"),next=select.options[select.selectedIndex+step];if(next)chooseMonth(next.value)});$("overviewRefresh").addEventListener("click",reload);
$("kind").addEventListener("change",()=>{entryType();updateEntryPreview()});
$("entryKinds").addEventListener("click",e=>{const b=e.target.closest("[data-entry-kind]");if(b){$("kind").value=b.dataset.entryKind;entryType();updateEntryPreview();$("when").focus()}});
$("themeToggle").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="light"?"dark":"light"));
setTheme(getPref("theme")==="light"?"light":"dark");$("units").addEventListener("input",()=>{unitPrice();updateEntryPreview()});$("paid").addEventListener("input",unitPrice);for(const id of ["when","reading"])$(id).addEventListener("input",updateEntryPreview);
$("refresh").addEventListener("click",reload);
$("settingsOpen").addEventListener("click",()=>{page("energy");showSolarTab("system")});
$("sunRange").addEventListener("change",()=>{if(state.data)renderProductionHistory(state.data.days,localNow().slice(0,10))});
$("entryForm").addEventListener("submit",async e=>{e.preventDefault();if(state.busy)return;const epoch=state.epoch;let payload;try{payload=entryPayload({kind:$("kind").value,time:$("when").value,reading:$("reading").value,units:$("units").value,paid:$("paid").value})}catch(e){status("entryStatus",e.message,true);return}state.busy=true;$("saveEntry").disabled=true;status("entryStatus","Saving…");
 try{const result=await api("rpc/solar_save_entry",{method:"POST",body:payload});if(epoch!==state.epoch)return;if(result?.saved!==true)throw Error("Save was not confirmed");$("entryForm").reset();$("when").value=localNow();if(state.page==="water")$("kind").value="water";entryType();updateEntryPreview();status("entryStatus","Saved to Supabase.");const loaded=await reload();if(epoch===state.epoch&&!loaded)status("entryStatus","Save confirmed. Refresh the dashboard to see the new reading.",true)}
 catch(e){if(epoch===state.epoch)status("entryStatus","Save not confirmed: "+e.message+". Keep the same timestamp and values when retrying.",true)}
 finally{if(epoch===state.epoch){state.busy=false;$("saveEntry").disabled=false}}
});
window.addEventListener("pageshow",e=>{if(e.persisted)signedOut()});
entryType();

let stopTelemetry=false, activeImport=null;
$("cancelTelemetry").addEventListener("click",()=>{stopTelemetry=true;$("cancelTelemetry").disabled=true;status("importStatus","Stopping after current batch…")});
$("importTelemetry").addEventListener("click",async()=>{
 if(activeImport||!state.session)return;
 const file=$("telemetryFile").files?.[0];
 if(!file){status("importStatus","Choose the prepared CSV file first.",true);return}
 if(file.size>20*1024*1024){status("importStatus","File exceeds 20 MB.",true);return}
 const epoch=state.epoch,run={};activeImport=run;stopTelemetry=false;
 $("importTelemetry").disabled=true;$("telemetryFile").disabled=true;$("cancelTelemetry").hidden=false;$("cancelTelemetry").disabled=false;$("importProgress").hidden=false;$("importProgress").value=0;
 let accepted=0,inserted=0,existing=0;
 try{
  status("importStatus","Validating every row…");
  const data=parseTelemetry(await file.text());if(epoch!==state.epoch)return;if(stopTelemetry){status("importStatus","Import cancelled before any rows were sent.");return}
  $("importProgress").max=data.rows.length;
  status("importStatus",data.rows.length.toLocaleString()+" validated timestamps. Importing…");
  for(let i=0;i<data.rows.length;i+=500){
   if(stopTelemetry||epoch!==state.epoch)break;
   const chunk=data.rows.slice(i,i+500),result=await api("rpc/solar_import_telemetry",{method:"POST",body:{p_rows:chunk}});
   if(epoch!==state.epoch)return;
   if(result?.accepted!==chunk.length||!Number.isInteger(result.inserted)||!Number.isInteger(result.existing)||result.inserted<0||result.existing<0||result.inserted+result.existing!==chunk.length)throw Error("Batch response could not be verified");
   accepted+=result.accepted;inserted+=result.inserted;existing+=result.existing;$("importProgress").value=accepted;
   status("importStatus",accepted.toLocaleString()+" / "+data.rows.length.toLocaleString()+" verified · "+inserted.toLocaleString()+" new · "+existing.toLocaleString()+" already present");
  }
  if(epoch!==state.epoch)return;
  if(accepted===data.rows.length){status("importStatus","Import complete: "+accepted.toLocaleString()+" timestamps verified, "+inserted.toLocaleString()+" inserted, "+existing.toLocaleString()+" already present. Daily summary records were not changed.");$("telemetryFile").value=""}
  else status("importStatus","Stopped after "+accepted.toLocaleString()+" confirmed rows. Re-select the same CSV to resume.");
 }catch(e){if(epoch===state.epoch)status("importStatus","Stopped after "+accepted.toLocaleString()+" confirmed rows: "+e.message+". Retry the same CSV; identical rows will be skipped.",true)}
 finally{if(activeImport===run){activeImport=null;if(epoch===state.epoch){$("importTelemetry").disabled=false;$("telemetryFile").disabled=false;$("cancelTelemetry").hidden=true}else{$("telemetryFile").disabled=false}}}
});
