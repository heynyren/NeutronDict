import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,existsSync,mkdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,extname} from "node:path";
import {createServer} from "node:http";
import {chromium} from "/opt/node22/lib/node_modules/playwright/index.mjs";
const extension=resolve(process.argv[2]||"extension"),profile=mkdtempSync(join(tmpdir(),"n45-ui-"));
const evidence=join(process.env.RUNNER_TEMP||tmpdir(),"nd-ui");mkdirSync(evidence,{recursive:true});
const server=createServer((req,res)=>{
 const p=resolve("android/www","."+decodeURIComponent(req.url.split("?")[0]));
 if(!p.startsWith(resolve("android/www")+"/")||!existsSync(p)){res.writeHead(404);res.end();return;}
 res.setHeader("Content-Type",({".js":"text/javascript",".css":"text/css",".html":"text/html",".json":"application/json",".png":"image/png"})[extname(p)]||"text/plain");res.end(readFileSync(p));
});await new Promise(r=>server.listen(0,"127.0.0.1",r));
const ctx=await chromium.launchPersistentContext(profile,{headless:true,channel:"chromium",viewport:{width:1280,height:900},args:["--disable-extensions-except="+extension,"--load-extension="+extension]});
let browser;
async function exam(p,name,read) {
 const isAndroid=name==="android";
 const level=isAndroid?"N1":"N2";
 const before=await read("jlpt");
 p.on("dialog",dialog=>dialog.accept());
 const enter=()=>p.locator(".je-entry").click();
 const cards=p.locator(".je-question");
 const choose=cards.first().locator(".jb-option");
 const primary=p.locator(".je-footer .je-primary");
 await enter();
 await p.locator(".je-levels button",{hasText:level}).click();
 assert.equal(await p.locator(".je-paper option").count(),isAndroid?28:32);
 const paper=await p.locator(".je-paper").inputValue();
 const unit=JSON.parse(readFileSync(join(extension,"jlpt/bank",paper+".json")));
 const [first,second]=unit.questions;
 await primary.click();
 await choose.first().waitFor();
 await choose.nth(first.answer%first.options.length).click();
 assert.equal(await cards.count(),unit.questions.filter(q=>q.skill!=="listening"&&!q.review).length);
 const secondOptions=cards.nth(1).locator(".jb-option");
 await secondOptions.nth(second.answer%second.options.length).click();
 await secondOptions.nth(second.answer-1).click();
 await p.screenshot({path:join(evidence,name+"-exam.png")});
 await p.locator(".je-sheet summary").click();
 await p.locator(".je-grid button").last().click();
 await p.waitForFunction(()=>document.querySelector(".je .jb-body").scrollTop>500);
 assert.equal(await p.locator(".je .jb-good,.je .jb-bad,.je .jb-card summary").count(),0);
 await p.locator(".je .jb-nav button").click();
 await enter();
 await primary.click();
 await p.locator(".je .jb-option[aria-pressed=true]").first().waitFor();
 assert.equal(await secondOptions.nth(second.answer-1).getAttribute("aria-pressed"),"true");
 await primary.click();
 await p.locator(".je .jb-offline").waitFor();
 await primary.click();
 await p.locator(".je .jb-play").first().waitFor();
 const listening=unit.questions.find(q=>q.skill==="listening");
 await choose.nth(listening.answer%listening.options.length).click();
 await primary.click();
 await p.locator(".je-score").waitFor();
 await p.waitForFunction(()=>!localStorage.getItem("rakulang.jlpt.exam.v1"));
 const nb=await read("notebook");
 assert.equal(Object.keys(nb).filter(k=>k.startsWith("javi:jlpt-exam/")).length,2);
 for (const q of [first,listening]) {
  const record=nb["javi:jlpt-exam/"+q.id].jlptExam;
  assert.equal(record.paper,paper);
  assert.equal(record.prompt,q.prompt.replaceAll("**","").trim());
  assert.notEqual(record.answer,record.picked);
 }
 assert.deepEqual(await read("jlpt"),before);
 await primary.click();
 await p.locator(isAndroid?"#navNotebook":"#pageList").click();
 const section=p.locator(".je-context").filter({hasText:unit.title}).first();
 await section.locator(".je-review").click();
 await p.locator(".je .je-correct").waitFor();
 await p.locator(".je .jb-nav button").click();
 // Resume after time runs out, then simulate a transient failed notebook write.
 await p.locator(isAndroid?"#navJlpt":"#jlpt").click();
 await p.evaluate(({paper,id,pick})=>{
   localStorage.setItem("rakulang.jlpt.exam.v1",JSON.stringify({
     id:paper,part:0,deadline:Date.now()-1,pos:0,answers:{[id]:pick}
   }));
 },{paper,id:first.id,pick:first.answer%first.options.length+1});
 await enter();
 await p.locator(".je .jb-offline").waitFor();
 await primary.click();
 await p.locator(".je .jb-play").first().waitFor();
 await p.locator(".je .jb-nav button").click();
 await p.evaluate(()=>{
   const key="rakulang.jlpt.exam.v1";
   const draft=JSON.parse(localStorage.getItem(key));
   draft.deadline=Date.now()-1;
   localStorage.setItem(key,JSON.stringify(draft));
   const save=JlptExam.save;
   JlptExam.save=()=>{JlptExam.save=save;throw Error("simulated write failure");};
 });
 await enter();
 await p.locator(".je-score").waitFor();
 await primary.waitFor();
 assert.ok(await p.evaluate(()=>localStorage.getItem("rakulang.jlpt.exam.v1")));
 await primary.click();
 await p.waitForFunction(()=>!localStorage.getItem("rakulang.jlpt.exam.v1"));
 assert.equal(Object.keys(await read("notebook")).filter(k=>k.startsWith("javi:jlpt-exam/")).length,2);
 await primary.click();
 console.log(name,level,"exam notebook, timeout, retry OK");
}
async function exercise(p,name,open,read){
 const errors=[];
 p.setDefaultTimeout(12500);
 p.on("pageerror",e=>errors.push(e.message));
 await p.reload();
 await open();
 await p.locator(".jb-entry").click();
 const before=await read("jlpt");
 const rows=p.locator(".jb-row");
 const select=p.locator(".jb-filters select");
 const back=p.locator(".jb-nav button").first();
 const count=async n=>p.waitForFunction(n=>document.querySelectorAll(".jb-row").length===n,n);
 await count(60);
 await p.screenshot({path:join(evidence,name+"-library.png")});
 await select.nth(1).selectOption("N1");
 await count(28);
 await select.nth(2).selectOption("grammar");
 await rows.first().click();
 await p.locator(".jb-option").first().click();
 await p.locator(".jb-good").waitFor();
 await p.locator(".jb-card summary").first().click();
 assert.equal(await p.locator(".jb-play").count(),0);
 await back.click();
 await select.nth(1).selectOption("N2");
 await count(32);
 await select.nth(2).selectOption("listening");
 await rows.first().click();
 await p.locator(".jb-card .jb-play").first().waitFor();
 await p.screenshot({path:join(evidence,name+"-listening.png")});
 if(process.env.JLPT_LIVE){
   await p.locator(".jb-card .jb-play button").first().click();
   await p.waitForFunction(()=>document.querySelector(".jb audio")?.currentTime>0);
   console.log("Online audio",name,await p.locator(".jb audio").evaluate(a=>[a.currentTime,a.duration]));
   await p.locator(".jb-card .jb-play button").nth(1).click();
   await p.waitForFunction(()=>document.querySelector(".jb audio")?.currentTime>=88.47);
   assert.equal(await p.locator(".jb audio").count(),1);
   console.log("Second clip",name,await p.locator(".jb audio").evaluate(a=>a.currentTime));
   await p.locator(".jb-offline input").setInputFiles(resolve(process.env.JLPT_LIVE,"n2.zip"));
   await p.locator(".jb-offline span").filter({hasText:"N2"}).waitFor();
   await p.locator(".jb-card .jb-play button").nth(1).click();
   await p.waitForFunction(()=>[...document.querySelectorAll(".jb audio")].some(a=>a.src.startsWith("blob:")&&a.currentTime>0));
   console.log("Local ZIP audio",name,"OK");
 }
 await back.click();
 await select.first().selectOption("practice");
 await count(340);
 await rows.first().click();
 await p.locator(".jb-card").first().waitFor();
 assert.equal(await p.locator(".jb-card").count(),3);
 await back.click();
 await select.first().selectOption("words");
 await p.locator(".jb-filters input").fill("成就する");
 await p.locator(".jb-card strong").filter({hasText:"成就する"}).first().waitFor();
 assert.equal(await p.evaluate(async()=> (await JlptBank.quiz("doc","word-0")).answer),"じんせい");
 await select.first().selectOption("kaiwa");
 await count(48);
 await rows.first().click();
 await p.locator(".jb-play").first().waitFor();
 assert.equal(await p.evaluate(()=>JlptUI.quayLai()),true);
 await count(48);
 assert.equal(await p.evaluate(()=>JlptUI.quayLai()),true);
 assert.equal(await p.locator("dialog.jb").count(),0);
 assert.deepEqual(await read("jlpt"),before);
 await exam(p,name,read);
 assert.deepEqual(errors,[]);
 console.log(name,"bank OK");
}
try{
 const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker"),id=new URL(sw.url()).host;
 await sw.evaluate(()=>chrome.storage.local.set({settings:{chu:"en",ngu:"ja"},pastelTheme:"blue",notebook:{},hoc:{},jlpt:null}));
 const p=await ctx.newPage();await p.goto("chrome-extension://"+id+"/notebook.html");
 await exercise(p,"extension",async()=>p.locator("#jlpt").click(),key=>sw.evaluate(async k=>(await chrome.storage.local.get(k))[k],key),(key,value)=>sw.evaluate(([k,v])=>chrome.storage.local.set({[k]:v}),[key,value]));
 browser=await chromium.launch({channel:"chromium"});
 const c=await browser.newContext({viewport:{width:393,height:851},hasTouch:true,isMobile:true,colorScheme:"light"});
 const p2=await c.newPage();await p2.goto("http://127.0.0.1:"+server.address().port+"/index.html");
 await p2.evaluate(async()=>{await Store.set("ngu","ja");await Store.set("chu","ja");});
 await exercise(p2,"android",async()=>p2.locator("#navJlpt").click(),key=>p2.evaluate(k=>Store.get(k),key),(key,value)=>p2.evaluate(([k,v])=>Store.set(k,v),[key,value]));
}finally{await ctx.close();if(browser)await browser.close();server.close();rmSync(profile,{recursive:true,force:true});}
