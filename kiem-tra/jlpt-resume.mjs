import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read=id=>JSON.parse(readFileSync("extension/jlpt/bank/"+id+".json"));
const source=readFileSync("extension/jlpt-exam.js","utf8");
assert.equal(source,readFileSync("android/www/jlpt-exam.js","utf8"));
const audio={currentTime:0,play(){this.onplaying();},pause(){},removeAttribute(){},load(){}};
const slots=[];
const app=vm.createContext({
  cancelAnimationFrame(){},
  JlptBank:{view:{
    node:tag=>tag==="audio"?audio:{},button:()=>({}),t:id=>id,
    audioSource:async id=>({url:id,start:0})
  }}
});
// Expose the private player to this isolated test only.
vm.runInContext(source.replace("{entry,grade,playlist,","{continuousAudio,entry,grade,playlist,"),app);
const {playlist,continuousAudio,mistake}=app.JlptExam;
const clips=read("clips");
const paper=read("n1-2024-12");
const queue=playlist(paper,clips);
assert.equal(queue.length,5);
assert.equal(queue[4].cues.length,0);
assert.deepEqual(Array.from(queue[0].cues,c=>c.start),[25.41,116.4,207.51,275.89,376.96]);
assert.equal(playlist(read("n1-2021-07"),clips)[1].cues.length,0);
for(const id of ["n1-2024-07","n1-2012-12"]){
  const u=read(id);
  const q=u.questions.find(q=>q.group==="l1"&&q.number===2);
  assert.ok(playlist(u,clips)[0].cues.length>1);
  assert.notEqual(mistake(u,q,1).context,q.prompt);
}
const duplicate=read("n1-2024-12");
duplicate.groups.l1.transcript.push({ja:"1番",start:450});
assert.equal(playlist(duplicate,clips)[0].cues.length,0);

const state={index:0,seconds:120};
const player=continuousAudio({append(){}},queue,state,()=>{},()=>{},i=>slots.push(i));
await new Promise(resolve=>setImmediate(resolve));
assert.equal(audio.currentTime,120);
assert.deepEqual(slots,[],"keep saved scroll on resume");
audio.currentTime=208;
audio.ontimeupdate();
audio.ontimeupdate();
assert.deepEqual(slots,[2],"follow next question exactly once");
assert.equal(state.seconds,208);
assert.equal(state.index,0);
player.close();
console.log("N1 ordered cues, shared/ambiguous group fallback and resumed audio OK");
