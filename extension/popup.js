/**
 * Popup tra nhanh của RaKuLanG.
 *
 * Dùng chung hệ thiết kế trong ui.css và bộ icon Phosphor trong icons.js với
 * trang Sổ tay, nên hai chỗ nhìn là cùng một app.
 */
const qEl = document.getElementById("q");
const dirEl = document.getElementById("dir");
const nguBtn = document.getElementById("nguBtn");

/**
 * Ngôn ngữ đang bật. Một extension, hai từ điển — đổi ở đây là đổi luôn hướng
 * tra, ngăn lưu vào sổ tay và cloud đang dùng.
 */
let NGU = "en";

/** Các hướng tra có nghĩa với từng ngôn ngữ. */
const HUONG = {
  en: [["auto", T("Tự động")], ["envi", T("Anh→Việt")], ["vien", T("Việt→Anh")]],
  zh: [["zhvi", T("Trung→Việt")], ["vizh", T("Việt→Trung")]],
  ja: [["javi", T("Nhật→Việt")], ["vija", T("Việt→Nhật")]]
};

function veNgu() {
  nguBtn.textContent = NGU === "zh" ? "中→V" : NGU === "ja" ? "日→V" : "EN→V";
  nguBtn.title = T2("Đang tra {huong} — bấm để đổi", { huong: NGU === "zh" ? T("Trung–Việt") : NGU === "ja" ? T("Nhật–Việt") : T("Anh–Việt") });
  const cu = dirEl.value;
  dirEl.innerHTML = "";
  HUONG[NGU].forEach(([v, t]) => {
    const o = document.createElement("option");
    o.value = v; o.textContent = T(t);
    dirEl.appendChild(o);
  });
  if ([...dirEl.options].some((o) => o.value === cu)) dirEl.value = cu;
  dirEl.style.display = HUONG[NGU].length > 1 ? "" : "none";

  // Những thứ chỉ có nghĩa với tiếng Anh thì sang tiếng Nhật phải biến mất:
  // tab "Chi tiết" là IPA/định nghĩa Anh, và "Hướng dẫn IPA" cũng vậy.
  const an = (el, i) => { if (el) el.style.display = i ? "none" : ""; };
  an(tabDetailEl, NGU !== "en");     // "Chi tiết" là IPA/định nghĩa Anh
  an(tabKanjiEl, NGU !== "ja");      // "Hán tự" chỉ có nghĩa với tiếng Nhật
  an(document.getElementById("ipaGuide"), NGU !== "en");
  if (NGU !== "en" && tabDetailEl.classList.contains("active")) switchTab("word");
  if (NGU !== "ja" && tabKanjiEl.classList.contains("active")) switchTab("word");
}

async function doiNgu() {
  NGU = window.Ngu.tiep(NGU);
  const { settings } = await chrome.storage.local.get("settings");
  await chrome.storage.local.set({ settings: Object.assign({}, settings || {}, { ngu: NGU }) });
  veNgu();
  veChuoiNgay();     // chuỗi ngày tính riêng từng ngôn ngữ, đổi bên là đổi số
  run(qEl.value);
}
const goEl = document.getElementById("go");
const resEl = document.getElementById("result");
const detailEl = document.getElementById("detail");
const bookEl = document.getElementById("book");
const tabWordEl = document.getElementById("tabWord");
const tabDetailEl = document.getElementById("tabDetail");
const tabKanjiEl = document.getElementById("tabKanji");
const kanjiEl = document.getElementById("kanji");
const IS_CTX_WINDOW = new URLSearchParams(location.search).get("ctx") === "1";
let initialSrc = null;   // nguồn của từ ban đầu (URL + tiêu đề + đoạn chọn)
let lastEntry = null;    // mục hiện tại để dựng tab Chi tiết

/** Icon dạng phần tử DOM. */
function ic(ten, opt) {
  const s = document.createElement("span");
  s.innerHTML = window.Icon(ten, opt);
  return s.firstChild;
}

/** Ô trạng thái giữa thân popup (đang tra, không có kết quả…). */
function trangThai(box, iconTen, chu) {
  box.className = "state";
  box.innerHTML = "";
  box.appendChild(ic(iconTen, { size: 34, cls: iconTen === "spinner-gap" ? "spin" : "" }));
  box.appendChild(document.createElement("div")).textContent = chu;
}

/** Nút loa nhỏ, chìm vào nền. */
function nutLoa(text, audio, size) {
  const b = document.createElement("button");
  b.className = "iconbtn"; b.type = "button"; b.title = T("Phát âm");
  b.appendChild(ic("speaker-high", { size: size || 17 }));
  b.addEventListener("click", () => speak(text, audio));
  return b;
}

/**
 * Chuỗi ngày hiện lên ngay trong popup.
 *
 * Popup là chỗ mở nhiều nhất trong ngày — mỗi lần bôi đen một từ là nó bật ra.
 * Nhét con số chuỗi ngày vào đây nghĩa là bạn thấy nó vài chục lần một ngày mà
 * không phải mở app, đó chính là lúc nó có tác dụng nhắc.
 */
/**
 * Ngôn ngữ giao diện, đặt bên màn Sổ tay. Popup chỉ đọc theo, không có chỗ đổi:
 * nó là cửa sổ bật ra vài giây, nhét thêm một ô chọn nữa vào đó chỉ tổ chật.
 */
async function napChu() {
  const { settings } = await chrome.storage.local.get("settings");
  window.Chu.dat(window.Chu.hopLe((settings || {}).chu));
}

async function veChuoiNgay() {
  try {
    const { hoc } = await chrome.storage.local.get("hoc");
    // Tách theo ngôn ngữ: `hoc` là {ja, en}, đưa thẳng cả cục cho chuanHoa thì
    // nó không thấy log nào nên chuỗi ngày luôn bằng 0 và cái chip không bao giờ
    // hiện ra.
    const cua = window.Ngu.tachHoc(hoc)[NGU];
    const view = window.TienDo.tongQuan(window.TienDo.chuanHoa(cua), {});
    const chip = document.getElementById("streakChip");
    // Chưa học buổi nào thì không khoe gì cả — và phải GIẤU hẳn, vì hàm này còn
    // chạy lại lúc đổi ngôn ngữ: bỏ quên thì con số của bên kia nằm lại đó.
    if (!view.chuoi.hienTai && !view.homNay.on) { chip.style.display = "none"; return; }
    chip.innerHTML = window.Icon("fire", { size: 14, weight: "solid" });
    const s = document.createElement("span");
    s.textContent = view.chuoi.hienTai
      ? T2("{n} ngày · {da}/{dich}", { n: view.chuoi.hienTai, da: view.homNay.on, dich: view.goal })
      : T2("{da}/{dich} hôm nay", { da: view.homNay.on, dich: view.goal });
    chip.appendChild(s);
    chip.title = view.homNay.dat
      ? T("Hôm nay đã đạt mục tiêu")
      : T2("Còn {n} lượt nữa là đạt mục tiêu hôm nay", { n: view.homNay.conLai });
    chip.style.display = "";
  } catch (e) { /* không có dữ liệu tiến độ thì thôi */ }
}

// ---- Lấy từ đang bôi đen (web) hoặc vừa Ctrl+C (PDF) ----
async function getInitialWord() {
  try {
    const { pendingLookup } = await chrome.storage.local.get("pendingLookup");
    if (pendingLookup && pendingLookup.word && (Date.now() - (pendingLookup.ts || 0) < 15000)) {
      await chrome.storage.local.remove("pendingLookup");
      if (pendingLookup.src && pendingLookup.src.url) initialSrc = pendingLookup.src;
      return pendingLookup.word.trim();
    }
  } catch (e) { /* bỏ qua */ }

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = (tab && tab.url) || "";
    const isPdf = /\.pdf(\?|#|$)/i.test(url);
    if (!isPdf && tab && tab.id && /^https?:/i.test(url)) {
      let captured = await chrome.tabs.sendMessage(tab.id,{type:"CAPTURE_WEB_CONTEXT"}).catch(()=>null);
      if (!captured) {
        const res = await chrome.scripting.executeScript({target:{tabId:tab.id},func:self.WebContext.capture});
        captured = res && res[0] && res[0].result;
      }
      const t = ((captured && captured.sel) || "").trim();
      if (t) {
        initialSrc = Object.assign({}, captured, { url: url, title: (tab.title || "").slice(0, 200) });
        return t;
      }
    }
  } catch (e) { /* PDF hoặc trang bị chặn -> đọc clipboard */ }
  return (await readClipboard()).trim();
}

async function readClipboard() {
  try {
    const t = await navigator.clipboard.readText();
    if (t && t.trim()) return t;
  } catch (e) { /* thử cách B */ }
  try {
    const ta = document.createElement("textarea");
    ta.style.position = "fixed"; ta.style.top = "-1000px"; ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    document.execCommand("paste");
    const v = ta.value;
    ta.remove();
    if (v) return v;
  } catch (e) { /* bỏ qua */ }
  return "";
}

// ---- Tra qua service worker (Free Dictionary + Google Dịch + cách đọc dễ) ----
function lookup(word, dict) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "LOOKUP", word, dict }, (res) => {
      if (chrome.runtime.lastError || !res || !res.ok) { resolve({ entries: [], saved: {} }); return; }
      resolve(res);
    });
  });
}

// ---- Phát âm: ưu tiên file audio thật, không có thì giọng máy (en-US) ----
// Giữ sẵn (preload) các file audio đã hiện để bấm loa là phát ngay, không bị trễ.
const _audioCache = new Map();
function getAudio(url) {
  let a = _audioCache.get(url);
  if (!a) { a = new Audio(url); a.preload = "auto"; _audioCache.set(url, a); }
  return a;
}
function preloadAudio(url) { if (url) { try { getAudio(url); } catch (e) {} } }
/**
 * Đọc to. Giọng chọn theo ngôn ngữ đang bật — đọc 「犬」 bằng giọng tiếng Anh
 * thì ra một thứ không ai nghe được.
 */
function ttsSpeak(text) {
  try {
    speechSynthesis.cancel();
    const ma = NGU;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = window.Ngu.tts(NGU);
    u.rate = 0.9;
    const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.startsWith(ma));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { /* máy không có giọng thứ tiếng đó */ }
}
function speak(text, audio) {
  if (audio) {
    try {
      const a = getAudio(audio);
      a.currentTime = 0;
      const p = a.play();
      if (p && p.catch) p.catch(() => ttsSpeak(text));
      return;
    } catch (e) { /* rơi xuống TTS */ }
  }
  ttsSpeak(text);
}
try { speechSynthesis.getVoices(); } catch (e) {}   // hâm nóng danh sách giọng

// ---- Lưu sổ tay qua service worker ----
/**
 * Gửi một bản lưu (hoặc bản sửa) lên service worker.
 *
 * Trước đây popup tự ghi thẳng vào chrome.storage — và vì thế xoá mất ghi chú
 * lẫn bản dịch đã hiệu đính mỗi lần tra lại cùng một từ. Nay mọi đường lưu đều
 * đi qua saveWord() ở nền, nơi có đủ luật giữ gìn những thứ bạn tự làm.
 */
function guiLuu(entry, dict, moi, coSua, goc, xong) {
  const e = Object.assign({}, entry, { means: moi.means, note: moi.note || "" });
  if (!e.src && initialSrc && initialSrc.url) {
    e.src = Object.assign({}, initialSrc, { sel: initialSrc.sel || entry.word });
  }
  if (coSua) { e.mEdit = 1; if (goc && goc.length) e.mOrig = goc; }
  chrome.runtime.sendMessage({ type: "SAVE_WORD", entry: e, dict: dict }, (kq) => {
    xong(chrome.runtime.lastError ? { ok: false } : (kq || { ok: true }));
  });
}

/* ==================================================================== */
/* Sửa nghĩa & ghi chú NGAY TRONG POPUP                                 */
/* ==================================================================== */
/*
 * Máy dịch sai với ngữ cảnh là chuyện gặp hằng ngày, nhất là với từ chuyên
 * ngành. Trước đây muốn chữa thì phải lưu → mở Sổ tay → tìm lại từ → sửa: bốn
 * bước cho một việc năm giây, nên rốt cuộc chẳng ai sửa. Nay sửa ngay ở đúng
 * chỗ vừa nhìn thấy nó sai — và SỬA LÀ LƯU: mục chưa có trong sổ tay thì được
 * tạo luôn kèm bản sửa, không bắt bấm Lưu trước rồi mới cho sửa.
 */

/** Ô soạn thảo tại chỗ: nghĩa (mỗi dòng một nghĩa) + ghi chú. */
function oSuaNhanh(dl, luu, huy) {
  const f = document.createElement("div");
  f.className = "edbox";
  const oVanBan = (nhan, giaTri, dong, goiY) => {
    const l = document.createElement("label"); l.className = "field-label"; l.textContent = nhan;
    f.appendChild(l);
    const t = document.createElement("textarea");
    t.rows = dong; t.value = giaTri || "";
    if (goiY) t.placeholder = goiY;
    t.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); huy(); }
    });
    f.appendChild(t);
    return t;
  };
  const oNghia = oVanBan(T("Nghĩa — mỗi dòng một nghĩa"),
    (dl.means || []).join("\n"),
    Math.min(6, Math.max(2, (dl.means || []).length + 1)),
    T("Nghĩa đúng với ngữ cảnh / chuyên ngành của bạn…"));
  const oGhi = oVanBan(T("Ghi chú"), dl.note || "", 2, T("Ngữ cảnh, cách dùng, chỗ hay nhầm…"));

  const row = document.createElement("div"); row.className = "edrow";
  const bLuu = document.createElement("button");
  bLuu.type = "button"; bLuu.className = "btn xs primary";
  bLuu.innerHTML = window.Icon("check", { size: 15 }) + '<span class="lb" data-chu>Lưu</span>';
  const bHuy = document.createElement("button");
  bHuy.type = "button"; bHuy.className = "btn xs";
  bHuy.innerHTML = '<span class="lb" data-chu>Huỷ</span>';
  bLuu.addEventListener("click", () => {
    bLuu.disabled = true;
    luu({
      means: oNghia.value.split("\n").map((s) => s.trim()).filter(Boolean),
      note: oGhi.value.trim()
    }, () => { bLuu.disabled = false; });
  });
  bHuy.addEventListener("click", huy);
  row.appendChild(bLuu); row.appendChild(bHuy);
  f.appendChild(row);
  setTimeout(() => {
    try { oNghia.focus(); oNghia.setSelectionRange(oNghia.value.length, oNghia.value.length); } catch (e) {}
  }, 0);
  return f;
}

/**
 * Một thẻ trong popup, sửa được tại chỗ.
 *
 * @param {Element} hostEl ô chứa thẻ (vẽ lại mỗi lần đổi trạng thái)
 * @param {object} ct  { dl, dau(el), veNghia(el, dl), phu(el, dl), gui(dl, coSua, xong) }
 */
function theSuaDuoc(hostEl, ct) {
  const dl = ct.dl;

  function nutHanhDong() {
    const acts = document.createElement("div"); acts.className = "acts";
    const sv = document.createElement("button");
    sv.type = "button"; sv.className = "btn xs save";
    const danhDau = () => {
      sv.classList.add("saved");
      sv.innerHTML = window.Icon("check", { size: 15 }) + '<span class="lb" data-chu>Đã lưu</span>';
      sv.disabled = true;
    };
    if (dl.saved) danhDau();
    else {
      sv.innerHTML = window.Icon("plus", { size: 15 }) + '<span class="lb" data-chu>Lưu</span>';
      sv.addEventListener("click", () => {
        sv.disabled = true;
        ct.gui({ means: dl.means, note: dl.note }, false, (kq) => {
          if (kq && kq.ok !== false) { dl.saved = true; danhDau(); } else sv.disabled = false;
        });
      });
    }
    acts.appendChild(sv);

    const ed = document.createElement("button");
    ed.type = "button"; ed.className = "btn xs";
    ed.title = T("Sửa nghĩa & ghi chú");
    ed.innerHTML = window.Icon("pencil-simple", { size: 15 }) + '<span class="lb" data-chu>Sửa</span>';
    ed.addEventListener("click", moSua);
    acts.appendChild(ed);
    return acts;
  }

  function veDau(hienNut) {
    const head = document.createElement("div");
    head.className = "hdrow";
    const left = document.createElement("div");
    left.className = "lft";
    if (ct.dau) ct.dau(left, dl);
    if (dl.mEdit) {
      const tg = document.createElement("span");
      tg.className = "tag edited";
      tg.innerHTML = window.Icon("pencil-simple", { size: 12 }) + "<span>" + T("bản của bạn") + "</span>";
      left.appendChild(tg);
    }
    head.appendChild(left);
    if (hienNut) head.appendChild(nutHanhDong());
    hostEl.appendChild(head);
  }

  function ve() {
    hostEl.innerHTML = "";
    veDau(true);
    ct.veNghia(hostEl, dl);
    if (dl.note) {
      const n = document.createElement("div"); n.className = "notebox";
      const b = document.createElement("b"); b.textContent = T("Ghi chú · ");
      n.appendChild(b);
      n.appendChild(document.createTextNode(dl.note));
      hostEl.appendChild(n);
    }
    if (ct.phu) ct.phu(hostEl, dl);
  }

  function moSua() {
    hostEl.innerHTML = "";
    veDau(false);
    hostEl.appendChild(oSuaNhanh(dl, (moi, thatBai) => {
      ct.gui(moi, true, (kq) => {
        if (!kq || kq.ok === false) { thatBai(); return; }
        dl.means = moi.means; dl.note = moi.note; dl.saved = true; dl.mEdit = 1;
        ve();
      });
    }, ve));
    if (ct.phu) ct.phu(hostEl, dl);
  }

  ve();
}

// ---- Tab Từ vựng ----
async function renderWord(res) {
  const entries = (res && res.entries) || [];
  const saved = (res && res.saved) || {};
  resEl.className = "";
  resEl.innerHTML = "";
  lastEntry = entries[0] || null;
  if (!entries.length) {
    trangThai(resEl, "warning-circle", T("Không tìm thấy nghĩa. Kiểm tra chính tả hoặc mạng rồi thử lại."));
    tabDetailEl.disabled = true;
    return;
  }
  tabDetailEl.disabled = !(lastEntry && ((lastEntry.pos && lastEntry.pos.length) || lastEntry.reading));
  const huong = (res && res.dict) || dirEl.value;
  for (const en of entries) {
    preloadAudio(en.audio);
    const box = document.createElement("div");
    box.className = "entry";
    resEl.appendChild(box);
    // Nghĩa máy trả về cũng sửa được; đã sửa lần trước thì hiện thẳng bản của
    // bạn chứ không hiện lại bản máy rồi bắt bạn tự nhớ là mình đã hiệu đính.
    const daCo = saved[en.word] || null;
    const goc = (en.means || []).slice(0, 8);
    theSuaDuoc(box, {
      dl: {
        means: (daCo && daCo.mEdit ? (daCo.means || []) : goc).slice(0, 6),
        note: (daCo && daCo.note) || "",
        saved: !!(daCo && daCo.saved),
        mEdit: daCo && daCo.mEdit ? 1 : 0
      },
      dau: (el, dl) => {
        const w = document.createElement("span");
        w.className = "wja";
        w.textContent = en.word;
        el.appendChild(w);
        el.appendChild(nutLoa(en.word, en.audio));
        if (en.reading) {
          const r = document.createElement("div");
          r.className = "rdline";
          r.textContent = en.reading;
          el.appendChild(r);
        }
        // Hỏi Gemini ngay cạnh nghĩa, khỏi đợi vào sổ tay. `dl` đọc lúc bấm
        // nên nút Lưu bấm xong thì link đoạn chat được giữ luôn.
        el.appendChild(nutGemini({ word: en.word, reading: en.reading || "", means: dl.means, kind: "word", dict: huong }, dl, "tu", huong));
      },
      veNghia: (el, dl) => {
        if (!dl.means.length) return;
        const ul = document.createElement("ul");
        ul.className = "m";
        dl.means.forEach((m) => { const li = document.createElement("li"); li.textContent = m; ul.appendChild(li); });
        el.appendChild(ul);
      },
      gui: (moi, coSua, xong) => guiLuu(en, huong, moi, coSua, goc, xong)
    });
  }
}

// ---- Tab Chi tiết (định nghĩa, ví dụ, đồng nghĩa tiếng Anh + IPA chuẩn) ----
function renderDetail() {
  detailEl.innerHTML = "";
  const en = lastEntry;
  if (!en || (!(en.pos && en.pos.length) && !en.reading)) {
    trangThai(detailEl, "article", T("Không có chi tiết cho từ này.")); return;
  }
  detailEl.className = "detail";
  if (en.reading) {
    const ipa = document.createElement("div"); ipa.className = "ipa";
    ipa.innerHTML = "IPA: <b></b>";
    ipa.querySelector("b").textContent = en.reading;
    ipa.appendChild(nutLoa(en.word, en.audio));
    detailEl.appendChild(ipa);

    // Chú giải cách đọc từng ký hiệu IPA có trong từ này
    const legend = (window.IPA_GUIDE && window.IPA_GUIDE.legendFor(en.reading)) || [];
    if (legend.length) {
      const box = document.createElement("div"); box.className = "legend";
      const lh = document.createElement("div"); lh.className = "lh";
      const t = document.createElement("span"); t.textContent = T("Cách đọc các ký hiệu:"); lh.appendChild(t);
      const a = document.createElement("a"); a.href = "#"; a.textContent = T("Xem đầy đủ");
      a.addEventListener("click", (e) => { e.preventDefault(); openGuide(); });
      lh.appendChild(a);
      box.appendChild(lh);
      legend.forEach((it) => {
        const row = document.createElement("div"); row.className = "legrow";
        const s = document.createElement("span"); s.className = "ls"; s.textContent = it.s; row.appendChild(s);
        const v = document.createElement("span"); v.className = "lv"; v.textContent = T(it.vi); row.appendChild(v);
        const e = document.createElement("span"); e.className = "le"; e.textContent = "(" + it.ex + ")"; row.appendChild(e);
        box.appendChild(row);
      });
      detailEl.appendChild(box);
    }
  }
  (en.pos || []).forEach((g) => {
    const grp = document.createElement("div"); grp.className = "pgroup";
    if (g.p) { const p = document.createElement("span"); p.className = "pos"; p.textContent = g.p; grp.appendChild(p); }
    if (g.defs && g.defs.length) {
      const ol = document.createElement("ol");
      g.defs.forEach((d) => {
        const li = document.createElement("li");
        li.appendChild(document.createTextNode(d.def));
        if (d.ex) { const ex = document.createElement("div"); ex.className = "ex"; ex.textContent = "“" + d.ex + "”"; li.appendChild(ex); }
        ol.appendChild(li);
      });
      grp.appendChild(ol);
    }
    if (g.syn && g.syn.length) {
      const s = document.createElement("div"); s.className = "syn"; s.textContent = "≈ " + g.syn.join(", ");
      grp.appendChild(s);
    }
    detailEl.appendChild(grp);
  });
}

// ---- Chuyển tab ----
function switchTab(name) {
  if (name === "detail" && (tabDetailEl.disabled || NGU !== "en")) name = "word";
  if (name === "kanji" && NGU !== "ja") name = "word";
  tabWordEl.classList.toggle("active", name === "word");
  tabDetailEl.classList.toggle("active", name === "detail");
  tabKanjiEl.classList.toggle("active", name === "kanji");
  resEl.style.display    = name === "word"   ? "" : "none";
  detailEl.style.display = name === "detail" ? "" : "none";
  kanjiEl.style.display  = name === "kanji"  ? "" : "none";
  if (name === "detail") renderDetail();
}

/* ---- tab Hán tự (chỉ ở chế độ Nhật–Việt) ---- */
function extractKanji(str) {
  const seen = new Set(); const out = [];
  for (const ch of (str || "")) {
    const c = ch.codePointAt(0);
    const isCJK = (c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0xf900 && c <= 0xfaff);
    if (isCJK && !seen.has(ch)) { seen.add(ch); out.push(ch); }
  }
  return out;
}

async function getNotebook() { return (await chrome.storage.local.get("notebook")).notebook || {}; }

async function renderKanji(chars) {
  kanjiEl.innerHTML = "";
  if (!chars.length) {
    trangThai(kanjiEl, "text-aa", T("Đoạn này không có chữ Hán nào."));
    return;
  }
  kanjiEl.className = "";
  const list = window.HanTu.LIET_KE(chars.join(""));
  const nb = await getNotebook();

  for (const k of list) {
    const row = document.createElement("div");
    row.className = "kentry";

    const cEl = document.createElement("div");
    cEl.className = "kchar"; cEl.textContent = k.ch;
    row.appendChild(cEl);

    const body = document.createElement("div");
    body.className = "kbody";
    row.appendChild(body);
    kanjiEl.appendChild(row);

    const muc = window.HanTu.MUC(k);
    const goc = (muc.means || []).slice(0, 8);
    const daCo = window.Muc.banCuaBan(nb[window.HanTu.KHOA(k.ch)]);
    theSuaDuoc(body, {
      dl: {
        means: (daCo && daCo.mEdit ? (daCo.means || []) : goc).slice(0, 6),
        note: (daCo && daCo.note) || "",
        saved: !!(daCo && daCo.saved),
        mEdit: daCo && daCo.mEdit ? 1 : 0
      },
      dau: (el) => {
        const hv = document.createElement("span");
        hv.className = "khv";
        hv.textContent = k.hv || "—";
        el.appendChild(hv);
        const meta = window.HanTu.META(k);
        if (meta) {
          const m = document.createElement("div");
          m.className = "kmeta"; m.textContent = meta;
          el.appendChild(m);
        }
      },
      veNghia: (el, dl) => {
        if (dl.means.length) {
          const ul = document.createElement("ul");
          ul.className = "kmean";
          dl.means.forEach((m) => { const li = document.createElement("li"); li.textContent = m; ul.appendChild(li); });
          el.appendChild(ul);
        } else {
          const m = document.createElement("div");
          m.className = "kmeta";
          m.textContent = T("Chưa có nghĩa cho chữ này — bấm Sửa để tự viết vào.");
          el.appendChild(m);
        }
      },
      gui: (moi, coSua, xong) => guiLuu(muc, window.HanTu.HUONG, moi, coSua, goc, xong)
    });
  }
}


// ---- Dịch câu ----
let lastTranslated = "";
let dichSeq = 0;   // mỗi lượt tra mới huỷ kết quả dịch đang bay của lượt trước
function doTranslate(raw, transEl) {
  const text = (raw || "").trim();
  if (!text) { trangThai(transEl, "translate", T("Nhập hoặc dán đoạn cần dịch.")); return; }
  const dir = dirEl.value;
  // Ánh xạ ĐẦY ĐỦ từng hướng. Bản cũ đóng đinh from="en" cho mọi hướng không
  // phải auto/vien — nên ở chế độ Nhật (hướng "javi") nó bảo Google dịch một
  // CÂU TIẾNG NHẬT như thể là tiếng Anh, và Google trả lại nguyên câu. Đó đúng
  // là "tra ở tab Dịch mà ra nguyên mẫu".
  const HUONG_DICH = {
    auto: { from: "auto", to: "" },
    zhvi: { from: "zh-CN", to: "vi" }, vizh: { from: "vi", to: "zh-CN" },
    envi: { from: "en", to: "vi" },
    vien: { from: "vi", to: "en" },
    javi: { from: "ja", to: "vi" },
    vija: { from: "vi", to: "ja" },
  };
  const md = HUONG_DICH[dir] || { from: "auto", to: "" };
  const from = md.from, to = md.to;
  const tkey = dir + ":" + text;
  if (lastTranslated === tkey && transEl.querySelector(".tr")) return;
  trangThai(transEl, "spinner-gap", T("Đang dịch…"));
  const ms = dichSeq;
  chrome.runtime.sendMessage({ type: "TRANSLATE", text, from, to }, (res) => {
    if (ms !== dichSeq) return;
    if (chrome.runtime.lastError) { trangThai(transEl, "warning-circle", T2("Lỗi: {loi}", { loi: chrome.runtime.lastError.message })); return; }
    if (!res || !res.ok) { trangThai(transEl, "warning-circle", (res && res.error) || T("Không dịch được.")); return; }
    lastTranslated = tkey;
    transEl.className = "trbox";
    transEl.innerHTML = "";
    // Phần tiếng Anh để phát âm: nếu bản dịch là tiếng Anh thì đọc bản dịch, ngược lại đọc câu gốc.
    const engText = res.target === "en" || dir === "vizh" ? res.text : text;

    const goc = [dir === "vizh" ? text : res.text];
    const daCo = res.saved || null;
    const muc = { word: dir === "vizh" ? res.text : text, reading: "", means: goc, kind: "sent" };
    theSuaDuoc(transEl, {
      dl: {
        means: (daCo && daCo.mEdit ? (daCo.means || goc) : goc),
        note: (daCo && daCo.note) || "",
        saved: !!(daCo && daCo.saved),
        mEdit: daCo && daCo.mEdit ? 1 : 0
      },
      // Bản dịch chính LÀ phần sửa được, nên phần đầu thẻ chỉ có nút nghe.
      dau: (el) => {
        const spk = nutLoa(engText, null);
        spk.title = NGU === "zh" ? T("Nghe câu tiếng Trung") : NGU === "ja" ? T("Nghe câu tiếng Nhật") : T("Nghe câu tiếng Anh");
        el.appendChild(spk);
        el.appendChild(nutGemini(muc, daCo));
      },
      veNghia: (el, dl) => {
        const tr = document.createElement("div"); tr.className = "tr grow";
        tr.textContent = dir === "vizh" ? res.text : dl.means.join(" / ");
        el.appendChild(tr);
      },
      phu: (el) => {
        const src = document.createElement("div"); src.className = "src"; src.textContent = text;
        el.appendChild(src);
      },
      gui: (moi, coSua, xong) => guiLuu(muc, window.Ngu.nganChinh(NGU), moi, coSua, goc, xong)
    });
  });
}

/**
 * Nút hỏi Gemini cho tab Dịch.
 *
 * Câu hỏi đi qua BỘ NHỚ TẠM, không qua `?q=` — Gemini không còn đọc tham số đó
 * và hỏng IM LẶNG: trang mở ra với ô chat trống, nhìn y như nút bị liệt.
 *
 * Link đoạn chat chỉ gắn được khi câu này ĐÃ nằm trong sổ tay — chưa lưu thì
 * không có mục nào để gắn vào, nên lúc đó chỉ mở Gemini chứ không hứa suông.
 */
function nutGemini(muc, daCo, loai, tienTo) {
  const b = document.createElement("button");
  b.className = "iconbtn"; b.type = "button";
  const laTu = loai === "tu";
  const tuaDe = () => (daCo && daCo.saved)
    ? (laTu ? T("Hỏi Gemini về từ này — link đoạn chat sẽ lưu vào mục trong sổ tay")
            : T("Hỏi Gemini về câu này — link đoạn chat sẽ lưu vào mục trong sổ tay"))
    : (laTu ? T("Hỏi Gemini về từ này (lưu vào sổ trước thì link đoạn chat mới được giữ lại)")
            : T("Hỏi Gemini về câu này (lưu vào sổ trước thì link đoạn chat mới được giữ lại)"));
  b.title = tuaDe();
  b.addEventListener("mouseenter", () => { b.title = tuaDe(); });
  b.appendChild(ic("sparkle", { size: 17 }));
  b.addEventListener("click", () => {
    if (!window.HoiGemini) return;
    const daLuu = !!(daCo && daCo.saved);
    const loi = window.HoiGemini.loiHoi(muc, {});
    navigator.clipboard.writeText(loi).then(() => {
      const khoa = daLuu ? ((tienTo || window.Ngu.nganChinh(NGU)) + ":" + muc.word) : "";
      const moThang = () => {
        try { window.open(window.HoiGemini.GOC_URL, "_blank", "noopener"); } catch (e) { /* bị chặn */ }
      };
      // Popup KHÔNG nạp song.js, nên gửi thẳng như mọi chỗ khác trong tệp này.
      // Phải chạm vào lastError, không thì Chrome tự in cảnh báo ra console.
      try {
        chrome.runtime.sendMessage({ type: "MO_GEMINI", key: khoa }, (kq) => {
          if (chrome.runtime.lastError || !kq) moThang();
        });
      } catch (e) { moThang(); }
    }).catch(() => {});
  });
  return b;
}

/**
 * Bôi đen phát nào cũng chạy CẢ HAI: tra từ điển và dịch cả câu.
 *
 * Bản cũ tự đoán ý bằng độ dài và dấu câu, và đoán sai suốt: cụm danh từ dài
 * vẫn là thứ cần tra, câu ngắn cụt lủn vẫn là câu cần dịch. Nay chỉ còn đoán
 * mỗi việc *mở sẵn tab nào* — đoán sai chỗ đó thì chỉ mất một cú bấm.
 */
async function run(word) {
  const w = (word || "").trim();
  const dict = dirEl.value;
  if (initialSrc && w !== String(initialSrc.sel || "").trim()) initialSrc = null;
  lastTranslated = "";
  dichSeq++;

  // Hán tự luôn có mặt ở chế độ Nhật–Việt, kể cả khi đang xem tab Dịch. Cố ý
  // KHÔNG khoá tab khi đoạn không có chữ Hán: tab lúc có lúc mất khó dùng hơn
  // nhiều so với một tab thỉnh thoảng trống, mở ra thì nó tự nói là không có.
  if (NGU === "ja") {
    const chars = extractKanji(w);
    renderKanji(chars);
    const lb = tabKanjiEl.querySelector(".lb");
    if (lb) lb.textContent = T("Hán tự") + (chars.length ? " " + chars.length : "");   // số chữ không cần dịch
  }

  if (!w) {
    trangThai(resEl, "magnifying-glass", T("Bôi đen một từ rồi mở lại, hoặc gõ vào ô trên."));
    tabDetailEl.disabled = true;
    switchTab("word");
    return;
  }

  switchTab("word");

  // Một ô cho cả từ lẫn câu (tab Dịch riêng đã bỏ — mọi thứ đều đi đường Google
  // Dịch): đoạn dài thì dịch cả đoạn, từ/cụm ngắn thì tra từ điển.
  const laCau = trongNhuCau(w);
  const nhanWord = tabWordEl.querySelector(".lb");
  if (nhanWord) nhanWord.textContent = laCau ? T("Dịch") : T("Từ vựng");
  if (laCau) {
    lastEntry = null;
    tabDetailEl.disabled = true;
    doTranslate(w, resEl);
    return;
  }
  trangThai(resEl, "spinner-gap", "Đang tra “" + w + "”…");
  const res = await lookup(w, dict);
  res.dict = dict;
  await renderWord(res);
}

/** Đoạn / câu (dịch cả đoạn) hay từ / cụm (tra từ điển). */
function trongNhuCau(w) {
  return w.length > 40 || /[.!?;。！？；\n]/.test(w);
}

// ---- Sự kiện ----
goEl.addEventListener("click", () => run(qEl.value));
qEl.addEventListener("keydown", (e) => { if (e.key === "Enter") run(qEl.value); });
dirEl.addEventListener("change", () => run(qEl.value));
nguBtn.addEventListener("click", doiNgu);
tabWordEl.addEventListener("click", () => switchTab("word"));
tabDetailEl.addEventListener("click", () => { if (!tabDetailEl.disabled) switchTab("detail"); });
tabKanjiEl.addEventListener("click", () => switchTab("kanji"));
bookEl.addEventListener("click", () => { chrome.tabs.create({ url: chrome.runtime.getURL("notebook.html") }); });
function openGuide() { chrome.tabs.create({ url: chrome.runtime.getURL("ipa-guide.html") }); }
document.getElementById("ipaGuide").addEventListener("click", openGuide);

/** Gắn icon vào khung tĩnh của HTML. */
/*
 * gaiIcon() dựng lại nội dung mấy cái nút bằng innerHTML, xoá luôn phần đánh
 * dấu data-chu viết sẵn trong HTML. Nên nhãn do nó tạo ra phải tự mang dấu.
 */
function gaiIcon() {
  document.getElementById("brandMark").innerHTML = '<img src="icons/icon48.png" alt="RaKuLanG" width="26" height="26" style="display:block;object-fit:contain">';
  goEl.innerHTML = window.Icon("magnifying-glass", { size: 15 }) + '<span class="lb" data-chu>Tra</span>';
  bookEl.innerHTML = window.Icon("notebook", { size: 16 }) + '<span class="lb" data-chu>Sổ tay &amp; tiến độ</span>';
  document.getElementById("ipaGuide").innerHTML =
    window.Icon("text-aa", { size: 16 }) + '<span class="lb" data-chu>Hướng dẫn IPA</span>';
  const gan = (el, ten, chu) => {
    el.innerHTML = window.Icon(ten, { size: 15 }) + '<span class="lb" data-chu>' + chu + "</span>";
  };
  gan(tabWordEl, "book-open-text", "Từ vựng");
  gan(tabDetailEl, "article", "Chi tiết");
  gan(tabKanjiEl, "text-aa", "Hán tự");
  qEl.parentElement.insertBefore(ic("magnifying-glass", { size: 18 }), qEl);
}

// ---- Khởi động ----
(async () => {
  gaiIcon();
  await napChu();
  await RaKuPastel.start({
    read: async () => (await chrome.storage.local.get("pastelTheme")).pastelTheme,
    write: key => chrome.storage.local.set({pastelTheme:key})
  });

  const { settings } = await chrome.storage.local.get("settings");
  NGU = window.Ngu.hopLe((settings || {}).ngu);
  veNgu();
  veChuoiNgay();
  const word = await getInitialWord();
  if (word) qEl.value = word;
  run(word);
  qEl.focus();
  qEl.select();
  if (IS_CTX_WINDOW) {
    window.focus();
    setTimeout(() => { window.addEventListener("blur", () => window.close()); }, 500);
  }
})();


chrome.storage.local.get("lastContextSave").then(({lastContextSave})=>{
  if(!lastContextSave||Date.now()-lastContextSave.ts>300000)return;
  const el=document.getElementById("saveContextStatus");
  el.textContent=T(lastContextSave.message);el.hidden=false;
});
