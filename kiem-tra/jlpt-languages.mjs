import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
globalThis.self=globalThis;
for(const file of ["jlpt-cau-hoi.js","jlpt-language.js","chu-bang.js","chu-extra.js","chu.js"])
  await import("../android/www/"+file);
const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const json=file=>JSON.parse(read("android/www/jlpt/"+file+".json"));
const vi=/[ĐđĂăƯưƠơẠ-ỹ]/;
const fields=s=>s.match(/\{[a-zA-Z0-9_]+\}/g)?.sort()||[];
for(const lang of ["en","zh","ko","ja"]){
 const file="jlpt/locales/"+lang+".json";
 assert.equal(read("android/www/"+file),read("extension/"+file));
 const pack=json("locales/"+lang);
 const translated=[...Object.values(pack.text),...Object.values(pack.kanji)];
 assert.equal(translated.filter(s=>!s || vi.test(s)).length,0);
 for(const [key,value] of Object.entries(CHU_BANG[lang])){
  assert.deepEqual(fields(key),fields(value),lang+" "+key);
  assert.ok(value && !vi.test(value),key+" "+value);
 }
 let count=0;
 for(const level of ["n5","n4","n3","n2","kaiwa"]){
  const src=json(level);
  const mon=JlptLanguage.localize(structuredClone(src),pack,level);
  const stages=JlptCauHoi.chiaChang(mon);
  assert.deepEqual(stages.map(c=>c.id),JlptCauHoi.chiaChang(src).map(c=>c.id));
  for(const lesson of mon.chuong.flatMap(c=>c.bai)){
   for(const item of [...lesson.tu,...lesson.han,...lesson.pp,...lesson.vd]){
    for(const k of ["m","gt","v","why","sense","nho","hv","p","j","cn","w"])assert.ok(!vi.test(item[k]),level+" "+item[k]);
    if(item.quiz)assert.equal(new Set([item.quiz.answer,...item.quiz.wrong]).size,4);
   }
  }
  let seed=1;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const stage of stages){
   const questions=JlptCauHoi.dungDe(mon,stage,{rng});
   assert.ok(questions.length>0,lang+" "+level+" "+stage.id);
   for(const q of questions){
    count++;
    const text=[q.de.chinh,q.de.phu,q.de.dich,...q.chon].join(" ");
    assert.ok(!vi.test(text),lang+" "+level+" "+text);
    assert.ok(q.chon[q.dung] && q.chon.filter(x=>x===q.chon[q.dung]).length===1,text);
   }
  }
 }
 console.log(lang,Object.keys(CHU_BANG[lang]).length,"labels",translated.length,"course strings",count,"questions");
}
