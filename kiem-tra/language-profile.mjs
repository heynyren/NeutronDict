import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {resolve,extname} from "node:path";
import assert from "node:assert/strict";
const web=resolve("android/www");
const server=createServer((req,res)=>{
 try {
  const f=resolve(web,"."+new URL(req.url,"http://localhost").pathname);
  if(!f.startsWith(web+"/"))throw Error();
  const type={".js":"text/javascript",".html":"text/html",".css":"text/css",".webp":"image/webp",".png":"image/png"}[extname(f)]||"application/octet-stream";
  res.setHeader("Content-Type",type);res.end(readFileSync(f));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const b=await chromium.launch({channel:"chromium"});
try{
 const p=await b.newPage({viewport:{width:393,height:851},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(9000);
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));

 await p.addInitScript(()=>{
   window.Capacitor={isNativePlatform:()=>true, Plugins:{NeutronMedia:{
     inbox:async()=>({items:[]}),news:async()=>({articles:[],feeds:[],bookmarks:[]}),configureNews:async()=>({}),
     openAssistant:async()=>{},pastelTheme:async()=>({key:"blue"}),interfaceLanguage:async({language})=>{
      if(language)localStorage.uiLanguage=language;
      return {language:localStorage.uiLanguage||"vi",explicit:!!localStorage.uiLanguage}
     },
     voiceSettings:async()=>({enabled:false,region:"japaneast",hasKey:false})
   }}};
 });
 await p.route(/translate|dictionaryapi|script\.google/,r=>r.abort());
 const root="http://127.0.0.1:"+server.address().port+"/index.html";
 await p.goto(root);
 await p.waitForSelector("#chooseLanguages[open]");
 assert.equal(await p.locator(".profile-choice").count(),5);
 await p.evaluate(()=>localStorage.setItem("notebook",JSON.stringify({"javi:家":{word:"家",dict:"javi",ts:77,means:["home"]}})));
 for (const lang of ["en","zh","ko","ja"]){
   if(lang!=="en"){
    await p.locator("#navSettings").tap();
    await p.locator("#editLanguages").tap();
   }
   await p.locator(".profile-choice[lang="+lang+"]").tap();
   await p.locator("#profileNext").tap();
   if(lang!=="ja")await p.locator(".profile-choice[lang=ja]").tap();
   assert.equal(await p.locator(".profile-choice[lang="+lang+"]").count(),0);
   await Promise.all([p.waitForEvent("load"),p.locator("#profileNext").tap()]);
   await p.waitForFunction(()=>window.NeutronReady && document.querySelector(".word-title"));
   await p.waitForTimeout(300);
   assert.deepEqual(await p.evaluate(()=>[Chu.dang(),Learner.mother(),NGU]),[lang,lang,lang==="ja"?"en":"ja"]);
   assert.equal(await p.locator("#chooseLanguages[open]").count(),0);
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.notebook)["javi:家"].ts),77);
   if(lang==="ja")continue;
   await p.tap("#navJlpt");
   await p.tap('.jl-the[data-mon="n5"]');
   const step=async selector=>{
     for(let i=0;i<15;i++){
       await p.waitForTimeout(250);
       const button=await p.$(".jl-thoai:not(.di) .jl-btn");
       if(button)await button.tap().catch(()=>{});
       else if(await p.$(selector))return;
     }
   };
   await step(".jl-nut.hien");
   await p.tap(".jl-nut.hien");
   await step(".jl-to-hop");
   await p.tap(".jl-to-nut .jl-btn:not(.chinh)");
   await step(".jl-lua");
   await p.waitForSelector(".jl-lua");
   const quiz=await p.locator(".jl-chay").innerText();
   assert.doesNotMatch(quiz,/[ĐđĂăƯưƠơẠ-ỹ]/);
   assert.equal(await p.locator(".jl-lua").count(),4);
   await p.reload();
   await p.waitForFunction(()=>window.NeutronReady);
 }
 await p.evaluate(()=>{localStorage.clear();localStorage.setItem("chu",JSON.stringify("vi"));});
 await p.reload();
 await p.waitForFunction(()=>window.NeutronReady);
 assert.equal(await p.locator("#chooseLanguages[open]").count(),0);
 // Lose connectivity mid-session, close the app, and reconnect with unsent edits.
 let remote={notebook:{"javi:本":{word:"本",dict:"javi",ts:123,means:["book"]}}};
 let saves=0;
 await p.route("**/test-sync",async r=>{
   const req=JSON.parse(r.request().postData());
   if(req.action==="load")return r.fulfill({json:{ok:true,data:remote,revision:"v1"}});
   assert.equal(req.baseRevision,"v1");saves++;remote=req.data;
   return r.fulfill({json:{ok:true}});
 });
 await p.evaluate(async()=>{
   Object.defineProperty(navigator,"onLine",{value:false,configurable:true});
   await Store.set("syncChung",{url:location.origin+"/test-sync",unified:true});
   await Store.set("notebook",{"zhvi:书":{word:"书",dict:"zhvi",ts:88,means:["book"]}});
   syncSoon();
 });
 await p.waitForFunction(()=>JSON.parse(localStorage.syncQueue||"{}").pending);
 await p.addInitScript(()=>Object.defineProperty(navigator,"onLine",{value:false,configurable:true}));
 await p.reload();
 await p.waitForFunction(()=>window.NeutronReady && JSON.parse(localStorage.syncQueue).failures);
 assert.equal(saves,0);
 await p.evaluate(()=>{
   Object.defineProperty(navigator,"onLine",{value:true,configurable:true});
   window.dispatchEvent(new Event("online"));
 });
 await p.waitForFunction(()=>!JSON.parse(localStorage.syncQueue).pending);
 assert.equal(saves,1);
 assert.deepEqual(Object.keys(remote.notebook).sort(),["javi:本","zhvi:书"]);
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.notebook)["javi:本"].ts),123);
 assert.deepEqual(errors,[]);
 console.log("Language setup, translated N5, retained notebook, offline restart and automatic sync OK");
}finally{await b.close();server.close();}
