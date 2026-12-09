// End-to-end UI checks against synthetic API fixtures. No production requests or credentials.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const url="http://127.0.0.1:8000/v2/index.html";
const days=Array.from({length:1100},(_,i)=>({day:new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10),pv_kwh:40,load_kwh:30,grid_import_kwh:0,pv_covered_seconds:86400,load_covered_seconds:86400,grid_covered_seconds:86400,battery_covered_seconds:86400,battery_positive_kwh:10,battery_negative_kwh:9,pv_above_seconds:[43200],soc_min_pct:30,soc_max_pct:100}));
const fixtures={solar_daily:days,solar_settings:[{installation_cost_zar:100000}],solar_meter_readings:[],solar_purchases:[],solar_tariffs:[],solar_hourly_profile:[]};
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:360,height:800},{width:1280,height:900}]){
  const context=await browser.newContext({viewport});
  const page=await context.newPage();const errors=[];let failure=0,saves=0;
  page.on("pageerror",e=>errors.push(e.message));
  await context.route("**/*",async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin==="http://127.0.0.1:8000")return route.continue();
   const headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET, POST, OPTIONS"};
   const send=(data,status=200)=>route.fulfill({status,headers,contentType:"application/json",body:JSON.stringify(data)});
   if(req.method()==="OPTIONS")return send(null);
   if(u.pathname==="/auth/v1/token")return send({access_token:"fixture",refresh_token:"fixture",expires_in:3600,user:{id:"fixture-owner"}});
   if(u.pathname==="/auth/v1/logout")return send({});
   if(u.pathname==="/rest/v1/rpc/solar_save_entry"){saves++;return send({saved:true})}
   if(u.pathname.startsWith("/rest/v1/")){
    if(failure)return send({message:"Fixture failure"},failure);
    const table=u.pathname.split("/").at(-1),offset=Number(u.searchParams.get("offset")||0),limit=Number(u.searchParams.get("limit")||500);
    return send((fixtures[table]||[]).slice(offset,offset+limit))
   }
   return route.abort();
  });
  await page.goto(url);await page.fill("#email","fixture@example.test");await page.fill("#password","fixture-only");await page.click("#signIn");
  await page.locator("#appStatus").filter({hasText:"Data through"}).waitFor();
  assert.match(await page.locator("#monthlySolar").innerText(),/\d/);
  await page.click('[data-nav="energy"]');
  await page.locator("#sunChart svg").waitFor();
  await page.locator("#dailyGraph button").first().click();
  assert.match(await page.locator("#graphSelection").innerText(),/Solar generated/);
  await page.click('[data-period="day"]');await page.locator("#periodAnchor").waitFor();
  const original=await page.locator("#periodAnchorLabel").innerText();await page.click("#periodBack");assert.notEqual(await page.locator("#periodAnchorLabel").innerText(),original);
  await page.click('[data-nav="water"]');await page.locator('[data-page="water"]').waitFor();
  await page.click('[data-nav="readings"]');await page.click('[data-entry-kind="water"]');
  assert.equal(await page.locator("#kind").inputValue(),"water");
  await page.fill("#reading","123");await page.click("#saveEntry");await page.locator("#entryStatus").filter({hasText:"Saved to Supabase"}).waitFor();assert.equal(saves,1);
  await page.locator("#appStatus").filter({hasText:"Data through"}).waitFor();
  await page.click("#settingsOpen");await page.locator("#systemHealth").waitFor();
  assert.match(await page.locator("#systemHealth").innerText(),/Latest imported day/);
  await page.click("#themeToggle");assert.equal(await page.locator("html").getAttribute("data-theme"),"light");
  await page.click("#themeToggle");assert.equal(await page.locator("html").getAttribute("data-theme"),"dark");
  failure=503;await page.click("#refresh");await page.locator("#healthStatus").filter({hasText:"Refresh failed"}).waitFor();
  failure=401;await page.click("#refresh");await page.locator("#login").waitFor();
  assert.equal(await page.locator("#app").isVisible(),false);
  failure=0;await page.fill("#email","fixture@example.test");await page.fill("#password","fixture-only");await page.click("#signIn");await page.locator("#appStatus").filter({hasText:"Data through"}).waitFor();
  await page.click("#logout");await page.locator("#login").waitFor();assert.equal(await page.locator("#app").isVisible(),false);
  assert.deepEqual(errors,[]);await context.close();
 }
 console.log("Mocked mobile and desktop browser checks passed");
}finally{await browser.close()}
