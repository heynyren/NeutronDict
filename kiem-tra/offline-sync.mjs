import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {createHash} from "node:crypto";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const js=read("extension/offline-sync.js");
assert.equal(js,read("android/www/offline-sync.js"));
const gas=vm.createContext({
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty(){return null;},setProperty(){}})},
 Utilities:{DigestAlgorithm:{},Charset:{},computeDigest:(_,s)=>createHash("sha256").update(s).digest(),base64EncodeWebSafe:d=>d.toString("base64url")}
});
vm.runInContext(read("extension/sync-google-apps-script.gs"),gas);
let cloud=JSON.stringify({notebook:{a:{word:"A",ts:1}}});
Object.assign(gas,{load_:()=>cloud,save_:s=>cloud=s,json_:x=>x,TOKEN:"test"});
const post=req=>gas.doPost({postData:{contents:JSON.stringify({...req,token:"test"})}});
const get=()=>post({action:"load"});
const save=(baseRevision,data)=>post({action:"save",baseRevision,data});
let online=false,clock=100,marker,alarm,calls=0,offlineEdits={a:{del:true,ts:3},b:{word:"B",ts:2}};
let during, fail=false, configured=true;
function boot(){
 const ctx=vm.createContext({T:s=>s,clearTimeout(){},setTimeout(){}});
 ctx.self=ctx;vm.runInContext(js,ctx);vm.runInContext(read("extension/muc.js"),ctx);
 return ctx.OfflineSync.create({
  read:async()=>structuredClone(marker),write:async s=>{marker=structuredClone(s);},
  wake:async n=>{alarm=n;},configured:async()=>configured,online:()=>online,now:()=>clock,
  sync:async()=>{
    calls++;
    const {revision,data}=get();
    data.notebook=ctx.Muc.tron(offlineEdits,data.notebook);
    if(during){const f=during;during=null;await f();}
    const response=save(revision,data);
    if(response.conflict)throw Object.assign(Error("stale"),{conflict:true});
    assert.equal(response.ok,true);
    if(fail)throw Error("lost response");
    offlineEdits=ctx.Muc.tron(offlineEdits,data.notebook);
    return 2;
  }
 });
}
let out=boot();
await out.mark();await out.mark();
assert.equal(marker.pending,true);
assert.equal(alarm,clock+2500);
clock+=3000;
await out.resume();assert.equal(calls,0);
out=boot();online=true;
during=()=>{const s=get();s.data.notebook.c={word:"C",ts:2};assert.ok(save(s.revision,s.data).ok);};
await out.resume(true);
assert.equal(calls,2); // stale revision rejected, read both devices again
assert.equal(marker.pending,false);
assert.equal(alarm,null);
assert.deepEqual(Object.keys(get().data.notebook).sort(),["a","b","c"]);
assert.ok(get().data.notebook.a.del);
assert.equal(offlineEdits.c.word,"C");
fail=true;
await assert.rejects(out.run(),/lost response/);
assert.equal(marker.pending,true);
assert.equal(alarm,clock+30000);
fail=false;
out=boot();await out.resume();assert.equal(calls,3);
clock+=30001;
during=async()=>{offlineEdits.d={word:"D",ts:5};await out.mark();};
await out.resume();assert.equal(marker.pending,true);
assert.ok(!get().data.notebook.d);
clock+=3000;await out.resume();
assert.equal(get().data.notebook.d.word,"D");assert.equal(marker.pending,false);
configured=false;
await out.mark();await out.resume(true);
assert.equal(marker.pending,true);assert.equal(calls,5);
console.log("Offline edits, restart, conflict, lost receipt, in-flight write, disconnected sync OK");

// Run the actual Drive codec against synthetic multi-byte text. Keep the old
// value when compression, read-back validation or the size check fails.
const {gzipSync,gunzipSync}=await import("node:zlib");
const blob=input=>({getBytes:()=>Buffer.from(input),getDataAsString:()=>Buffer.from(input).toString("utf8")});
const disk=vm.createContext({Utilities:{
 ...gas.Utilities,newBlob:blob,gzip:b=>blob(gzipSync(b.getBytes())),ungzip:b=>blob(gunzipSync(b.getBytes())),
 base64Encode:data=>Buffer.from(data).toString("base64"),base64Decode:s=>Buffer.from(s,"base64")
}});
vm.runInContext(read("extension/sync-google-apps-script.gs"),disk);
let stored;
disk.getFile_=()=>({setContent:s=>{stored=s;},getBlob:()=>blob(stored)});
disk.save_('{"notebook":{}}');assert.equal(stored,'{"notebook":{}}');
const huge=JSON.stringify({notebook:{"javi:日本語":{note:"日本語ひらがな".repeat(550000)}}});
assert.ok(Buffer.byteLength(huge)>10000000);
disk.save_(huge);
assert.equal(disk.load_(),huge);
assert.ok(stored.length<9900000);
assert.equal(JSON.parse(stored).notebook,null);
const good=stored;
disk.Utilities.ungzip=()=>blob("truncated");
assert.throws(()=>disk.load_(),/checksum/);
assert.throws(()=>disk.save_(huge),/checksum/);
assert.equal(stored,good);
console.log("Large notebook round trip and corrupt archive protection OK");
