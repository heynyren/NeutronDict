// Gọi đúng giao thức MCP trên tệp tạm và Apps Script giả. Không dùng URL hay tệp cá nhân.
import { strict as assert } from "node:assert";
import {spawnSync} from "node:child_process";
import {mkdtempSync, readFileSync, writeFileSync, readdirSync, copyFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const root=mkdtempSync(join(tmpdir(),"rakulang-mcp-"));
const server=join(root,"mcp.mjs"), file=join(root,"store.json"), stub=join(root,"mock.mjs");
const read=p=>JSON.parse(readFileSync(p,"utf8"));
const key="zhvi:学习", start={notebook:{[key]:{word:"学习",dict:"zhvi",ts:1,srs:{lv:3,due:101}}},
  decks:{d:{ts:1}},hoc:{ja:{a:1},zh:{x:1}},jlpt:{mon:{n2:{chang:{a:{xong:true}}}}},
  phuDeSua:{v:{ts:1}},soDoSrs:{x:2},future:{keep:true}};
function call(name,args,mode) {
  const body={id:1,jsonrpc:"2.0",method:"tools/call",params:{name,arguments:args}};
  const p=spawnSync(process.execPath,["--import",stub,server],{
    input:JSON.stringify(body)+"\n",encoding:"utf8",cwd:root,
    env:{...process.env,MODE:mode,ND_FILE:mode==="file"?file:"",ND_SYNC_URL:mode==="file"?"":"https://test.invalid/exec",ND_SYNC_TOKEN:"test"}
  });
  assert.equal(p.status,0,p.stderr);
  return JSON.parse(p.stdout);
}
try{
  copyFileSync("mcp/neutrondict-mcp.mjs",server);
  writeFileSync(stub,`
    import fs from "node:fs";
    let loads=0;
    global.fetch=async (url,req)=>{
      const m=JSON.parse(req.body);
      if(url!=="https://test.invalid/exec"||m.token!=="test")throw Error("bad request");
      const data=JSON.parse(fs.readFileSync("store.json","utf8"));
      if(m.action==="save"){
        if(m.baseRevision!=="version-"+loads)throw Error("Missing or stale revision");
        fs.writeFileSync("store.json",JSON.stringify(m.data));
        return {ok:true,json:async()=>({ok:true})};
      }
      if(++loads===2){
        data.notebook["javi:猫"]={word:"猫",ts:8};
        if(process.env.MODE==="race")data.notebook["zhvi:学习"].ts=154;
        if(process.env.MODE==="invalid")data.notebook=null;
      }
      return {ok:true,json:async()=>({ok:true,data,revision:"version-"+loads})};
    };`);
  for(const mode of ["file","cloud","race","invalid"]){
    writeFileSync(file,JSON.stringify(start));
    const reply=call("sua_ghi_chu",{khoa:key,ghi_chu:"ghi chú"},mode);
    if(["race","invalid"].includes(mode)){
      assert.ok(reply.error);assert.deepEqual(read(file),start);continue;
    }
    assert.ok(reply.result,JSON.stringify(reply));
    const after=read(file);
    assert.equal(after.notebook[key].note,"ghi chú");
    assert.deepEqual(after.notebook[key].srs,start.notebook[key].srs);
    if(mode==="cloud")assert.equal(after.notebook["javi:猫"].ts,8);
    for(const [name,args] of [["sua_nghia",{khoa:key,nghia:["học"]}],["them_muc",{tu:"花",tu_dien:"zhvi",nghia:["hoa"]}],["xoa_muc",{khoa:"zhvi:花"}]]){
      assert.ok(call(name,args,mode).result);
    }
    const saved=read(file);
    assert.ok(saved.notebook["zhvi:花"].del);
    for(const k of Object.keys(start))if(k!=="notebook")assert.deepEqual(saved[k],start[k]);
  }
  const backups=readdirSync(root).filter(p=>p.includes(".bak-"));
  assert.equal(backups.length,8);
  for(const p of backups)assert.deepEqual(read(join(root,p)).jlpt,start.jlpt);
  console.log("MCP giữ gói đầy đủ khi sửa, thêm, xoá và từ chối ghi khi dữ liệu đổi hoặc không hợp lệ.");
}finally{rmSync(root,{recursive:true,force:true});}
