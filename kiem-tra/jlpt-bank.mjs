import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";

const root = "extension/jlpt/bank/";
const read = id => JSON.parse(readFileSync(root+id+".json"));
const files = readdirSync(root).sort();
assert.deepEqual(files,readdirSync("android/www/jlpt/bank").sort());
for(const name of [...files.map(f=>"jlpt/bank/"+f),"jlpt-bank.js","jlpt-bank.css"]){
  assert.ok(readFileSync("extension/"+name).equals(readFileSync("android/www/"+name)),name);
}
const {items} = read("index"), clips = read("clips");
const {sources,tracks} = JSON.parse(readFileSync("cong-cu/jlpt-bank/media.json"));
assert.deepEqual(read("archives"),sources);
const used=new Set(), ids=new Set(), questions=new Set(), words=new Set();
function walk(v){
  if(v && typeof v==="object")Object.values(v).forEach(walk);
  if(typeof v==="string" && Object.hasOwn(clips,v))used.add(v);
}
const counts={};
for(const row of items){
  assert.match(row.id,/^[a-z0-9-]+$/);
  assert.ok(!ids.has(row.id));ids.add(row.id);
  const u=read(row.id);
  for(const [k,v] of Object.entries(row))assert.deepEqual(u[k],v,row.id+" "+k);
  walk(u);
  for(const w of u.entries||[]){
    assert.ok(!words.has(w.id));words.add(w.id);
  }
  for(const q of u.questions||[]){
    assert.ok(!questions.has(q.id));questions.add(q.id);
    assert.ok(Number.isInteger(q.answer) && q.answer>=1 && q.answer<=q.options.length && q.options.every(Boolean),q.id);
    const g=u.groups?.[q.group];
    if(q.group)assert.ok(g,q.id);
    if(q.passage)assert.ok(u.passages[q.passage],q.id);
    if(q.skill==="reading")assert.ok(q.passage||g?.supplement?.length,q.id);
    if(q.skill==="listening" && u.kind==="exam")assert.ok(clips[q.clip||g?.clip],q.id);
    if(u.kind==="exam")counts[q.skill]=(counts[q.skill]||0)+1;
  }
}
assert.deepEqual(counts,{moji:1694,grammar:1243,reading:1343,listening:1960});
assert.equal(questions.size,7241);
assert.equal(words.size,8768);
let quizCount=0;
for(const set of Object.values(read("vocab-quiz")))for(const [i,a,other] of set){
  quizCount++;
  for(const v of [i,a,...other]) if(typeof v==="number")assert.ok(words.has("word-"+v));
}
assert.equal(quizCount,17422);
assert.deepEqual(used,new Set(Object.keys(clips)));
assert.equal(used.size,2370);
for(const c of Object.values(clips)){
  assert.ok(c.seconds>0 && c.offset+c.size<=sources[c.archive].size);
  const t=tracks[c.track];
  assert.equal(t.archive,c.archive);
  // Online tracks omit the per-clip MP3 header. The range still ends at the same byte.
  assert.ok(t.chunks.some(([pos,n])=>pos>=c.offset && pos-c.offset<300 && pos+n===c.offset+c.size));
  assert.match(c.sha256,/^[0-9a-f]{64}$/);
  if(c.end)assert.ok(Math.abs(c.end-c.start-c.seconds)<0.01);
}
execFileSync("python3",["-c",`
import gzip, sqlite3, runpy
expected=runpy.run_path("cong-cu/jlpt-bank/sqlite_bank.py")["db"]
db=sqlite3.connect(":memory:")
db.deserialize(gzip.decompress(open("database/jlpt-v1.sqlite.gz","rb").read()))
assert db.execute("PRAGMA integrity_check").fetchone()==("ok",)
assert not db.execute("PRAGMA foreign_key_check").fetchall()
for name,sql in expected.execute("SELECT name,sql FROM sqlite_master WHERE sql IS NOT NULL"):
    assert db.execute("SELECT sql FROM sqlite_master WHERE name=?",(name,)).fetchone()==(sql,),name
    if sql.startswith("CREATE TABLE"):
        query="SELECT * FROM "+name+" ORDER BY rowid"
        assert all(a==b for a,b in zip(db.execute(query),expected.execute(query),strict=True)),name
`],{stdio:"inherit"});
console.log("JLPT library verified",counts);
