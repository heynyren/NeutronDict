import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const engine = require("../extension/jlpt-cau-hoi.js").JlptCauHoi;

// Captured from 4.48.0: course, stage order and ordered member IDs are the progress contract.
const readings = JSON.parse(readFileSync(new URL("../cong-cu/jlpt-hv.json", import.meta.url)));
const layouts = {
  n5: "1558d3cee462b665332cdac1432ecbffd26f59bb4d835fefc557e85083611670",
  n4: "51ea11f29887fb912bda9d0d3e35b323dfa17165078108580dc9777fbdee4512",
  n3: "48afa0ff86ba717b250d087861eb0ef3144ab5247b178a2e4be44d6ec77a932f",
  n2: "6c1983a1d09e7152a98cc91048e0651e722043ea6fb8a9bf92c785b2bb456911",
  kaiwa: "a503af25f37da8ab3b157d37a57b594ba4a36f598b027f7f3419cdf03fb069e3"
};
let state = 42;
const rng = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
for (const [level, digest] of Object.entries(layouts)) {
  const path = platform => new URL("../" + platform + "/jlpt/" + level + ".json", import.meta.url);
  assert.deepEqual(readFileSync(path("extension")), readFileSync(path("android/www")));
  const course = JSON.parse(readFileSync(path("extension")));
  const corrections = readings[level] || {};
  const found = new Set();
  for (const lesson of course.chuong.flatMap(c => c.bai)) {
    for (const item of [...lesson.tu,...lesson.han]) {
      const row = corrections[item.id];
      if (!row) continue;
      found.add(item.id);
      assert.equal(item.w ?? item.c, row[0]);
      assert.equal(item.hv, row[2], row[0]);
      if (item.c) assert.deepEqual([item.on,item.kun], row.slice(3), item.c);
    }
  }
  assert.equal(found.size, Object.keys(corrections).length);
  const stages = engine.chiaChang(course);
  if (level === "n2") {
    const stage = stages.find(s => s.id === "c1b2t4");
    const card = engine.theHoc(course,stage).find(t => t.muc.w === "備える");
    assert.equal(card.muc.hv,"BỊ");
    assert.equal(card.muc.r,"そなえる");
    assert.ok(card.vd.j.includes("山登りに備えて"));
    assert.equal(course._idx.tu.find(t => t.w === "異なる" && t.hv).hv, "DỊ");
  }
  const layout = stages.map(stage => [stage.id, stage.items.map(item => item.id)]);
  assert.equal(createHash("sha256").update(JSON.stringify(layout)).digest("hex"), digest, level);
  const examples = course.chuong.flatMap(c => c.bai.flatMap(b => b.vd));
  for (const v of examples) assert.ok(v.j.trim() && v.v.trim() && v.j !== v.v, v.j);
  for (const p of course._idx.pp) {
    assert.ok(engine.theYeu(course, p.id).vd?.v, p.id);
    assert.ok(p.gt.trim(), p.id);
    if (level === "n2" || level === "n3") assert.ok(p.usage, p.id);
    if (p.quiz?.focus) assert.ok(p.quiz.context.includes(p.quiz.focus), p.id);
  }
  let checked = 0;
  for (const stage of stages) {
    const questions = engine.dungDe(course, stage, {rng});
    assert.ok(questions.length, stage.id);
    for (const q of questions) {
      assert.equal(new Set(q.chon).size, 4);
      assert.ok(q.chon[q.dung]?.trim());
      const d = q.dapAn;
      if (d.cau || d.dich || q.kieu.startsWith("pp-")) {
        assert.ok(d.cau?.trim() && d.dich?.trim(), q.id);
        assert.ok(examples.some(v => v.j === d.cau && v.v === d.dich), q.id);
      }
      if (q.de.truoc != null) assert.equal(q.de.truoc + q.chon[q.dung] + q.de.sau, d.cau);
      if (q.id.startsWith("gram_53a329a3a4be432223dd")) assert.equal(q.kieu, "pp-nghia");
      if (q.kieu === "pp-nghia") {
        assert.equal(q.de.chinh, d.cau);
        const target = course._idx.ppTheoId.get(q.mucId);
        const sameUsage = course._idx.pp.filter(p => p.usage === target.usage);
        for (const option of q.chon.filter((_, i) => i !== q.dung)) {
          assert.ok(!sameUsage.some(p => p.m === option), q.id);
        }
      }
      checked++;
    }
  }
  console.log(level, stages.length, "stages,", examples.length, "bilingual examples,", checked, "questions");
}
assert.deepEqual(engine.dangPhapChu("～だらけ"), ["だらけ"]);
assert.deepEqual(engine.dangPhapChu("～ために"), ["ために"]);
assert.deepEqual(engine.dangPhapChu("～ば～ほど"), []);
