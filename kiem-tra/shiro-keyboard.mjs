import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {resolve,sep} from "node:path";
import assert from "node:assert/strict";
const root=resolve("android/www");
const server=createServer((req,res)=>{
  const path=resolve(root,"."+req.url.split("?")[0]);
  try{
    if(!path.startsWith(root+sep))throw Error();
    res.setHeader("Content-Type",path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":path.endsWith(".html")?"text/html":"application/octet-stream");
    res.end(readFileSync(path));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const browser=await chromium.launch({channel:"chromium"});
try{
 const p=await browser.newPage({viewport:{width:360,height:760},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.route(/translate|dictionaryapi|script\.google/,r=>r.abort());
 await p.goto("http://127.0.0.1:"+server.address().port+"/index.html");
 await p.waitForFunction(()=>window.NeutronReady);
 await p.evaluate(async()=>{
   window.Capacitor={Plugins:{NeutronMedia:{shiroChat:async opts=>opts.status?
      {destination:"demo",provider:"Test",model:"Offline"}:{text:"OK"}}}};
   await ShiroChat.contextual("article","日本の雪と温泉について。".repeat(75),"n4","ja");
 });
 const draft="Sao tuyết lại rơi?\nDịch câu này.\nCho mình một ví dụ.";
 await p.locator("#scAsk").fill(draft);
 async function check(name,keyboard,height,top=0){
   const state=await p.evaluate(async({keyboard,height,top})=>{
     Object.defineProperty(visualViewport,"height",{value:height,configurable:true});
     Object.defineProperty(visualViewport,"offsetTop",{value:top,configurable:true});
     visualViewport.dispatchEvent(new Event("resize"));
     window.dispatchEvent(new CustomEvent("rakulang-ime",{detail:keyboard*devicePixelRatio}));
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const read=id=>{
       const node=document.getElementById(id),box=node.getBoundingClientRect();
       return [Math.round(box.top),Math.round(box.bottom),node.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))];
     };
     return {end:Math.min(innerHeight-keyboard,top+height),bounds:["shiroChat","scAsk","scSend"].map(read)};
   },{keyboard,height,top});
   const {end,bounds}=state;
   console.log(name,end,bounds);
   for(const [y,b,hit] of bounds)assert.ok(y>=top-1&&b<=end&&b>y&&hit,name);
   assert.ok(end-bounds[0][1]<38,name+" keyboard inset applied twice");
   assert.equal(await p.locator("#scAsk").inputValue(),draft);
 }
 await check("overlay",340,760);
 await check("visual viewport",0,355);
 await check("both reported",365,395);
 await check("panned",0,330,90);
 await check("closed",0,760);
 await p.setViewportSize({width:740,height:360});
 await check("landscape",161,199);
 await p.locator("#scSend").tap();
 await p.waitForFunction(()=>document.querySelector("#scMessages").lastChild?.textContent==="OK");
 await p.locator("#scClose").tap();
 assert.deepEqual(errors,[]);
} finally {await browser.close();server.close();}
