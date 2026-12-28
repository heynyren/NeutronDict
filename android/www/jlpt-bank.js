// Library practice stays on this device, separate from timed exams, course scores and sync.
(() => {
  "use strict";
  const root = "jlpt/bank/";
  const cache = new Map();
  // The source PDF used a custom font for the empty and starred slots.
  // Normalize only the in-memory paper, keeping the source IDs and answers intact.
  function preparePaper(data) {
    if (data.kind!=="exam" || data.level!=="N2") return data;
    const questions = data.questions.map(q=>{
      if (q.group==="w8") {
        const prompt = q.prompt.replaceAll("\uE000","＿＿").replaceAll("\uE001","＿★＿");
        return {...q,prompt};
      }
      if (q.id==="n2-2020-12-w-5" && q.prompt==="飛行機は下降を始めた。") {
        const optionNotes = q.optionNotes.map((note,i)=>i===0 ? {...note,m:"hạ xuống, giảm xuống"} : note);
        return {...q,optionNotes,prompt:"飛行機は**下降**を始めた。",
          translation:"Máy bay bắt đầu hạ độ cao.",
          explanation:"下降 đọc là かこう. Trong câu này, máy bay bắt đầu giảm độ cao. Hạ cánh là 着陸（ちゃくりく）."};
      }
      return q;
    });
    return {...data,questions};
  }
  async function load(id) {
    if (!/^[a-z0-9-]+$/.test(id)) throw Error("Invalid ID");
    if (!cache.has(id)) {
      cache.set(id, fetch(root + id + ".json").then(r => {
        if (!r.ok) throw Error(id);
        return r.json();
      }).then(preparePaper).catch(e => { cache.delete(id); throw e; }));
      if (cache.size > 16) cache.delete(cache.keys().next().value);
    }
    return cache.get(id);
  }
  const norm = s => s.normalize("NFKC").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").normalize("NFC");
  async function list({kind,level,skill,query=""}={}) {
    const term = norm(query.trim());
    return (await load("index")).items.filter(x =>
      (!kind || kind === x.kind) && (!level || x.level.split("+").includes(level)) &&
      (!skill || x.skills.includes(skill)) && norm(x.title+" "+x.id).includes(term));
  }
  let dictionary;
  async function words() {
    if (!dictionary) dictionary = (async () => {
      const result = new Map();
      for (const row of await list({kind:"words"})) {
        for (const w of (await load(row.id)).entries) result.set(w.id,{...w, level:row.level});
      }
      return result;
    })().catch(e=>{dictionary=null;throw e;});
    return dictionary;
  }
  async function findWords(query, {book,level}={}) {
    const term = norm(query.trim());
    return [...(await words()).values()].filter(w =>
      (!book || w.src.some(([k])=>k===book)) && (!level || w.level.split("+").includes(level)) &&
      norm([w.w,w.r,w.m,w.hv,w.readingHint,...(w.mx||[])].join(" ")).includes(term));
  }
  async function quiz(kind,wordId) {
    if (!['doc','nghia','dong','trai'].includes(kind)) throw Error("Invalid quiz");
    const rows=(await load("vocab-quiz"))[kind];
    const row=rows.find(([i])=>"word-"+i===wordId);
    if (!row) return null;
    const all=await words();
    const label=v=>typeof v==="number"?all.get("word-"+v)[kind==="nghia"?"m":"w"]:v;
    return {wordId,kind,answer:label(row[1]),distractors:row[2].map(label)};
  }
  const labels = {
    library:"Kho học liệu|Study library|教材ライブラリー|学习资料库|학습 자료실",
    caption:"Đề N1, N2 · Bài đọc · Từ vựng · Hội thoại|N1 & N2 papers · Reading · Vocabulary · Dialogues|N1・N2の問題、読解、語彙、会話|N1、N2 试题 · 阅读 · 词汇 · 会话|N1·N2 문제 · 독해 · 어휘 · 회화",
    exam:"Đề theo kỳ|Exam papers|試験別|历年试题|회차별 문제",
    mock:"Đề dự đoán|Mock exam|予想問題|预测题|예상 문제",
    practice:"Bài đọc|Reading practice|読解練習|阅读练习|독해 연습",
    words:"Từ vựng|Vocabulary|単語帳|词汇|어휘",
    kaiwa:"Hội thoại|Dialogues|会話|对话|회화",
    roleplay:"Luyện nói|Role-play|ロールプレイ|情景练习|말하기",
    ocr:"Lời thoại N1 · OCR|N1 scripts · OCR|N1 原文 · OCR|N1 原文 · OCR|N1 대본 · OCR",
    reference:"Tham khảo|References|参考資料|参考资料|참고 자료",
    moji:"Chữ và từ vựng|Characters & vocabulary|文字・語彙|文字词汇|문자·어휘",
    grammar:"Ngữ pháp|Grammar|文法|语法|문법",
    reading:"Đọc hiểu|Reading|読解|阅读理解|독해",
    listening:"Nghe hiểu|Listening|聴解|听力|청해",
    all:"Tất cả|All|すべて|全部|전체",
    search:"Tìm theo tên bài hoặc năm|Search title or year|題名・年度で検索|搜索标题或年份|제목 또는 연도 검색",
    lookup:"Từ, cách đọc hoặc nghĩa|Word, reading or meaning|単語・読み・意味|单词、读音或释义|단어, 읽기 또는 뜻",
    back:"Trở lại|Back|戻る|返回|뒤로",close:"Đóng|Close|閉じる|关闭|닫기",
    notes:"Bản dịch và ghi chú|Translation & notes|訳とメモ|翻译和笔记|번역과 메모",
    retry:"Làm lại câu này|Try this question again|この問題を解き直す|重做此题|이 문제 다시 풀기",
    saveError:"Không lưu được lựa chọn trên thiết bị này.|Could not save your choice on this device.|この端末に回答を保存できませんでした。|无法在此设备上保存选择。|이 기기에 답을 저장할 수 없습니다.",
    reveal:"Đáp án và giải thích|Answer & explanation|解答・解説|答案与解析|정답과 해설",
    transcript:"Lời thoại|Transcript|スクリプト|听力原文|대본",
    review:"Cần đối chiếu bản gốc|Check against source|原文と要照合|需核对原文|원문 확인 필요",
    missing:"Nguồn thiếu lời thoại|Transcript unavailable|原文なし|暂无听力原文|대본 없음",
    error:"Không tải được dữ liệu|Could not load data|読み込めません|加载失败|불러오기 실패",
    offline:"Nghe ngoại tuyến · Chọn ZIP gốc cho phiên này|Offline audio · Select original ZIP for this session|オフライン再生 · 今回の元 ZIP を選択|离线播放 · 选择本次使用的原始 ZIP|오프라인 듣기 · 이번 사용에 원본 ZIP 선택",
    wrong:"ZIP không khớp|Wrong ZIP file|ZIP が一致しません|ZIP 文件不匹配|ZIP 파일 불일치",
    more:"Xem thêm|Show more|もっと見る|查看更多|더 보기",
    empty:"Không có kết quả|No results|該当なし|无结果|결과 없음",
    play:"Nghe|Play|再生|播放|재생",
    audioError:"Kiểm tra mạng hoặc chọn ZIP gốc|Check connection or select original ZIP|接続を確認するか元の ZIP を選択|检查网络或选择原始 ZIP|연결을 확인하거나 원본 ZIP 선택",
    page:"Trang|Page|ページ|页|쪽"
  };
  function t(id) {
    const i=["vi","en","ja","zh","ko"].indexOf(globalThis.Chu?.dang());
    return labels[id].split("|")[Math.max(i,0)];
  }
  function node(tag, cls, text) {
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(text!=null) el.textContent=text;
    return el;
  }
  function button(label,fn,cls="") {
    const el=node("button",cls,label);el.type="button";el.onclick=fn;return el;
  }
  function paragraph(text) {
    const p=node("p");
    String(text||"").split("**").forEach((s,i)=>p.append(i%2?node("mark","",s):s));
    return p;
  }
  function fold(box,title,render) {
    const d=node("details");d.append(node("summary","",title));
    d.ontoggle=()=>{if(d.open && d.childElementCount===1)render(d);};
    box.append(d);
  }
  function more(box,items,render,step=20) {
    let i=0;
    function chunk() {
      const end=Math.min(i+step,items.length);
      for(;i<end;i++) render(items[i],i);
      if(i<items.length) {
        const btn=button(t("more"),()=>{btn.remove();chunk();},"jb-more");
        box.append(btn);
      }
    }
    chunk();
  }
  let dialog, back, player, playId=0, objectURL;
  const originals={};
  function stop() {
    playId++;
    if(player){player.pause();player.removeAttribute("src");player.load();player.remove();player=null;}
    if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}
  }
  function close() {
    if(!dialog)return;
    stop();dialog.close();dialog.remove();dialog=back=null;
  }
  async function localAudio(file,c) {
    const slice=file.slice(c.offset,c.offset+c.size);
    const digest=await crypto.subtle.digest("SHA-256",await slice.arrayBuffer());
    if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("")!==c.sha256)throw Error(t("wrong"));
    return slice.slice(0,slice.size,c.track.endsWith(".m4a")?"audio/mp4":"audio/mpeg");
  }
  async function audioSource(cid) {
    const clip=(await load("clips"))[cid], file=originals[clip.archive];
    if(file) return {blob:await localAudio(file,clip),start:0};
    const url=(await load("index")).media+clip.track+"?bank=1";
    return {url,start:clip.start,end:clip.end};
  }
  function play(box,cid,segment) {
    if(!cid)return;
    const row=node("div","jb-play"),slot=node("span");
    const start=button("▶  "+t("play"),async()=>{
      stop(); const ticket=playId;slot.textContent="…";
      try {
        const {blob, url, start:baseTime, end}=await audioSource(cid);
        if(ticket!==playId || !row.isConnected)return;
        const a=player=node("audio");a.controls=true;a.preload="metadata";
        const from=baseTime+(segment?.start || 0);
        const to=segment?.end ? baseTime+segment.end : end;
        const fragment=to?"#t="+from+","+to:"";
        a.src=(blob?(objectURL=URL.createObjectURL(blob)):url)+fragment;
        a.ontimeupdate=()=>{if(to && a.currentTime>=to)a.pause();};
        a.onplay=()=>{if(to && (a.currentTime<from-.08 || a.currentTime>=to-.03))a.currentTime=from;};
        slot.replaceChildren(a);
        await a.play();
      } catch(e){if(ticket===playId)slot.textContent=e.message===t("wrong")?e.message:t("audioError");}
    });
    row.append(start,slot);box.append(row);
  }
  function transcript(box,item) {
    if(item.missingTranscript)box.append(node("small","",t("missing")));
    if(item.transcript)fold(box,t("transcript"),d=>{
      for(const line of item.transcript){
        d.append(paragraph([line.speaker,line.ja].filter(Boolean).join("　")));
        if(line.vi)d.append(node("small","",line.vi));
      }
    });
  }
  function img(box,name) {
    if(!name)return;
    const el=node("img");el.loading="lazy";el.alt="";el.src=root+name;box.append(el);
  }
  function passage(box,p) {
    box.append(paragraph(p.ja));
    if(p.vi || p.notes) fold(box,t("notes"),d=>{
      if(p.vi)d.append(paragraph(p.vi));
      for(const n of p.notes||[])d.append(paragraph([n.term,n.meaning].join(" · ")));
    });
  }
  // Persist on selection, including when the WebView is closed without a back event.
  // IDs are stable across skill filters. Each question has its own key so two open
  // notebooks cannot overwrite one another's answers to different questions.
  function libraryChoice(card,unit,q,choices) {
    const key="rakulang.jlpt.library.v1."+unit.id+"."+q.id;
    const retry=button(t("retry"),()=>change(0),"jb-retry");
    const warning=node("small","",t("saveError"));
    warning.setAttribute("role","alert");
    warning.hidden=true;
    card.append(retry,warning);
    function render(value) {
      retry.hidden=!value;
      choices.forEach((b,i)=>{
        const selected=value===i+1;
        b.disabled=!!value;
        b.setAttribute("aria-pressed",String(selected));
        b.classList.toggle("jb-good",!!value && i+1===q.answer);
        b.classList.toggle("jb-bad",selected && value!==q.answer);
        b.querySelector(".jb-mark").textContent=selected?(value===q.answer?"✓ ":"× "):"";
      });
    }
    function change(value) {
      try {
        if (value) localStorage.setItem(key,String(value));
        else localStorage.removeItem(key);
        warning.hidden=true;
      } catch {
        warning.hidden=false;
      }
      render(value);
    }
    let saved=0;
    try { saved=Number(localStorage.getItem(key)); }
    catch { warning.hidden=false; }
    render(Number.isInteger(saved) && saved>=1 && saved<=choices.length ? saved : 0);
    choices.forEach((b,i)=>{b.onclick=()=>change(i+1);});
  }
  function questions(box,unit,skill) {
    const seen=new Set();
    for(const q of unit.questions.filter(q=>!skill||q.skill===skill)) {
      const g=unit.groups?.[q.group];
      if(g && !seen.has(g)){
        seen.add(g);
        box.append(node("h3","",t(g.skill)+" · "+g.number),paragraph(g.instruction));
        if(g.detail)box.append(paragraph(g.detail));
        img(box,g.image);play(box,g.clip||g.intro);transcript(box,g);
        for(const p of g.supplement||[])passage(box,p);
      }
      if(q.passage && !seen.has(q.passage)){
        seen.add(q.passage);passage(box,unit.passages[q.passage]);
      }
      const card=node("article","jb-card");box.append(card);
      if(q.review)card.append(node("small","",t("review")));
      card.append(paragraph(q.prompt));play(card,q.clip);img(card,q.image);
      let previous="";
      const choices=q.options.map((opt,i)=>{
        const image=q.optionNotes?.[i]?.image;
        if(image && image!==previous)img(card,image);
        previous=image;
        const pick=button("",null,"jb-option");
        pick.append(node("span","jb-mark"),paragraph(opt));card.append(pick);return pick;
      });
      libraryChoice(card,unit,q,choices);
      transcript(card,q);
      fold(card,t("reveal"),d=>{
        d.append(paragraph("✓ "+q.answer+" · "+q.options[q.answer-1]));
        for(const s of [q.translation,q.explanation,q.grammar,q.evidence,q.traps])if(s)d.append(paragraph(s));
        q.optionNotes?.forEach((x,i)=>d.append(paragraph([i+1,x.vi||x.m,x.r].filter(Boolean).join(" · "))));
      });
    }
  }
  function wordCard(box,w) {
    const card=node("article","jb-card");
    card.append(node("strong","",w.w),node("small","",[w.r||w.readingHint,w.hv].filter(Boolean).join(" · ")),paragraph(w.m));
    fold(card,t("notes"),d=>{
      for(const s of [w.use,w.syn&&"≈ "+w.syn,w.ant&&"↔ "+w.ant,w.rel,w.phrase,w.example,w.vi])if(s)d.append(paragraph(s));
      d.append(node("small","",w.src.map(x=>x.join(" ")).join(" · ")));
    });
    box.append(card);
  }
  function breakdown(box,value) {
    if (value===null || typeof value!=="object") {
      box.append(paragraph(String(value??"—")));return;
    }
    more(box,Object.entries(value),([key,v],i)=>{
      const name=Array.isArray(value)?String(i+1):key.replaceAll("_"," ");
      if(v && typeof v==="object") fold(box,name,d=>breakdown(d,v));
      else box.append(paragraph(name+" · "+(v??"—")));
    });
  }
  function lesson(box,u,skill) {
    if(u.intro)box.append(paragraph(u.intro));
    if(u.meta)box.append(node("small","",u.meta));
    if(u.questions)questions(box,u,skill);
    else if(u.passages)Object.values(u.passages).forEach(p=>passage(box,p));
    if(u.dialogue) {
      box.append(paragraph(u.lesson.canh));
      if(skill!=="grammar")for(const line of u.dialogue){
        const c=node("article","jb-card");box.append(c);
        c.append(node("small","",line.nguoi),paragraph(line.ja));play(c,line.clip);
        fold(c,t("notes"),d=>d.append(paragraph([line.kana,line.vi,line.ghi_chu].filter(Boolean).join("\n"))));
      }
      for(const pat of u.patterns||[])box.append(paragraph([pat.mau,pat.nghia,pat.dung_khi,pat.vi_du,pat.vi_du_vi].join("\n")));
      for(const v of u.variants||[])fold(box,v.y,d=>{
        for(const k of ["sgk","tu_nhien","kheo"]){d.append(paragraph(v[k]));play(d,v.clips[k]);}
        d.append(paragraph(v.giai_thich));
      });
    }
    if(u.text)box.append(paragraph(u.text));
    if(u.drill)fold(box,t("roleplay"),d=>d.append(paragraph(u.drill.join("\n"))));
    if(u.pages) {
      box.append(node("small","",t("review")));
      for(const page of u.pages)fold(box,t("page")+" "+page.page,d=>d.append(paragraph(page.text)));
    }
    for(const section of u.sections||[])fold(box,section.ten,d=>{
      if(section.ghi_chu)d.append(paragraph(section.ghi_chu));
      for(const line of section.muc)d.append(paragraph([line.ja,line.kana,line.vi,line.dung_khi].filter(Boolean).join("\n")));
    });
    if(u.rows){
      const [title,headers,...rows]=u.rows;
      box.append(paragraph(title[0]));
      const scroll=node("div","jb-scroll"),table=node("table"),head=node("tr");
      for(const h of headers)head.append(node("th","",h));
      table.append(head);scroll.append(table);box.append(scroll);
      more(box,rows,r=>{
        const tr=node("tr");
        for(const cell of r)tr.append(node("td","",cell));
        table.append(tr);
      });
    }
    if(u.data)breakdown(box,u.data);
  }
  function offlinePicker() {
    const offline=node("div","jb-offline");
    const pick=node("input");pick.type="file";pick.multiple=true;pick.accept=".zip";pick.hidden=true;
    const status=node("span");
    const offlineButton=button(t("offline"),()=>pick.click());
    offline.append(offlineButton,pick,status);
    pick.onchange=async()=>{
      const info=await load("archives");
      for(const file of pick.files) {
        const key=Object.keys(info).find(k=>info[k].size===file.size);
        if(!key){status.textContent=t("wrong");return;}
        originals[key]=file;
      }
      status.textContent=Object.keys(originals).join(" · ").toUpperCase();
    };
    status.textContent=Object.keys(originals).join(" · ").toUpperCase();
    return offline;
  }
  function open() {
    close();
    const modal=dialog=node("dialog","jb");
    const heading=node("h2","",t("library"));
    const pane=node("div","jb-body");
    const nav=node("div","jb-nav");
    const prev=button("‹ "+t("back"),()=>back?.());
    const dismiss=button("×",close);dismiss.setAttribute("aria-label",t("close"));
    prev.hidden=true;nav.append(prev,heading,dismiss);
    const filters=node("div","jb-filters");
    function selector(keys,label){
      const s=node("select");s.setAttribute("aria-label",t(label));
      keys.forEach(k=>s.add(new Option(k.startsWith("N")?k:t(k||"all"),k)));
      s.onchange=refresh;filters.append(s);return s;
    }
    const kind=selector(["exam","mock","practice","words","kaiwa","roleplay","reference","ocr"],"library");
    const level=selector(["","N1","N2","N3","N4","N5"],"all");
    const skill=selector(["","moji","grammar","reading","listening"],"caption");
    const book=selector([""],"words");book.hidden=true;
    const search=node("input");search.type="search";search.oninput=refresh;
    filters.append(search);
    const offline=offlinePicker();
    let seq=0, currentKind, scroll=0;
    async function show(row) {
      const ticket=++seq;
      scroll=pane.scrollTop;stop();
      prev.hidden=false;filters.hidden=true;heading.textContent=row.title;
      pane.textContent="…";back=()=>refresh(true);
      try{
        const u=await load(row.id);
        if(ticket!==seq || dialog!==modal)return;
        pane.replaceChildren();lesson(pane,u,skill.value);pane.scrollTop=0;
      }catch(e){pane.textContent=t("error");}
    }
    async function refresh(restore=false) {
      const ticket=++seq;
      stop();back=null;prev.hidden=true;filters.hidden=false;
      heading.textContent=t("library");pane.textContent="…";
      const isWords=kind.value==="words";
      if(kind.value!==currentKind){
        level.value=skill.value=book.value=search.value="";
        currentKind=kind.value;
      }
      level.hidden=["kaiwa","roleplay","ocr"].includes(kind.value);
      skill.hidden=!["exam","mock","kaiwa"].includes(kind.value);
      book.hidden=!isWords;
      search.placeholder=t(isWords?"lookup":"search");search.setAttribute("aria-label",search.placeholder);
      try {
        const rows=isWords ? await findWords(search.value,{level:level.value,book:book.value}) :
          await list({kind:kind.value,level:level.value,skill:skill.value,query:search.value});
        if(ticket!==seq || dialog!==modal)return;
        pane.replaceChildren();
        if(!rows.length){pane.textContent=t("empty");return;}
        if(isWords)more(pane,rows,w=>wordCard(pane,w));
        else {
          if(kind.value==="exam")rows.sort((a,b)=>b.title.localeCompare(a.title)||a.level.localeCompare(b.level));
          for(const x of rows){
            const item=button("",()=>show(x),"jb-row");
            const size=skill.value?x.counts[skill.value]:x.size;
            item.append(node("strong","",x.level||"JP"),node("span","",x.title),node("small","",size?size+" ›":"›"));
            pane.append(item);
          }
        }
        pane.scrollTop=restore===true?scroll:0;
      } catch(e){if(ticket===seq)pane.textContent=t("error");}
    }
    load("books").then(books=>books.forEach(b=>book.add(new Option(b.name,b.key)))).catch(()=>{});
    modal.append(nav,filters,pane,offline);modal.setAttribute("aria-label",t("library"));
    modal.oncancel=e=>{e.preventDefault();goBack();};
    modal.onclick=e=>{if(e.target===modal)close();};
    document.body.append(modal);modal.showModal();refresh();
  }
  function goBack() {
    if(!dialog)return false;
    if(back)back();else close();
    return true;
  }
  function entry() {
    const b=button("",open,"jb-entry");
    const text=node("span");text.append(node("strong","",t("library")),node("small","",t("caption")));
    b.append(node("b","","本"),text,node("span","","›"));return b;
  }
  globalThis.JlptBank={view:{audioSource,t,node,button,paragraph,fold,img,play,stop,transcript,passage,offlinePicker},list,load,findWords,quiz,open,close,goBack,entry};
})();
