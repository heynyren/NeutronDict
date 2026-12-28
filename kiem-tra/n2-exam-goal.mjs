import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

let nextId = 0, authorized = true, now, snapshot, held = false, failed = false, quota = 100;
const props = new Map(), sent = [], timers = [];
const setTime = stamp => { now = Date.parse(stamp + "+07:00"); };
class Clock extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}
const gas = vm.createContext({
  Date: Clock,
  PropertiesService: { getScriptProperties: () => ({
    getProperty: k => props.get(k), setProperty: (k,v) => props.set(k,v)
  }) },
  Session: { getActiveUser: () => ({getEmail: () => "owner@example.test"}), getEffectiveUser: () => ({getEmail: () => "owner@example.test"}) },
  LockService: { getScriptLock: () => ({
    waitLock() { assert.equal(held,false); held=true; },
    tryLock() { if (held) return false; held=true; return true; },
    releaseLock() { assert.ok(held); held=false; }
  }) },
  ScriptApp: { getProjectTriggers: () => timers, deleteTrigger: timer => timers.splice(timers.indexOf(timer),1), newTrigger: name => ({
    timeBased() {return this;}, everyMinutes(n) {assert.equal(n,1); return this;},
    create() {const id=String(++nextId), t={getHandlerFunction: () => name,getUniqueId:()=>id}; timers.push(t);return t;}
  }), getService: () => ({getUrl: () => "https://example.test"}) },
  Utilities: { getUuid: () => "00000000-0000-4000-8000-000000000000", formatDate: (date,zone,format) => {
    const opt={timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"};
    if (format.includes("HH")) Object.assign(opt,{hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
    return new Intl.DateTimeFormat("sv-SE",opt).format(date);
  } },
  MailApp: {getRemainingDailyQuota: () => {if(!authorized) throw Error("script.send_mail");return quota;}, sendEmail: (to,title,body) => {
    assert.ok(held); assert.equal(to,"owner@example.test"); assert.match(body,/n2=mute/); sent.push(now);
  }}
});
for (const path of ["extension/jlpt-tien-do.js","extension/sync-google-apps-script.gs"])
  vm.runInContext(readFileSync(path,"utf8"),gas);
gas.load_ = () => snapshot;
gas.save_ = text => { assert.ok(held); if(failed) throw Error("drive offline"); snapshot=text; };
const td=gas.JlptTienDo, ids=["a","b","c","boss"];
setTime("2026-12-11T21:50:00");
const goal={date:"2026-12-15",days:127,zone:"Asia/Ho_Chi_Minh",revision:1,review:false,mail:true};
const pc=td.macDinh(), phone=td.macDinh(); pc.n2Goal=goal;
const sync = state => gas.saveWithN2Receipt_({jlpt:td.gui(state)}).n2Receipt;
const complete = (state,level,id) => td.ghiKetQua(state,level,id,{dung:0,tong:2},now);
assert.equal(td.goalPlan(pc,ids,now).quota,1);
const daily=gas.sendN2Reminder_;
timers.push({getHandlerFunction:()=>"sendN2Reminder_",getUniqueId:()=>"old"});
authorized=false;
assert.throws(()=>gas.installN2Reminder(),/script.send_mail/);
assert.equal(timers[0].getUniqueId(),"old");
assert.equal(sync(pc).installed,false);
authorized=true;
gas.installN2Reminder();gas.installN2Reminder();assert.equal(timers.length,1);
assert.equal(nextId,1);
authorized=false; assert.equal(sync(pc).installed,false);
authorized=true; timers.pop();assert.equal(sync(pc).installed,false);
gas.installN2Reminder();assert.equal(sync(pc).installed,true);
sync(pc); daily(); assert.equal(sent.length,0);
setTime("2026-12-11T22:00:00"); daily(); daily(); assert.equal(sent.length,1);
complete(phone,"n3","a"); sync(phone);
setTime("2026-12-11T22:10:00");daily();assert.equal(sent.length,2);
complete(phone,"n2","a");
failed=true;assert.throws(()=>sync(phone));failed=false;
setTime("2026-12-11T22:20:00");daily();assert.equal(sent.length,3);
const receipt=sync(phone);assert.ok(receipt.installed);assert.equal(receipt.revision,1);
assert.equal(receipt.lastStudy,Date.parse("2026-12-11T22:10:00+07:00"));
sync(pc); assert.ok(JSON.parse(snapshot).jlpt.mon.n2.chang.a);
setTime("2026-12-11T22:30:00");daily();assert.equal(sent.length,3);
const p=td.goalPlan(td.tron(phone,pc),ids,now);
assert.equal(p.doneToday,1);assert.equal(p.quota,1);assert.equal(p.remaining,3);
setTime("2026-12-12T00:00:00");daily();assert.equal(sent.length,3);
setTime("2026-12-12T22:00:00");daily();assert.equal(sent.length,4);
complete(pc,"n2","b");sync(pc);
setTime("2026-12-12T22:10:00");daily();assert.equal(sent.length,4);
setTime("2026-12-13T22:00:00");daily();assert.equal(sent.length,5);
complete(phone,"n2","a");sync(phone);
assert.equal(td.goalPlan(td.tron(pc,phone),ids,now).doneToday,0);
setTime("2026-12-13T22:10:00");daily();assert.equal(sent.length,5);
setTime("2026-12-14T23:50:00");quota=0;daily();assert.equal(sent.length,5);
quota=10; daily(); assert.equal(sent.length,6);
gas.muteN2Today("bad"); const before=JSON.parse(props.get("n2Reminder"));assert.ok(!before.muted);
gas.muteN2Today(before.nonce);assert.equal(JSON.parse(props.get("n2Reminder")).muted,"2026-12-14");
setTime("2026-12-15T22:00:00");daily();assert.equal(sent.length,6);
phone.n2Goal={...goal,revision:2,date:"2026-12-28",mail:false,days:2};
sync(phone);sync(pc);assert.equal(JSON.parse(snapshot).jlpt.n2Goal.mail,false);
assert.equal(td.tron(pc,phone).n2Goal.days,2);
setTime("2026-12-21T22:00:00");daily();assert.equal(sent.length,6);
assert.equal(td.goalPlan({...pc,n2Goal:{...goal,date:"2026-12-26",review:true}},ids,now).reviewPeriod,true);
console.log("N2 planner, atomic goal edits, both sync clients, offline, repeat, midnight, opt-out and reminder slots passed.");

phone.n2Goal={...goal,revision:3,date:"2027-01-05",days:126,zone:"Asia/Saigon"};
sync(phone);
setTime("2026-12-27T22:00:00");daily();assert.equal(sent.length,6);
for(let i=0;i<=121;i++){
  now=Date.parse("2026-12-28T21:59:44+07:00")+i*60000;
  daily();daily();
}
assert.deepEqual(sent.slice(6),Array.from({length:12},(_,i)=>Date.parse("2026-12-28T22:00:44+07:00")+600000*i));
setTime("2026-12-29T22:09:00"); daily();
setTime("2026-12-29T22:10:00"); daily();assert.equal(sent.length,19);
setTime("2026-12-29T22:19:00"); daily();assert.equal(sent.length,20);
console.log("Mail permissions, trigger migration, selected weekdays and 12 local slots passed.");
