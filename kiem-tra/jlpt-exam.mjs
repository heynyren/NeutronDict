import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const source = name => readFileSync("extension/"+name,"utf8");
const read = name => JSON.parse(source("jlpt/bank/"+name+".json"));
const app = vm.createContext({
  fetch:async url=>({ok:true,json:async ()=>JSON.parse(source(url))})
});
for (const file of ["jlpt-exam.js","jlpt-bank.js","jlpt-giao-dien.js","jlpt-bank.css"]) {
  assert.equal(source(file),readFileSync("android/www/"+file,"utf8"),file);
}
for (const file of ["jlpt-bank.js","jlpt-exam.js"]) vm.runInContext(source(file),app);
const {grade,mistake,save} = app.JlptExam;
const papers = read("index").items.filter(row=>row.kind==="exam");
const clips = read("clips");
const keys = new Set();
let skipped = 0, starred = 0, readings = 0;
for (const row of papers) {
  const paper = await app.JlptBank.load(row.id);
  for (const q of paper.questions) {
    assert.doesNotMatch(q.prompt,/[\uE000\uE001]/,q.id);
    if (row.level==="N2" && q.group==="w8") {
      const slots = q.prompt.match(/＿★＿|＿＿/g) || [];
      assert.equal(slots.length,4,q.id);
      assert.equal(slots.filter(slot=>slot==="＿★＿").length,1,q.id);
      assert.equal(q.extra.tt[slots.indexOf("＿★＿")],q.answer,q.id);
      starred++;
    }
    if (q.id==="n2-2020-12-w-5") {
      assert.equal(q.prompt,"飛行機は**下降**を始めた。");
      assert.equal(q.options[q.answer-1],"かこう");
      assert.match(q.translation,/hạ độ cao/);
      assert.doesNotMatch(q.optionNotes[q.answer-1].m,/hạ cánh/);
      readings++;
    }
  }
  const queue = app.JlptExam.playlist(paper,clips);
  const spoken = paper.questions.filter(q=>q.skill==="listening" && !q.review);
  const expected = new Set(spoken.flatMap(q=>{
    const g = paper.groups[q.group];
    return [g.intro,g.clip,q.clip].filter(Boolean);
  }));
  assert.deepEqual(Array.from(queue,x=>x.id),[...expected]);
  assert.ok(queue.every(x=>x.seconds>0 && clips[x.id].track.startsWith(paper.id)));
  assert.equal(queue.length,paper.level==="N1"?5:spoken.length+4);
  const answers = Object.fromEntries(paper.questions.map(q=>[q.id,q.answer]));
  const perfect = grade(paper,answers);
  assert.equal(perfect.correct,perfect.questions.length);
  assert.equal(perfect.wrong.length,0);
  const empty = grade(paper,{});
  assert.equal(empty.blank.length,perfect.correct);
  assert.equal(empty.wrong.length,0);
  skipped += paper.questions.length-perfect.correct;
  const notebook = {};
  for (const q of perfect.questions) {
    const wrong = q.answer%q.options.length+1;
    const record = mistake(paper,q,wrong);
    assert.ok(record.prompt && record.context && record.answer!==record.picked,q.id);
    assert.equal(save(notebook,[record]),1);
    const key = "javi:jlpt-exam/"+q.id;
    assert.ok(!keys.has(key));
    keys.add(key);
    const item = notebook[key];
    assert.equal(item.jlptExam.paper,paper.id);
    assert.ok(item.word.length && item.means.length);
    item.note = "keep";
    item.duong = {nhin:{lv:4}};
    save(notebook,[record]);
    assert.equal(notebook[key].note,"keep");
    assert.equal(notebook[key].duong.nhin.lv,4);
    notebook[key].del = true;
    assert.equal(save(notebook,[record]),0);
    assert.equal(notebook[key].del,true);
  }
  assert.equal(Object.keys(notebook).length,perfect.correct);
}
assert.equal(starred,160);
assert.equal(readings,1);
assert.equal(keys.size+skipped,6240);
console.log(papers.length,"papers,",keys.size,"gradable questions,",skipped,"excluded.");
