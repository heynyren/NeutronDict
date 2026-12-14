import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read = p => fs.readFileSync(p,"utf8");
for (const file of ["ngu.js","jlpt-giao-dien.js","cau-dien.js"]) {
  assert.equal(read("extension/"+file),read("android/www/"+file));
}
for (const file of ["extension/notebook.html","android/www/index.html"]) {
  const html=read(file);
  assert.equal((html.match(/id="syncUrl"/g)||[]).length,1);
  assert.doesNotMatch(html,/syncChungBat|syncUrlChung|brandSub|sóng học tập/);
  assert.match(html,/id="syncUrl"[^>]+aria-describedby="syncNhan syncScriptHint"/);
  const hint=html.match(/id="syncScriptHint"[^>]*data-chu>([^<]+)</)?.[1];
  assert.ok(hint?.includes("Apps Script"));
  const ctx=vm.createContext({CHU_BANG:{}});
  vm.runInContext(read(file.replace(/[^/]+$/, "chu-extra.js")),ctx);
  for(const lang of ["en","ja","zh","ko"])assert.ok(ctx.CHU_BANG[lang][hint]?.includes("Apps Script"));
}
for (const root of ["extension","android/www"]) {
  const ctx=vm.createContext({console});
  ctx.self=ctx; ctx.window=ctx;
  for (const mod of ["ngu","srs","muc","tien-do","jlpt-tien-do","cau-dien"])
    vm.runInContext(read(root+"/"+mod+".js"),ctx);
  const N=ctx.Ngu;
  assert.equal(N.tiep(N.tiep("en")),"zh");
  assert.equal(N.tts("zh"),"zh-CN");
  const phrase={word:"学习",dict:"zhvi",cauNghe:{cau:"我喜欢学习中文。",dich:"Tôi thích học tiếng Trung."}};
  const q=ctx.CauDien.dungDe(phrase,[]);
  assert.equal(q.o.length,4);
  assert.ok(q.o.every(t=>t==="学习"||ctx.CauDien.THONG_DUNG.zh.includes(t)));
  assert.equal(N.nguCuaKhoa("zhvi:猫"),"zh");
  const old={ja:{url:"j",token:"j"},en:{url:"e",token:"e"}};
  assert.equal(N.cauHinh(null,old).url,"");
  assert.equal(N.cauHinh(null,{ja:old.ja}).flat,"ja");
  const cfg=N.cauHinh({url:"s",token:"x"},old);
  const data={s:{notebook:{"zhvi:猫":{word:"猫",ts:8}},future:{a:1},hoc:{zh:{log:{"2026-10-01":{r:1}}}}},
    j:{notebook:{"javi:猫":{word:"猫",ts:7},"kanji:中":{del:true,ts:5}},hoc:{log:{"2026-10-02":{r:1}}}},
    e:{notebook:{"envi:cat":{word:"cat",ts:9},"kanji:中":{word:"中",ts:2}},decks:{d:{ts:1}},phuDeSua:{x:{ts:1}}}};
  const hits=[];
  const doc=async o=>{hits.push(o.url);return {ok:true,data:structuredClone(data[o.url])};};
  await N.goiChung(cfg,doc,false); assert.deepEqual(hits,["s"]);
  const joined=await N.goiChung(cfg,doc,true);
  assert.deepEqual(hits,["s","s","j","e"]);
  assert.ok(joined.hoc.ja.log["2026-10-02"] && joined.hoc.zh.log["2026-10-01"]);
  assert.ok(joined.future.a && joined.notebook["kanji:中"].del && joined.decks.d && joined.phuDeSua.x);
  for(const n of N.DS) assert.ok(Object.keys(N.locSo(joined.notebook,n)).length);
  await assert.rejects(N.goiChung(cfg,async o=>o.url==="e"?{ok:false,error:"offline"}:doc(o),true),/offline/);
  const script=read(root+(root==="extension"?"/background.js":"/app.js"));
  const i=script.indexOf("function gtxRomaji(");
  vm.runInContext(script.slice(i,script.indexOf("\n}",i)+2),ctx);
  for(const [dir,word] of [["zhvi","你好"],["vizh","xin chào"]]){
    const results=await N.traTrung(word,dir,async(text,from,to)=>{
      assert.equal(text,word);assert.equal(from,dir==="zhvi"?"zh-CN":"vi");assert.notEqual(from,to);
      return {main:dir==="zhvi"?"xin chào":"你好",data:[[[null,null,dir==="vizh"?"nǐ hǎo":null,dir==="zhvi"?"nǐ hǎo":null]]]};
    },ctx.gtxRomaji);
    assert.equal(results[0].word,"你好"); assert.equal(results[0].reading,"nǐ hǎo");assert.equal(results[0].means[0],"xin chào");
  }
  console.log(root,"Mandarin, Pinyin, cloze, migration, shared Drive and tombstones OK");
}
