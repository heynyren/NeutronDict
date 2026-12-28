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
    hint: "Thoát đề hoặc chuyển ứng dụng để tạm dừng. Đáp án, vị trí và thời gian còn lại được lưu trên máy này. Câu sai sẽ vào sổ tay khi nộp bài.|Leaving pauses the exam. Answers, position and time left are saved on this device. Mistakes go to your notebook on submission.|画面を離れると一時停止し、解答・位置・残り時間をこの端末に保存します。提出時に間違えた問題をノートに保存します。|离开时暂停，并在本机保存答案、位置与剩余时间。交卷后错题存入笔记。|나가면 일시 정지되고 이 기기에 답안, 위치, 남은 시간이 저장됩니다. 제출 시 오답을 노트에 저장합니다.",
    minimum: "ít nhất|at least|最低|至少|최소",
    continuous: "Âm thanh tự phát liên tục theo thứ tự đề.|Audio plays continuously in exam order.|音声は問題順に連続再生されます。|音频按试题顺序连续播放。|문제 순서대로 연속 재생됩니다.",
    left: "Còn lại|Time left|残り時間|剩余时间|남은 시간",
    paused: "Đã tạm dừng|Paused|一時停止中|已暂停|일시 정지",
    ended: "Đã phát hết bài nghe|Listening complete|再生終了|播放完毕|재생 완료",
    wait: "Đang tải âm thanh…|Loading audio…|音声を読み込み中…|正在加载音频…|오디오 로딩 중…",
    saveExit: "Lưu và thoát|Save and exit|保存して終了|保存并退出|저장 후 나가기",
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
    practice: "Làm lại câu này|Try again|もう一度解く|重做此题|다시 풀기",
    lastPick: "Lần thi trước bạn chọn|Previous answer|前回の解答|上次选择|이전 답안",
    feedback: "Lý do|Why|理由|原因|이유",
    progress: "Đã trả lời|Answered|解答済み|已作答|답변 완료",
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
  let modal, timer, savePosition, dispose;
  const formatTime = ms=>{
    const seconds = Math.max(0,Math.ceil(ms/1000));
    return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
  };
  // Some N1 recordings put the number and the first sentence on one line.
  // Only use timings if the whole group matches the printed order. Group 5
  // contains shared dialogues and cannot be split by these markers.
  const markerCache = new WeakMap();
  function groupCues(unit,key) {
    const group = unit.groups[key];
    if (markerCache.has(group)) return markerCache.get(group);
    const marks = [];
    if (unit.level==="N1" && /^l[1-4]$/.test(key)) {
      const questions = unit.questions.filter(q=>q.group===key);
      (group.transcript || []).forEach((line,lineIndex)=>{
        const match = /^(\d+|十[一二三四五六七八九]?|[一二三四五六七八九])\s*番(?:[。.\s]|$)/.exec(line.ja.normalize("NFKC").trim());
        if (!match) return;
        const raw = match[1];
        const number = Number(raw) || (raw.startsWith("十")?10:0)+"十一二三四五六七八九".indexOf(raw.at(-1));
        marks.push({number,lineIndex,start:line.start});
      });
      if (marks.length!==questions.length || marks.some((m,i)=>
        m.number!==i+1 || Number(questions[i].number)!==m.number ||
        !Number.isFinite(m.start) || m.start<0 || (i && m.start<=marks[i-1].start))) marks.length = 0;
    }
    markerCache.set(group,marks);
    return marks;
  }
  // Packed MP3s follow archive order (1,10,11,2, ...), not paper order.
  // N2 has separate instructions. N1 embeds them in each group's recording.
  function playlist(unit,clips) {
    const items = [];
    const seen = new Set();
    const questions = unit.questions.filter(q=>q.skill==="listening" && !q.review);
    questions.forEach((q,index)=>{
      const group = unit.groups[q.group];
      for (const id of [group.intro,group.clip || q.clip]) {
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const clip = clips[id];
        const label = "問題 "+group.number+(id===q.clip?" · "+q.number:"");
        const cues = groupCues(unit,q.group);
        items.push({id,index,label,seconds:clip.seconds,cues});
      }
    });
    return items;
  }

  function continuousAudio(bar,queue,state,checkpoint,setRunning,follow) {
    const status = node("span"), audio = node("audio");
    const retry = button("▶ "+t("play"),()=>start());
    retry.hidden = true;
    bar.append(status,audio,retry);
    let src, objectURL, token = 0, raf, ready = false, ended = false;
    const current = ()=>queue[state.index];
    let cue = -1;
    function cueAt(seconds) {
      const marks = current().cues;
      let i = marks.length-1;
      while (i>=0 && marks[i].start>seconds) i--;
      return i;
    }
    function release() {
      ready = false;
      cancelAnimationFrame(raf);
      audio.onpause = audio.onended = audio.onplaying = audio.onwaiting = null;
      audio.ontimeupdate = audio.onerror = audio.onseeked = null;
      audio.pause();
      if (objectURL) URL.revokeObjectURL(objectURL);
      objectURL = null;
    }
    function sample() {
      if (!ready || audio.seeking || !current()) return;
      state.seconds = Math.max(0,audio.currentTime-src.start);
    }
    function next() {
      if (!ready || ended) return;
      ready = false;
      state.index++;
      state.seconds = 0;
      checkpoint();
      if (current() && current().index!==queue[state.index-1].index) follow(current().index);
      start();
    }
    function update() {
      if (!ready || audio.seeking) return;
      sample();
      if (src.end!=null && audio.currentTime>=src.end) next();
      else {
        const now = cueAt(state.seconds);
        if (cue!==now && now>=0) follow(current().index+now);
        cue = now;
        const number = now<0 ? "" : " · "+current().cues[now].number;
        status.textContent = current().label+number+" · "+formatTime(Math.floor(state.seconds)*1000);
      }
    }
    function watch() {
      cancelAnimationFrame(raf);
      if (ready && !audio.paused && src.end!=null) {
        raf = requestAnimationFrame(()=>{update(); watch();});
      }
    }
    async function start() {
      const ticket = ++token;
      setRunning(false);
      retry.hidden = true;
      if (!current()) {
        ended = true;
        release();
        status.textContent = t("ended");
        setRunning(true);
        return;
      }
      // Respect the learner's saved scroll position on resume. Follow the next cue.
      cue = cueAt(state.seconds);
      status.textContent = t("wait");
      function fail(err) {
        if (ticket!==token) return;
        sample();
        ++token;
        release();
        setRunning(false);
        checkpoint();
        status.textContent = err?.name==="NotAllowedError" ? t("paused") : t("audioError");
        retry.hidden = false;
      }
      try {
        const source = await bank.view.audioSource(current().id);
        if (ticket!==token) return;
        const from = source.start+state.seconds;
        const same = source.url && src?.url===source.url && !audio.error && audio.readyState>0;
        const adjacent = same && src.end===source.start && !audio.paused &&
          Math.abs(audio.currentTime-from)<0.15;
        if (!adjacent) release();
        src = source;
        audio.onerror = fail;
        audio.onwaiting = ()=>{
          if (audio.readyState<3) {
            setRunning(false);
            status.textContent=t("wait");
          }
        };
        audio.onpause = ()=>{
          if (audio.paused && !audio.ended && ready) {
            sample();
            setRunning(false);
            checkpoint();
            status.textContent = t("paused");
            retry.hidden = false;
          }
        };
        audio.onended = ()=>{ if (audio.ended) next(); };
        audio.ontimeupdate = update;
        audio.onplaying = ()=>{
          if (ticket!==token) return;
          retry.hidden = true;
          ready = true;
          setRunning(true);
          update();
          watch();
        };
        if (adjacent) { audio.onplaying(); return; }
        if (!same) audio.src = source.url || (objectURL=URL.createObjectURL(source.blob));
        audio.currentTime = from;
        await audio.play();
      } catch (e) { fail(e); }
    }
    start();
    return {sample,close(){
      ++token;
      release();
      audio.removeAttribute("src");
      audio.load();
    }};
  }

  function close() {
    if (!modal) return;
    if (savePosition?.()===false) return false;
    dispose?.();
    dispose = null;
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
    if (close()===false) return;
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
    const label = optionText(text,n-1);
    return label ? n+" · "+label : String(n);
  }
  function grade(unit, answers) {
    const questions = unit.questions.filter(q=>!q.review);
    const wrong = questions.filter(q=>answers[q.id] && answers[q.id] !== q.answer);
    const blank = questions.filter(q=>!answers[q.id]);
    return {questions,wrong,blank,correct:questions.length-wrong.length-blank.length};
  }
  // Only split a group when the transcript has an unambiguous timed marker
  // for the question. Integrated questions can share a dialogue.
  function listeningContext(unit,q) {
    const group = unit.groups[q.group];
    if (q.transcript) return {lines:q.transcript};
    const lines = group.transcript || [];
    if (group.clip && /^l[1-4]$/.test(q.group)) {
      const cues = groupCues(unit,q.group);
      const cue = cues[q.number-1], next = cues[q.number];
      if (!cue) return {lines};
      const end = next?.start ?? lines.at(-1)?.end;
      if (!(end>cue.start)) return {lines};
      return {lines:lines.slice(cue.lineIndex,next?.lineIndex),start:cue.start,end};
    }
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
    let prompt = clean(q.prompt);
    const blank = /^【(\d+)】$/.exec(prompt);
    if (blank) {
      const marker = new RegExp("[【（(] *"+blank[1]+" *[】）)]");
      const sentence = unit.passages?.[q.passage]?.ja?.split(/[。！？\n]/).find(line=>marker.test(line));
      prompt = sentence ? clean(sentence.replace(marker,prompt)) : title+" · "+prompt;
    }
    const audio = q.skill==="listening" ? listeningContext(unit,q) : null;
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
        ...old, jlptExam:record, jlptReviewAt:now, ts:Math.max(now,(old?.ts || 0)+1)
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
  // The printed answer sheet does not include a transcript of spoken choices.
  function spokenOnly(q) {
    return q.skill==="listening" && (q.group==="l3" || q.group==="l4" ||
      (q.group==="l5" && q.clip && !String(q.number).includes("-")));
  }
  function promptFor(q) {
    if (q.skill!=="listening") return q.prompt.replace(/^\s*\d+[.．]\s+/,"");
    return q.clip ? q.number+"番" : q.prompt;
  }
  function optionText(option,n) {
    const text=option.replace(/^\s*[1-4][.)．、]\s*/,"");
    return text===String(n+1)?"":text;
  }
  function renderQuestion(box, unit, q, attemptChoice) {
    const group = unit.groups[q.group];
    box.append(node("h3","",t(q.skill)+" · "+group.number+" / "+q.number));
    if (group.instruction) box.append(paragraph(group.instruction));
    if (group.detail) box.append(paragraph(group.detail));
    img(box,group.image);
    for (const p of [...(group.supplement || []), ...(q.passage ? [unit.passages[q.passage]] : [])]) {
      if (attemptChoice) box.append(readingBlock(p));
      else passage(box,p);
    }
    box.append(paragraph(attemptChoice ? promptFor(q) : q.prompt));
    img(box,q.image);
    const audio = q.skill==="listening" ? listeningContext(unit,q) : null;
    if (audio) play(box,q.clip || group.clip,audio);
    let previous;
    const choices = node("div","je-choices");
    if (attemptChoice && (spokenOnly(q) || q.options.every((o,i)=>!optionText(o,i)))) choices.classList.add("je-numbers");
    box.append(choices);
    q.options.forEach((option,i)=>{
      const image = q.optionNotes?.[i]?.image;
      if (image && image !== previous) img(choices,image);
      previous = image;
      const choice = attemptChoice ? button("",()=>attemptChoice(i+1),"jb-option") : node("div","jb-option");
      choice.append(node("span","je-bubble",String(i+1)));
      const label = optionText(option,i);
      if (label && !(attemptChoice && spokenOnly(q))) choice.append(paragraph(label));
      choices.append(choice);
    });
    if (attemptChoice) return;
    if (audio?.lines.length) transcript(box,{transcript:audio.lines});
    else if (audio) box.append(node("small","",t("missing")));
  }
  function explain(box, record, q, previous=false) {
    if (!previous || answer(q,previous)!==record.picked) {
      box.append(node("p","je-wrong",t(previous?"lastPick":"picked")+" · "+record.picked));
    }
    if (previous!==q.answer) box.append(node("p","je-correct",t("answer")+" · "+record.answer));
    const index = previous && previous!==q.answer ? previous-1 : q.options.findIndex((_,i)=>answer(q,i+1)===record.picked);
    const note = q.optionNotes?.[index]?.r;
    if (note && note!==record.explanation) box.append(paragraph(t("feedback")+" · "+note));
    for (const text of [record.translation,record.explanation]) if (text) box.append(paragraph(text));
  }
  async function reviewQuestion(record, reveal) {
    const view = frame(record.title);
    if (!view) return;
    try {
      const unit = await bank.load(record.paper);
      if (modal !== view.dialog) return;
      const q = unit.questions.find(x=>x.id===record.id);
      function revealAnswer(pick) {
        stop();
        view.footer.replaceChildren();
        view.body.replaceChildren();
        renderQuestion(view.body,unit,q);
        if (pick) {
          const result = pick===q.answer ? "correct" : "wrong";
          view.body.append(node("strong","je-"+result,t(result)+" · "+answer(q,pick)));
        }
        explain(view.body,record,q,pick);
        view.footer.append(button(t("close"),close,"je-primary"));
        if (pick || q.passage || unit.groups[q.group].supplement?.length) {
          view.body.querySelector(".je-wrong,.je-correct").scrollIntoView({block:"center"});
        }
      }
      if (reveal) revealAnswer();
      else {
        renderQuestion(view.body,unit,q,revealAnswer);
        view.footer.append(button(t("reveal"),()=>revealAnswer()));
      }
    } catch {
      view.body.textContent = t("error");
    }
  }
  function reviewButton(container,it) {
    const b = button(t("practice"),e=>{
      e.stopPropagation();
      reviewQuestion(it.jlptExam,false);
    },"je-review je-retry");
    container.append(b);
  }
  function context(container,it) {
    const record = it.jlptExam;
    const box = node("div","je-context");
    box.append(node("small","",t("details")+" · "+record.title));
    if (record.context !== record.prompt) box.append(paragraph(record.context));
    if (record.translation) box.append(paragraph(record.translation));
    box.append(node("p","je-wrong",t("picked")+" · "+record.picked));
    const actions = node("div","je-actions");
    actions.append(button(t("view"),()=>reviewQuestion(record,true),"je-review"));
    reviewButton(actions,it);
    box.append(actions);
    container.append(box);
  }
  async function open(saveExam) {
    const view = frame(t("title"));
    if (!view) return;
    const {body,heading,clock,footer,dialog} = view;
    // A second notebook window can resume this paper. Stop the stale timer
    // before that window's answers can be replaced or submitted here.
    function changed(event) {
      if (event.key===draftKey && modal===dialog) { savePosition = null; close(); }
    }
    window.addEventListener("storage",changed);
    dialog.addEventListener("close",()=>window.removeEventListener("storage",changed),{once:true});
    let attempt, unit, rows, queue, busy = false;
    const notice = node("small","je-wrong");
    dialog.insertBefore(notice,footer);
    notice.setAttribute("role","alert");
    let unsaved = false;
    function persist() {
      try {
        localStorage.setItem(draftKey,JSON.stringify(attempt));
        unsaved = false;
        notice.textContent = "";
        return true;
      } catch {
        if (!unsaved) {
          notice.textContent = t("draft")+" ";
          notice.append(button(t("retry"),()=>persist()),button(t("discard"),()=>{
            if (!confirm(t("discardConfirm"))) return;
            localStorage.removeItem(draftKey);
            savePosition = null;
            close();
          }));
        }
        unsaved = true;
        return false;
      }
    }
    function reset() {
      dispose?.();
      dispose = null;
      dialog.querySelector(".je-audio")?.remove();
      savePosition = ()=>!unsaved || persist();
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
          node("p","",t(k)+" · "+(i?t("minimum")+" ":"")+minutes[level][i]+" "+t("minutes"))));
        start.disabled = !list.length;
      }
      for (const level of ["N2","N1"]) levels.append(button(level,()=>selectLevel(level)));
      selectLevel("N2");
      body.append(levels,papers,info,paragraph(t("hint")),offlinePicker());
      footer.append(start);
    }
    function resumeScreen(draft) {
      reset();
      heading.textContent = t("paused");
      const row = rows.find(r=>r.id===draft.id);
      body.append(node("h3","",row.level+" · "+row.title),paragraph(t("hint")));
      if (draft.remaining!=null) {
        body.insertBefore(paragraph(t(draft.part?"listening":"written")+" · "+t("left")+" "+formatTime(draft.remaining)),body.lastChild);
      }
      const count = Object.keys(draft.answers).length;
      body.insertBefore(paragraph(t("progress")+" · "+count),body.lastChild);
      if (draft.part===1) body.append(offlinePicker());
      footer.append(button(t("discard"),()=>{
        if (confirm(t("discardConfirm"))) {
          localStorage.removeItem(draftKey);
          choose(rows);
        }
      }),button(t("resume"),()=>loadPaper(draft.id,draft),"je-primary"));
    }
    async function loadPaper(id, draft) {
      reset();
      body.textContent = "…";
      try {
        unit = await bank.load(id);
        const clips = await bank.load("clips");
        queue = playlist(unit,clips);
        if (dialog !== modal) return;
        attempt = draft || {id,answers:{},part:0,pos:0,remaining:minutes[unit.level][0]*60000};
        // Import the deadline of a pre-pause attempt just once.
        if (attempt.deadline != null) {
          attempt.remaining = Math.max(0,attempt.deadline-Date.now());
          delete attempt.deadline;
        }
        heading.textContent = unit.level+" · "+unit.title;
        if (attempt.part===2) return results();
        if (attempt.part===1 && attempt.remaining==null) return breakTime();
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
        if (!active()) return;
        tick();
        attempt.scroll = body.scrollTop;
        const top = body.getBoundingClientRect().top;
        const at = anchors.findIndex(el=>el.getBoundingClientRect().bottom>top);
        if (at>=0) attempt.anchor = {at,offset:top-anchors[at].getBoundingClientRect().top};
        return persist();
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
          if (group.instruction) heading.append(paragraph(group.instruction.replace(/^問題[0-9０-９]+\s+(?=問題)/, "")));
          if (group.detail) heading.append(paragraph(group.detail));
          img(heading,group.image);
          groupBox.append(heading);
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
          paragraph(promptFor(q)));
        card.append(prompt);
        img(card,q.image);
        const image = q.optionNotes?.[0]?.image;
        const shared = image && q.optionNotes.length===q.options.length && q.optionNotes.every(note=>note?.image===image);
        if (shared && image!==q.image) img(card,image);
        const choices = node("div","je-choices");
        const compact = spokenOnly(q) || (q.options.every(o=>o.length<=13) && !q.optionNotes?.some(n=>n.image));
        if (compact) choices.classList.add("je-short");
        if (spokenOnly(q) || q.options.every((o,n)=>!optionText(o,n))) choices.classList.add("je-numbers");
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
          const label = spokenOnly(q) ? "" : optionText(text,n);
          choice.append(node("span","je-bubble",String(n+1)));
          if (label) choice.append(paragraph(label));
          if (!shared) img(choice,q.optionNotes?.[n]?.image);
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

      const anchors = [...paper.querySelectorAll(".je-instruction,.je-reading,.je-question")];
      const active = ()=>modal===dialog && paper.isConnected && !disposed;
      let disposed = false, pending, player;
      let running = attempt.part===0;
      let last = performance.now();
      function tick() {
        const now = performance.now();
        if (running) attempt.remaining = Math.max(0,attempt.remaining-(now-last));
        last = now;
        player?.sample();
        clock.textContent = formatTime(attempt.remaining);
      }
      function setRunning(enabled) {
        if (!active()) return;
        tick();
        running = enabled;
      }
      function ask() {
        if (expired()) return;
        const left = section.length-answered.size;
        if (confirm(t("confirm")+"\n"+t("blank")+" · "+left)) finish();
      }
      function expired() {
        if (!active()) return true;
        tick();
        if (attempt.remaining<=0) { finish(); return true; }
        return false;
      }
      function pause() {
        if (!active() || expired()) return;
        rememberPosition();
        resumeScreen(attempt);
      }
      function visibility() { if (document.hidden) pause(); }
      const exit = dialog.querySelector(".jb-nav button");
      exit.title = t("saveExit");
      exit.setAttribute("aria-label",exit.title);
      savePosition = rememberPosition;
      dispose = ()=>{
        disposed = true;
        clearTimeout(pending);
        player?.close();
        window.removeEventListener("pagehide",pause);
        document.removeEventListener("visibilitychange",visibility);
        exit.removeAttribute("title");
        exit.setAttribute("aria-label",t("close"));
      };
      if (expired()) return;
      window.addEventListener("pagehide",pause);
      document.addEventListener("visibilitychange",visibility);
      if (attempt.part===1) {
        const bar = node("div","je-audio");
        dialog.insertBefore(bar,sheet);
        attempt.audio ||= {index:0,seconds:0};
        player = continuousAudio(bar,queue,attempt.audio,rememberPosition,setRunning,i=>{
          if (active() && !sheet.open) {
            const target = blocks[i];
            const {top,bottom} = body.getBoundingClientRect();
            const rect = cards[i].getBoundingClientRect();
            if (rect.top<top || rect.bottom>bottom) target.scrollIntoView({block:"start"});
          }
        });
      }
      const anchor = anchors[attempt.anchor?.at];
      body.scrollTop = attempt.scroll || 0;
      if (anchor) {
        body.scrollTop += anchor.getBoundingClientRect().top-body.getBoundingClientRect().top+attempt.anchor.offset;
      }
      body.onscroll = ()=>{
        clearTimeout(pending);
        pending = setTimeout(rememberPosition,160);
      };
      timer = setInterval(()=>{ if (!expired()) persist(); },1000);
      rememberPosition();
      if (document.hidden) pause();
    }
    function finish() {
      attempt.part++;
      attempt.pos = 0;
      attempt.scroll = 0;
      delete attempt.anchor;
      delete attempt.audio;
      attempt.remaining = null;
      persist();
      if (attempt.part===1) breakTime();
      else results();
    }
    function breakTime() {
      reset();
      // Some source recordings include more examples than the nominal time allows.
      const duration = Math.max(minutes[unit.level][1]*60,Math.ceil(queue.reduce((n,c)=>n+c.seconds,0)));
      body.append(node("h3","",t("locked")),
        paragraph(t("listening")+" · "+formatTime(duration*1000)),
        paragraph(t("continuous")),offlinePicker());
      footer.append(button(t("listen"),()=>{
        attempt.remaining = duration*1000;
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
      const breakdown = node("div","je-breakdown");
      for (const skill of ["moji","grammar","reading","listening"]) {
        const items = questions.filter(q=>q.skill===skill);
        const correct = items.filter(q=>attempt.answers[q.id]===q.answer).length;
        const row = node("div");
        row.append(node("span","",t(skill)),node("strong","",correct+"/"+items.length));
        breakdown.append(row);
      }
      body.insertBefore(breakdown,status);
      const unanswered = node("details","je-unanswered");
      unanswered.append(node("summary","",t("blank")+" · "+blank.length));
      for (const q of [...wrong,...blank]) {
        const picked = attempt.answers[q.id];
        fold(picked?body:unanswered,[picked?"✗":"–",t(q.skill),unit.groups[q.group].number+" / "+q.number,clean(q.prompt).slice(0,55)].join(" · "),box=>{
          renderQuestion(box,unit,q);
          if (picked) {
            const record = mistake(unit,q,picked);
            explain(box,record,q);
          }
          else {
            box.append(paragraph(t("answer")+" · "+answer(q,q.answer)));
            if (q.explanation) box.append(paragraph(q.explanation));
          }
        });
      }
      if (blank.length) body.append(unanswered);
      try {
        const saved = mistakes.length ? await saveExam(mistakes) : 0;
        status.textContent = t("saved")+" · "+saved;
        if (saved<wrong.length) status.append(" · "+t("deleted")+" · "+(wrong.length-saved));
        // A quota error may have left the previous section on disk. Only clear
        // our own draft after submission, never a newer attempt from another tab.
        if (modal===dialog && (unsaved || localStorage.getItem(draftKey)===JSON.stringify(attempt))) {
          localStorage.removeItem(draftKey);
          unsaved = false;
          notice.textContent = "";
        }
        footer.append(button(t("close"),close,"je-primary"));
      } catch {
        status.textContent = t("error");
        footer.append(button(t("retry"),results,"je-primary"));
      } finally { busy = false; }
    }
    try {
      rows = await bank.list({kind:"exam"});
      if (modal !== dialog) return;
      const raw = localStorage.getItem(draftKey);
      const draft = raw && JSON.parse(raw);
      if (draft && rows.some(r=>r.id===draft.id)) {
        if (draft.deadline!=null && draft.deadline>Date.now()) {
          draft.remaining = draft.deadline-Date.now();
          delete draft.deadline;
          attempt = draft;
          persist();
        }
        if (draft.part===2 || (draft.deadline && draft.deadline<=Date.now())) {
          await loadPaper(draft.id,draft);
          return;
        }
        resumeScreen(draft);
      } else choose(rows);
    } catch {
      body.textContent = bank.view.t("error");
    }
  }
  globalThis.JlptExam = {entry,grade,playlist,spokenOnly,t,mistake,save,context,reviewButton,goBack,close};
})();
