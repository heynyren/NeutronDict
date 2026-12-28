// Sổ tay — Shiro lives outside the swipeable card. Reactions never advance the queue.
(function (g) {
  "use strict";
  const host = document.getElementById("stShiro");
  const header = document.getElementById("stGrammar");
  const outfits = { nhin: "n3", nghe: "n2", dien: "n5", grammar: "n4", done: "kaiwa" };
  // One row per phrase, in the same order for every language. No notebook text is sent to TTS.
  const languages = ["vi", "en", "ja", "zh", "ko"];
  const lines = {
    exam: [["Thử làm lại câu này trước khi xem đáp án nhé!", "Try this question again before checking the answer.", "答えを見る前に、もう一度解いてみよう！", "查看答案前再做一次吧！", "정답을 보기 전에 다시 풀어 봐요!"]],
    nhin: [
      ["Bạn nhớ nghĩa của từ này không?", "What does this word mean?", "この言葉の意味、覚えてる？", "还记得这个词的意思吗？", "이 단어의 뜻이 기억나요?"],
      ["Thử nhẩm nghĩa trước khi lật nhé!", "Think of the meaning before you flip!", "めくる前に意味を思い出してみよう！", "翻卡前，先想想词义吧！", "카드를 뒤집기 전에 뜻을 떠올려 봐요!"]
    ],
    nghe: [
      ["Cùng nghe xem bạn nhận ra từ nào nhé!", "Listen for words you know.", "知っている言葉を聞き取ってみよう！", "听听看，能听出哪些熟悉的词？", "아는 단어가 들리는지 같이 들어 봐요!"],
      ["Cần nghe lại thì cứ bấm phát nhé.", "Play it again if you need to.", "何度でも聞き直していいよ。", "没听清就再听一遍吧。", "잘 안 들리면 다시 들어 봐요."]
    ],
    dien: [
      ["Từ nào hợp với chỗ trống nhỉ?", "Which word fits the gap?", "空欄にはどの言葉が入るかな？", "空格里该填哪个词呢？", "빈칸에 어떤 단어가 어울릴까요?"],
      ["Đọc cả câu để tìm manh mối nhé.", "Read the whole sentence for clues.", "文全体を読んでヒントを探そう。", "读完整句话，找找线索吧。", "문장 전체를 읽고 힌트를 찾아봐요."]
    ],
    grammar: [
      ["Mình ghép câu này cùng nhau nhé!", "Let’s put this sentence together!", "一緒に文を組み立てよう！", "一起把这句话拼好吧！", "같이 문장을 완성해 봐요!"],
      ["Bạn muốn bắt đầu bằng cụm nào?", "Which part comes first?", "最初はどの部分かな？", "哪一段应该放在最前面？", "어떤 말이 먼저 올까요?"]
    ],
    review: [["Cùng xem lại thẻ này nhé.", "Let’s revisit this card.", "このカードを復習しよう。", "一起复习这张卡片吧。", "이 카드를 같이 복습해 봐요."]],
    right: [
      ["Đúng rồi, giỏi lắm!", "You nailed it!", "正解！やったね！", "答对了，真棒！", "정답이에요! 잘했어요!"],
      ["Tuyệt lắm, đập tay nào!", "Nice work! High five!", "すごい！ハイタッチ！", "太棒了，击个掌！", "멋져요! 하이파이브!"],
      ["Chuẩn luôn! Mình biết bạn làm được mà!", "Yes! I knew you could do it!", "ばっちり！できると思ってたよ！", "没错！我就知道你能行！", "맞아요! 해낼 줄 알았어요!"],
      ["Hay quá! Cứ thế nhé!", "Great job! Keep it up!", "いいね！その調子！", "真厉害！继续加油！", "잘했어요! 이대로 쭉 가요!"]
    ],
    retry: [
      ["Không sao, mình cùng ôn lại nhé!", "That’s okay. Let’s review it together!", "大丈夫。一緒に復習しよう！", "没关系，我们一起复习吧！", "괜찮아요. 같이 복습해 봐요!"],
      ["Cứ từ từ, có mình ở đây mà.", "Take your time. I’m here with you.", "焦らなくていいよ。そばにいるからね。", "慢慢来，我陪着你。", "천천히 해도 돼요. 제가 곁에 있어요."],
      ["Sai một lần cũng là một lần học mà!", "Every mistake helps you learn!", "間違えるたびに一つ学べるよ！", "每次出错都能学到东西！", "틀릴 때마다 하나씩 배워 가는 거예요!"]
    ],
    order: [
      ["Thử đổi chỗ hai cụm xem sao nhé!", "Try swapping two parts!", "二つの部分を入れ替えてみよう！", "试着把两段换个位置吧！", "두 부분의 순서를 바꿔 봐요!"],
      ["Mình đọc lại từ đầu rồi thử tiếp nhé!", "Let’s read it from the start and try again!", "最初から読んでもう一度やってみよう！", "从头读一遍，再试试吧！", "처음부터 읽고 다시 해 봐요!"]
    ],
    reveal: [["Cùng nhìn cách ghép câu này nhé.", "Let’s see how the parts fit.", "文の組み立て方を見てみよう。", "一起看看这句话是怎么拼的吧。", "문장이 어떻게 이어지는지 같이 봐요."]],
    done: [["Xong rồi! Cảm ơn bạn đã học cùng mình!", "All done! Thanks for studying with me!", "お疲れさま！一緒に勉強してくれてありがとう！", "学完啦！谢谢你陪我一起学习！", "수고했어요! 같이 공부해 줘서 고마워요!"]]
  };

  const last = {};
  let state, prompt, returning, voice;
  const lang = () => g.Chu.dang();
  function pick(key) {
    const choices = lines[key];
    last[key] = ((last[key] ?? -1) + 1) % choices.length;
    return choices[last[key]];
  }

  function translate() {
    if (!state) return;
    const bubble = host.querySelector(".st-line");
    bubble.lang = lang();
    bubble.textContent = state.row[languages.indexOf(lang())] || state.row[0];
  }
  function paint(next) {
    state = next;
    host.hidden = false;
    host.dataset.mood = next.mood;
    const figure = document.createElement("span");
    figure.className = "st-figure";
    figure.innerHTML = g.JlptTheme.nhanVat(next.look);
    host.querySelector(".st-mascot").replaceChildren(figure);
    translate();
  }

  function quiet() { clearTimeout(voice); }
  function toHeader() {
    if (host.nextElementSibling !== header) header.before(host);
  }
  function reset() {
    g.ShiroChat.bind(null);
    quiet();
    clearTimeout(returning);
    returning = state = prompt = null;
    host.hidden = true;
    toHeader();
    host.querySelector(".st-mascot").replaceChildren();
    host.querySelector(".st-line").textContent = "";
  }

  function card(it, review) {
    g.ShiroChat.bind(it);
    const mode = Object.hasOwn(outfits, it._d) ? it._d : "nhin";
    if (mode === "nghe") quiet();
    toHeader();
    prompt = { mode, mood: "study", look: outfits[mode], row: pick(review ? "review" : it.jlptExam ? "exam" : mode) };
    // The next flashcard may already be visible while Shiro cheers for the previous one.
    if (returning && !review) return;
    quiet();
    clearTimeout(returning);
    returning = null;
    paint(prompt);
    // Reset only the study scroller when moving from the bottom of a long card.
    const scroller = host.closest(".stwrap, #scroller");
    if (scroller && host.getBoundingClientRect().top < scroller.getBoundingClientRect().top) scroller.scrollTop = 0;
  }

  function react(key, enabled, speak) {
    if (!prompt) return;
    quiet();
    clearTimeout(returning);
    returning = null;
    const right = key === "right";
    if (prompt.mode === "dien") document.getElementById("stDienDay").before(host);
    if (prompt.mode === "grammar") header.querySelector(".np-feedback")?.before(host);
    paint({ mood: right ? "right" : "retry", look: prompt.look, row: pick(key) });
    host.scrollIntoView({block:"nearest",behavior:"instant"});
    if (enabled() && g.CoVu) {
      g.CoVu.chuong(right);
      voice = setTimeout(() => {
        if (enabled() && !document.hidden && host.getClientRects().length)
          speak(host.querySelector(".st-line").textContent, lang());
      }, g.CoVu.CHO_NOI);
    }
    // Keep feedback while the learner reads the answer. Only auto-return on flashcards.
    if (prompt.mode === "nhin" || prompt.mode === "nghe") {
      returning = setTimeout(() => {
        returning = null;
        if (prompt) paint(prompt);
      }, right ? 3800 : 2400);
    }
  }

  function finish() {
    g.ShiroChat.bind(null);
    toHeader();
    prompt = { mood: "done", look: outfits.done, row: pick("done") };
    if (!returning) paint(prompt);
    host.scrollIntoView({block:"nearest",behavior:"instant"});
  }

  g.addEventListener("rakulang-language", () => { quiet(); translate(); });
  document.addEventListener("visibilitychange", quiet);
  g.StudyShiro = { card, react, finish, reset, quiet };
})(window);
