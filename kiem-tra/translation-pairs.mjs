// Real popup and worker. Local responses keep the test independent from Google quotas.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";
import { mkdtempSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join,resolve } from "node:path";
const ext=resolve(process.argv[2]||"extension"),tmp=mkdtempSync(join(tmpdir(),"rakulang-pairs-"));
const ctx=await chromium.launchPersistentContext(tmp,{channel:"chromium",headless:true,
 args:["--disable-extensions-except="+ext,"--load-extension="+ext]});
try{
 const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
 const base="chrome-extension://"+new URL(sw.url()).host;
 const errors=[];
 const p=await ctx.newPage();
 p.on("pageerror",e=>{console.log(e.message);errors.push(e.message)});
 p.setDefaultTimeout(8000);
 await sw.evaluate(()=>{
   self.log=[];
   self.fetch=async (url,opt)=>{
     const u=new URL(url),q=u.searchParams.get("q"),sl=u.searchParams.get("sl"),tl=u.searchParams.get("tl");
     if(u.hostname==="script.google.com"){
       const req=JSON.parse(opt.body);
       if(req.action==="translate")return Response.json({ok:true,text:"あした"});
     }
     if(!sl||!tl)return new Response("",{status:404});
     self.log.push([sl,tl,q]);
     if(q==="ngày mai")return Response.json([[],null,sl]);
     if(q==="chậm"&&sl==="ja")await new Promise(resolve=>setTimeout(resolve,650));
     const word=({"vi":"tài chính","ja":"きんゆう","en":"finance","ko":"금융","zh-CN":"金融"})[tl];
     return Response.json([[[word,q]],null,sl]);
   };
 });
 for(const [lang,word] of [["vi","tài chính"],["ko","금융"],["zh","金融"],["en","finance"]]){
   await sw.evaluate(motherTongue=>chrome.storage.local.set({settings:{ngu:"ja",chu:"vi",motherTongue}}),lang);
   await p.goto(base+"/popup.html?profile="+lang);
   await p.waitForFunction(()=>document.querySelector("#dir").value==="javi");
   assert.equal(await p.locator("#nguBtn").innerText(),"Nhật");
   const search=async (q,dir)=>{
     await p.locator("#q").fill(q);
     if(await p.locator("#dir").inputValue()!==dir)await p.locator("#dir").selectOption(dir);
     else await p.locator("#go").click();
   };
   await search("きんゆう","javi");
   await p.locator("#result .m").filter({hasText:word}).first().waitFor();
   await search(word,"vija");
   await p.locator("#result .wja").filter({hasText:"きんゆう"}).first().waitFor();
   await search(word+"!","vija");
   await p.locator("#result .tr").filter({hasText:"きんゆう"}).waitFor();
   await search("きんゆう。","javi");
   await p.locator("#result .tr").filter({hasText:word}).waitFor();
   if(lang==="vi"){
     await search("chậm","javi");
     await p.waitForTimeout(100);
     await search("chậm","vija");
     await p.waitForTimeout(850);
     assert.equal(await p.locator("#result .wja").first().innerText(),"きんゆう");
     await sw.evaluate(()=>chrome.storage.local.set({syncUrlChung:"https://script.google.com/macros/s/fixture/exec",syncTokenChung:"fixture"}));
     await search("ngày mai","vija");
     await p.locator("#result .wja").filter({hasText:"あした"}).first().waitFor();
   }
   const target=lang==="zh"?"zh-CN":lang;
   const calls=await sw.evaluate(()=>self.log);
   for(const [from,to] of [["ja",target],[target,"ja"]])assert.ok(calls.some(([s,t])=>s===from&&t===to));
   console.log("Popup",lang,"↔ ja, words and sentences OK");
 }
 // Changing the UI locale should not replace an explicitly chosen native language.
 await p.goto(base+"/notebook.html");
 await p.locator("#setBox").evaluate(e=>e.open=true);
 await p.locator("#motherTongue").selectOption("ko");
 await p.waitForFunction(async()=> (await chrome.storage.local.get("settings")).settings.motherTongue==="ko");
 for(const [l,labels] of Object.entries({vi:["Anh","Trung","Nhật"],en:["English","Chinese","Japanese"],
    zh:["英语","中文","日语"],ko:["영어","중국어","일본어"],ja:["英語","中国語","日本語"]})){
   await p.locator("#setBox").evaluate(e=>e.open=true);
   await p.locator("#chuNgu").selectOption(l);
   await p.waitForFunction(lang=>Chu.dang()===lang,l);
   assert.deepEqual(await p.locator("#nguNav button").allInnerTexts(),labels);
   assert.equal(await p.locator("#motherTongue").inputValue(),"ko");
 }
 assert.deepEqual(errors,[]);
}finally{await ctx.close();rmSync(tmp,{recursive:true,force:true});}
