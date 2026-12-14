import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";

for (const file of ["study-shiro.js","study-shiro.css","study-grammar.js","shiro-chat.css","shiro-chat.js","shiro-follow.js"]) {
  assert.deepEqual(fs.readFileSync("extension/"+file), fs.readFileSync("android/www/"+file));
}
const root=path.resolve("android/www");
const server=http.createServer((req,res)=>{
  const name=path.resolve(root,"."+req.url.split("?")[0]);
  try {
    if (!name.startsWith(root+path.sep)) throw Error();
    const data=fs.readFileSync(name);
    res.setHeader("Content-Type",({".js":"text/javascript",".css":"text/css",".webp":"image/webp"})[path.extname(name)]||"text/html");
    res.end(data);
  } catch { res.writeHead(404);res.end(); }
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const b=await chromium.launch({headless:true});
try {
  const p=await b.newPage({viewport:{width:360,height:760},isMobile:true,hasTouch:true});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.route(/translate|dictionaryapi|script\.google/,r=>r.abort());
  await p.goto("http://127.0.0.1:"+server.address().port+"/index.html");
  await p.waitForFunction(()=>window.NeutronReady);
  await p.evaluate(async()=>{
    await Store.set("ngu","ja");
    await Store.set("notebook",{"javi:花見":{word:"花見",dict:"javi",means:["ngắm hoa anh đào"],
      cauNghe:{cau:"明日は友達と花見に行きます。",dich:"Ngày mai tôi đi ngắm hoa cùng bạn bè."}}});
  });
  await p.reload();
  await p.waitForFunction(()=>window.NeutronReady);
  await p.evaluate(()=>{
    window.heard=[];
    TienDo.anMung=(_ids,done)=>done();
    speak=(text,audio,lang)=>heard.push([text,lang]);
    CAI_NHIP.coVu=true;
    window.openCards=async routes=>{
      const key="javi:花見";
      await hocRieng({key,...(await getNB())[key]},routes);
    };
  });
  const shot=async name=>{
    if(process.env.SHIRO_DIR)await p.screenshot({path:path.join(process.env.SHIRO_DIR,name+".png")});
  };
  const mood=async (type,look)=>{
    const bear=p.locator('#stShiro[data-mood="'+type+'"] .jl-shiro[data-outfit="'+look+'"]');
    await bear.waitFor({timeout:5500});
    const box=await bear.boundingBox();
    assert.ok(box.width>48 && box.x>=0 && box.y>=0);
  };
  await p.evaluate(()=>openCards(["nhin","nghe"]));
  await mood("study","n3");
  const bubble=p.locator(".st-line");
  await p.waitForTimeout(330);
  await shot("study");
  // Test the two chat paths without credentials, third-party traffic, or actual charges.
  const sent=[];
  await p.route(/^https:\/\/(generativelanguage\.googleapis\.com|openrouter\.ai)\//,async r=>{
    if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers:{
      "access-control-allow-origin":"*","access-control-allow-headers":"authorization,content-type",
      "access-control-allow-methods":"POST, OPTIONS"}});
    const body=r.request().postDataJSON();
    sent.push({body,url:r.request().url()});
    const answer=sent.length===1?"花見（はなみ）là đi ngắm hoa, thường là hoa anh đào.":"<img src=x onerror=alert(1)>";
    await r.fulfill({status:sent.length===3?429:200,headers:{"access-control-allow-origin":"*"},
      json:{choices:[{message:{content:answer}}]}});
  });
  const tap=id=>p.locator(id).click();
  assert.ok(await p.locator("#shiroFollow").isHidden(),"single Shiro during study");
  const pet="#stShiro .st-mascot";
  const chat=p.locator("#shiroChat");
  await tap(pet);
  assert.ok(await p.locator("#scLocal").isVisible());
  const dance=p.locator("#scDance .jl-shiro");
  assert.ok(await dance.evaluate(el=>getComputedStyle(el).animationName.includes("shiro-hop")));
  await tap("#scDance");
  assert.equal(sent.length,0);
  assert.equal(await p.evaluate(()=>session.done),0);
  await p.locator("#scKey").fill("fake-key-for-test");
  await tap("#scConnect");
  assert.equal(sent.length,0);
  assert.equal(await p.locator("#scKey").inputValue(),"");
  await p.locator("#scAsk").fill("Từ này có nghĩa là gì?");
  await tap("#scWord");
  await tap("#scSend");
  await p.waitForFunction(()=>document.querySelectorAll("#scMessages .sc-bot").length===2);
  assert.match(sent[0].body.messages.at(-1).content,/花見/);
  assert.doesNotMatch(JSON.stringify(sent[0].body),/明日|javi:|fake-key-for-test|ngắm hoa anh đào/);
  await shot("shiro-chat");
  await tap("#scClose");
  await tap(pet);
  await p.locator("#scAsk").fill("Thêm ví dụ nhé.");
  await p.locator("#scAsk").press("Enter");
  await p.waitForFunction(()=>document.querySelectorAll("#scMessages .sc-bot").length===3);
  assert.equal(sent[1].body.messages.length,4);
  assert.equal(await p.locator("#scMessages img").count(),0);
  await tap("#scClear");
  await p.locator("#scAsk").fill("Hi");
  await tap("#scSend");
  await p.waitForFunction(()=>document.querySelector("#scStatus").textContent.includes("hạn mức"));
  assert.doesNotMatch(JSON.stringify(sent[2].body),/花見/);
  assert.equal(await p.locator("#scAsk").inputValue(),"Hi");
  await p.evaluate(()=>window.dispatchEvent(new PopStateEvent("popstate")));
  assert.ok(!await chat.isVisible());
  assert.equal(await p.evaluate(()=>session.queue.length),2);
  assert.ok(await p.evaluate(()=>!JSON.stringify(localStorage).includes("fake-key-for-test")));
  await p.evaluate(()=>{
    window.nativeCalls=[];
    window.Capacitor={Plugins:{NeutronMedia:{shiroChat:async options=>{
      nativeCalls.push(options);
      return options.status ? {provider:"Gemini",model:"test",destination:"id"}:{text:"OK"};
    }}}};
  });
  await tap(pet);
  await p.locator("#scAsk").fill("Cách dùng?");
  await tap("#scSend");
  await p.waitForFunction(()=>document.querySelector("#scMessages").lastChild?.textContent==="OK");
  const calls=await p.evaluate(()=>nativeCalls);
  assert.deepEqual(calls[0],{status:true});
  assert.equal(calls[1].destination,"id");
  assert.doesNotMatch(JSON.stringify(calls[1]),/fake-key-for-test|花見|明日/);
  await p.keyboard.press("Escape");
  await chat.waitFor({state:"hidden"});
  await p.evaluate(()=>{delete window.Capacitor;});
  assert.equal(await p.evaluate(()=>session.done),0);
  await p.locator("#stReveal").click();
  await p.locator("#gKnow").click();
  await mood("right","n3");
  await p.waitForFunction(()=>theCardHienTai()?._d==="nghe");
  await p.waitForTimeout(400);
  await shot("right");
  assert.equal(await p.locator("#stShiro .jl-shiro").evaluate(el=>
    Math.round(el.getAnimations().find(a=>a.animationName==="shiro-cheer-y").effect.getComputedTiming().activeDuration)),5760);
  assert.equal(await p.locator("#scMessages").textContent(),"");
  assert.deepEqual(await p.evaluate(()=>heard.map(x=>x[1])),["ja"],"Shiro must not interrupt listening");
  await mood("study","n2");
  await shot("listen");
  await p.evaluate(()=>{Chu.dat("ko");heard.length=0;});
  await p.locator("#stReveal").click();
  await p.locator("#gForgot").click();
  await mood("retry","n2");
  assert.match(await bubble.textContent(),/[가-힣]/);
  await p.waitForTimeout(420);
  await shot("retry");
  await p.evaluate(()=>{ketThucSom();Chu.dat("vi");return openCards(["dien"]);});
  await mood("study","n5");
  await p.waitForTimeout(420);
  await shot("cloze");
  await p.evaluate(()=>{heard.length=0;return chonDien(baiDien.de.o.find(x=>x!==baiDien.de.dung));});
  await mood("retry","n5");
  await p.waitForTimeout(360);
  assert.deepEqual(await p.evaluate(()=>heard),[[await bubble.textContent(),"vi"]]);
  await shot("cloze-miss");
  await p.evaluate(()=>{ketThucSom();return openCards(["dien"]);});
  await p.waitForTimeout(400);
  await p.evaluate(()=>{CAI_NHIP.coVu=false;heard.length=0;return chonDien(baiDien.de.dung);});
  await mood("right","n5");
  const seen=new Set();
  for (const lang of ["en","ko","vi","ja","zh"]) {
    await p.evaluate(lang=>Chu.dat(lang),lang);
    assert.equal(await bubble.getAttribute("lang"),lang);
    seen.add(await bubble.textContent());
  }
  assert.equal(seen.size,5);
  await p.waitForTimeout(290);
  assert.deepEqual(await p.evaluate(()=>heard),[],"Muted speech leaves captions visible");
  await shot("cloze-ok");
  await p.locator("#stDienTiep").click();
  await mood("done","kaiwa");
  assert.equal(await bubble.getAttribute("lang"),"zh");
  await p.emulateMedia({reducedMotion:"reduce"});
  assert.equal(await p.locator("#stShiro").evaluate(h=>h.getAnimations({subtree:true}).length),0);
  await p.evaluate(()=>{ketThucSom();Chu.dat("vi");});
  assert.ok(await p.locator("#stShiro").isHidden());
  await tap("#navLookup");
  await p.locator(".word-title").first().waitFor();
  await tap("#shiroFollow");
  assert.ok(await p.locator("#scWord").isChecked());
  const preview=await p.locator("#scExcerpt").innerText();
  assert.ok(preview.length>1);
  await shot("follow-feed");
  await p.locator("#scAsk").fill("Giải thích");
  await tap("#scSend");
  await p.waitForFunction(()=>document.querySelector("#scMessages").children.length===3);
  assert.ok(sent[3].body.messages[1].content.includes(preview));
  await tap("#scClose");
  await tap("#navSettings");
  await tap("#shiroFollow");
  assert.ok(await p.locator("#scExcerpt").isHidden());
  assert.ok(await p.locator("#scWord").isHidden());
  assert.equal(await p.locator("#scMessages").locator("div").count(),1);
  await tap("#scClose");
  assert.deepEqual(errors,[]);
  console.log("Notebook Shiro: visual feedback, audio priority, mute, languages and reduced motion OK");
} finally { await b.close();server.close(); }
