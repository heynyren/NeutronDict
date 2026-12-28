// A paper has its own clock and answer sheet. Only submitted mistakes enter the notebook.
(() => {
  "use strict";
  const bank = globalThis.JlptBank;
  const {node, button, paragraph, fold, img, play, stop, transcript, passage, offlinePicker} = bank.view;
  const labels = {
    title: "Thi thử JLPT|JLPT mock exam|JLPT 模擬試験|JLPT 模拟考试|JLPT 모의시험",
    caption: "N2 · N1 · Làm đề theo kỳ có tính giờ|N2 · N1 · Timed papers|N2・N1 時間制限付きの過去問|N2、N1 限时真题|N2 · N1 시간 제한 기출문제",
    written: "Từ vựng, ngữ pháp và đọc hiểu|Vocabulary, grammar and reading|言語知識・読解|语言知识与阅读|언어지식·독해",
    minutes: "phút|min|分|分钟|분",
    start: "Bắt đầu|Start|開始|开始|시작",
    resume: "Làm tiếp|Resume|再開|继续|계속",
    discard: "Bỏ lượt thi|Discard attempt|受験を取り消す|放弃本次考试|응시 취소",
    discardConfirm: "Xóa câu trả lời của lượt thi này?|Discard this attempt’s answers?|今回の解答を破棄しますか？|放弃本次作答？|이번 답안을 삭제할까요?",
    hint: "Đồng hồ vẫn chạy khi bạn thoát. Câu trả lời sai sẽ vào sổ tay khi nộp bài.|The timer keeps running when you leave. Wrong answers go to your notebook on submission.|閉じても時間は進みます。提出時に間違えた問題をノートに保存します。|退出后继续计时，交卷时错题会存入笔记。|나가도 시간이 흐릅니다. 제출 시 틀린 문제를 노트에 저장합니다.",
    sheet: "Phiếu trả lời|Answer sheet|解答一覧|答题卡|답안지",
    finish: "Nộp bài|Submit exam|提出|交卷|제출",
    endPart: "Kết thúc phần viết|Finish written section|筆記を終了|结束笔试|필기 종료",
    listen: "Bắt đầu nghe|Start listening|聴解を開始|开始听力|청해 시작",
    locked: "Đã chốt phần viết|Written section submitted|筆記は提出済みです|笔试已提交|필기 제출 완료",
    confirm: "Chốt đáp án? Bạn sẽ không thể sửa phần này.|Submit answers? You cannot edit this section afterwards.|解答を確定しますか？この部分には戻れません。|确认提交？提交后无法修改本部分。|제출할까요? 이 부분은 수정할 수 없습니다.",
    blank: "Bỏ trống|Unanswered|未解答|未答|미응답",
    correct: "Đúng|Correct|正解|正确|정답",
    wrong: "Sai|Incorrect|不正解|错误|오답",
    picked: "Bạn chọn|Your answer|あなたの解答|你的答案|선택한 답",
    answer: "Đáp án|Answer|正解|正确答案|정답",
    saved: "Đã lưu vào sổ tay|Saved to notebook|ノートに保存済み|已存入笔记|노트에 저장됨",
    deleted: "Đã bỏ qua thẻ bạn từng xóa|Previously deleted cards skipped|削除済みのカードは除外しました|已跳过删除的卡片|삭제된 카드 제외",
    retry: "Thử lưu lại|Retry save|保存を再試行|重试保存|다시 저장",
    error: "Chưa lưu được câu sai|Could not save mistakes|間違えた問題を保存できません|错题保存失败|오답 저장 실패",
    draft: "Không lưu được bài đang làm. Hãy giữ trang này mở.|Could not save progress. Keep this page open.|途中経過を保存できません。画面を閉じないでください。|进度保存失败，请勿关闭页面。|진행 상태 저장 실패. 화면을 닫지 마세요.",
    view: "Xem lại đề|Review question|問題を確認|查看原题|문제 보기",
    details: "Ngữ cảnh câu sai|Question context|間違えた問題の文脈|错题上下文|오답 문맥",
    score: "Số câu đúng|Correct answers|正解数|答对题数|정답 수",
    omitted: "Đã loại câu cần đối chiếu|Unverified questions excluded|要確認の問題を除外|已排除待核实题目|검토 필요 문제 제외",
    saving: "Đang lưu…|Saving…|保存中…|保存中…|저장 중…"
  };
  function t(id) {
    const i = ["vi","en","ja","zh","ko"].indexOf(globalThis.Chu?.dang());
    return labels[id]?.split("|")[Math.max(i,0)] || bank.view.t(id);
  }
  const minutes = {N2:[105,50], N1:[110,55]};
  const draftKey = "rakulang.jlpt.exam.v1";
  let modal, timer, savePosition;
  function close() {
    if (!modal) return;
    savePosition?.();
    savePosition = null;
    clearInterval(timer);
    stop();
    modal.close();
    modal.remove();
    modal = null;
  }
  function goBack() {
    if (!modal) return false;
    close();
    return true;
  }
  function frame(title) {
    close();
    modal = node("dialog","jb je");
    const nav = node("div","jb-nav");
    const heading = node("h2","",title);
    const clock = node("strong","je-clock");
    const exit = button("×", close);
    exit.setAttribute("aria-label", t("close"));
    nav.append(heading,clock,exit);
    const body = node("div","jb-body");
    const footer = node("div","je-footer");
    modal.append(nav,body,footer);
    modal.setAttribute("aria-label",title);
    modal.oncancel = e => { e.preventDefault(); goBack(); };
    document.body.append(modal);
    modal.showModal();
    return {dialog:modal,heading,clock,body,footer};
  }
  function entry(saveExam) {
    const b = button("",()=>open(saveExam),"je-entry");
    const text = node("span");
    text.append(node("strong","",t("title")),node("small","",t("caption")));
    b.append(node("b","","試"),text,node("span","","›"));
    return b;
  }
  function clean(value) {
    return String(value || "").replaceAll("**","").trim();
  }
  function answer(q, n) {
    const text = clean(q.options[n-1]);
    return /^\d+[.)、．]/.test(text) || text === String(n) ? text : n+" · "+text;
  }
  function grade(unit, answers) {
    const questions = unit.questions.filter(q=>!q.review);
    const wrong = questions.filter(q=>answers[q.id] && answers[q.id] !== q.answer);
    const blank = questions.filter(q=>!answers[q.id]);
    return {questions,wrong,blank,correct:questions.length-wrong.length-blank.length};
  }
  // Only split a group when the transcript has an unambiguous timed marker
  // for the question. Integrated questions can share a dialogue.
  function listeningContext(group,q) {
    if (q.transcript) return {lines:q.transcript};
    const lines = group.transcript || [];
    if (!group.clip || !/^\d+番$/.test(q.prompt.trim())) return {lines};
    const marker = s=>s.normalize("NFKC").trim().replace(/[。.]$/, "");
    const matches = lines.filter(l=>marker(l.ja)===q.prompt.trim());
    if (matches.length!==1) return {lines};
    const first = matches[0], index = lines.indexOf(first);
    const next = lines.findIndex((l,i)=>i>index && /^\d+番$/.test(marker(l.ja)));
    const segment = lines.slice(index,next<0?lines.length:next);
    const end = lines[next]?.start ?? segment.at(-1)?.end;
    if (!Number.isFinite(first.start) || !(end>first.start) || segment.length<2) return {lines};
    return {lines:segment,start:first.start,end};
  }
  function mistake(unit, q, picked) {
    const group = unit.groups[q.group];
    const title = unit.level+" · "+unit.title+" · "+group.number+" / "+q.number;
    const prompt = clean(q.prompt);
    const audio = q.skill==="listening" ? listeningContext(group,q) : null;
    const spoken = (q.transcript || audio?.start!=null) && audio.lines.find(l=>l.ja && !/^\d+番$/.test(l.ja.trim()));
    const context = clean(q.extra?.cd || q.evidence || spoken?.ja || q.prompt);
    const translation = q.translation || spoken?.vi || "";
    return {
      id:q.id, paper:unit.id, title, prompt, context, translation,
      picked:answer(q,picked), answer:answer(q,q.answer),
      explanation:q.explanation || q.grammar || "", skill:q.skill
    };
  }
  function save(nb, mistakes) {
    let saved = 0;
    const now = Date.now();
    for (const record of mistakes) {
      // A prompt can repeat across years and listening groups. Give each question
      // a stable key, independent of vocabulary collected from other sources.
      const key = "javi:jlpt-exam/"+record.id;
      const old = nb[key];
      if (old?.del) continue;
      const entry = {
        dict:"javi", word:record.skill==="listening" ? record.title+" · "+record.prompt : record.prompt,
        means:[record.answer],
        src:{title:record.title},
        ...old, jlptExam:record, ts:Math.max(now,(old?.ts || 0)+1)
      };
      nb[key] = entry;
      saved++;
    }
    return saved;
  }
  function readingBlock(p) {
    const block = node("div","je-reading");
    block.append(paragraph(p.ja));
    return block;
  }
  function renderQuestion(box, unit, q) {
    const group = unit.groups[q.group];
    box.append(node("h3","",t(q.skill)+" · "+group.number+" / "+q.number));
    if (group.instruction) box.append(paragraph(group.instruction));
    if (group.detail) box.append(paragraph(group.detail));
    img(box,group.image);
    for (const p of [...(group.supplement || []), ...(q.passage ? [unit.passages[q.passage]] : [])]) {
      passage(box,p);
    }
    box.append(paragraph(q.prompt));
    img(box,q.image);
    const audio = q.skill==="listening" ? listeningContext(group,q) : null;
    if (audio) play(box,q.clip || group.clip,audio);
    let previous;
    q.options.forEach((option,i)=>{
      const image = q.optionNotes?.[i]?.image;
      if (image && image !== previous) img(box,image);
      previous = image;
      const choice = node("div","jb-option");
      choice.append(paragraph(option));
      box.append(choice);
    });
    if (audio?.lines.length) transcript(box,{transcript:audio.lines});
    else if (audio) box.append(node("small","",t("missing")));
  }
  function explain(box, record) {
    box.append(node("p","je-wrong",t("picked")+" · "+record.picked),
      node("p","je-correct",t("answer")+" · "+record.answer));
    for (const text of [record.translation,record.explanation]) if (text) box.append(paragraph(text));
  }
  async function reviewQuestion(record, reveal) {
    const view = frame(record.title);
    try {
      const unit = await bank.load(record.paper);
      if (modal !== view.dialog) return;
      const q = unit.questions.find(x=>x.id===record.id);
      renderQuestion(view.body,unit,q);
      if (reveal) {
        explain(view.body,record);
        if (q.passage || unit.groups[q.group].supplement?.length) {
          view.body.querySelector(".je-wrong").scrollIntoView({block:"center"});
        }
      }
      else view.footer.append(button(t("answer"),()=>{
        view.footer.replaceChildren();
        explain(view.body,record);
        view.body.querySelector(".je-wrong").scrollIntoView({block:"center"});
      }));
    } catch {
      view.body.textContent = t("error");
    }
  }
  function reviewButton(container,it) {
    const b = button(t("view"),e=>{
      e.stopPropagation();
      reviewQuestion(it.jlptExam,false);
    },"je-review");
    container.append(b);
  }
  function context(container,it) {
    const record = it.jlptExam;
    const box = node("div","je-context");
    box.append(node("small","",t("details")+" · "+record.title));
    if (record.context !== record.prompt) box.append(paragraph(record.context));
    if (record.translation) box.append(paragraph(record.translation));
    box.append(node("p","je-wrong",t("picked")+" · "+record.picked));
    box.append(button(t("view"),()=>reviewQuestion(record,true),"je-review"));
    container.append(box);
  }
  async function open(saveExam) {
    const view = frame(t("title"));
    const {body,heading,clock,footer,dialog} = view;
    // A second notebook window can resume this paper. Stop the stale timer
    // before that window's answers can be replaced or submitted here.
    function changed(event) {
      if (event.key===draftKey && modal===dialog) { savePosition = null; close(); }
    }
    window.addEventListener("storage",changed);
    dialog.addEventListener("close",()=>window.removeEventListener("storage",changed),{once:true});
    let attempt, unit, busy = false;
    const notice = node("small","je-wrong");
    dialog.insertBefore(notice,footer);
    function persist() {
      try {
        localStorage.setItem(draftKey,JSON.stringify(attempt));
        notice.textContent = "";
      } catch {
        notice.textContent = t("draft");
      }
    }
    function reset() {
      savePosition = null;
      clearInterval(timer);
      stop();
      dialog.querySelector(".je-sheet")?.remove();
      body.onscroll = null;
      clock.textContent = "";
      body.replaceChildren();
      footer.replaceChildren();
      body.scrollTop = 0;
    }
    function choose(rows) {
      reset();
      heading.textContent = t("title");
      const levels = node("div","je-levels");
      const papers = node("select","je-paper");
      papers.setAttribute("aria-label",t("exam"));
      const info = node("div","jb-card");
      const start = button(t("start"),()=>loadPaper(papers.value),"je-primary");
      function selectLevel(level) {
        for (const b of levels.children) b.setAttribute("aria-pressed",String(b.textContent===level));
        const list = rows.filter(x=>x.level===level).sort((a,b)=>b.title.localeCompare(a.title));
        papers.replaceChildren(...list.map(r=>new Option(r.title,r.id)));
        info.replaceChildren(...["written","listening"].map((k,i)=>
          node("p","",t(k)+" · "+minutes[level][i]+" "+t("minutes"))));
        start.disabled = !list.length;
      }
      for (const level of ["N2","N1"]) levels.append(button(level,()=>selectLevel(level)));
      selectLevel("N2");
      body.append(levels,papers,info,paragraph(t("hint")),offlinePicker());
      footer.append(start);
    }
    async function loadPaper(id, draft) {
      reset();
      body.textContent = "…";
      try {
        unit = await bank.load(id);
        if (dialog !== modal) return;
        attempt = draft || {id,answers:{},part:0,pos:0,deadline:Date.now()+minutes[unit.level][0]*60000};
        heading.textContent = unit.level+" · "+unit.title;
        if (attempt.part===2) return results();
        if (attempt.part===1 && !attempt.deadline) return breakTime();
        run();
      } catch {
        if (modal === dialog) body.textContent = t("error");
      }
    }
    function run() {
      reset();
      const section = unit.questions.filter(q=>!q.review && (q.skill==="listening")===(attempt.part===1));
      const sheet = node("details","je-sheet");
      const summary = node("summary");
      const progress = node("progress","je-progress");
      progress.max = section.length;
      const counter = node("strong");
      summary.append(node("span","",t("sheet")),progress,counter);
      const index = node("div","je-grid");
      sheet.append(summary,index);
      dialog.insertBefore(sheet,body);
      const paper = node("div","je-pages");
      const cards = [];
      const blocks = [];
      const answered = new Set(section.filter(q=>attempt.answers[q.id]).map(q=>q.id));
      function updateCount() {
        counter.textContent = answered.size+"/"+section.length;
        progress.value = answered.size;
        progress.setAttribute("aria-label",t("sheet"));
      }
      function jumpTo(i) {
        sheet.open = false;
        const target = blocks[i];
        target.scrollIntoView({block:"start"});
        cards[i].focus({preventScroll:true});
        rememberPosition();
      }
      function rememberPosition() {
        if (attempt.deadline==null || modal!==dialog || !paper.isConnected) return;
        attempt.scroll = body.scrollTop;
        persist();
      }
      let lastGroup, lastPassage, groupBox;
      section.forEach((q,i)=>{
        const group = unit.groups[q.group];
        const jump = button(String(i+1),()=>jumpTo(i));
        jump.classList.toggle("je-done",answered.has(q.id));
        index.append(jump);
        const newGroup = lastGroup!==q.group;
        if (newGroup) {
          lastGroup = q.group;
          lastPassage = null;
          groupBox = node("section","je-group");
          const heading = node("div","je-instruction");
          heading.append(node("strong","",t(q.skill)+" · 問題 "+group.number));
          if (group.instruction) heading.append(paragraph(group.instruction.replace(/^問題[0-9０-９]+\s*/, "")));
          if (group.detail) heading.append(paragraph(group.detail));
          img(heading,group.image);
          groupBox.append(heading);
          if (group.clip) {
            const media = node("div","je-media");
            play(media,group.clip);
            groupBox.append(media);
          }
          for (const p of group.supplement || []) groupBox.append(readingBlock(p));
          paper.append(groupBox);
        }
        const newPassage = q.passage && q.passage!==lastPassage;
        if (newPassage) {
          lastPassage = q.passage;
          groupBox.append(readingBlock(unit.passages[q.passage]));
        }
        const card = node("article","je-question");
        card.tabIndex = -1;
        const prompt = node("div","je-prompt");
        prompt.append(node("span","je-number",String(i+1)),
          paragraph(q.prompt.replace(/^\s*\d+[.．]\s+/,"")));
        card.append(prompt);
        img(card,q.image);
        if (q.clip) play(card,q.clip);
        const choices = node("div","je-choices");
        const compact = q.options.every(o=>o.length<=13) && !q.optionNotes?.some(n=>n.image);
        if (compact) choices.classList.add("je-short");
        const buttons = q.options.map((text,n)=>{
          const choice = button("",()=>{
            if (expired()) return;
            attempt.answers[q.id] = n+1;
            attempt.pos = i;
            answered.add(q.id);
            jump.classList.add("je-done");
            buttons.forEach((b,k)=>b.setAttribute("aria-pressed",String(k===n)));
            updateCount();
            updateBlank();
            rememberPosition();
          },"jb-option");
          choice.setAttribute("aria-pressed",String(attempt.answers[q.id]===n+1));
          const label = text.replace(/^\s*[1-4][.)．、]\s*/,"");
          choice.append(node("span","je-bubble",String(n+1)));
          if (label!==String(n+1)) choice.append(paragraph(label));
          img(choice,q.optionNotes?.[n]?.image);
          choices.append(choice);
          return choice;
        });
        card.append(choices);
        cards.push(card);
        blocks.push(newGroup ? groupBox : newPassage ? groupBox.lastElementChild : card);
        groupBox.append(card);
      });
      body.append(paper);
      const partButton = button(t(attempt.part?"finish":"endPart"),ask,"je-primary");
      const blank = button(t("blank"),()=>{
        const first = section.findIndex(q=>!answered.has(q.id));
        if (first>=0) jumpTo(first);
      });
      function updateBlank() {
        blank.textContent = t("blank")+" · "+(section.length-answered.size);
        blank.disabled = section.length===answered.size;
      }
      footer.append(blank,partButton);
      updateCount();
      updateBlank();

      savePosition = rememberPosition;
      let pending;
      body.onscroll = ()=>{
        clearTimeout(pending);
        pending = setTimeout(rememberPosition,180);
      };
      dialog.addEventListener("close",()=>clearTimeout(pending),{once:true});
      function ask() {
        if (expired()) return;
        const left = section.length-answered.size;
        if (confirm(t("confirm")+"\n"+t("blank")+" · "+left)) finish();
      }
      function expired() {
        if (modal!==dialog || attempt.deadline==null) return true;
        const seconds = Math.ceil((attempt.deadline-Date.now())/1000);
        if (seconds<=0) { finish(); return true; }
        clock.textContent = Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
        return false;
      }
      timer = setInterval(expired,1000);
      if (!expired()) {
        body.scrollTop = attempt.scroll || 0;
        persist();
      }
    }
    function finish() {
      attempt.part++;
      attempt.pos = 0;
      attempt.scroll = 0;
      attempt.deadline = null;
      persist();
      if (attempt.part===1) breakTime();
      else results();
    }
    function breakTime() {
      reset();
      body.append(node("h3","",t("locked")),
        paragraph(t("listening")+" · "+minutes[unit.level][1]+" "+t("minutes")),offlinePicker());
      footer.append(button(t("listen"),()=>{
        attempt.deadline = Date.now()+minutes[unit.level][1]*60000;
        run();
      },"je-primary"));
    }
    async function results() {
      if (busy || modal!==dialog) return;
      busy = true;
      reset();
      const {questions,wrong,blank,correct} = grade(unit,attempt.answers);
      const mistakes = wrong.map(q=>mistake(unit,q,attempt.answers[q.id]));
      body.append(node("h3","je-score",t("score")+" · "+correct+"/"+questions.length),
        paragraph(t("wrong")+" · "+wrong.length+"     "+t("blank")+" · "+blank.length));
      const omitted = unit.questions.length-questions.length;
      if (omitted) body.append(node("small","",t("omitted")+" · "+omitted));
      const status = node("p","",t("saving"));
      body.append(status);
      for (const q of [...wrong,...blank]) {
        const picked = attempt.answers[q.id];
        fold(body,[picked?"✗":"–",t(q.skill),unit.groups[q.group].number+" / "+q.number,clean(q.prompt).slice(0,55)].join(" · "),box=>{
          renderQuestion(box,unit,q);
          if (picked) explain(box,mistake(unit,q,picked));
          else {
            box.append(paragraph(t("answer")+" · "+answer(q,q.answer)));
            if (q.explanation) box.append(paragraph(q.explanation));
          }
        });
      }
      try {
        const saved = mistakes.length ? await saveExam(mistakes) : 0;
        status.textContent = t("saved")+" · "+saved;
        if (saved<wrong.length) status.append(" · "+t("deleted")+" · "+(wrong.length-saved));
        if (localStorage.getItem(draftKey) === JSON.stringify(attempt)) localStorage.removeItem(draftKey);
        footer.append(button(t("close"),close,"je-primary"));
      } catch {
        status.textContent = t("error");
        footer.append(button(t("retry"),results,"je-primary"));
      } finally { busy = false; }
    }
    try {
      const rows = await bank.list({kind:"exam"});
      if (modal !== dialog) return;
      const raw = localStorage.getItem(draftKey);
      const draft = raw && JSON.parse(raw);
      if (draft && rows.some(r=>r.id===draft.id)) {
        if (draft.part===2 || (draft.deadline && draft.deadline<=Date.now())) {
          await loadPaper(draft.id,draft);
          return;
        }
        const row = rows.find(r=>r.id===draft.id);
        body.append(node("h3","",row.level+" · "+row.title),paragraph(t("hint")));
        footer.append(button(t("discard"),()=>{
          if (confirm(t("discardConfirm"))) {
            localStorage.removeItem(draftKey);
            choose(rows);
          }
        }),button(t("resume"),()=>loadPaper(draft.id,draft),"je-primary"));
      } else choose(rows);
    } catch {
      body.textContent = bank.view.t("error");
    }
  }
  globalThis.JlptExam = {entry,grade,mistake,save,context,reviewButton,goBack,close};
})();
