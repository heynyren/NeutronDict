import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";

for (const file of ["study-shiro.js","study-shiro.css","study-grammar.js"]) {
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
  await p.locator("#stReveal").click();
  await p.locator("#gKnow").click();
  await mood("right","n3");
  await p.waitForFunction(()=>theCardHienTai()?._d==="nghe");
  await p.waitForTimeout(400);
  await shot("right");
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
  assert.deepEqual(errors,[]);
  console.log("Notebook Shiro: visual feedback, audio priority, mute, languages and reduced motion OK");
} finally { await b.close();server.close(); }
