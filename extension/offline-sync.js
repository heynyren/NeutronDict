// The local stores already hold complete, mergeable records (including deletes).
// Persist a small dirty marker instead of a second copy of every study session.
(function(g) {
  "use strict";
  function create({read,write,wake,sync,configured,online=()=>true,now=Date.now}) {
    let queue=Promise.resolve(), generation=0, running, timer;
    function serial(fn) {
      const next=queue.then(fn,fn);
      queue=next.catch(()=>{});
      return next;
    }
    async function store(state){
      await write(state);
      if(state.pending) await wake(state.next);
      else await wake(null);
    }
    function delay(ms){
      clearTimeout(timer);
      timer=setTimeout(()=>resume().catch(()=>{}),ms);
    }
    function mark(){
      generation++;
      delay(2500);
      return serial(async()=>{
        const s=await read()||{};
        // Preserve backoff even when the user is reviewing many cards.
        if(!s.pending) await store({...s,pending:true,next:now()+2500});
      });
    }
    async function attempt(lang,importOld){
      await queue;
      const start=generation;
      if(!await configured()) throw Error(g.T("Chưa cấu hình Apps Script chung."));
      await serial(async()=>{
        const s=await read()||{};
        await store({...s,pending:true,next:now()+60000});
      });
      try {
        if(!online()) throw Error(g.T("Đang ngoại tuyến"));
        let result;
        for(let i=0;;i++){
          try { result=await sync(lang,importOld); break; }
          catch(e){if(!e.conflict || i>=2)throw e;}
        }
        await serial(async()=>{
          const pending=generation!==start;
          await store({last:now(),pending,next:pending?now()+2500:0,failures:0});
          if(pending)delay(2500);
        });
        return result;
      }catch(e){
        await serial(async()=>{
          const s=await read()||{};
          const failures=Math.min(6,(s.failures||0)+1);
          const ms=Math.min(900000,30000*2**(failures-1));
          await store({...s,pending:true,failures,next:now()+ms});
          delay(ms);
        });
        throw e;
      }
    }
    function run(lang,importOld=false) {
      if(running)return importOld?running.catch(()=>{}).then(()=>run(lang,true)):running;
      clearTimeout(timer);
      running=attempt(lang,importOld).finally(()=>{running=null;});
      return running;
    }
    async function resume(force=false) {
      await queue;
      if(running || !(await configured()))return;
      const s=await read();
      if(!s?.pending)return;
      if(!force && s.next>now()){delay(s.next-now());await wake(s.next);return;}
      if(!online()){delay(60000);await wake(now()+60000);return;}
      return run();
    }
    return {mark,run,resume,idle:()=>running || queue};
  }
  g.OfflineSync={create};
})(globalThis);
