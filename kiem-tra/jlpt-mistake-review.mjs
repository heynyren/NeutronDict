import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

for (const dir of ["extension","android/www"]) {
  const now = 1800000000000;
  const app = vm.createContext({Date:class extends Date { static now(){return now;} }});
  app.self = app;
  for (const name of ["srs","muc","jlpt-bank","jlpt-exam"]) {
    vm.runInContext(readFileSync(dir+"/"+name+".js","utf8"),app);
  }
  const {JlptExam:exam,Srs,Muc} = app;
  const paper = JSON.parse(readFileSync(dir+"/jlpt/bank/n2-2026-07.json","utf8"));
  for (const skill of ["moji","listening"]) {
    const q = paper.questions.find(q=>q.skill===skill && !q.review);
    const key = "javi:jlpt-exam/"+q.id;
    const nb = {};
    exam.save(nb,[exam.mistake(paper,q,q.answer%q.options.length+1)]);
    const due = now+30*86400000;
    const route = {lv:4,ngay:30,due,ts:now-60000};
    Object.assign(nb[key],{ts:now-60000,jlptReviewAt:now-120000,duong:{nhin:route},note:"keep"});
    assert.equal(Srs.denHan(nb[key],now).length,0);
    const prior = structuredClone(nb);
    const again = exam.mistake(paper,q,(q.answer+1)%q.options.length+1);
    assert.equal(exam.save(nb,[again]),1);
    assert.deepEqual(Object.keys(nb),[key]);
    for (const item of [nb[key],Muc.tron(prior,nb)[key],Muc.tron(nb,prior)[key]]) {
      assert.equal(item.jlptExam.picked,again.picked);
      assert.equal(item.note,"keep");
      assert.deepEqual(item.duong.nhin,route);
      assert.deepEqual(Array.from(Srs.denHan(item,now)),["nhin"]);
      assert.equal(Srs.denHanDuong(item,"nhin",now),true);
      const reviewed = {...item,duong:{nhin:{...route,ts:now+1000}}};
      assert.equal(Srs.denHan(reviewed,now+2000).length,0);
    }
    nb[key].lichRieng = {nhin:{dongBang:true,ts:now}};
    exam.save(nb,[again]);
    assert.equal(Srs.denHan(nb[key],now).length,0);
    nb[key] = Muc.biaMo(nb[key]);
    assert.equal(exam.save(nb,[again]),0);
    assert.equal(nb[key].del,true);
  }
  console.log(dir,"repeated JLPT mock mistakes due once, preserving progress, freezes and deletion");
}
