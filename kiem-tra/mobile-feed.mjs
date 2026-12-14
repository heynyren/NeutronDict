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
   window.Capacitor={Plugins:{NeutronMedia:{
     openAssistant:async args=>window.assistant=args,configureNews:async()=>({}),
     news:async()=>({articles:[],bookmarks:[],feeds:[]}),inbox:async()=>({items:[]}),pastelTheme:async()=>({key:"blue"}),
     interfaceLanguage:async()=>({language:"vi",explicit:true}),
     voiceSettings:async()=>({enabled:false,region:"japaneast",hasKey:false})
   }}};
 });
 await p.goto("http://127.0.0.1:"+server.address().port+"/index.html");
 await p.waitForFunction(()=>window.NeutronReady);
 await p.waitForSelector(".word-photo");
 assert.equal((await p.locator("#mediaYouTube").textContent()).trim(),"Rakulang Bidio");
 assert.equal(await p.locator("body>nav button:visible").count(),4);
 const cycle=async lang=>{
   await p.locator("#nguBtn").click();
   await p.waitForFunction(v=>document.querySelector(".word-title")?.lang===v,lang);
   await p.waitForFunction(()=>nguDaNap===NGU);
 };
 await cycle("ja");
 assert.equal(await p.locator("body>nav button:visible").count(),5);
 await cycle("zh");
 assert.equal(await p.locator("#dir").inputValue(),"zhvi");
 assert.equal(await p.locator(".word-reading").first().textContent(),"yīnghuā");
 await p.reload();
 await p.waitForSelector(".word-photo");
 if(process.env.SNAPSHOT)await p.screenshot({path:"../home.png"});
 await p.evaluate(()=>{
   window.spoken=[];
   speak=(word,audio,lang)=>window.spoken.push([word,lang]);
   lookup=async(word,dict)=>[{dict,word,means:["tra thử"]}];
 });
 assert.equal(await p.evaluate(()=>window.assistant),undefined);
 await p.locator(".word-actions .ask-word").first().tap();
 const request=await p.evaluate(()=>window.assistant);
 assert.equal(request.language,"zh");
 assert.match(request.context,/樱花.*\n公园里的樱花开了。/);
 assert.ok(request.question);
 await p.locator(".word-actions button").first().tap();
 assert.deepEqual(await p.evaluate(()=>window.spoken),[["樱花","zh"]]);
 const photo=p.locator(".word-photo").first();
 await photo.tap();await photo.tap();
 await p.waitForSelector(".word-head [aria-pressed=true]");
 await p.evaluate(()=>capNhat(nb=>Object.assign(nb["zhvi:樱花"],{note:"tự viết",srs:{lv:3,due:123,ts:1}})));
 await photo.dblclick();
 await p.locator("#savedFeed").click();
 await p.waitForFunction(()=>document.querySelectorAll(".word-title").length===1);
 const entry=await p.evaluate(async()=>(await getNB())["zhvi:樱花"]);
 assert.equal(entry.note,"tự viết");
 assert.equal(entry.srs.lv,3);
 assert.equal(entry.cauNghe.cau,"公园里的樱花开了。");
 await p.locator(".word-actions .ask-word").first().tap();
 assert.doesNotMatch(await p.evaluate(()=>window.assistant.context),/tự viết|srs|due/);
 await p.locator(".word-title").click();
 await p.waitForSelector("#result li");
 await p.locator("#shiroFollow").tap();
 await p.locator("#scExcerpt").waitFor();
 assert.match(await p.locator("#scExcerpt").innerText(),/樱花/);
 assert.doesNotMatch(await p.locator("#scExcerpt").innerText(),/tự viết|srs|due/);
 await p.locator("#scClose").click();
 await p.locator("#result .ask-word").click();
 assert.match(await p.evaluate(()=>window.assistant.context),/tra thử/);
 assert.equal(await p.locator("#q").inputValue(),"樱花");
 await p.locator("#clearSearch").click();
 await cycleSaved();
 async function cycleSaved(){
   await p.locator("#nguBtn").click();
   await p.waitForSelector(".feed-empty");
   assert.equal(await p.locator("#dir").inputValue(),"auto");
 }
 await p.locator("#discover").click();
 await p.waitForSelector(".word-title");
 await p.evaluate(()=>document.querySelector("#scroller").scrollTop=535);
 await p.locator("#navNotebook").click();
 await p.locator("#navLookup").click();
 await p.waitForFunction(()=>document.querySelector("#scroller").scrollTop>500);
 await p.locator("#navLookup").click();
 await p.waitForFunction(()=>document.querySelector("#scroller").scrollTop===0);
 await p.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 for(const width of [320,360,412]){
   await p.setViewportSize({width,height:720});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && $("scroller").scrollWidth<=innerWidth));
 }
 assert.deepEqual(errors,[]);
 console.log("Mobile feed, language switching, saved words, lookup, TTS routing and tab navigation OK");
} finally {await b.close();server.close();}
