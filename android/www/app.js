/**
 * RaKuLanG — bản Android (Capacitor).
 *
 * Dùng chung dữ liệu và cơ chế đồng bộ với extension máy tính; giao diện dựng
 * bằng hệ thiết kế trong ui.css, icon Phosphor trong icons.js, phần theo dõi
 * tiến độ & huy hiệu trong tien-do.js, thao tác vuốt/chạm trong cham-vuot.js.
 */
"use strict";

/* ==================================================================== */
/* Cầu nối Capacitor (có đường lui để chạy thử trên trình duyệt)         */
/* ==================================================================== */

const DICT_API = "https://api.dictionaryapi.dev/api/v2/entries/en/";

const Cap = window.Capacitor || null;
const Plugins = (Cap && Cap.Plugins) || {};

const Store = {
  async get(key) {
    if (Plugins.Preferences) {
      const r = await Plugins.Preferences.get({ key });
      return r.value ? JSON.parse(r.value) : null;
    }
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : null;
  },
  async set(key, obj) {
    const value = JSON.stringify(obj);
    if (Plugins.Preferences) return Plugins.Preferences.set({ key, value });
    localStorage.setItem(key, value);
  },
  async remove(key) {
    if (Plugins.Preferences) return Plugins.Preferences.remove({ key });
    localStorage.removeItem(key);
  }
};

function getNativeHttp() {
  // Capacitor có thể để CapacitorHttp ở nhiều chỗ tuỳ cách nạp.
  return (window.CapacitorHttp) || (Plugins && Plugins.CapacitorHttp) || (Cap && Cap.CapacitorHttp) || null;
}

async function httpPostJson(url, bodyObj, contentType) {
  const ct = contentType || "application/json";
  const native = getNativeHttp();
  if (native && native.post) {
    const r = await native.post({ url, connectTimeout:15000, readTimeout:45000, headers: { "Content-Type": ct }, data: JSON.stringify(bodyObj) });
    if (r && typeof r.status === "number" && (r.status < 200 || r.status >= 300)) throw new Error("HTTP " + r.status);
    const d = r && r.data;
    if (typeof d === "string") { try { return JSON.parse(d); } catch (e) { throw new Error(T("Máy chủ trả về dữ liệu không đọc được")); } }
    return d;
  }
  const r = await fetch(url, { method: "POST", signal:AbortSignal.timeout?.(60000), headers: { "Content-Type": ct }, body: JSON.stringify(bodyObj) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

async function httpGetJson(url, headers) {
  const native = getNativeHttp();
  if (native && native.get) {
    const r = await native.get({ url, headers: headers || {} });
    if (r && typeof r.status === "number" && (r.status < 200 || r.status >= 300)) throw new Error("HTTP " + r.status);
    const d = r && r.data;
    if (typeof d === "string") { try { return JSON.parse(d); } catch (e) { throw new Error(T("Dữ liệu không đọc được")); } }
    return d;
  }
  const r = await fetch(url, headers ? { headers } : undefined);
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

// Gọi thẳng Google Dịch (nhanh, không cần Apps Script).
// Google Dịch (gtx): dt=t (bản dịch) + dt=bd (từ điển nhiều nghĩa theo loại từ).
// Kèm User-Agent trình duyệt để máy chủ Google không chặn request từ app native.
const GTX_UA = "Mozilla/5.0 (Linux; Android 12; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
// Làm sạch chuỗi trước khi gửi: bôi đen dính công thức MathJax/KaTeX kéo theo
// MathML ẩn và ký tự vô hình, làm chuỗi phình và lẫn rác.
function donDich(s) {
  return String(s || "")
    .normalize("NFC")
    .replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Cổng gtx công khai chặn tần suất theo IP — tra một hồi là 429/403, dịch tắc
// dù câu ngắn. Xoay sang cổng Google khác (clients5) khi cổng chính bị chặn:
// hai cổng đếm riêng nên thường một cái còn sống. Cùng đường /translate_a/single
// nên dạng dữ liệu y hệt.
//
// Cách cũ thử TUẦN TỰ: cổng treo thì chờ trọn hạn rồi mới sang cổng kia. Giờ là
// ĐUA — cổng đầu đi ngay, sau GTX_DO_TRE ms chưa có tin thì cổng kế đi song
// song, ai về trước thắng; lượt trượt thì cổng kế đi LUÔN. Cổng vừa trượt bị
// xếp xuống cuối hàng một lúc (gtxXau). CapacitorHttp không huỷ được request
// đang bay, nên lượt thua chỉ bị bỏ qua kết quả.
const GTX_HOST = [
  "https://translate.googleapis.com/translate_a/single?client=gtx&",
  "https://clients5.google.com/translate_a/single?client=gtx&"
];
const GTX_DO_TRE = 1000;
const GTX_HAN = 7000;           // hạn cho cả lượt đua
const GTX_XAU_MS = 45000;
const gtxXau = {};
function gtxLanhCong(h) { return !gtxXau[h] || Date.now() - gtxXau[h] > GTX_XAU_MS; }
/** Mọi cổng đều vừa trượt: gọi tiếp gần như chắc chắn trượt, nên đi đường khác ngay. */
function gtxChet() { return GTX_HOST.every((h) => !gtxLanhCong(h)); }

/** Chờ một lời hứa nhưng không quá `ms` — request đang bay thì cứ để nó bay. */
function conHan(p, ms) {
  return new Promise((xong, hong) => {
    const t = setTimeout(() => hong(new Error(T("Quá hạn chờ"))), ms);
    p.then((v) => { clearTimeout(t); xong(v); }, (e) => { clearTimeout(t); hong(e); });
  });
}

function gtxLay(params, enc) {
  const hosts = GTX_HOST.filter(gtxLanhCong).concat(GTX_HOST.filter((h) => !gtxLanhCong(h)));
  return new Promise((xong, hong) => {
    let ke = 0, dang = 0, het = false, loi = null, hen = null;
    const thoat = (fn, v) => { if (het) return; het = true; clearTimeout(hen); clearTimeout(tong); fn(v); };
    const tong = setTimeout(() => thoat(hong, loi || new Error("gtx: quá hạn")), GTX_HAN);
    const tiep = () => {
      if (het) return;
      if (ke >= hosts.length) { if (!dang) thoat(hong, loi || new Error("gtx: mọi cổng đều trượt")); return; }
      const h = hosts[ke++];
      dang++;
      httpGetJson(h + params + "&q=" + enc, { "User-Agent": GTX_UA }).then((data) => {
        if (!Array.isArray(data) || !Array.isArray(data[0]) || !gtxMain(data)) throw new Error("gtx: dữ liệu lạ");
        delete gtxXau[h];
        thoat(xong, data);
      }).catch((e) => {
        dang--;
        if (het) return;
        loi = e; gtxXau[h] = Date.now();
        clearTimeout(hen);
        tiep();
      });
      clearTimeout(hen);
      if (ke < hosts.length) hen = setTimeout(tiep, GTX_DO_TRE);
    };
    tiep();
  });
}

// Đệm RAM + gộp lượt gọi trùng: bôi đen một từ là bắn cùng lúc tra từ và dịch,
// mà với một từ thì hai việc hỏi Google đúng một câu như nhau. Luôn xin
// dt=t + dt=bd + dt=rm trong MỘT lượt (bản dịch, nghĩa theo loại từ, phiên âm).
const gtxDem = new Map();
const gtxBay = new Map();
const GTX_DEM_MAX = 400;
const GTX_DEM_TTL = 15 * 60000;
function gtxData(from, to, text) {
  const q = donDich(text);
  if (!q) return Promise.reject(new Error("gtx: rỗng"));
  const khoa = from + ">" + to + ":" + q;
  const c = gtxDem.get(khoa);
  if (c && Date.now() - c.ts < GTX_DEM_TTL) return Promise.resolve(c.data);
  if (gtxBay.has(khoa)) return gtxBay.get(khoa);
  const params = "dt=t&dt=bd&dt=rm&sl=" + encodeURIComponent(from) + "&tl=" + encodeURIComponent(to);
  const p = gtxLay(params, encodeURIComponent(q)).then((data) => {
    if (gtxDem.size >= GTX_DEM_MAX) gtxDem.delete(gtxDem.keys().next().value);
    gtxDem.set(khoa, { data, ts: Date.now() });
    return data;
  }).finally(() => { gtxBay.delete(khoa); });
  gtxBay.set(khoa, p);
  return p;
}
/** Phiên âm La-tinh trong dữ liệu gtx: [2] của BẢN DỊCH, [3] của CHUỖI GỐC. */
function gtxRomaji(data, ai) {
  let rm = "";
  for (const seg of ((data && data[0]) || [])) {
    if (seg && seg[0] == null && typeof seg[ai] === "string") rm += seg[ai];
  }
  return rm.replace(/\s+/g, " ").trim();
}
function gtxMain(data) { return ((data && data[0]) || []).map((s) => (s && s[0]) || "").join("").trim(); }
function gtxSenses(data) {
  const out = [];
  for (const g of ((data && data[1]) || [])) out.push({ pos: g[0] || "", terms: (g[1] || []).slice(0, 8) });
  return out;
}
// Gộp các tầng nghĩa thành danh sách hiển thị: "(loại từ) nghĩa 1, nghĩa 2, …"
// Việt hoá nhãn loại từ do Google trả về (verb/noun/…).
const POS_VI = {
  noun: T("danh từ"), verb: T("động từ"), adjective: T("tính từ"), adverb: T("trạng từ"),
  pronoun: T("đại từ"), preposition: T("giới từ"), conjunction: T("liên từ"), interjection: T("thán từ"),
  exclamation: T("thán từ"), determiner: T("từ hạn định"), article: T("mạo từ"), numeral: T("số từ"),
  "proper noun": T("danh từ riêng"), "auxiliary verb": T("trợ động từ"), particle: T("tiểu từ"),
  prefix: T("tiền tố"), suffix: T("hậu tố"), abbreviation: T("viết tắt"), phrase: T("cụm từ")
};
function posVi(p) { return POS_VI[(p || "").toLowerCase()] || p; }
function meansFromSenses(main, senses) {
  const out = [];
  if (main) out.push(main);          // nghĩa chính (thông dụng nhất) lên đầu
  for (const s of (senses || [])) {
    if (s.terms && s.terms.length) out.push((s.pos ? "(" + posVi(s.pos) + ") " : "") + s.terms.join(", "));
  }
  return out.slice(0, 6);
}
/**
 * Nghĩa của một từ/cụm: Google Dịch trực tiếp, Apps Script làm dự phòng.
 *
 * Chạy ĐUA chứ không nối đuôi: gtx đi ngay; trượt thì Apps Script đi LUÔN, chỉ
 * chậm thì sau DO_TRE_AS ms mới bắn song song — người dùng không phải chờ gtx
 * chết hẳn mới được thử đường dự phòng. Chưa cấu hình Apps Script thì đường ấy
 * trả rỗng ngay. `data` chỉ có khi đi đường gtx (kèm phiên âm).
 */
const DO_TRE_AS = 2500;
async function dichMayChu(text, f, t) {
  try {
    const cfg = await layCfg(NGU);
    if (!cfg.url) return "";
    const r = await conHan(httpPostJson(cfg.url, { token: cfg.token || "", action: "translate", text, from: f, to: t }, "text/plain;charset=utf-8"), 12000);
    return (r && r.ok !== false) ? String(r.text || r.translation || r.result || "") : "";
  } catch (e) { return ""; }
}
function dichTu(text, from, to) {
  const q = donDich(text);
  return new Promise((xong, hong) => {
    let het = false, gtxHong = false, asHong = false, asBay = false, loi = null, hen = null;
    const thang = (v) => { if (!het) { het = true; clearTimeout(hen); xong(v); } };
    const kiemHet = () => { if (!het && gtxHong && asHong) { het = true; hong(loi); } };
    const batAs = () => {
      if (asBay) return;
      asBay = true; clearTimeout(hen);
      dichMayChu(q, from, to).then((t) => {
        if (t && t.trim()) thang({ main: t.trim(), senses: [], data: null });
        else { asHong = true; kiemHet(); }
      }, () => { asHong = true; kiemHet(); });
    };
    gtxData(from, to, q).then((data) => {
      thang({ main: gtxMain(data), senses: gtxSenses(data), data });
    }).catch((e) => { loi = e; gtxHong = true; batAs(); kiemHet(); });
    if (gtxChet()) batAs(); else hen = setTimeout(batAs, DO_TRE_AS);
  });
}
async function gtxTranslate(text, f, t) {
  const g = await dichTu(text, f || "en", t || "vi");
  if (!g.main) throw new Error(T("gtx rỗng"));
  return g.main;
}
async function gtxTranslateDetect(text, to) {
  const data = await gtxData("auto", to || "vi", text);
  return { text: gtxMain(data), src: (data && data[2]) || "" };
}
async function gtxDict(text, from, to) {
  const data = await gtxData(from, to, text);
  return { main: gtxMain(data), senses: gtxSenses(data), data };
}

// Có phải tiếng Việt (có dấu) không — nhận diện nhanh trước khi gọi mạng.
function looksVietnamese(s) {
  return /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i.test(s || "");
}

// Giữ sẵn audio để bấm loa phát ngay.
const _audioCache = new Map();
function getAudioEl(url) {
  let a = _audioCache.get(url);
  if (!a) { a = new Audio(url); a.preload = "auto"; _audioCache.set(url, a); }
  return a;
}
function preloadAudio(url) { if (url) { try { getAudioEl(url); } catch (e) {} } }
/** Mã đầy đủ cho từng thứ tiếng mình có thể phải đọc. */
const GIONG = { vi: "vi-VN", ja: "ja-JP", en: "en-US", zh: "zh-CN", ko: "ko-KR" };

/**
 * @param {string} [ngu] "vi" | "ja" | "en"; không truyền thì theo ngôn ngữ đang tra.
 * @param {{rate?:number, pitch?:number}} [tuy] một tiếng reo cần đọc nhanh và
 *   cao hơn lúc đọc từ vựng, nên chỗ gọi nói rõ được.
 */
async function speak(text, audio, ngu, tuy) {
  if (audio) {
    try { const a = getAudioEl(audio); a.currentTime = 0; await a.play(); return; } catch (e) { /* rơi xuống TTS */ }
  }
  const t = tuy || {};
  // Giọng theo ngôn ngữ đang bật — đọc 「犬」 bằng giọng tiếng Anh thì ra một
  // thứ không ai nghe được. Trang Luyện nói phải đọc được CẢ HAI chiều nên nó
  // luôn nói rõ thứ tiếng, khỏi đoán.
  const ma = GIONG[ngu] || window.Ngu.tts(NGU);
  const nhip = t.rate != null ? t.rate : 0.9;
  try {
    if (window.NeutronVoice && Plugins.TextToSpeech) {
      await window.NeutronVoice.speak(text, ma, nhip, t.pitch); return;
    }
    if (Plugins.TextToSpeech) {
      const o = { text, lang: ma, rate: nhip };
      if (t.pitch != null) o.pitch = t.pitch;
      await Plugins.TextToSpeech.speak(o); return;
    }
  } catch (e) { /* thử fallback */ }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = ma; u.rate = nhip;
    if (t.pitch != null) u.pitch = t.pitch;
    // Chọn giọng bằng CoVu.giongTot chứ không lấy giọng đầu danh sách: thứ tự
    // mặc định hay trả về giọng nén nhỏ, nghe rất "robot".
    const ds = speechSynthesis.getVoices();
    const v = (window.CoVu && window.CoVu.giongTot(ma.slice(0, 2), ds))
      || ds.find((x) => x.lang && x.lang.startsWith(ma.slice(0, 2)));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { /* máy không có giọng thứ tiếng đó */ }
}


/* ==================================================================== */
/* Tiện ích giao diện                                                   */
/* ==================================================================== */

const $ = (id) => document.getElementById(id);

function el(tag, cls, chu) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (chu != null) e.textContent = chu;
  return e;
}

/** Icon dạng phần tử DOM. */
function ic(ten, opt) {
  const s = document.createElement("span");
  s.className = "icwrap";
  s.innerHTML = window.Icon(ten, opt);
  return s.firstChild || s;
}

/** Nút chỉ có icon. */
function nutIcon(iconTen, title, cls, size) {
  const b = el("button", "iconbtn" + (cls ? " " + cls : ""));
  b.type = "button";
  b.title = title || "";
  b.appendChild(ic(iconTen, { size: size || 18 }));
  return b;
}

/** Ô trạng thái giữa một thẻ: đang tra, không có kết quả, danh sách rỗng… */
function trangThai(box, iconTen, chu, phu) {
  box.className = "empty";
  box.innerHTML = "";
  box.appendChild(ic(iconTen, { size: 38, cls: iconTen === "spinner-gap" ? "spin" : "" }));
  box.appendChild(el("div", null, chu));
  if (phu) {
    const p = el("div", "t-tiny faint", phu);
    p.style.marginTop = "6px";
    box.appendChild(p);
  }
}

let toastTimer = null;
/* ==================================================================== */
/* Ghi âm để đọc theo                                                    */
/* ==================================================================== */

/**
 * Cụm nút ghi âm cho MỘT mục: Ghi · Nghe · Xoá.
 *
 * Đọc theo không phải việc làm một lần. Người ta nghe câu mẫu, đọc lại, nghe
 * lại giọng mình, thấy chỗ vấp, rồi XOÁ ĐI ĐỌC LẠI cho tới lúc vừa ý — nên ba
 * việc ấy phải nằm cạnh nhau, không chôn cái nào vào menu. Ghi lại đè thẳng lên
 * bản cũ, đúng như người ta nghĩ khi bấm "Ghi lại".
 *
 * Mã bản thu là KHOÁ CỦA MỤC, nên sổ tay và buổi học nhìn thấy cùng một bản thu.
 *
 * @param {string} ma khoá của mục
 */
function cumGhiAm(ma, giuLau, mocSua) {
  const cum = el("span", "ghiam");
  let dangThu = null;

  const ve = async () => {
    cum.textContent = "";
    if (!window.GhiAm || !window.GhiAm.hoTro()) return;   // máy không ghi âm được thì đừng bày nút ra

    if (dangThu) {
      const b = nutIcon("stop", T("Dừng ghi"), "dangthu", 17);
      b.addEventListener("click", async (e) => {
        e.stopPropagation();
        const t = dangThu; dangThu = null;
        try {
          // Nhìn KẾT QUẢ ghi, đừng chỉ nhìn việc gọi xong. Bản thu giờ không bị
          // cắt ngắn nữa nên có thể rất nặng, và kho vẫn có thể chối. Thu mười
          // phút rồi báo "đã ghi" trong khi chẳng có gì được lưu là kiểu mất mát
          // tệ nhất — thà nói thẳng để người ta thu lại ngắn hơn.
          const xong = await window.GhiAm.luu(ma, await t.dung(), giuLau);
          toast(xong ? T("Đã ghi xong — bấm Nghe để nghe lại.")
                     : T("Không lưu được bản thu — có lẽ máy đã hết chỗ."), xong ? "" : "bad");
        } catch (err) { toast(T("Không ghi được: ") + ((err && err.message) || err), "bad"); }
        ve();
      });
      cum.appendChild(b);
      return;
    }

    const ban = await window.GhiAm.doc(ma);
    const thu = nutIcon("microphone", ban ? T("Ghi lại — đè lên bản cũ") : T("Ghi giọng mình để đọc theo"), "", 17);
    thu.addEventListener("click", async (e) => {
      e.stopPropagation();
      // Tắt tiếng đang phát TRƯỚC khi bật micro: không thì máy thu lại chính
      // giọng nó vừa phát ra, và bản thu mới lẫn hai giọng.
      window.GhiAm.dungPhat();
      try { dangThu = await window.GhiAm.batDau(); ve(); }
      catch (err) {
        const x = window.GhiAm.loiMicro(err);
        toast(T(x.loi) + (x.ten ? " (" + x.ten + ")" : ""), "bad");
      }
    });

    if (ban) {
      // Đang phát chính bản này thì nút đổi thành DỪNG — nhìn ra ngay là đang
      // chạy, và bấm lần nữa là dừng chứ không chồng thêm một giọng nữa.
      const dangNghe = window.GhiAm.maDangPhat() === ma;
      // Chữ đã sửa sau khi thu thì bản thu này là của chữ CŨ. Không xoá hộ —
      // đây là bản giữ lâu dài — nhưng phải nói ra, chứ để họ so giọng với một
      // đoạn không còn tồn tại thì vô nghĩa.
      const cu = mocSua && ban.ts && ban.ts < mocSua;
      const nghe = nutIcon(dangNghe ? "stop" : "play",
        dangNghe ? T("Dừng phát")
                 : (cu ? T("Nghe lại — bản thu này thu TRƯỚC lần sửa, chữ đã khác")
                       : T("Nghe lại giọng mình")),
        (dangNghe ? "dangphat" : "") + (cu ? " thucu" : ""), 16);
      nghe.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (window.GhiAm.maDangPhat() === ma) { window.GhiAm.dungPhat(); ve(); return; }
        // Lấy tiếng nói đúng lúc sắp phát — lúc vẽ chỉ có phần mô tả.
        const day = await window.GhiAm.docBan(ma);
        if (!day || !window.GhiAm.phat(ma, day, ve)) toast(T("Không phát được bản thu."), "bad");
        ve();
      });
      cum.appendChild(nghe);
      cum.appendChild(thu);
      const bo = nutIcon("trash", T("Xoá bản thu này"), "", 16);
      bo.addEventListener("click", async (e) => { e.stopPropagation(); await window.GhiAm.xoa(ma); ve(); });
      cum.appendChild(bo);
    } else {
      cum.appendChild(thu);
    }
  };

  ve();
  return cum;
}

/**
 * @param {{chu:string, lam:Function}} [hanhDong] nút ngay trong lời nhắc.
 *
 *   Dùng cho việc XOÁ ĐƯỢC HOÀN TÁC. Hỏi "bạn chắc chứ?" trước mỗi lần bỏ một
 *   từ liên kết thì việc nào cũng mất hai lượt bấm, mà người ta bỏ hàng chục
 *   từ một lúc. Cho bấm ngay rồi chừa đường lui thì nhanh mà vẫn không mất gì.
 */
function toast(chu, kieu, hanhDong) {
  const t = $("toast");
  t.className = "toast" + (kieu ? " " + kieu : "");
  t.innerHTML = window.Icon(kieu === "bad" ? "warning-circle" : "check-circle", { size: 18, weight: "solid" });
  t.appendChild(el("span", null, chu));
  if (hanhDong && hanhDong.lam) {
    const b = el("button", "toast-nut", hanhDong.chu || T("Hoàn tác"));
    b.type = "button";
    b.addEventListener("click", () => {
      t.classList.remove("show");
      clearTimeout(toastTimer);
      hanhDong.lam();
    });
    t.appendChild(b);
  }
  t.classList.add("show");
  clearTimeout(toastTimer);
  // Có nút thì để lâu hơn: 3,6 giây vừa đủ ĐỌC, chưa đủ để quyết định rồi bấm.
  toastTimer = setTimeout(() => t.classList.remove("show"), hanhDong ? 6500 : 3600);
}

/* ==================================================================== */
/* Dữ liệu sổ tay (cùng cấu trúc với extension)                          */
/* ==================================================================== */

/**
 * Ngôn ngữ đang bật. Một app, hai từ điển — đổi ở đây là đổi luôn hướng tra,
 * ngăn lưu vào sổ tay, tiến độ học và cloud đang dùng. Hai bên nằm chung một
 * kho, phân biệt bằng tiền tố khoá, nên chuyển qua chuyển lại không mất gì.
 */
let NGU = "en";
/** Ngôn ngữ mà bản tiến độ đang giữ trong bộ nhớ thuộc về. */
let nguDaNap = "";
const laNhat = () => NGU === "ja";

async function napNgu() {
  NGU = window.Ngu.hopLe(await Store.get("ngu"));
  return NGU;
}

/* ==================================================================== */
/* Ngôn ngữ giao diện                                                    */
/* ==================================================================== */
/*
 * Khác hẳn nút EN→V / 日→V: cái đó chọn TỪ ĐIỂN nào, còn cái này chỉ đổi chữ
 * trên màn hình. Một người Nhật học tiếng Việt vẫn có thể để giao diện tiếng
 * Nhật mà tra Việt–Anh.
 */
async function napChu() {
  const stored=await Store.get("chu");
  let nativeLanguage=null;
  try { nativeLanguage=await Plugins.NeutronMedia?.interfaceLanguage?.({}); } catch(_) {}
  const c=window.Chu.hopLe(nativeLanguage?.explicit ? nativeLanguage.language : (stored || nativeLanguage?.language));
  await Store.set("chu",c);
  const o = $("chuNgu");
  if (o) o.value = c;
  window.Chu.dat(c);
  return c;
}
async function doiChu(c) {
  const moi = window.Chu.hopLe(c);
  await Store.set("chu", moi);
  window.Chu.dat(moi);
  await Plugins.NeutronMedia?.interfaceLanguage?.({language:Learner.code(moi)});
  // Chữ do JS dựng ra không nằm trong lượt quét data-chu — vẽ lại các màn.
  veNgu();
  drawNotebook();
}
async function doiNgu(ngu) {
  NGU = window.Ngu.hopLe(ngu);
  await Store.set("ngu", NGU);
}

async function getNB() { return (await Store.get("notebook")) || {}; }
/** Chỉ phần sổ tay của ngôn ngữ đang bật — dùng cho danh sách và học. */
async function getNBNgu() {
  const [nb,h,v] = await Promise.all([getNB(),Store.get("nguPhapSrs"),Store.get("ytKho")]);
  window.StudyGrammar.hydrate(h,v);
  return window.Ngu.locSo(nb,NGU);
}
async function setNB(nb) { await Store.set("notebook", nb); }
async function getDecks() { return (await Store.get("decks")) || {}; }
async function setDecks(d) { await Store.set("decks", d); }

/** Bỏ bản mô tả ảnh khỏi bản sắp gửi lên Drive. Xem doSync. */
function boAnh(nb) {
  const ra = {};
  for (const k in (nb || {})) {
    const e = nb[k];
    if (e && e.anh) { const b = Object.assign({}, e); delete b.anh; ra[k] = b; }
    else ra[k] = e;
  }
  return ra;
}
/** Trả lại bản mô tả ảnh của máy này vào bản vừa trộn từ Drive. */
function traAnh(dich, nguon) {
  for (const k in (nguon || {})) {
    const cu = nguon[k];
    if (cu && cu.anh && cu.anh.length && dich[k] && !dich[k].anh) {
      dich[k] = Object.assign({}, dich[k], { anh: cu.anh });
    }
  }
  return dich;
}

/**
 * Gộp hai kho mục. Mốc nào mới hơn thì đè, RIÊNG tiến độ ôn so bằng mốc của
 * lần chấm bài — xem `Muc.tron` trong muc.js để biết vì sao phải tách ra.
 */
function mergeByTs(a, b) {
  return window.Muc.tron(a, b);
}

// Nghĩa có thể bị lưu nhầm thành object (lỗi cũ) -> lấy lại phần chữ.
function meanToStr(m) {
  if (typeof m === "string") return m;
  if (m && typeof m === "object") return m.text || m.mean || m.means || m.v || "";
  return m == null ? "" : String(m);
}

/* ==================================================================== */
/* Một lượt ghi tại một thời điểm                                       */
/* ==================================================================== */

/**
 * Mọi thao tác sửa sổ tay đều là "đọc cả sổ → sửa một mục → ghi cả sổ". Chạy
 * hai lượt như thế chồng nhau — đúng cái xảy ra khi bấm "Nhớ" dồn dập — thì
 * lượt sau đọc trước khi lượt trước kịp ghi, nên nó ghi đè lại bản CŨ của mục
 * kia. Lượt chấm biến mất ngay lúc đó, và chỉ lộ ra vài giây sau khi màn hình
 * đọc lại từ đĩa: số mục đến hạn tụt xuống rồi vọt lên như cũ.
 *
 * Nên tất cả các lượt sửa xếp hàng đi qua đây, lượt sau chờ lượt trước xong.
 * Các lượt CHỈ ĐỌC không đi qua hàng đợi: chậm vài mili giây không sao, mà cho
 * chúng chen vào thì có ngày chúng làm nghẽn cả hàng.
 */
let hangDoiGhi = Promise.resolve();
function xepHang(fn) {
  // .then(fn, fn) để một lượt ghi hỏng không làm kẹt mọi lượt ghi sau nó.
  const chay = hangDoiGhi.then(fn, fn);
  hangDoiGhi = chay.then(() => {}, () => {});
  return chay;
}

/** Đọc sổ tay, đưa cho fn sửa, rồi ghi lại — trọn vẹn trong một lượt. */
function capNhat(fn) {
  return xepHang(async () => {
    const nb = await getNB();
    const kq = await fn(nb);
    await setNB(nb);
    return kq;
  });
}

/* ==================================================================== */
/* Sóng học tập (giống hệt extension)                                    */
/* ==================================================================== */

const SRS_STEPS = [1, 3, 7, 14, 30, 60, 120];
const DAY = 86400000;
/** Cấp này trở lên (chu kỳ ≥ 14 ngày) coi như đã vào trí nhớ dài hạn. */
const CAP_NHO_LAU = 3;

// Đến hạn vào ĐẦU NGÀY mục tiêu (00:00), không phải đúng N×24 giờ sau — để hôm
// sau mở app lúc nào cũng thấy mục, không bị "sáng ít, tối mới đủ".
function dueInDays(days) {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
/**
 * Mục này có ĐƯỜNG nào đang tới hạn không.
 *
 * Hỏi thẳng bộ não đa-đường (srs.js) chứ không tự đọc `srs.due`: từ khi một mục
 * có bốn đường, `srs` chỉ còn là bản gộp, mà con số trên nút "Học ngay" phải
 * khớp với hàng đợi thật — lệch nhau thì nút báo 5 mục mà mở ra 8 thẻ.
 */
function isDue(it, now) {
  if (it.del) return false;
  return window.Srs.denHan(it, now || Date.now()).length > 0;
}

/**
 * Nhịp bấm của CHÍNH người học, riêng cho từng đường. Để ở đây chứ không nhét
 * vào từng mục: đây là thống kê về TAY người dùng (ngón cái trên điện thoại
 * chậm hơn chuột cả giây), không phải thuộc tính của từ — mà một từ chỉ ôn dăm
 * lần thì không bao giờ đủ mẫu.
 */
let nhipMs = null;
async function docNhipMs() {
  if (nhipMs) return nhipMs;
  nhipMs = (await Store.get("nhipMs")) || {};
  return nhipMs;
}

/**
 * Chấm một lượt ôn.
 * @param {number} [ms] thời gian truy xuất, đo từ lúc hiện thẻ tới lúc bấm
 * @param {string} [duong] đường nào đang được kiểm; mặc định "nhin"
 */
/**
 * @param {number} [chat] 0..1 — làm đúng được mấy phần, cho những bài chấm theo
 *   phần (hai bài liên kết). Bỏ trống thì chỉ có nhớ/quên, xem Srs.heChatLuong.
 */
/*
 * Mọi thẻ vào đây đều là thẻ ĐÃ TỚI HẠN, nên chấm như nhau — không còn ngoại lệ.
 *
 * Từng có một tham số `som` cho thẻ bị kéo vào vì cùng cụm với một từ tới hạn:
 * nhớ thì không xếp lịch lại, quên thì vẫn phạt. Bất đối xứng ấy có chủ ý,
 * nhưng đo ra thì nó chỉ có thể làm hại — 180 ngày, sổ 600 từ: tốn thêm 14,8%
 * số thẻ để MẤT 3,6 điểm. Nay `hangDoiKhoi` chỉ kéo bạn ĐÃ tới hạn, nên thẻ
 * loại ấy không còn tồn tại và tham số cũng đi theo.
 */
async function gradeWord(key, remembered, ms, duong, chat) {
  const d = duong || "nhin";
  return xepHang(async () => {
    const nb = await getNB(), e = nb[key];
    if (!e || e.del || window.Srs.biChan(e, d, Date.now())) return null;
    const tkAll = (await Store.get("nhipMs")) || {};
    const lich = window.Srs.lichHen(Object.values(nb));
    const cu = (e.duong || {})[d] || null;
    const truoc = cu ? Object.assign({}, cu) : null;
    const tkTruoc = Object.assign({}, tkAll[d] || {});
    const batDau = cu || (d === "nhin" && e.srs ? { lv: e.srs.lv } : null);
    let kq = window.Srs.cham(batDau, remembered, ms || 0, tkAll[d], Date.now(), d, Math.random(), chat, lich);
    kq = window.Srs.phoiHop(e, d, kq, remembered, Date.now(), lich);
    const reviewAt = Date.now();
    const studyPrefs = window.AdaptiveStudy.normal(window.Ngu.tachHoc(await Store.get("hoc"))[NGU]?.study).prefs;
    kq = window.AdaptiveStudy.observe(batDau, kq, !!remembered, d, reviewAt, studyPrefs.mode);
    const reviewKey = key + "|" + d;
    const reviewTiming = window.AdaptiveStudy.takeMetrics(reviewKey);
    const recorded = window.AdaptiveStudy.appendReview(e.reviewLog, {
      at: reviewAt, cardKey: reviewKey, wordKey: key, route: d, correct: !!remembered,
      activeMs: reviewTiming.activeMs, responseMs: ms || 0,
      isNew: !!batDau?.reviewReset || !(batDau?.ts || batDau?.lv >= 0), lagDays: (batDau?.reviewedAt ?? batDau?.ts) ? Math.max(0, reviewAt-(batDau.reviewedAt ?? batDau.ts))/86400000 : 0,
      hinted: reviewTiming.hinted, prediction: kq.modelLog?.prediction,
      model: "FSRS-6-default", mode: studyPrefs.mode,
      initialState: batDau?.fsrs ? undefined : {stability: window.Srs.ngayCua(batDau), lastReview: batDau?.reviewedAt ?? batDau?.ts ?? null}
    });
    kq.duong.reviewId = recorded.event.id;
    kq.duong.reviewedAt = reviewAt;
    kq.retryAllowed = Object.values(recorded.log).filter(x => !x.undoAt && x.cardKey === reviewKey && x.day === recorded.event.day).length < 2;
    if (session.adaptive) session.adaptiveSpent = (session.adaptiveSpent || 0) + recorded.event.activeMs;
    const moi = Object.assign({}, e, { duong: Object.assign({}, e.duong || {}, { [d]: kq.duong }), ts: Date.now() });
    // Đạt mức tối đa (mọi đường chạm trần) thì đóng băng — chỉ xét ở lượt nhớ.
    let vuaToiDa = false;
    if (remembered && !moi.dongBang && window.Srs.toiDa(moi)) { moi.dongBang = 1; vuaToiDa = true; }
    moi.srs = window.Srs.gomSrs(moi) || { lv: -1, due: Date.now(), ts: Date.now() };
    moi.reviewLog = recorded.log;
    nb[key] = moi; tkAll[d] = kq.tk;
    await setNB(nb); await Store.set("nhipMs", tkAll); nhipMs = tkAll;
    refreshNotifications().catch(()=>{});
    return Object.assign({}, kq, { vuaToiDa: vuaToiDa, truoc: truoc, tkTruoc: tkTruoc });
  });
}

/**
 * Cấp của một mục, nói theo cách người học đọc được. Bên trong đếm từ -1, ra
 * ngoài đếm từ 1 — "cấp 0" đọc lên chẳng ai biết là đã học hay chưa.
 */
function tenCap(srs) {
  if (!srs || typeof srs.lv !== "number") return T("Chưa học");
  if (srs.lv < 0) return T("Về lại đầu");
  return T2("Cấp {n}", { n: srs.lv + 1 });
}

/** Bao giờ ôn lại: "đến hạn" / "mai" / "còn 5 ngày" / "còn ~3 tháng". */
function khiNaoOn(due, now) {
  if (!due || due <= now) return T("đến hạn");
  const ngay = Math.ceil((due - now) / DAY);
  if (ngay <= 1) return T("mai");
  if (ngay < 30) return T2("còn {n} ngày", { n: ngay });
  return T2("còn ~{n} tháng", { n: Math.round(ngay / 30) });
}

/** Một dòng gọn: "Cấp 3 · còn 5 ngày". */
function chuCap(it, now) {
  return tenCap(it.srs) + " · " + khiNaoOn(it.srs && it.srs.due, now);
}

/* -------------------------------------------------------------------- */
/* Thang 100 điểm                                                        */
/* -------------------------------------------------------------------- */
/*
 * Vì sao chip trên thẻ thôi hiện "Cấp N".
 *
 * "Cấp" đọc từ `srs.lv`, mà `srs` là bản GỘP lấy cấp của đường YẾU NHẤT. Đo
 * trên 600 từ sau 180 ngày: 344 từ (57%) hiện cấp 0 trong khi đường nhìn của
 * chúng trung bình đã cấp 5. Người học nhìn một từ mình nhận ra tức khắc và
 * thấy "Cấp 1" — không ai học tiếp với cái đó.
 *
 * Thang 100 điểm cộng cả bốn đường lại có trọng số, nên công bỏ vào đường nào
 * cũng hiện ra. Còn việc "đã chứng minh được tới đâu" thì do NHÃN nói, và nhãn
 * có cổng riêng — xem Srs.diemTu.
 */

/** Đường không có dữ liệu thì nói rõ vì sao, đừng để trống cho người ta đoán. */
function coSaoThieu(duong) {
  if (duong === "nghe") return T("chưa có câu nguồn");
  if (duong === "dien") return T("chưa có câu nguồn đã dịch");
  return T("chưa có dữ liệu");
}

/** Một dòng gọn cho chip: "72 · Nghe ra". */
function chuDiem(it) {
  const d = window.Srs.diemTu(it);
  return d.tong + " · " + T(d.ten);
}

/**
 * Đường này ĐÃ tới hạn theo lịch riêng của nó chưa (chưa tính luật 12 tiếng giữa
 * các đường — xem Srs.GIAN_DUONG). Đường chưa học bao giờ coi là đã tới hạn.
 */
function daDenHan(it, duong, now) {
  const due = window.Srs.hanDuong(it, duong);
  return !due || due <= (now || Date.now());
}

/** "20:15", hoặc "mai 08:15" nếu sang ngày khác — để nói đường kế tiếp hiện lúc nào. */
function gioHien(ms, now) {
  const d = new Date(ms), h = new Date(now || Date.now());
  const gio = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === h.toDateString() ? gio : T("mai") + " " + gio;
}

/**
 * Bốn dòng chi tiết — dùng chung cho tooltip của chip và cho khung bấm vào.
 * @returns {Array<{duong,ten,diem,trangThai,co,han}>}
 */
function dongDiem(it, now) {
  const nay = now || Date.now();
  const d = window.Srs.diemTu(it);
  const han = window.Srs.denHan(it, nay);
  const mo = window.Srs.duongMo(it);
  // Đường kế tiếp sẽ hiện (theo thứ tự DUONG) trong số những đường đang ngủ vì luật 12 tiếng.
  const daiDuong = window.Srs.DUONG.find((t) => d.phan[t] !== null && mo.indexOf(t) >= 0
    && !window.Srs.biDongBang(it, t) && daDenHan(it, t, nay) && window.Srs.choDen(it, t, nay));
  return window.Srs.DUONG.map((t) => {
    const x = (it.duong || {})[t];
    const co = d.phan[t] !== null;
    let trangThai;
    if (!co) trangThai = coSaoThieu(t);
    else if (window.Srs.biDongBang(it, t)) trangThai = T("đang đóng băng");
    else if (mo.indexOf(t) < 0) trangThai = T("chưa mở");
    else if (han.indexOf(t) >= 0) trangThai = T("đến hạn");
    else if (daDenHan(it, t, nay) && window.Srs.choDen(it, t, nay))
      // Các đường chờ nhau theo chuỗi: chỉ đường ĐẦU HÀNG có giờ hiện cụ thể, những
      // đường sau phải đợi tới khi đường ấy được chấm (rồi 12 tiếng nữa).
      trangThai = t === daiDuong
        ? T2("hiện lúc {gio}", { gio: gioHien(window.Srs.choDen(it, t, nay), nay) })
        : T("đến hạn — đợi tới lượt");
    else if (daDenHan(it, t, nay)) trangThai = T("đến hạn — đợi tới lượt");
    else trangThai = khiNaoOn(window.Srs.hanDuong(it, t), nay);
    return { duong: t, ten: T(window.Srs.TEN_DUONG[t]), diem: d.phan[t],
             trangThai: trangThai, co: co, han: co && han.indexOf(t) >= 0 };
  });
}

/** Bảng chi tiết dạng chữ, cho thuộc tính `title`. */
function chuBangDiem(it, now) {
  const d = window.Srs.diemTu(it);
  const dong = dongDiem(it, now).map((r) =>
    "· " + r.ten + ": " + (r.co ? r.diem + "/100 — " : "") + r.trangThai);
  const dau = T2("{d}/100 · {b}", { d: d.tong, b: T(d.ten) });
  const cuoi = d.chuaDo.length
    ? "\n" + T2("Chưa đo được: {ds}", { ds: d.chuaDo.map((x) => T(x)).join(", ") })
    : "";
  return dau + "\n" + dong.join("\n") + cuoi + "\n" + T("Bấm để ôn các bài còn lại.");
}

/**
 * Chip điểm: vừa là con số, vừa là thanh tiến độ, vừa là nút.
 *
 * Nền chip là một gradient dừng ở đúng số điểm — không thêm phần tử nào, không
 * đổi bố cục, mà liếc một cái đã thấy được tiến độ trước khi kịp đọc con số.
 */
function chipDiem(it, now) {
  const d = window.Srs.diemTu(it);
  const den = isDue(it, now);
  const b = el("button", "tag srs diem" + (den ? " due" : ""));
  b.type = "button";
  b.style.setProperty("--diem", d.tong + "%");
  b.appendChild(ic(den ? "alarm" : "target", { size: 12 }));
  b.appendChild(el("span", null, chuDiem(it)));
  b.title = chuBangDiem(it, now);
  b.setAttribute("aria-label", T2("Điểm {d} trên 100, mức {b}. Bấm để ôn các bài còn lại.",
                                  { d: d.tong, b: T(d.ten) }));
  b.addEventListener("click", (e) => { e.stopPropagation(); moBangDiem(it); });
  return b;
}

/**
 * Lời báo sau một lượt chấm: "Nhớ → 72/100 (+5) · Nghe câu → nghĩa: còn 14 ngày".
 *
 * Đây là chỗ DUY NHẤT người học thấy con số đang NHÍCH LÊN — chip trên thẻ chỉ
 * cho thấy nó đứng ở đâu. Nên phần chênh lệch phải có: một con số đứng một mình
 * không nói được là lượt vừa rồi có ăn thua gì không.
 *
 * Nói luôn hạn của ĐÚNG đường vừa chấm chứ không phải hạn gộp, vì từ nay mỗi
 * đường một lịch riêng — báo hạn gộp thì người ta tưởng cả từ đã hẹn xa như thế.
 */
function chuBaoCham(nho, truoc, mucSau, duong) {
  const dau = nho ? T("Nhớ") : T("Quên");
  if (!mucSau) return dau;
  const d = window.Srs.diemTu(mucSau);
  const chenh = d.tong - (typeof truoc === "number" ? truoc : d.tong);
  const dc = chenh > 0 ? " (+" + chenh + ")" : (chenh < 0 ? " (" + chenh + ")" : "");
  const x = (mucSau.duong || {})[duong];
  return dau + " → " + d.tong + "/100" + dc + " · " +
         T(window.Srs.TEN_DUONG[duong] || duong) + ": " + khiNaoOn(x && x.due, Date.now());
}

/** Từ đang mở bảng điểm — giữ lại để nút "Ôn bài còn lại" biết ôn từ nào. */
let diemDangXem = null;

/**
 * Những đường nên đem ra ôn khi bấm "Ôn bài còn lại".
 *
 * Chỉ nhận đường CHƯA THỬ và đường ĐẾN HẠN. Hai lý do:
 *
 *   - Đó là chỗ có nhiều dư địa nhất. Một đường chưa thử đáng 0 điểm; làm đúng
 *     một lượt là nó lên ngay ~12 điểm của đường ấy, và tổng nhích lên thấy rõ.
 *
 *   - Cho ôn cả đường CHƯA đến hạn thì con số cày được bằng cách bấm liên tục,
 *     và nó thôi không còn là một phép đo trí nhớ nữa. Đường chưa tới hạn vẫn
 *     hiện trong bảng, chỉ là không đem ra hỏi.
 *
 * Đường chưa mở (Srs.duongMo) cũng không nhận: hỏi từ đồng nghĩa của một từ vừa
 * nhìn thấy đúng một lần là làm khó chứ không phải dạy.
 */
function duongOnDuoc(it, now) {
  /*
   * ĐÓNG BĂNG PHẢI CHẶN Ở ĐÂY NỮA, không chỉ ở `denHan`.
   *
   * Hàm này cố tình cho qua cả đường CHƯA HỌC BAO GIỜ (`ngayCua === 0`), vì một
   * đường vừa mở thì chưa có `due` để mà tới hạn. Nghĩa là `denHan` rỗng VẪN
   * KHÔNG đủ để nó trả về rỗng, và nút "Ôn bài còn lại" trong bảng điểm vẫn
   * mọc lên trên một từ đã đóng băng.
   */
  if (it && it.dongBang) return [];
  const nay = now || Date.now();
  // Vừa chấm một đường của từ này: các đường còn lại ngủ 12 tiếng (Srs.GIAN_DUONG),
  // và nút "Ôn bài còn lại" không được là lối tắt vòng qua luật ấy.
  if (window.Srs.DUONG.some((t) => window.Srs.choDen(it, t, nay))) return [];
  const mo = window.Srs.duongMo(it);
  const han = window.Srs.denHan(it, nay);
  return window.Srs.duongCo(it).filter((t) =>
    !window.Srs.biChan(it, t, nay) && mo.indexOf(t) >= 0 && (han.indexOf(t) >= 0 || window.Srs.ngayCua((it.duong || {})[t]) === 0));
}

function moBangDiem(it) {
  const now = Date.now();
  diemDangXem = it;
  const d = window.Srs.diemTu(it);
  $("dsTu").textContent = it.word;
  $("dsTong").textContent = T2("{d}/100 · {b}", { d: d.tong, b: T(d.ten) });

  const khung = $("dsBang");
  khung.textContent = "";
  for (const r of dongDiem(it, now)) {
    const dong = el("div", "diem-dong" + (r.co ? "" : " thieu") + (r.han ? " den" : ""));
    dong.appendChild(el("span", "diem-ten", r.ten));
    const thanh = el("span", "diem-thanh");
    if (r.co) thanh.style.setProperty("--diem", r.diem + "%");
    dong.appendChild(thanh);
    dong.appendChild(el("span", "diem-so", r.co ? String(r.diem) : "—"));
    dong.appendChild(el("span", "diem-khi", r.trangThai));
    khung.appendChild(dong);
  }

  // Nói thẳng chiều nào chưa đo được, để cái nhãn kia không bị đọc thành một
  // lời hứa rộng hơn những gì thật sự đã chứng minh.
  $("dsChuaDo").textContent = d.chuaDo.length
    ? T2("Chưa đo được: {ds} — nhãn ở trên chỉ nói tới phần đã đo.",
         { ds: d.chuaDo.map((x) => T(x)).join(", ") })
    : "";

  const on = duongOnDuoc(it, now);
  $("dsOn").disabled = !on.length;
  // "Chưa bài nào tới hạn" là sai sự thật với từ đóng băng — nó không chờ tới
  // hạn, nó đã được rút ra. Nói đúng thì người ta còn biết phải đi gỡ băng.
  $("dsOn").textContent = on.length
    ? T2("Ôn {n} bài còn lại", { n: on.length })
    : (it.dongBang ? T("Từ này đang đóng băng") : T("Chưa bài nào tới hạn"));
  $("diemSheet").classList.add("show");
}

function dongBangDiem() {
  $("diemSheet").classList.remove("show");
  diemDangXem = null;
}

$("dsThoat").addEventListener("click", dongBangDiem);
$("diemSheet").addEventListener("click", (e) => { if (e.target === $("diemSheet")) dongBangDiem(); });
$("dsOn").addEventListener("click", async () => {
  const it = diemDangXem;
  if (!it) return;
  const ds = duongOnDuoc(it, Date.now());
  dongBangDiem();
  if (ds.length) await hocRieng(it, ds);
});

function dueCountOn(list, dayOffset) {
  // Số mục đến hạn tính đến cuối ngày thứ dayOffset (0 = hôm nay).
  const end = new Date(); end.setHours(23, 59, 59, 999);
  const t = end.getTime() + dayOffset * DAY;
  return list.filter((it) => !it.del && (!it.srs || !it.srs.due || it.srs.due <= t)).length;
}

/* ==================================================================== */
/* Theo dõi tiến độ & huy hiệu                                          */
/* ==================================================================== */

/** Số liệu lấy từ sổ tay để xét huy hiệu. */
async function soLieuSoTay() {
  const nb = await getNBNgu();
  const a = Object.values(nb).filter((it) => !it.del);
  const decks = await getDecks();
  const now = Date.now();
  let nhoLau = 0, daSua = 0, coGhiChu = 0, thich = 0, denHan = 0, trongChuKy = 0;
  for (const it of a) {
    if (it.srs && typeof it.srs.lv === "number" && it.srs.lv >= CAP_NHO_LAU) nhoLau += 1;
    if (it.mEdit) daSua += 1;
    if (it.note && it.note.trim()) coGhiChu += 1;
    if (it.fav === 1) thich += 1;
    if (isDue(it, now)) denHan += 1;
    if (it.srs && it.srs.due) trongChuKy += 1;
  }
  const dung = new Set(a.map((it) => it.deck).filter((d) => d && decks[d] && !decks[d].del));
  return { tong: a.length, nhoLau, daSua, coGhiChu, thich, denHan, trongChuKy, soCon: dung.size };
}

const theoDoi = window.TienDo.tao({
  // Tiến độ tách theo ngôn ngữ: học tiếng Anh không làm xê dịch chuỗi ngày của
  // tiếng Nhật. Bản cũ phẳng là của tiếng Anh, Ngu.tachHoc chuyển nguyên vào.
  //
  // Ghi theo nguDaNap — ngôn ngữ mà bản đang giữ trong bộ nhớ thuộc về — chứ
  // KHÔNG theo NGU. Ghi theo NGU thì chỉ cần một lượt ghi rơi vào lúc vừa đổi
  // ngôn ngữ là tiến độ bên này chui sang ngăn bên kia.
  doc: async () => {
    nguDaNap = NGU;
    return window.Ngu.tachHoc(await Store.get("hoc"))[NGU];
  },
  ghi: async (d) => {
    const cu = window.Ngu.tachHoc(await Store.get("hoc"));
    d.study = window.AdaptiveStudy.merge(cu[nguDaNap || NGU]?.study, d.study);
    await Store.set("hoc", Object.assign({}, cu, { [nguDaNap || NGU]: d }));
  },
  soLieu: async () => {
    const basic=await soLieuSoTay(), snap=await readAdaptiveSnapshot();
    return {...basic,adaptive:{summary:window.AdaptiveStudy.summary(snap.state,snap.events),
      days:window.AdaptiveStudy.stats(snap.events).days,plans:window.AdaptiveStudy.normal(snap.state).plans}};
  },
  sauKhiGhi: () => syncSoon()
});

/** Hiện chúc mừng nếu vừa mở khoá huy hiệu. */
function mung(ids, xong) {
  if (!ids || !ids.length) { if (xong) xong(); return; }
  window.TienDo.anMung(ids, () => {
    veChuoiNgay();
    if ($("viewProgress").classList.contains("show")) veTienDo();
    if (xong) xong();
  });
}

async function veTienDo() {
  await window.TienDo.veBang($("progressBody"), theoDoi);
}

/** Chip chuỗi ngày trên thanh đầu — thứ nhìn thấy mỗi lần mở app. */
async function veChuoiNgay() {
  const view = await theoDoi.xem();
  const chip = $("streakChip");
  chip.innerHTML = window.Icon("fire", { size: 15, weight: view.homNay.dat ? "solid" : "line" });
  chip.appendChild(el("span", null,
    (view.chuoi.hienTai ? view.chuoi.hienTai + " · " : "") + (view.adaptive ? (view.adaptive.done ? "✓" : view.adaptive.goalCards ? view.adaptive.completedCards+"/"+view.adaptive.goalCards : T2("{n} phút",{n:view.adaptive.minutes})) : view.homNay.on + "/" + view.goal)));
  chip.style.display = "";
  chip.onclick = () => show("Progress");
}

/* ==================================================================== */
/* Tra từ tiếng Anh (Free Dictionary + Google Dịch)                      */
/* ==================================================================== */

let lastLookupError = "";
// Có hạn giờ và có đệm: dictionaryapi.dev chậm/treo thì chỉ IPA và định nghĩa
// mất, nghĩa tiếng Việt vẫn ra. Lỗi mạng không được nhớ — lần sau còn thử lại.
const dictDem = new Map();
const dictBay = new Map();
function fetchDictionary(word) {
  const w = String(word || "").toLowerCase().trim();
  if (!w) return Promise.resolve(null);
  if (dictDem.has(w)) return Promise.resolve(dictDem.get(w));
  if (dictBay.has(w)) return dictBay.get(w);
  const p = (async () => {
    try {
      const data = await conHan(httpGetJson(DICT_API + encodeURIComponent(w)), 3500);
      const ra = Array.isArray(data) ? data : null;
      if (dictDem.size >= 600) dictDem.delete(dictDem.keys().next().value);
      dictDem.set(w, ra);
      return ra;
    } catch (e) { return null; }   // gồm cả 404: httpGetJson ném "HTTP 404", thử lại lần sau cũng rẻ
  })().finally(() => { dictBay.delete(w); });
  dictBay.set(w, p);
  return p;
}
function ipaFrom(dd) {
  for (const d of dd) {
    if (d.phonetic && d.phonetic.trim()) return d.phonetic.trim();
    for (const p of (d.phonetics || [])) if (p.text && p.text.trim()) return p.text.trim();
  }
  return "";
}
function audioFrom(dd) {
  for (const d of dd) for (const p of (d.phonetics || [])) if (p.audio && p.audio.trim()) return p.audio.trim().replace(/^\/\//, "https://");
  return "";
}
function posFrom(dd) {
  const out = [];
  for (const d of dd) for (const m of (d.meanings || [])) {
    const defs = (m.definitions || []).slice(0, 4).map((x) => ({ def: x.definition || "", ex: x.example || "" })).filter((x) => x.def);
    const syn = (m.synonyms || []).slice(0, 6);
    /*
     * Free Dictionary trả về CẢ trái nghĩa, và bài liên kết cần nó.
     *
     * Bản extension đã sửa chỗ này khi làm bài trái nghĩa; bản Android là bản
     * chép tay của cùng hàm và lượt sửa ấy không chép sang. Hậu quả đo được:
     * mục tiếng Anh trên Android không bao giờ có `lien.trai`, nên bài TRÁI
     * NGHĨA không bao giờ mở — người học tiếng Anh mất hẳn một trong bốn đường
     * mà không có gì báo. Tiếng Nhật không dính vì nó lấy trái nghĩa từ bảng
     * hạt giống và 日本語WordNet nằm sẵn trong máy, không qua hàm này.
     */
    const ant = (m.antonyms || []).slice(0, 6);
    if (defs.length || syn.length || ant.length) out.push({ p: m.partOfSpeech || "", defs, syn, ant });
  }
  return out.slice(0, 6);
}
function firstDefOf(pos) { for (const g of pos) for (const d of g.defs) if (d.def) return d.def; return ""; }

/* ====================================================================== */
/* Furigana                                                               */
/* ====================================================================== */
/*
 * Cách đọc của từ tiếng Nhật đến từ phiên âm La-tinh Google Dịch trả cùng lượt
 * với bản dịch (dt=rm), rồi kana.js đổi ngược về hiragana. Chỗ nào còn romaji
 * hay còn trắng thì vá ở đây: một mục nằm trong sổ mà không đọc nổi thì đến buổi
 * ôn là bỏ qua.
 * Xem kana.js. Giống hệt bên extension, cố ý — hai bên dùng chung một sổ.
 */

/** Có phải văn bản tiếng Nhật không (hiragana/katakana/kanji)? */
function hasJapanese(s) { return /[぀-ヿ㐀-鿿ｦ-ﾟ]/.test(s || ""); }

const kanaDem = new Map();
let dangVaFurigana = false;   // khoá, kẻo vá xong vẽ lại rồi lại vá tiếp thành vòng lặp

/**
 * Phiên âm La-tinh của một chuỗi tiếng Nhật (dt=rm). Đi chung đường gtxData với
 * bản dịch nên lượt tra từ vừa xong đã mang sẵn phiên âm trong đệm.
 */
async function romajiCua(text) {
  return gtxRomaji(await gtxData("ja", "vi", text), 3);
}

/**
 * Cách đọc bằng kana cho một từ. null = cứ để nguyên.
 * @param {boolean} [choPhepMang] lúc tra một lượt hai chục kết quả thì không,
 *   lúc BẤM LƯU một từ thì có.
 */
async function docKana(word, reading, choPhepMang) {
  const K = window.Kana;
  const w = (word || "").trim();
  if (!w || !hasJapanese(w)) return null;
  if (K.laRomaji(reading)) {
    const k = K.tuRomajiCum(reading);
    return k ? { doc: k, suy: true } : null;     // không đổi được thì giữ romaji còn hơn mất
  }
  if (reading && String(reading).trim()) return null;
  const san = K.docSan(w);
  if (san) return { doc: san, suy: false };
  if (!K.canDoc(w, reading) || !choPhepMang) return null;
  if (kanaDem.has(w)) { const c = kanaDem.get(w); return c ? { doc: c, suy: true } : null; }
  if (gtxChet()) return null;      // mọi cổng Google vừa trượt: hỏi nữa chỉ làm nút Lưu đứng chờ
  let k = "";
  try { k = K.tuRomajiCum(await romajiCua(w)); } catch (e) { k = ""; }
  kanaDem.set(w, k);
  return k ? { doc: k, suy: true } : null;
}

const rubyDem = new Map();

/**
 * Furigana cho CẢ CÂU: đặt trên từng khúc chữ Hán, không phải một dòng kana
 * chạy dài ở dưới — dòng đó đọc còn mệt hơn đọc chữ Hán.
 *
 * Xin được từ Google chỉ là kana của cả câu, nên phần còn lại là canh: chỗ kana
 * đã có sẵn trong câu chính là các cọc mốc. Canh không khớp thì trả về rỗng —
 * furigana đặt sai chỗ còn tệ hơn không có. Xem kana.js.
 */
async function rubyCua(text) {
  const w = (text || "").trim();
  if (!w || !hasJapanese(w)) return [];
  if (rubyDem.has(w)) return rubyDem.get(w);
  let ra = [];
  try {
    const kana = window.Kana.tuRomajiCum(await romajiCua(w));
    ra = kana ? window.Kana.gonRuby(window.Kana.ghepFurigana(w, kana)) : [];
  } catch (e) { ra = []; }
  if (rubyDem.size > 400) rubyDem.clear();
  rubyDem.set(w, ra);
  return ra;
}

/**
 * Ghép furigana cho một mục ĐÃ nằm trong sổ, rồi vá tại chỗ.
 *
 * Chạy SAU khi đã ghi và KHÔNG chờ: bấm Lưu thì phải lưu xong ngay. Bắt cả lượt
 * lưu đứng chờ một lượt hỏi mạng chỉ để làm đẹp cách đọc là đổi một thứ chắc
 * chắn lấy một thứ hên xui — mạng chậm thì nút treo, mạng hỏng thì mất luôn cảm
 * giác "đã lưu". Mốc `ts` của mục cũng không bị đụng tới — đây là máy tự vá,
 * không phải bạn vừa sửa, nên nó không được kéo cả sổ lên cloud.
 */
async function rubyVaSau(key, word) {
  try {
    const rb = await rubyCua(word);
    if (!rb.length) return;
    await capNhat((nb) => {
      const it = nb[key];
      if (!it || it.del || window.Kana.rubyKhop(it.word, it.ruby)) return;
      it.ruby = rb;
      it.docSuy = 1;
    });
  } catch (e) { /* không ghép được thì thôi, mục vẫn dùng bình thường */ }
}

/** Vá cách đọc cho cả danh sách kết quả tra. Chỉ vài mục đầu mới được gọi mạng. */
async function themDoc(entries, soDuocGoiMang) {
  const ds = entries || [];
  for (let i = 0; i < ds.length; i++) {
    const r = await docKana(ds[i].word, ds[i].reading, i < (soDuocGoiMang || 0)).catch(()=>null);
    if (r) { ds[i].reading = r.doc; if (r.suy) ds[i].docSuy = 1; else delete ds[i].docSuy; }
  }
  return ds;
}

/**
 * Vá furigana cho những mục ĐÃ nằm sẵn trong sổ. Chạy mỗi lần mở sổ tay: phần
 * đổi romaji sang kana làm hết vì không tốn gì, phần phải hỏi mạng thì mỗi lượt
 * chỉ vài chục mục — mở thêm vài lần là hết. KHÔNG đụng `ts`: cách đọc suy ra
 * là như nhau trên mọi máy, để yên mốc thời gian thì cloud khỏi nhận một lượt
 * tải lên "cả sổ vừa đổi".
 */
async function vaFurigana(toiDa) {
  let conMang = Math.max(0, toiDa == null ? 25 : toiDa);
  const nb = await getNB();
  const doi = {}, doiRuby = {};
  for (const k of Object.keys(nb)) {
    const it = nb[k];
    if (!it || it.del) continue;
    // Thẻ chữ Hán cũng là mục tiếng Nhật. Bỏ sót nhóm này là cả một loại thẻ
    // nằm trong sổ mà không bao giờ có cách đọc — đúng thứ cần furigana nhất.
    if (it.dict !== "javi" && it.dict !== "vija" && it.dict !== "kanji") continue;
    // CHÚ Ý: không bỏ qua mục đã có kana ở đây. Cách đọc thì đã xong, nhưng
    // furigana của nó vẫn có thể lệch (ruby cũ suy từ romaji Google) — phải để
    // lọt xuống dưới mà soát lại. Việc soát là ghép chuỗi thuần, không tốn mạng.

    // Cả câu (và cụm dài quá mức để có MỘT dòng kana) đi đường khác: furigana
    // đặt trên từng khúc chữ Hán. Trước đây nhánh này bị bỏ qua thẳng, nên câu
    // lưu trong sổ tay của bản Android không bao giờ có furigana.
    const coHan = window.Kana.catKhuc(it.word).some((x) => x.han);
    if (it.kind === "sent" || (coHan && !window.Kana.canDoc(it.word, ""))) {
      if (!coHan) continue;                        // toàn kana: chẳng có gì để đặt furigana lên
      // "Đã ghép rồi" chưa đủ: bảng cũ bám theo từng khúc chữ Hán, sửa lại chữ
      // của mục là nó hết khớp và ruby lặng lẽ biến mất. Hỏi xem còn khớp không
      // thì mục ấy được ghép lại, thay vì mất furigana vĩnh viễn.
      if (window.Kana.rubyKhop(it.word, it.ruby)) continue;
      if (conMang <= 0) continue;                  // để dành cho lượt mở sau
      const rb = await rubyCua(it.word);
      conMang--;                                   // trừ cả lượt hỏi hụt
      if (rb.length) doiRuby[k] = { rb: rb, suy: true };   // ruby cả câu suy từ Google
      continue;
    }

    // Cách đọc: có phải đi hỏi mạng không — chỉ khi trắng cách đọc và có chữ
    // Hán. Hết lượt mạng thì để lần mở sau, NHƯNG vẫn soát ruby ở dưới.
    const phaiHoi = !it.reading && window.Kana.canDoc(it.word, "");
    if (!(phaiHoi && conMang <= 0)) {
      const r = await docKana(it.word, it.reading, phaiHoi);
      if (phaiHoi) conMang--;
      if (r && r.doc && r.doc !== it.reading) doi[k] = r;
    }

    // Furigana của TỪ ĐƠN suy TỪ CHÍNH cách đọc của mục — không hỏi Google lần
    // nữa. Đây là chỗ chữa lỗi "furigana lệch với phiên âm": trước đây ruby đi
    // qua romaji của Google, một nguồn TÁCH khỏi cách đọc từ điển đã cho, nên
    // có ngày lệch — 発売 phiên âm はつばい mà furigana lại ra わっぱい. Một
    // nguồn thì không tự lệch với mình. Ghép lại rẻ (chuỗi thuần), chỉ ghi khi
    // khác thật để cloud khỏi tưởng cả sổ vừa đổi; ghép hụt thì GIỮ ruby cũ.
    const docChot = (doi[k] && doi[k].doc) || it.reading || "";
    if (docChot && !window.Kana.laRomaji(docChot) && window.Kana.canDoc(it.word, "")) {
      // MỘT cách đọc thôi: từ điển hay trả "せい/しょう/なま" trong một chuỗi, mà
      // nhét cả cụm lên đỉnh chữ thì furigana dài gấp mấy lần chữ nó chú.
      // canDoc() ở trên đã chốt đây là TỪ ĐƠN (≤12 chữ) nên cắt được an toàn.
      const docMot = window.Kana.motCachDoc(docChot);
      const rb2 = window.Kana.gonRuby(window.Kana.ghepFurigana(it.word, docMot));
      if (rb2.length && rb2.join("\u241f") !== ((it.ruby || []).join("\u241f"))) {
        const suy = !!(doi[k] && doi[k].suy) || !!it.docSuy;
        doiRuby[k] = { rb: rb2, suy: suy };
      }
    }
  }
  const keys = Object.keys(doi), keysRb = Object.keys(doiRuby);
  if (!keys.length && !keysRb.length) return 0;
  await capNhat((moi) => {
    for (const k of keys) {
      const it = moi[k];
      if (!it || it.del) continue;
      it.reading = doi[k].doc;
      if (doi[k].suy) it.docSuy = 1;
    }
    for (const k of keysRb) {
      const it = moi[k];
      if (!it || it.del) continue;
      it.ruby = doiRuby[k].rb;
      if (doiRuby[k].suy) it.docSuy = 1;   // ruby chuẩn từ từ điển thì không gạch "suy ra"
    }
  });
  return keys.length + keysRb.length;
}

/**
 * Tra một từ TIẾNG NHẬT → Việt hoàn toàn bằng Google Dịch (giống extension):
 * MỘT lượt cho bản dịch, nghĩa theo loại từ (dt=bd) và phiên âm La-tinh (dt=rm),
 * rồi kana.js dựng lại cách đọc hiragana — cách đọc SUY RA nên đánh `docSuy`.
 * Google Dịch không phải từ điển nên chỉ có MỘT mục, mang đúng chữ đã hỏi.
 */
async function lookupJa(word) {
  let g = null;
  try { g = await dichTu(word, "ja", "vi"); } catch (e) { g = null; }
  if (!g) { lastLookupError = T("Chưa tra được (kiểm tra mạng)."); return []; }
  const means = meansFromSenses(g.main, g.senses).filter((m) => m.trim() !== word);
  if (!means.length) { lastLookupError = T("Không tìm thấy từ này"); return []; }
  const K = window.Kana;
  let reading = K.docSan(word), suy = false;
  if (!reading && g.data && K.canDoc(word, "")) {
    const k = K.tuRomajiCum(gtxRomaji(g.data, 3));
    if (k) { reading = k; suy = true; kanaDem.set(word, k); }
  }
  const entry = { word, reading: reading || "", means, dict: "javi" };
  if (suy) entry.docSuy = 1;
  return [entry];
}

/** Việt → Nhật: cách đọc lấy luôn từ phiên âm của chính lượt dịch ([2] của dt=rm). */
async function lookupViJa(word) {
  let g = null;
  try { g = await dichTu(word, "vi", "ja"); } catch (e) { g = null; }
  const ja = g ? g.main : "";
  if (!ja) { lastLookupError = T("Chưa dịch được sang tiếng Nhật (kiểm tra mạng)."); return []; }
  const K = window.Kana;
  const entry = { word: ja, reading: K.docSan(ja), means: [word], dict: "vija" };
  if (!entry.reading && g.data && K.canDoc(ja, "")) {
    const k = K.tuRomajiCum(gtxRomaji(g.data, 2));
    if (k) { entry.reading = k; entry.docSuy = 1; kanaDem.set(ja, k); }
  }
  // Mấy cách nói khác cho cùng một ý — chọn được sắc thái thì câu mới tự nhiên.
  const thay = [];
  for (const sn of (g.senses || [])) for (const t of (sn.terms || [])) {
    const x = String(t || "").trim();
    if (x && x !== ja && thay.indexOf(x) < 0) thay.push(x);
  }
  const khac = thay.slice(0, 5).map((x) => ({ word: x, reading: "", means: [word], dict: "vija" }));
  return themDoc([entry].concat(khac), 3);
}

/*
 * Gói thuật ngữ chuyên ngành (Điện): nạp lười một lần, tra trước Google. Xem
 * thuat-ngu.js về cách cân bằng với Google (từ chung / đoạn dài).
 */
let goiNapP = null;
function napGoi() {
  if (!goiNapP) {
    goiNapP = Promise.all([
      ["ja", "goi/dien-ja-vi.json"], ["en", "goi/dien-en-vi.json"],
      ["ja", "goi/it-ja-vi.json"], ["en", "goi/it-en-vi.json"],
      ["ja", "goi/y-ja-vi.json"], ["en", "goi/y-en-vi.json"]
    ].map(async (g) => {
      try {
        const r = await fetch(g[1]);
        window.ThuatNgu.nap(g[0], await r.json());
      } catch (e) { /* thiếu gói thì tra như cũ */ }
    }));
  }
  return goiNapP;
}

async function lookup(word, dict) {
  const w = (word || "").trim();
  const entries = await lookupGoc(w, dict);
  const ngu = (dict === "javi") ? "ja" : (dict === "envi" || dict === "auto") ? "en" : "";
  if (!ngu || !w) return entries;
  if (ngu === "en" && (!/[A-Za-z]/.test(w) || (entries[0] && entries[0].dict === "vien"))) return entries;
  try {
    await napGoi();
    const kq = window.ThuatNgu.tron(entries, w, ngu);
    if (kq !== entries && kq.length) lastLookupError = "";   // gói có đáp án thì thôi báo lỗi mạng
    return kq;
  } catch (e) { return entries; }
}

async function lookupGoc(word, dict) {
  const w = (word || "").trim();
  lastLookupError = "";
  if (!w) return [];
  // Tiếng Nhật đi đường Google Dịch; phần dưới là đường tiếng Anh.
  if (dict === "zhvi" || dict === "vizh") return window.Ngu.traTrung(w, dict, dichTu, gtxRomaji);
  if (dict === "javi") return lookupJa(w);
  if (dict === "vija") return lookupViJa(w);
  // Tự động nhận diện
  if (dict === "auto") {
    if (looksVietnamese(w)) dict = "vien";
    else {
      const en = await lookupGoc(w, "envi");
      if (en.length) return en;
      let src = "";
      try { const d = await gtxTranslateDetect(w, "en"); src = d.src; } catch (e) {}
      dict = (src && !src.startsWith("en")) ? "vien" : "envi";
      if (dict === "envi") return en;   // vẫn không ra -> trả rỗng
    }
  }
  try {
    if (dict === "vien") {
      // Việt -> Anh: lấy từ tiếng Anh (nhiều lựa chọn) rồi làm giàu IPA/định nghĩa.
      let gv = null;
      try { gv = await dichTu(w, "vi", "en"); } catch (e) { gv = null; }
      const en = gv ? gv.main : "";
      if (!en) { lastLookupError = T("Chưa dịch được sang tiếng Anh (kiểm tra mạng)."); return []; }
      const dd = await fetchDictionary(en);
      const synonyms = (gv.senses || []).map((s) => ({ p: s.pos, defs: [], syn: s.terms }));   // các từ Anh khác
      const entry = {
        word: en, reading: dd ? ipaFrom(dd) : "", audio: dd ? audioFrom(dd) : "",
        means: [w], pos: (dd ? posFrom(dd) : []).concat(synonyms.filter((s) => s.syn.length)).slice(0, 8), dict: "vien"
      };
      return [entry];
    }
    // Anh -> Việt: nghĩa tiếng Việt NHIỀU TẦNG (dt=bd) + IPA/định nghĩa Anh ở tab Chi tiết.
    const [dd, gv] = await Promise.all([
      fetchDictionary(w),
      dichTu(w, "en", "vi").catch(() => null)
    ]);
    const pos = dd ? posFrom(dd) : [];
    const means = gv ? meansFromSenses(gv.main, gv.senses) : [];
    if (!means.length && !dd) { lastLookupError = T("Không tìm thấy từ này"); return []; }
    if (!means.length) {
      const fd = firstDefOf(pos);
      if (fd) means.push("(EN) " + fd);   // dự phòng có nhãn khi chưa lấy được nghĩa Việt
      lastLookupError = T("Chưa lấy được nghĩa tiếng Việt (kiểm tra mạng).");
    }
    const entry = { word: w, reading: dd ? ipaFrom(dd) : "", audio: dd ? audioFrom(dd) : "", means, pos, dict: "envi" };
    return [entry];
  } catch (e) { lastLookupError = (e && e.message) || String(e); return []; }
}

/* ==================================================================== */
/* Đồng bộ Drive (Apps Script — cùng payload với extension)              */
/* ==================================================================== */


async function layCfg() {
  const c = await Store.get("syncChung");
  const old = (await Store.get("syncCfg")) || {};
  return window.Ngu.cauHinh(c?.url || c?.unified ? c : null, old.url ? {en:old} : old);
}
function showPending(state){
  $("syncQueue").textContent=state?.pending ? T("Đã lưu trên máy · Chờ đồng bộ") : "";
}
const outbox=window.OfflineSync.create({
  read:()=>Store.get("syncQueue"),
  write:async s=>{await Store.set("syncQueue",s);showPending(s);},
  wake:()=>{},sync:doSync,configured:async()=>!!(await layCfg()).url,
  online:()=>navigator.onLine!==false
});
const syncNow=outbox.run;
function resumeSync(){
  outbox.resume(true).then(n=>{
    if(n!==undefined){ drawNotebook(); veChuoiNgay(); refreshNotifications(); Mobile.refresh(); }
  }).catch(()=>{});
}
window.addEventListener("online",resumeSync);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)resumeSync();});
async function doSync(rawNgu, nhap) {
  const ngu = window.Ngu.hopLe(rawNgu || NGU);
  const cfg = await layCfg();
  if (!cfg.url) throw new Error("Chưa cấu hình Apps Script chung.");
  let baseRevision;
  const data = await window.Ngu.goiChung(cfg, async o=>{
    const snapshot=await httpPostJson(o.url, {token:o.token, action:"load"}, "text/plain;charset=utf-8");
    if(o.url===cfg.url)baseRevision=snapshot?.revision;
    return snapshot;
  }, nhap);
  let remoteNb, remoteDecks, remoteHoc, remoteNoi, remoteDo, remoteSua;
  if (data && typeof data === "object" && data.notebook !== undefined) {
    remoteNb = data.notebook || {}; remoteDecks = data.decks || {}; remoteHoc = data.hoc || null;
    remoteNoi = data.luyenNoi || {}; remoteDo = data.soDoSrs || {};
    remoteSua = data.phuDeSua || {};
  } else {
    remoteNb = data || {}; remoteDecks = {}; remoteHoc = null;
    remoteNoi = {}; remoteDo = {}; remoteSua = {};
  }
  if (cfg.old?.length && !(await Store.get("beforeUnified449"))) {
    const backup = {notebook:await getNB(), decks:await getDecks()};
    for (const key of ["hoc","luyenNoi","soDoSrs","phuDeSua","nguPhapSrs","jlpt"])
      backup[key] = await Store.get(key);
    await Store.set("beforeUnified449",{ts:Date.now(), data:backup});
  }
  const mergedNb = mergeByTs(await getNB(),remoteNb);
  // Ảnh đính kèm KHÔNG đi lên Drive: byte nằm trong IndexedDB của từng máy, nên
  // bản mô tả gửi lên chỉ là con trỏ trỏ vào ổ đĩa máy này — sang máy khác nó
  // là con trỏ chết, hiện ra một ô ảnh trắng không ai giải thích được.
  const guiDi = boAnh(mergedNb);
  const mergedDecks = mergeByTs(await getDecks(),remoteDecks);
  const mergedHoc = window.Ngu.hopHoc(window.Ngu.tachHoc(await Store.get("hoc")),remoteHoc);

  /*
   * `luyenNoi` và `soDoSrs` PHẢI đi kèm, dù bản Android không tự ghi soDoSrs.
   *
   * Apps Script lưu NGUYÊN cả gói `data` rồi trả lại y như thế. Nên chỉ cần một
   * lượt đồng bộ từ máy này gửi gói thiếu hai khoá ấy là chúng bị xoá sạch khỏi
   * kho chung — kéo theo các đoạn Luyện nói người dùng tự gõ trên máy tính.
   * Gửi thiếu một khoá ở đây tai hại hơn hẳn việc không đọc nó.
   *
   * Hai phép gộp khác nhau: luyenNoi theo `ts` như sổ tay; soDoSrs là bảng đếm
   * cộng dồn nên mỗi máy một nhánh, xem Srs.tronSoDo.
   */
  const mergedNoi = window.Muc.tron((await Store.get("luyenNoi")) || {}, remoteNoi);
  const mergedDo = window.Srs.tronSoDo((await Store.get("soDoSrs")) || {}, remoteDo);
  /*
   * `phuDeSua` — bản Android KHÔNG có bảng lời thoại YouTube nên chẳng bao giờ
   * ghi khoá này. Nhưng vẫn phải CHUYỂN TIẾP nó: Apps Script lưu nguyên cả gói,
   * nên gửi gói thiếu khoá là xoá sạch những dòng người dùng đã sửa trên máy
   * tính. Gộp với kho rỗng của máy này thì bản trên cloud đi qua nguyên vẹn.
   */
  const mergedSua = window.Muc.tron((await Store.get("phuDeSua")) || {}, remoteSua);
  const mergedGrammar = window.Muc.tron((await Store.get("nguPhapSrs")) || {}, data.nguPhapSrs || {});
  const syncJlpt = true;
  const mergedJlpt = syncJlpt ? window.JlptTienDo.tron(await Store.get("jlpt"), data.jlpt) : null;
  const jlptGui = syncJlpt ? window.JlptTienDo.gui(mergedJlpt) : data.jlpt;

  const save = await httpPostJson(cfg.url, {
    token: cfg.token || "", action: "save", baseRevision,
    data: { ...data, notebook: guiDi, decks: mergedDecks, hoc: mergedHoc,
            luyenNoi: mergedNoi, soDoSrs: mergedDo, phuDeSua: mergedSua, nguPhapSrs: mergedGrammar,
            ...(jlptGui !== undefined ? { jlpt: jlptGui } : {}) }
  }, "text/plain;charset=utf-8");
  if(save?.conflict)throw Object.assign(Error(save.error),{conflict:true});
  if (save?.ok!==true) throw new Error((save && save.error) || T("Lỗi khi lưu"));
  if (syncJlpt && jlptGui?.n2Goal) await Store.set("n2GoalReceipt", save.n2Receipt || null);

  // Đọc lại NGAY TRƯỚC KHI GHI để không xoá mất thay đổi vừa làm trong lúc chờ
  // mạng — và làm trọn vẹn trong MỘT lượt của hàng đợi, nếu không thì một lượt
  // chấm bài rơi đúng khe giữa lúc đọc và lúc ghi sẽ bị bản cũ đè mất.
  let finalNb;
  await capNhat((nb) => {
    // mergeByTs là phép HỢP: phần của ngôn ngữ kia trong nb đi qua nguyên vẹn.
    // traAnh: bản trên Drive không mang `anh`, để nguyên thì mỗi lượt đồng bộ
    // lại gỡ sạch ảnh của chính máy này.
    finalNb = traAnh(mergeByTs(nb, mergeByTs(remoteNb, mergedNb)), nb);
    for (const k in nb) delete nb[k];
    Object.assign(nb, finalNb);
  });
  const finalDecks = mergeByTs(await getDecks(), mergedDecks);
  const freshHoc = window.Ngu.tachHoc(await Store.get("hoc"));
  const finalHoc = window.Ngu.hopHoc(freshHoc,mergedHoc);
  // Đọc lại rồi mới gộp, y như sổ tay: có thể vừa thêm một đoạn nói lúc chờ mạng.
  const finalNoi = window.Muc.tron((await Store.get("luyenNoi")) || {}, mergedNoi);
  const finalDo = window.Srs.tronSoDo((await Store.get("soDoSrs")) || {}, mergedDo);
  const finalSua = window.Muc.tron((await Store.get("phuDeSua")) || {}, mergedSua);
  await Store.set("luyenNoi", finalNoi); await Store.set("soDoSrs", finalDo);
  await Store.set("phuDeSua", finalSua);
  const finalGrammar = await xepHang(async () => {
    const g = window.Muc.tron((await Store.get("nguPhapSrs")) || {}, mergedGrammar);
    await Store.set("nguPhapSrs", g); return g;
  });
  const finalJlpt = syncJlpt ? await xepHang(async () => {
    const j = window.JlptTienDo.tron(await Store.get("jlpt"), mergedJlpt);
    await Store.set("jlpt", j); return j;
  }) : null;
  await setDecks(finalDecks); await Store.set("hoc", finalHoc);
  theoDoi.dat(finalHoc[NGU]);
  // So bản ĐÃ BỎ ẢNH với gói vừa gửi: so bản còn ảnh thì lần nào cũng khác nhau
  // và lượt đồng bộ này tự hẹn lượt sau, mãi mãi.
  if (JSON.stringify(boAnh(finalNb)) !== JSON.stringify(guiDi) ||
      JSON.stringify(finalHoc) !== JSON.stringify(mergedHoc) ||
      JSON.stringify(finalGrammar) !== JSON.stringify(mergedGrammar) ||
      (syncJlpt && JSON.stringify(window.JlptTienDo.gui(finalJlpt)) !== JSON.stringify(jlptGui))) syncSoon(ngu);
  if (syncJlpt && jlptSan && manHienTai === "Jlpt") {
    await jlptSan; await window.JlptUI.lamMoi(true);
  }

  await locHangDoiLich();
  let n = 0; for (const k in window.Ngu.locSo(finalNb, ngu)) if (!finalNb[k].del) n++;
  return n;
}

// One shared outbox for all languages.
function syncSoon() { outbox.mark().catch(console.error); }

/* ==================================================================== */
/* Thông báo nhắc học                                                   */
/* ==================================================================== */

let refreshingNotifications = Promise.resolve();
function refreshNotifications(allowPrompt=false) {
  refreshingNotifications = refreshingNotifications.catch(()=>{}).then(()=>scheduleAdaptiveNotifications(allowPrompt)).catch(()=>false);
  return refreshingNotifications;
}
async function scheduleAdaptiveNotifications(allowPrompt=false) {
  const LN=Plugins.LocalNotifications;if(!LN)return false;
  const cfg=(await Store.get("notifCfg"))||{};
  const oldIds=(await Store.get("notifScheduledIds"))||[];
  const cancelIds=[...new Set([1,2,3,4,5,6,7,...oldIds])];
  await LN.cancel({notifications:cancelIds.map(id=>({id}))});
  if(cfg.on===false)return false;
  let permission=await LN.checkPermissions();
  if(permission.display!=="granted"){
    if(cfg.asked||!allowPrompt)return false;
    await Store.set("notifCfg",{...cfg,on:true,asked:true,since:cfg.since||Date.now()});
    permission=await LN.requestPermissions();
    if(permission.display!=="granted")return false;
  }
  const now=Date.now(),since=cfg.since||now;
  if(!cfg.since)await Store.set("notifCfg",{...cfg,on:true,since});
  const nb=await getNBNgu();
  const items=Object.entries(nb).map(([key,v])=>({key,...v}));
  const events=window.AdaptiveStudy.allEvents(items);
  const state=window.Ngu.tachHoc(await Store.get("hoc"))[NGU]?.study;
  const last=events.filter(x=>x.at<=now).at(-1)?.at||since;
  const slots=(await Store.get("notifSlots"))||{},notis=[];
  const bodies=[
    "Có vài từ đang chờ bạn. Làm một chặng ngắn nhé?",
    "Gấu quay lại rồi đây 👀 Hai phút ôn bài nào!",
    "Hôm nay mình chưa học xong cùng nhau. Thử một chặng ngắn nhé?"
  ];
  for(let day=0;day<7;day++){
    const date=new Date(now);date.setDate(date.getDate()+day);
    if(day)date.setHours(0,0,0,0);
    const at=+date,key=window.AdaptiveStudy.dateKey(at);
    if(at-last>7*86400000)continue;
    const done=window.AdaptiveStudy.summary(state,events,at).done;
    if(done)continue;
    const due=items.some(it=>window.Srs.denHan(it,at).length) ||
      (NGU==="ja"&&window.StudyGrammar.queue(items,at).length>0);
    if(!due)continue;
    if(!slots[key])slots[key]=window.AdaptiveStudy.reminderTimes(events,state,at);
    const chosen=at-last>3*86400000?slots[key].slice(0,1):slots[key];
    for(const slot of chosen){
      if(slot.at<=now)continue;
      const id=700000+Math.floor(slot.at/86400000)*3+slot.kind;
      notis.push({id,title:T("Gấu rủ bạn học 🐻"),body:T(bodies[slot.kind]),schedule:{at:new Date(slot.at)},extra:{study:true,day:key}});
    }
  }
  // Keep today's original slots: repeated refreshes cannot create extra reminders.
  const cutoff=window.AdaptiveStudy.dateKey(now-86400000);
  await Store.set("notifSlots",Object.fromEntries(Object.entries(slots).filter(([day])=>day>=cutoff)));
  await Store.set("notifScheduledIds",notis.map(x=>x.id));
  if(notis.length)await LN.schedule({notifications:notis});
  return true;
}

/* ==================================================================== */
/* Chuyển màn + thao tác vuốt chạm                                      */
/* ==================================================================== */

/* ==================================================================== */
/* Luyện nói                                                            */
/* ==================================================================== */
/*
 * Nghe rồi đọc theo từng câu là một chuyện; nói cả một đoạn của CHÍNH MÌNH lại
 * là chuyện khác — đó mới là lúc phải tự sắp ý, tự chọn chữ, và vấp ở đúng
 * những chỗ mình yếu. Trang này nhận một đoạn bất kỳ, dịch sang thứ tiếng kia,
 * rồi đặt hai bản cạnh nhau: mỗi bên một nút loa để nghe giọng máy, một cụm thu
 * để đọc lại, nghe hai giọng nối tiếp là ra ngay chỗ ngữ điệu lệch.
 *
 * Bản thu ở đây GIỮ LÂU DÀI, khác hẳn bản đọc theo ở sổ tay (một ngày là xoá).
 * Người ta lấy nó làm mốc để vài tuần sau nghe lại xem mình khá hơn chưa, nên
 * máy tự dọn là hỏng cả ý nghĩa. Chỉ chính họ xoá.
 */

/** Tên đọc được của từng thứ tiếng. Một chỗ, để nhãn ở mọi nơi giống nhau. */
const TEN_NGU = { vi: "Tiếng Việt", ja: "Tiếng Nhật", en: "Tiếng Anh", zh: "Tiếng Trung" };

async function docDoanNoi() { return (await Store.get("luyenNoi")) || {}; }
async function ghiDoanNoi(d) { await Store.set("luyenNoi", d); }

/** Mã bản thu của một mặt trong đoạn. Hai mặt thu riêng, nghe lại riêng. */
const maThuNoi = (id, mat) => "noi:" + id + ":" + mat;

function veHuongNoi() {
  const sel = $("spDir");
  if (!sel) return;
  const cu = sel.value;
  sel.innerHTML = "";
  Ngu.directions(NGU,Learner.mother()).forEach(([v, nhan]) => {
    const o = document.createElement("option");
    o.value = v; o.textContent = T(nhan);
    sel.appendChild(o);
  });
  if ([...sel.options].some((o) => o.value === cu)) sel.value = cu;
}

/**
 * Ô soạn thảo tại chỗ: đổi một khối chữ thành ô gõ, có Lưu và Huỷ.
 * Dùng chung cho cả tiêu đề lẫn hai mặt, nên ba chỗ ấy hành xử giống hệt nhau.
 */
function suaTaiCho(oCu, giaTri, motDong, luu) {
  const hop = el("div", "spedit");
  const o = document.createElement(motDong ? "input" : "textarea");
  if (motDong) o.type = "text"; else o.rows = Math.min(8, Math.max(3, Math.ceil(giaTri.length / 40)));
  o.className = "spedta";
  o.value = giaTri;
  hop.appendChild(o);

  const hang = el("div", "rowx");
  hang.style.cssText = "gap:6px;margin-top:6px";
  const bLuu = el("button", "btn sm primary");
  bLuu.type = "button"; bLuu.textContent = T("Lưu");
  const bHuy = el("button", "btn sm ghost");
  bHuy.type = "button"; bHuy.textContent = T("Huỷ");
  hang.appendChild(bLuu); hang.appendChild(bHuy);
  hop.appendChild(hang);

  const thoi = () => { hop.replaceWith(oCu); };
  bHuy.addEventListener("click", thoi);
  bLuu.addEventListener("click", async () => {
    const moi = o.value.trim();
    if (!moi || moi === giaTri) { thoi(); return; }
    bLuu.disabled = true; bLuu.textContent = T("Đang lưu…");
    await luu(moi);
  });
  o.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); thoi(); }
    if (e.key === "Enter" && (motDong || e.ctrlKey || e.metaKey)) { e.preventDefault(); bLuu.click(); }
  });

  oCu.replaceWith(hop);
  o.focus();
  try { o.setSelectionRange(o.value.length, o.value.length); } catch (e) { /* input kiểu khác */ }
}

/**
 * Sửa một mặt của đoạn, rồi DỊCH LẠI mặt kia cho khớp.
 *
 * Sửa xong mà để mặt kia y nguyên thì hai bản nói hai chuyện khác nhau — mà cả
 * trang này dựng lên chỉ để đặt hai bản cạnh nhau mà so.
 *
 * Dịch hụt thì VẪN LƯU chữ vừa sửa và nói thẳng là bản kia chưa kịp đổi — nuốt
 * mất đoạn người ta vừa gõ chỉ vì mạng chập là mất mát thật, còn hai bản lệch
 * nhau một lúc thì nhìn là thấy.
 */
async function suaMatDoan(id, mat, chuMoi) {
  const kho = await docDoanNoi();
  const x = kho[id];
  if (!x) return;
  const ngu = mat === "a" ? x.tuNgu : x.sangNgu;
  const nguKia = mat === "a" ? x.sangNgu : x.tuNgu;

  let dich = "";
  try {
    dich=await gtxTranslate(chuMoi,Ngu.code(ngu),Ngu.code(nguKia));
  } catch (e) { dich = ""; }

  if (mat === "a") { x.goc = chuMoi; if (dich) x.dich = dich; }
  else { x.dich = chuMoi; if (dich) x.goc = dich; }
  x.suaLuc = Date.now();
  await ghiDoanNoi(kho);
  if (!dich) toast(T("Đã lưu, nhưng chưa dịch lại được bản kia — kiểm tra mạng."), "bad");
  veLuyenNoi();
}

/** Một mặt của đoạn: chữ + nút loa + nút sửa + cụm ghi âm. */
function matDoan(x, mat) {
  const laGoc = mat === "a";
  const chu = laGoc ? x.goc : x.dich;
  const ngu = laGoc ? x.tuNgu : x.sangNgu;
  const nhan = TEN_NGU[ngu] ? T(TEN_NGU[ngu]) : ngu;

  const o = el("div", "spside");
  const dau = el("div", "sphead");
  dau.appendChild(el("span", "splb", nhan));

  const loa = nutIcon("speaker-high", T2("Nghe giọng máy đọc ({ngu})", { ngu: nhan }), "", 19);
  loa.addEventListener("click", () => speak(chu, "", ngu));
  dau.appendChild(loa);

  const sua = nutIcon("pencil-simple", T("Sửa đoạn này — bản kia sẽ tự dịch lại theo"), "", 18);
  dau.appendChild(sua);
  dau.appendChild(cumGhiAm(maThuNoi(x.id, mat), true, x.suaLuc));
  o.appendChild(dau);

  const oChu = el("div", "sptext" + (ngu === "ja" ? " ja" : ""), chu);
  o.appendChild(oChu);
  sua.addEventListener("click", () => {
    suaTaiCho(oChu, chu, false, (moi) => suaMatDoan(x.id, mat, moi));
  });
  return o;
}

async function veLuyenNoi() {
  const box = $("spList");
  if (!box) return;
  veHuongNoi();
  const kho = await docDoanNoi();
  // Chỉ đoạn của ngôn ngữ đang bật: đang học tiếng Nhật mà lẫn vào mấy đoạn
  // tiếng Anh thì trang này loãng ngay.
  const ds = Object.values(kho)
    .filter((x) => x && !x.del && (x.tuNgu === NGU || x.sangNgu === NGU))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));

  $("speakCount").textContent = ds.length ? T2("{n} đoạn", { n: ds.length }) : "";
  box.innerHTML = "";
  if (!ds.length) {
    const d = el("div", "empty");
    d.appendChild(ic("microphone", { size: 40 }));
    d.appendChild(el("div", null, T("Chưa có đoạn nào. Viết một đoạn ở trên rồi bấm “Dịch và thêm”.")));
    box.appendChild(d);
    return;
  }

  for (const x of ds) {
    const the = el("div", "card spcard");

    /* Tên bài nói: để mấy chục bài còn phân ra được theo chủ đề. Chạm vào là
       sửa ngay tại chỗ — đặt tên thường là việc nghĩ lại sau khi đã viết xong. */
    const hangTen = el("div", "sptophead");
    const oTen = el("div", "sptitle" + (x.tieuDe ? "" : " trong"), x.tieuDe || T("(chưa đặt tên)"));
    hangTen.appendChild(oTen);
    const suaTen = nutIcon("pencil-simple", T("Đổi tên bài nói"), "", 16);
    suaTen.addEventListener("click", () => {
      suaTaiCho(oTen, x.tieuDe || "", true, async (moi) => {
        const k = await docDoanNoi();
        if (k[x.id]) { k[x.id].tieuDe = moi; await ghiDoanNoi(k); }
        veLuyenNoi();
      });
    });
    hangTen.appendChild(suaTen);
    the.appendChild(hangTen);

    the.appendChild(matDoan(x, "a"));
    the.appendChild(matDoan(x, "b"));

    const chan = el("div", "rowx");
    chan.style.cssText = "gap:8px;margin-top:10px;align-items:center";
    chan.appendChild(el("span", "t-tiny faint grow", new Date(x.suaLuc || x.ts).toLocaleDateString()));
    const xoa = el("button", "btn sm ghost danger");
    xoa.type = "button";
    xoa.appendChild(ic("trash", { size: 14 }));
    xoa.appendChild(el("span", "lb", T("Xoá đoạn")));
    xoa.addEventListener("click", async () => {
      if (!confirm(T("Xoá đoạn này và cả bản thu của nó?"))) return;
      const k = await docDoanNoi();
      delete k[x.id];
      await ghiDoanNoi(k);
      // Bản thu là bản GIỮ LÂU DÀI nên không ai dọn hộ — xoá đoạn thì phải dọn
      // theo, không thì nó nằm lại chiếm chỗ mà chẳng còn đường nào nghe tới.
      await window.GhiAm.xoa(maThuNoi(x.id, "a"));
      await window.GhiAm.xoa(maThuNoi(x.id, "b"));
      veLuyenNoi();
    });
    chan.appendChild(xoa);
    the.appendChild(chan);
    box.appendChild(the);
  }
}

async function themDoanNoi() {
  const oChu = $("spText"), nut = $("spAdd"), bao = $("spStatus");
  const chu = (oChu.value || "").trim();
  if (!chu) { bao.textContent = T("Hãy viết hoặc dán một đoạn đã."); return; }

  const mo = Ngu.directions(NGU,Learner.mother()).find((x) => x[0] === $("spDir").value);
  if (!mo) return;
  const [, , tuNgu, sangNgu] = mo;

  nut.disabled = true;
  bao.textContent = T("Đang dịch…");
  let ra = null;
  try { ra = {text:await gtxTranslate(chu,Ngu.code(tuNgu),Ngu.code(sangNgu))}; } catch (e) { ra = null; }
  nut.disabled = false;
  if (!ra || !ra.text) { bao.textContent = T("Chưa dịch được — kiểm tra mạng rồi thử lại."); return; }

  const id = "n_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const kho = await docDoanNoi();
  const oTen = $("spTitle");
  kho[id] = { id, tieuDe: (oTen && oTen.value.trim()) || "", goc: chu, dich: ra.text,
              tuNgu, sangNgu, ts: Date.now() };
  await ghiDoanNoi(kho);
  if (oTen) oTen.value = "";
  oChu.value = "";
  bao.textContent = "";
  veLuyenNoi();
}


async function ghiNguPhap(q, ketQua, chiBang) {
  const ra = await xepHang(async () => {
    const nb = await getNB(), ytKho = await Store.get("ytKho");
    const kho = (await Store.get("nguPhapSrs")) || {};
    const ds = window.NguPhap.boSungTuKho(Object.entries(window.Ngu.locSo(nb, "ja")).map(([key,v]) => Object.assign({ key },v)), ytKho);
    if (!window.NguPhap.danhSach(ds).some(b => b.cau === q.cau)) return null;
    const key = window.NguPhapSrs.khoa(q.cau);
    const bayGio = Date.now();
    let moi;
    if (ketQua === "mo") moi = window.NguPhapSrs.dongBang(kho[key], q.cau, false, bayGio);
    else {
      // `chiBang`: chế độ luyện tự do — không chấm cấp/lịch, chỉ đóng băng câu làm đúng.
      moi = chiBang ? kho[key] : window.NguPhapSrs.cham(kho[key], q.cau, ketQua, bayGio, q.onId, q.tsDau);
      if (!moi && !chiBang) return null;
      // Làm đúng (kể cả sai rồi sửa) thì đóng băng luôn, để khỏi phải luyện lại câu ấy.
      if (ketQua === "dung" || ketQua === "sua") moi = window.NguPhapSrs.dongBang(moi, q.cau, true, bayGio);
    }
    if (!moi) return null;
    kho[key] = moi;
    if (q.onId && nb[q.key] && ketQua !== "mo") {
      const item = nb[q.key], cardKey = "grammar|" + q.cau;
      if (!Object.values(item.reviewLog || {}).some(x => x.attemptId === q.onId + "|" + ketQua)) {
        const recorded = window.AdaptiveStudy.appendReview(item.reviewLog, {
          at: bayGio, wordKey: q.key, cardKey, route: "grammar", attemptId: q.onId + "|" + ketQua,
          correct: ketQua === "dung" || ketQua === "sua", isNew: !q.tsDau,
          activeMs: window.AdaptiveStudy.takeClock(cardKey), lagDays: q.tsDau ? (bayGio-q.tsDau)/86400000 : 0
        });
        nb[q.key] = Object.assign({}, item, { reviewLog: recorded.log });
        if (session.adaptive) session.adaptiveSpent = (session.adaptiveSpent || 0) + recorded.event.activeMs;
      }
    }
    await Store.set("nguPhapSrs", kho);
    await setNB(nb);
    window.StudyGrammar.remember(q, moi);
    return moi;
  });
  if (ra) { syncSoon(); refreshNotifications().catch(()=>{}); refreshStudyPlan(); }
  return ra;
}

window.NguPhapUI.khoiTao({
  docLich: async () => (await Store.get("nguPhapSrs")) || {},
  ghiKetQua: ghiNguPhap,
  layMuc: async () => {
    const items = Object.entries(await getNBNgu()).map(([key, v]) => ({ key, ...v })).filter((it) => !it.del);
    return window.NguPhap.boSungTuKho(items, await Store.get("ytKho"));
  },
  ngonNgu: () => NGU,
  dichCau: async (cau) => {
    const r = await translateText(cau, "javi");
    return r && r.text || "";
  }
});
const MAN = ["Lookup", "Notebook", "Study", "Jlpt", "Speak", "Progress", "Settings"];
const manCoTheMo = () => MAN.filter((v) => (v !== "Grammar" && v !== "Jlpt") || laNhat());
let manHienTai = "Lookup";
/** Chồng màn đã đi qua, để nút Quay lại của Android lùi từng bước. */
const lichSu = ["Lookup"];

function show(view, huong) {
  if ((view === "Grammar" || view === "Jlpt") && !laNhat()) return;
  const tab = manCoTheMo();
  const tu = tab.indexOf(manHienTai);
  const den = tab.indexOf(view);
  const chieu = huong != null ? huong : (den > tu ? 1 : -1);

  Mobile.remember(manHienTai);
  MAN.forEach((v) => {
    const sec = $("view" + v);
    sec.classList.toggle("show", v === view);
    sec.classList.remove("slide-l", "slide-r");
    $("nav" + v).classList.toggle("active", v === view);
  });
  if (view !== manHienTai) {
    if (manHienTai === "Study" && !session.queue.length && !$("stIdle").hidden && $("stIdle").style.display !== "none") window.StudyShiro.reset();
    // Nội dung trôi vào từ đúng phía mình vừa vuốt — không có cái này thì đổi
    // tab bị "nháy" một cái, không ra cảm giác đang lật trang.
    $("view" + view).classList.add(chieu > 0 ? "slide-l" : "slide-r");
    // Quay lại một màn đã ở trong chồng thì cắt bớt thay vì chất thêm, để đi
    // tới đi lui vài lần không sinh ra một chồng dài vô tận.
    const cu = lichSu.indexOf(view);
    if (cu >= 0) lichSu.length = cu + 1; else lichSu.push(view);
  }
  manHienTai = view;
  window.AdaptiveStudy.pauseClock(view !== "Study",false);
  $("scroller").scrollTop = 0;
  veNav();
  veThanhChonNb();

  if (view !== "Study") { window.ShiroChat.minimize(); window.StudyShiro.quiet(); dungNgheTrongHoc(); }
  if (view !== "Study" && window.NhipDoc) window.NhipDoc.dung();
  if (view !== "Jlpt" && window.JlptUI) window.JlptUI.tamDung();
  if (view !== "Study")  if (view === "Notebook") { drawNotebook().then(boiNguCanhCu); pullAndRefresh(); }
  if (view === "Study") { updateDueButton(); pullAndRefresh(); refreshNotifications(true); }
  if (view === "Speak") veLuyenNoi();
  if (view === "Grammar") window.NguPhapUI.lamMoi();
  if (view === "Jlpt") moJlpt();
  if (view === "Progress") { veTienDo(); pullAndRefresh(); }
  Mobile.restore(view);
}

MAN.forEach((v) => { $("nav" + v).addEventListener("click", () => {
  if (v === manHienTai && (v === "Lookup" || v === "Notebook")) Mobile.top(v);
  else show(v);
}); });
$("spAdd").addEventListener("click", themDoanNoi);

/** Vẽ lại icon thanh tab: tab đang mở dùng icon đặc. */
function veNav() {
  const bo = { Lookup: "magnifying-glass", Notebook: "notebook", Study: "graduation-cap",
               Settings: "gear-six", Jlpt: "mountains", Speak: "microphone", Progress: "chart-line-up" };
  MAN.forEach((v) => {
    const b = $("nav" + v);
    const on = b.classList.contains("active");
    b.setAttribute("aria-current", on ? "page" : "false");
    b.querySelector(".i").innerHTML = Mobile.icon(v,on) || window.Icon(bo[v], { size: 22, weight: on ? "solid" : "line" });
  });
}

/* --- vuốt ngang đổi tab --- */
window.ChamVuot.vuotDoiTab(
  () => manCoTheMo().indexOf(manHienTai),
  () => manCoTheMo().length,
  (toi) => show(manCoTheMo()[toi], toi > manCoTheMo().indexOf(manHienTai) ? 1 : -1)
);

/* --- nút Quay lại của Android --- */
window.ChamVuot.nutQuayLai(() => {
  if (window.ShiroChat.back()) return true;
  // Ảnh nằm trên cùng nên đóng trước tiên — nó mở được từ ngay trong phiếu sửa,
  // đóng phiếu trước thì ảnh vẫn phủ kín màn và người dùng vẫn kẹt.
  if (dongAnhXem()) return true;
  if (window.JlptExam?.goBack()) return true;
  if (manHienTai === "Jlpt" && window.JlptUI && window.JlptUI.quayLai()) return true;
  /*
   * Có gì đang mở đè lên thì đóng cái đó trước, đúng như người ta mong đợi.
   *
   * Phải gọi ĐÚNG hàm đóng của từng lớp, đừng xé lớp `show` ra cho nhanh. Lời
   * chúc mừng giữ trong nó cái việc phải làm sau khi đóng — với buổi học thì đó
   * chính là sang thẻ tiếp. Xé `show` ra là tấm phủ biến mất mà thẻ bên dưới
   * đứng im mãi; vuốt về lần nữa thì rơi xuống nhánh `ketThucSom` bên dưới và
   * thoát thẳng khỏi buổi học. Phiếu sửa cũng vậy: `dongSua` còn dọn `dangSua`.
   */
  if (window.TienDo.dongMung()) return true;
  if ($("editSheet").classList.contains("show")) { dongSua(); return true; }
  const phu = document.querySelector(".sheet.show");
  if (phu) { phu.classList.remove("show"); return true; }
  if (manHienTai === "Study" && session.queue.length) { ketThucSom(); return true; }
  if (manHienTai === "Lookup" && Mobile.back()) return true;
  if (lichSu.length > 1) {
    lichSu.pop();
    show(lichSu[lichSu.length - 1], -1);
    return true;
  }
  return false;   // đang ở màn gốc rồi thì mới thật sự thoát
});

/* ==================================================================== */
/* Ôn thi JLPT — chế độ riêng, chỉ có ở tiếng Nhật                      */
/* ==================================================================== */
async function luuTheYeuJlpt(card, level) {
  const incoming = window.JlptStudy.item(card, level);
  let deleted = false;
  await capNhat(nb => {
    const key = incoming.dict + ":" + incoming.word;
    if (nb[key]?.del) { deleted = true; return; }
    nb[key] = window.JlptStudy.merge(nb[key], incoming, Date.now());
  });
  if (deleted) toast(T("Từ này đã xoá khỏi sổ tay nên không tự thêm lại. Bạn vẫn tiếp tục bài JLPT."));
  else syncSoon();
  return !deleted;
}

async function ghiTienDoJlpt(v) {
  const saved = await xepHang(async () => {
    const merged = window.JlptTienDo.tron(v, await Store.get("jlpt"));
    await Store.set("jlpt", merged);
    return merged;
  });
  syncSoon("ja");
  return saved;
}

let jlptSan = null;
function moJlpt() {
  if (!jlptSan) {
    jlptSan = window.JlptUI.khoi($("jlptRoot"), {
      doc: async () => (await Store.get("jlpt")) || null,
      readN2Receipt: () => Store.get("n2GoalReceipt"),
      ghi: ghiTienDoJlpt,
      onWeak: luuTheYeuJlpt,
      saveExam: async mistakes => {
        const count = await capNhat(nb => window.JlptExam.save(nb, mistakes));
        if (count) syncSoon();
        return count;
      },
      taiMon: course => window.JlptLanguage.read(course, async id => {
        const r = await fetch("jlpt/" + id + ".json");
        if (!r.ok) throw new Error("jlpt " + id);
        return r.json();
      }),
      nghe: (t) => speak(t, null, "ja", { rate: 0.85 }),
      T: (s) => T(s),
      icon: (ten, co) => window.Icon(ten, { size: co }),
      toast: (s) => toast(s),
      am: (nho) => coVu(nho),
      nhacDay: 76                                  // nút nhạc nằm trên thanh điều hướng dưới
    });
  } else jlptSan.then(() => window.JlptUI.lamMoi());
  syncNow("ja").catch(() => {});
}

/* ==================================================================== */
/* Màn Tra từ                                                           */
/* ==================================================================== */

let lastEntries = [];
let currentSrc = null;   // nguồn của lượt tra hiện tại, để lưu kèm khi bấm Lưu

function switchSub(name) {
  if (name === "detail" && ($("tabDetail").disabled || NGU !== "en")) name = "word";
  if (name === "kanji" && !laNhat()) name = "word";
  ["word", "detail", "kanji"].forEach((n) => {
    const btn = { word: "tabWord", detail: "tabDetail", kanji: "tabKanji" }[n];
    const pane = { word: "result", detail: "detail", kanji: "kanji" }[n];
    $(btn).classList.toggle("active", n === name);
    $(pane).style.display = n === name ? "" : "none";
  });
  if (name === "detail") renderDetail();
}
$("tabWord").addEventListener("click", () => switchSub("word"));
$("tabDetail").addEventListener("click", () => switchSub("detail"));
$("tabKanji").addEventListener("click", () => switchSub("kanji"));

/* ---- tab Hán tự (chỉ ở chế độ Nhật–Việt) ---- */
/** Chữ này có phải chữ Hán không (gồm cả vùng mở rộng A và vùng tương thích). */
function isCJK(ch) {
  const c = ch.codePointAt(0);
  return (c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0xf900 && c <= 0xfaff);
}

/**
 * Âm Hán Việt của những chữ Hán trong từ — cái móc trí nhớ mạnh nhất với người
 * Việt học tiếng Nhật: 「職場」 là しょくば thì phải học thuộc, nhưng biết nó
 * là "Chức Trường" thì gần như không cần học.
 */
function hanVietOf(word) {
  const DB = window.KANJI || {};
  const parts = [];
  let has = false;
  for (const ch of (word || "")) {
    if (!isCJK(ch)) continue;
    has = true;
    const d = DB[ch];
    parts.push(d && d.hv ? d.hv.split(/\s*,\s*/)[0].split(/\s+/)[0] : "?");
  }
  if (!has || !parts.length) return "";
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
}

function extractKanji(str) {
  const seen = new Set(), out = [];
  for (const ch of (str || "")) if (isCJK(ch) && !seen.has(ch)) { seen.add(ch); out.push(ch); }
  return out;
}

async function renderKanji(chars) {
  const box = $("kanji");
  if (!chars.length) { trangThai(box, "text-aa", T("Đoạn này không có chữ Hán nào.")); return; }
  box.className = "";
  box.innerHTML = "";
  const list = window.HanTu.LIET_KE(chars.join(""));
  const nb = await getNB();

  for (const k of list) {
    const row = el("div", "kentry");
    row.appendChild(el("div", "kchar", k.ch));

    const body = el("div", "kbody");
    const head = el("div", "khead");
    const key = window.HanTu.KHOA(k.ch);
    const daCo = window.Muc.banCuaBan(nb[key]);

    const left = el("div");
    const hv = el("span", "khv", k.hv || "—");
    left.appendChild(hv);
    if (daCo && daCo.mEdit) left.appendChild(nhanDaSua());
    const meta = window.HanTu.META(k);
    if (meta) left.appendChild(el("div", "kmeta", meta));
    head.appendChild(left);

    const luuChu = async () => {
      const laMoi = await capNhat((so) => {
        const cu = so[key];
        const ne = window.HanTu.MUC(k);
        // Lưu lại một chữ đã có -> giữ nguyên tiến độ học, ghi chú và nghĩa đã sửa.
        if (cu && !cu.del) {
          if (cu.deck) ne.deck = cu.deck;
          if (cu.srs) ne.srs = cu.srs;
          if (cu.fav) ne.fav = cu.fav;
          if (cu.note) ne.note = cu.note;
          if (cu.mEdit) { ne.mEdit = 1; ne.means = cu.means; ne.mOrig = cu.mOrig; }
        }
        // Lưu lại một mục đã xoá: nhặt lại đúng phần bạn tự viết. Xem muc.js.
        window.Muc.nhatLaiBanSua(ne, cu);
        so[key] = ne;
        return !cu || cu.del;
      });
      if (laMoi) mung(await theoDoi.ghiLuu(1));
      syncSoon(); refreshNotifications();
    };
    head.appendChild(hangHanhDong(!!(daCo && daCo.saved), luuChu, key, () => renderKanji(chars)));
    body.appendChild(head);

    const ngh = ((daCo && daCo.mEdit) ? (daCo.means || []) : window.HanTu.MUC(k).means)
      .slice(0, 6).map(meanToStr);
    if (ngh.length) {
      const ul = document.createElement("ul");
      ul.className = "kmean";
      ngh.forEach((m) => ul.appendChild(el("li", null, m)));
      body.appendChild(ul);
    } else {
      body.appendChild(el("div", "kmeta", T("Chưa có nghĩa cho chữ này — bấm Sửa để tự viết vào.")));
    }
    if (daCo && daCo.note) body.appendChild(khoiGhiChu(daCo.note));
    row.appendChild(body);
    box.appendChild(row);
  }
}


let lookupRequest=0;
async function runLookup(word, src) {
  const request=++lookupRequest;
  currentSrc = (src && src.url) ? src : null;   // tra tay/dán -> không nguồn; chia sẻ -> có nguồn
  const w = (word || "").trim();
  if (!w) return;
  $("q").value = w;
  Mobile.results();
  // Mở sẵn tab hợp lý nhất, nhưng cả ba tab đều có dữ liệu — xem ghi chú ở
  // trongNhuCau() về việc thôi đoán ý người dùng.
  // Hán tự luôn có mặt ở chế độ Nhật–Việt, kể cả khi đang xem tab Dịch.
  if (laNhat()) {
    const chars = extractKanji(w);
    renderKanji(chars);
    const lb = $("tabKanji").querySelector(".lb");
    if (lb) lb.textContent = T("Hán tự") + (chars.length ? " " + chars.length : "");
  }
  switchSub("word");

  // Một ô cho cả từ lẫn câu (tab Dịch riêng đã bỏ — mọi thứ đều đi đường Google
  // Dịch): đoạn / câu dài thì dịch cả đoạn, từ / cụm ngắn thì tra từ điển.
  const laCau = trongNhuCau(w);
  const nhanWord = $("tabWord").querySelector(".lb");
  if (nhanWord) nhanWord.textContent = laCau ? T("Dịch") : T("Từ vựng");
  if (laCau) {
    lastEntries = [];
    $("tabDetail").disabled = true;
    showTranslate(w);
    return;
  }
  trangThai($("result"), "spinner-gap", T("Đang tra “") + w + "”…");
  const direction = $("dir").value;
  const entries = Learner.custom() ? await Learner.lookupLocal(w,direction) : await lookup(w, direction);
  if (request!==lookupRequest || $("q").value.trim() !== w || $("dir").value !== direction || $("lookupResults").hidden) return;
  lastEntries = entries;
  $("tabDetail").disabled = !(entries[0] && ((entries[0].pos && entries[0].pos.length) || entries[0].reading));
  await renderWord(entries);
}
/**
 * Đoạn / câu (dịch cả đoạn) hay từ / cụm (tra từ điển).
 */
function trongNhuCau(w) {
  return w.length > 40 || /[.!?;。！？；\n]/.test(w);
}

$("go").addEventListener("click", () => runLookup($("q").value));
$("q").addEventListener("keydown", (e) => { if (e.key === "Enter") runLookup($("q").value); });
$("dir").addEventListener("change", () => runLookup($("q").value));
$("paste").addEventListener("click", async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (t && t.trim()) runLookup(t.trim());
  } catch (e) { toast(T("Không đọc được bộ nhớ tạm. Hãy dán tay vào ô tra."), "bad"); }
});

/** Nút Lưu dùng chung cho tab Từ vựng và tab Dịch. */
/*
 * Bản chụp cả sổ (ngôn ngữ đang học) ở cấp module: bài điền khuyết lấy từ nhiễu ở đây.
 * Cập nhật mỗi lần vẽ danh sách sổ tay, và làm tươi trước mỗi buổi học (napMucDaLuu) —
 * vào thẳng màn Học thì chưa ai vẽ sổ tay.
 */
let mucDaLuu = [];

function nutLuu(daLuu, khiLuu) {
  const b = el("button", "btn xs");
  b.type = "button";
  const danhDau = () => {
    b.className = "btn xs";
    b.style.color = "var(--good)";
    b.style.borderColor = "var(--good-soft)";
    b.style.background = "var(--good-soft)";
    b.innerHTML = window.Icon("check", { size: 15 }) + '<span class="lb" data-chu>Đã lưu</span>';
    b.onclick = null;
  };
  if (daLuu) danhDau();
  else {
    b.className = "btn xs tinted";
    b.innerHTML = window.Icon("plus", { size: 15 }) + '<span class="lb" data-chu>Lưu</span>';
    b.addEventListener("click", async () => { await khiLuu(); danhDau(); });
  }
  return b;
}

/**
 * Nút "Sửa" đứng cạnh nút Lưu ở mọi thẻ kết quả tra.
 *
 * Máy dịch sai với ngữ cảnh là chuyện gặp hằng ngày, nhất là với từ chuyên
 * ngành. Trước đây muốn chữa thì phải lưu → sang Sổ tay → tìm lại mục → sửa;
 * bốn bước cho một việc năm giây, nên rốt cuộc chẳng ai sửa. Nay bấm một cái
 * là mở thẳng bảng sửa quen thuộc, ngay tại chỗ vừa thấy nó sai.
 *
 * SỬA LÀ LƯU: mục chưa có trong sổ tay thì được tạo trước rồi mới mở bảng sửa
 * — bảng sửa chỉ làm việc với mục đã tồn tại.
 *
 * @param {string} key      khoá của mục trong sổ tay
 * @param {Function} taoMuc hàm lưu mục (dùng chung với nút Lưu)
 * @param {Function} veLai  vẽ lại thẻ sau khi sửa xong
 */
function nutSuaNhanh(key, taoMuc, veLai) {
  const b = el("button", "btn xs");
  b.type = "button";
  b.innerHTML = window.Icon("pencil-simple", { size: 15 }) + '<span class="lb" data-chu>Sửa</span>';
  b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      let nb = await getNB();
      if (!nb[key] || nb[key].del) { await taoMuc(); nb = await getNB(); }
      const it = nb[key];
      if (!it) return;
      moSua(Object.assign({ key: key }, it), "trans", veLai);
    } finally { b.disabled = false; }
  });
  return b;
}

/** Hàng nút Lưu + Sửa ở góc phải mỗi thẻ. */
function hangHanhDong(daLuu, luu, key, veLai) {
  const acts = el("div");
  acts.style.cssText = "display:flex;gap:6px;flex:none;align-items:flex-start";
  acts.appendChild(nutLuu(daLuu, luu));
  acts.appendChild(nutSuaNhanh(key, luu, veLai));
  return acts;
}

/** Nhãn nhỏ "bản của bạn" cho mục đã hiệu đính. */
function nhanDaSua() {
  const t = el("span", "tag edited");
  t.style.marginLeft = "6px";
  t.innerHTML = window.Icon("pencil-simple", { size: 12 }) + "<span>" + T("bản của bạn") + "</span>";
  return t;
}

async function renderWord(entries) {
  const box = $("result");
  const nb = await getNB();
  const srcSnap = (currentSrc && currentSrc.url) ? currentSrc : null;   // giữ nguồn của lượt tra này

  if (!entries.length) {
    trangThai(box, "warning-circle", T("Không lấy được nghĩa."),
      (lastLookupError ? T2("Chi tiết: {loi}.", { loi: lastLookupError }) : "")
      + (getNativeHttp() ? "" : T("(Đang chạy chế độ trình duyệt — bản APK gọi mạng kiểu native.)")));
    return;
  }

  box.className = "entrylist";
  box.innerHTML = "";
  for (const en of entries) {
    const div = el("div", "item");
    const head = el("div", "rowx between");
    head.style.alignItems = "flex-start";

    // Lưu theo hướng THẬT của mục (lookup có thể tự đổi khi chọn "Tự động"),
    // chứ không theo giá trị đang chọn trong ô — nếu không, cùng một từ lưu hai
    // lần ở hai hướng sẽ thành hai mục riêng.
    const huong = en.dict || ($("dir").value === "auto" ? "envi" : $("dir").value);
    const key = huong + ":" + en.word;
    const daCo = window.Muc.banCuaBan(nb[key]);
    // Đã sửa lần trước thì hiện thẳng bản của bạn, không hiện lại bản máy rồi
    // bắt bạn tự nhớ là mình đã hiệu đính.
    const nghia = ((daCo && daCo.mEdit && (nb[key]?.meaningLanguage||"vi")===Learner.mother()) ? (daCo.means || []) : (en.means || []))
      .slice(0, 6).map(meanToStr);

    const left = el("div");
    const w = el("span", "w", en.word);
    left.appendChild(w);
    preloadAudio(en.audio);
    const spk = nutIcon("speaker-high", T("Phát âm"), "", 19);
    spk.addEventListener("click", () => speak(en.word, en.audio));
    left.appendChild(spk);
    if (coTroLy()) left.appendChild(nutTroLy({word:en.word, reading:en.reading, means:nghia, src:srcSnap}));
    if (en.reading) {
      const r = el("span", "r", en.reading);
      r.style.marginLeft = "4px";
      left.appendChild(r);
    }
    if (daCo && daCo.mEdit) left.appendChild(nhanDaSua());
    head.appendChild(left);

    const luuTu = async () => {
      // Chốt chặn cuối cho furigana: kết quả nằm sâu dưới danh sách chưa được vá
      // lúc tra (để khỏi gọi mạng hai chục lần), nhưng lúc bấm lưu thì chỉ một
      // từ — mà đây đúng là lúc cần cách đọc nhất.
      if (huong === "javi" || huong === "vija") {
        try {
          const rr = await docKana(en.word, en.reading, en.kind !== "sent");
          if (rr) { en.reading = rr.doc; if (rr.suy) en.docSuy = 1; }
        } catch (e) { /* không có furigana thì vẫn lưu */ }
      }
      const laMoi = await capNhat((nb) => {
        const old2 = nb[key];
        const ne2 = { word: en.word, reading: en.reading || "", means: en.means || [], dict: huong, ts: Date.now() };
        if (en.meaningLanguage) ne2.meaningLanguage=en.meaningLanguage;
        if (en.docSuy) ne2.docSuy = 1;               // cách đọc suy ra, không phải từ điển cho
        if (en.audio) ne2.audio = en.audio;
        if (en.pos && en.pos.length) ne2.pos = en.pos;
        if (srcSnap) ne2.src = srcSnap;
        // Lưu lại một mục đã có -> GIỮ phân loại, tiến độ học, ghi chú và bản dịch
        // bạn đã sửa. Nếu không thì mỗi lần tra lại là mất sạch công hiệu đính.
        if (old2 && !old2.del) {
          if (old2.deck) ne2.deck = old2.deck;
          if (old2.srs) ne2.srs = old2.srs;
          // Tiến độ đa-đường và dữ liệu máy tự bồi: tra lại cùng một từ không
          // được xoá công ôn tập, cũng không được bắt moi lại câu ngữ cảnh.
          if (old2.duong) ne2.duong = old2.duong;
          if (old2.cauNghe) ne2.cauNghe = old2.cauNghe;
          if (old2.kind) ne2.kind = old2.kind;
          if (old2.fav) ne2.fav = old2.fav;
          if (old2.note) ne2.note = old2.note;
          if (old2.hoiAi) ne2.hoiAi = old2.hoiAi;   // link đoạn chat Gemini
          // Hai công tắc rút bớt việc: tra lại rồi bấm Lưu KHÔNG có nghĩa "cho từ
          // này học lại từ đầu". Không giữ thì mỗi lượt tra lại là một từ đã đóng
          // băng lặng lẽ quay về hàng đợi.
          if (old2.dongBang) ne2.dongBang = 1;
          if (old2.lichRieng) ne2.lichRieng = old2.lichRieng;
          if (old2.src && !ne2.src) ne2.src = old2.src;
          if (old2.audio && !ne2.audio) ne2.audio = old2.audio;
          if (old2.ruby && !ne2.ruby) { ne2.ruby = old2.ruby; if (old2.docSuy) ne2.docSuy = 1; }
          if (old2.mEdit) { ne2.mEdit = 1; ne2.means = old2.means; ne2.mOrig = old2.mOrig; }
        }
        // Lưu lại một mục đã xoá: nhặt lại đúng phần bạn tự viết. Xem muc.js.
        window.Muc.nhatLaiBanSua(ne2, old2);
        nb[key] = ne2;
        return !old2 || old2.del;
      });
      if (laMoi) mung(await theoDoi.ghiLuu(1));
      // Còn trắng cách đọc mà vẫn có chữ Hán, tức đây là một cụm dài — thứ mà
      // docKana cố tình không đụng tới. Ghép furigana theo từng khúc chữ Hán.
      if ((huong === "javi" || huong === "vija") && !en.reading) {
        rubyVaSau(key, en.word).then(() => drawNotebook(), () => {});
        boiThem(key);         // câu ngữ cảnh + bản dịch, chạy ngầm
      }
      syncSoon(); refreshNotifications();
    };
    head.appendChild(hangHanhDong(!!(daCo && daCo.saved), luuTu, key, () => renderWord(entries)));

    div.appendChild(head);
    if (nghia.length) {
      const ul = document.createElement("ul");
      nghia.forEach((m) => ul.appendChild(el("li", null, m)));
      div.appendChild(ul);
    }
    if (daCo && daCo.note) div.appendChild(khoiGhiChu(daCo.note));
    box.appendChild(div);
  }
}

/**
 * Tab Chi tiết: định nghĩa, ví dụ, từ đồng nghĩa tiếng Anh, kèm chú giải cách
 * đọc từng ký hiệu IPA có trong từ đang tra.
 */
function renderDetail() {
  const box = $("detail");
  const en = lastEntries[0];
  if (!en || (!(en.pos && en.pos.length) && !en.reading)) {
    trangThai(box, "article", T("Không có chi tiết cho từ này."));
    return;
  }
  box.className = "detail";
  box.innerHTML = "";

  if (en.reading) {
    const ipa = el("div", "ipa");
    ipa.appendChild(el("span", null, "IPA:"));
    const b = el("b", null, en.reading);
    ipa.appendChild(b);
    const spk = nutIcon("speaker-high", T("Phát âm"), "", 19);
    spk.addEventListener("click", () => speak(en.word, en.audio));
    ipa.appendChild(spk);
    box.appendChild(ipa);

    // Chú giải cách đọc từng ký hiệu IPA có trong từ này — thứ khiến bảng IPA
    // hữu ích ngay tại chỗ, thay vì bắt người ta mở bảng đầy đủ rồi tự dò.
    const legend = (window.IPA_GUIDE && window.IPA_GUIDE.legendFor(en.reading)) || [];
    if (legend.length) {
      const lg = el("div", "legend");
      const lh = el("div", "lh");
      lh.appendChild(el("span", null, T("Cách đọc các ký hiệu")));
      box.appendChild(lg);
      lg.appendChild(lh);
      legend.forEach((it) => {
        const row = el("div", "legrow");
        row.appendChild(el("span", "ls", it.s));
        row.appendChild(el("span", "lv", T(it.vi)));
        row.appendChild(el("span", "le", "(" + it.ex + ")"));
        lg.appendChild(row);
      });
    }
  }

  (en.pos || []).forEach((g) => {
    const grp = el("div", "pgroup");
    if (g.p) grp.appendChild(el("span", "pos", g.p));
    if (g.defs && g.defs.length) {
      const ol = document.createElement("ol");
      g.defs.forEach((d) => {
        const li = el("li", null, d.def);
        if (d.ex) li.appendChild(el("div", "ex", "“" + d.ex + "”"));
        ol.appendChild(li);
      });
      grp.appendChild(ol);
    }
    if (g.syn && g.syn.length) grp.appendChild(el("div", "syn", "≈ " + g.syn.join(", ")));
    box.appendChild(grp);
  });
}

/* ==================================================================== */
/* Dịch câu                                                             */
/* ==================================================================== */

/* Hướng dịch của từng lựa chọn trong ô "Hướng". */
const HUONG_DICH = {
  zhvi: { from: "zh-CN", to: "vi" }, vizh: { from: "vi", to: "zh-CN" },
  envi: { from: "en", to: "vi" },
  vien: { from: "vi", to: "en" },
  javi: { from: "ja", to: "vi" },
  vija: { from: "vi", to: "ja" },
};

async function translateText(text, dir) {
  const t = donDich(text).slice(0, 5000);
  if (!t) throw new Error(T("Chưa có nội dung"));
  const cache = (await Store.get("trCache")) || {};
  const now = Date.now();
  const fresh = (k) => { const h = cache[k]; return (h && now - (h.ts || 0) < 30 * DAY) ? h : null; };
  const put = (k, v, target) => {
    cache[k] = { v, target, ts: now };
    const ks = Object.keys(cache);
    if (ks.length > 300) { ks.sort((a, b) => cache[a].ts - cache[b].ts); for (let i = 0; i < ks.length - 300; i++) delete cache[ks[i]]; }
  };
  let from, to;
  if (Learner.custom()) [from,to]=Learner.direction(dir);
  else if (dir === "auto") {
    if (looksVietnamese(t)) { from = "vi"; to = "en"; }
    else if (/^[A-Za-z][A-Za-z'’-]*$/.test(t)) { from = "en"; to = "vi"; }   // một chữ Latin trơ: đi thẳng, chung lượt gọi với đường tra từ
    else {
      const ak = "auto>en:" + t;
      const ah = fresh(ak);
      if (ah) return { text: ah.v, target: ah.target || "en" };
      // Hỏi MỘT lượt với đích tiếng Việt: nguồn là tiếng Anh (ca thường gặp nhất)
      // thì đó đã là bản dịch cần dùng, khỏi gọi thêm lượt en→vi.
      let det = null;
      try { det = await gtxTranslateDetect(t, "vi"); } catch (e) {}
      if (det && det.text && det.src && det.src.startsWith("en")) {
        put("en>vi:" + t, det.text, "vi"); await Store.set("trCache", cache);
        return { text: det.text, target: "vi" };
      }
      const laViet = !!(det && det.src && det.src.startsWith("vi"));
      let d2 = null;
      if (!laViet && det && det.src) { try { d2 = await gtxTranslateDetect(t, "en"); } catch (e) {} }
      if (d2 && d2.text && d2.src && !d2.src.startsWith("en")) { put(ak, d2.text, "en"); await Store.set("trCache", cache); return { text: d2.text, target: "en" }; }
      if (laViet) { from = "vi"; to = "en"; } else { from = "en"; to = "vi"; }
    }
  } else {
    // Hướng dịch phải tra theo BẢNG, không phải "vien thì Việt→Anh, còn lại
    // Anh→Việt". Ở chế độ tiếng Nhật thì hướng duy nhất là "javi", mà nó rơi
    // thẳng vào nhánh còn-lại ấy — thành ra mọi câu tiếng Nhật đều đi xin Google
    // dịch TỪ TIẾNG ANH, và Google trả lại đúng câu cũ. Đó chính là cảnh "tra ở
    // tab Dịch mà ra nguyên mẫu".
    const md = HUONG_DICH[dir];
    if (!md) return { text: "", target: "vi" };     // hướng lạ thì thà không dịch còn hơn dịch sai
    from = md.from; to = md.to;
  }

  const key = from + ">" + to + ":" + t;
  const hit = fresh(key);
  if (hit) return { text: hit.v, target: to };
  // gtx của Google và máy chủ Apps Script chạy đua (xem dichTu); lấy cái ra trước.
  let out = "";
  try { out = await gtxTranslate(t, from, to); } catch (e) { out = ""; }
  if (!out) {
    const cfg = await layCfg(NGU);
    throw new Error(cfg.url
      ? T("Google đang tạm chặn dịch vì quá nhiều lượt, mà máy chủ dự phòng cũng chưa trả về được. Hãy thử lại sau ít phút.")
      : T("Google đang tạm chặn dịch vì quá nhiều lượt. Thử lại sau ít phút, hoặc cấu hình đồng bộ để dùng máy chủ dự phòng."));
  }
  put(key, out, to); await Store.set("trCache", cache);
  return { text: out, target: to };
}

async function showTranslate(text) {
  const request=lookupRequest,direction=$("dir").value;
  const stale=()=>request!==lookupRequest || $("dir").value!==direction || $("q").value.trim()!==text || $("lookupResults").hidden;
  const box = $("result");
  if (!text) { trangThai(box, "translate", T("Nhập hoặc dán đoạn cần dịch.")); return; }
  const srcSnap = (currentSrc && currentSrc.url) ? { url: currentSrc.url, title: currentSrc.title, sel: text } : null;
  trangThai(box, "spinner-gap", T("Đang dịch…"));
  try {
    const res = await translateText(text, direction);
    if(stale())return;
    const out = res.text;
    const toCourse = res.target===Learner.code(NGU);
    const engText = toCourse ? out : text;
    box.className = "trbox";
    box.innerHTML = "";

    // Hộp dịch này dùng cho CẢ chế độ Nhật, nên câu lưu ra phải mang đúng hướng
    // đang tra. Đóng đinh "envi" thì một câu tiếng Nhật nằm trong sổ dưới nhãn
    // Anh–Việt: lượt vá furigana lọc theo hướng nên không bao giờ với tới nó, và
    // câu ấy vĩnh viễn không có cách đọc.
    const huongCau = window.Ngu.nganChinh(NGU);
    const cauLuu = toCourse ? out : text;
    const key = huongCau + ":" + cauLuu;
    const nb0 = await getNB();
    if(stale())return;
    const daCo = window.Muc.banCuaBan(nb0[key]);
    const banDich = ((!toCourse && daCo && daCo.mEdit && (nb0[key]?.meaningLanguage||"vi")===Learner.mother()) ? (daCo.means || []) : [out]).map(meanToStr);

    const hd = el("div", "rowx between");
    hd.style.alignItems = "flex-start";
    const traiTr = el("div", "grow");
    traiTr.appendChild(el("div", "tr", banDich.join(" / ")));
    if (coTroLy()) traiTr.appendChild(nutTroLy({word:text, means:banDich}));
    if (daCo && daCo.mEdit) traiTr.appendChild(nhanDaSua());
    hd.appendChild(traiTr);

    const phai = el("div", "rowx");
    phai.style.gap = "2px";
    const spk = nutIcon("speaker-high", T("Nghe lại câu gốc"), "", 19);
    spk.addEventListener("click", () => speak(engText));
    phai.appendChild(spk);

    const luuCau = async () => {
      const laMoi = await capNhat((nb) => {
        const oldS = nb[key];
        const neS = { word: cauLuu, meaningLanguage:Learner.mother(), reading: "", means: [toCourse ? text : out], dict: huongCau, kind: "sent", ts: Date.now() };
        if (srcSnap) neS.src = srcSnap;
        if (oldS && !oldS.del) {
          if (oldS.deck) neS.deck = oldS.deck;
          if (oldS.srs) neS.srs = oldS.srs;
          if (oldS.duong) neS.duong = oldS.duong;
          if (oldS.cauNghe) neS.cauNghe = oldS.cauNghe;
          if (oldS.hoiAi) neS.hoiAi = oldS.hoiAi;
          if (oldS.dongBang) neS.dongBang = 1;
          if (oldS.lichRieng) neS.lichRieng = oldS.lichRieng;
          if (oldS.fav) neS.fav = oldS.fav;
          if (oldS.note) neS.note = oldS.note;
          if (oldS.src && !neS.src) neS.src = oldS.src;
          if (oldS.ruby && !neS.ruby) { neS.ruby = oldS.ruby; if (oldS.docSuy) neS.docSuy = 1; }
          if (oldS.mEdit) { neS.mEdit = 1; neS.means = oldS.means; neS.mOrig = oldS.mOrig; }
        }
        // Lưu lại một mục đã xoá: nhặt lại đúng phần bạn tự viết. Xem muc.js.
        window.Muc.nhatLaiBanSua(neS, oldS);
        nb[key] = neS;
        return !oldS || oldS.del;
      });
      if (laMoi) mung(await theoDoi.ghiLuu(1));
      // Câu tiếng Nhật thì ghép furigana theo từng khúc chữ Hán. Chạy sau và
      // KHÔNG chờ: bấm Lưu thì phải lưu xong ngay.
      if (huongCau === "javi") rubyVaSau(key, cauLuu).then(() => drawNotebook(), () => {});
      boiThem(key);           // câu ngữ cảnh + bản dịch, chạy ngầm
      syncSoon(); refreshNotifications();
      toast(T("Đã lưu — bấm Sửa nếu bản dịch chưa đúng chuyên ngành"));
    };
    phai.appendChild(hangHanhDong(!!(daCo && daCo.saved), luuCau, key, () => showTranslate(text)));
    hd.appendChild(phai);
    box.appendChild(hd);
    if (daCo && daCo.note) box.appendChild(khoiGhiChu(daCo.note));
    box.appendChild(el("div", "src", text));
  } catch (e) {
    if(!stale())trangThai(box, "warning-circle", (e && e.message) || T("Không dịch được."));
  }
}

/* ==================================================================== */
/* Sửa bản dịch / ghi chú                                               */
/* ==================================================================== */

/**
 * Vì sao cần sửa bản dịch
 * -----------------------
 * Nghĩa trong sổ đến từ máy dịch, mà máy dịch không biết bạn đang đọc tài liệu
 * ngành nào. 開閉器 ra "công tắc" thì không sai với người thường, nhưng người
 * làm điện phải gọi là "thiết bị đóng cắt". Bản dịch sai chuyên ngành mà cứ ôn
 * đi ôn lại thì càng ôn càng nhớ sai.
 *
 * Bản gốc của máy được cất vào `mOrig` chứ không xoá, để lúc nào muốn so lại
 * hoặc thấy mình sửa hỏng thì còn đường quay về.
 */
let dangSua = null;

/**
 * @param {object} it   mục sổ tay (kèm .key)
 * @param {string} tab  "trans" (sửa nghĩa) hay "note" (ghi chú)
 * @param {Function} [veLai] gọi lại sau khi lưu — dùng khi mở từ thẻ kết quả
 *        tra, để thẻ đó hiện ngay bản vừa sửa thay vì phải tra lại.
 */
/* ==================================================================== */
/* Ảnh đính kèm                                                         */
/* ==================================================================== */
/*
 * Byte ảnh nằm trong IndexedDB của máy này (xem anh.js); mục sổ tay chỉ mang
 * bản mô tả nhẹ trong `anh`. Giống hệt bản extension — hai bên dùng chung một
 * sổ, nên phải cùng một luật.
 */

/** Danh sách ảnh đang sửa trong bảng Sửa. Chốt lại vào mục khi bấm Lưu. */
let anhSua = [];

/*
 * Chỗ xem ảnh to, dựng trong app.
 *
 * Trước đây chỗ này gọi `window.open(blobUrl)`. Trên máy tính đó là một tab
 * mới, có thanh địa chỉ và nút đóng, nên không ai để ý. Trong WebView của app
 * Android thì không có gì như thế: ảnh nạp thẳng vào khung hiện tại, theo đúng
 * cỡ pixel gốc — ảnh chụp màn hình điện thoại rộng hơn màn nên chỉ thấy được
 * góc trên bên trái, trông y như bị phóng to — và tuyệt nhiên không có nút nào
 * để ra. Người dùng kẹt trong đó.
 *
 * Nên app tự dựng lấy. Hai điều bắt buộc:
 *   - ảnh VỪA MÀN HÌNH khi mở, phóng to là do người dùng chủ động chạm;
 *   - có BỐN đường ra, không chỉ một: nút ✕, chạm nền, phím Esc, nút Quay lại
 *     của Android (xem chỗ gọi nutQuayLai). Chỉ chừa một đường thì bấm trượt
 *     một cái là lại kẹt.
 */
let anhDangXem = null;   // { id, url } — url do chính chỗ này tạo ra và thu lại

function dongAnhXem() {
  const h = $("anhXem");
  if (!h.classList.contains("show")) return false;
  h.classList.remove("show");
  h.setAttribute("aria-hidden", "true");
  $("anhXemKhung").classList.remove("to");
  $("anhXemImg").removeAttribute("src");
  // Thu lại blob URL của riêng bộ xem. Không thu thì mỗi lần mở một ảnh là giữ
  // thêm một bản trong bộ nhớ cho tới lúc đóng app.
  if (anhDangXem && anhDangXem.url) {
    try { URL.revokeObjectURL(anhDangXem.url); } catch (e) { /* đã thu rồi thì thôi */ }
  }
  anhDangXem = null;
  return true;
}

async function moAnh(f) {
  // Tự lấy blob và tự tạo URL, KHÔNG dùng Anh.url(): kho URL dùng chung bị
  // Anh.nhaUrl() thu sạch mỗi lần vẽ lại danh sách, mà danh sách hoàn toàn có
  // thể vẽ lại trong lúc ảnh đang mở — lúc ấy ảnh trắng bóc không rõ vì sao.
  let ban = null;
  try { ban = await window.Anh.lay(f.id); } catch (e) { ban = null; }
  if (!ban || !ban.blob) { toast(T("Không mở được ảnh này."), "bad"); return; }
  dongAnhXem();
  anhDangXem = { id: f.id, url: URL.createObjectURL(ban.blob) };
  $("anhXemImg").src = anhDangXem.url;
  $("anhXemImg").alt = f.ten || "";
  $("anhXemTen").textContent = (f.ten || "") + " · " + window.Anh.coChu(f.cd);
  const h = $("anhXem");
  h.classList.add("show");
  h.setAttribute("aria-hidden", "false");
  $("anhXemDong").focus();
}

$("anhXemDong").addEventListener("click", dongAnhXem);
// Bàn phím ngoài (máy tính bảng có bàn phím, hoặc lúc chạy thử trên trình
// duyệt): Esc phải đóng được. Bắt ở giai đoạn capture để phiếu sửa bên dưới
// không nuốt mất — ảnh đang nằm trên nó.
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (dongAnhXem()) { e.preventDefault(); e.stopPropagation(); }
}, true);
// Chạm vào nền (không phải vào chính tấm ảnh) là đóng.
$("anhXem").addEventListener("click", (e) => {
  if (e.target === $("anhXemImg") || e.target === $("anhXemDong")) return;
  dongAnhXem();
});
// Chạm vào ảnh: đổi giữa vừa-màn-hình và cỡ thật. Ảnh đính kèm phần lớn là ảnh
// chụp màn hình có chữ, vừa màn hình thì đọc không nổi.
$("anhXemImg").addEventListener("click", (e) => {
  e.stopPropagation();
  $("anhXemKhung").classList.toggle("to");
});

/** Một ô ảnh: bấm vào là mở to, bấm dấu × là gỡ. */
function oAnh(f, choGo) {
  const o = el("button", "anh-o");
  o.type = "button";
  o.title = f.ten + " · " + window.Anh.coChu(f.cd);
  const img = document.createElement("img");
  img.alt = f.ten;
  o.appendChild(img);
  window.Anh.url(f.id).then((u) => { if (u) img.src = u; });
  o.addEventListener("click", () => { moAnh(f); });
  if (choGo) {
    const x = el("button", "anh-xoa");
    x.type = "button"; x.textContent = "✕"; x.title = T("Gỡ ảnh này");
    x.addEventListener("click", (e) => {
      e.stopPropagation();
      anhSua = anhSua.filter((a) => a.id !== f.id);
      veAnhSua();
    });
    o.appendChild(x);
  }
  return o;
}

function veAnhSua() {
  const hang = $("edAnh");
  hang.innerHTML = "";
  anhSua.forEach((f) => hang.appendChild(oAnh(f, true)));
}

async function themAnh(ds) {
  const loi = $("edAnhLoi");
  loi.textContent = "";
  for (const f of Array.from(ds || [])) {
    if (!window.Anh.laAnh(f.type)) { loi.textContent = T("Chỉ nhận ảnh."); continue; }
    try { anhSua.push(await window.Anh.luu(f)); }
    catch (e) { loi.textContent = (e && e.message) || T("Không lưu được ảnh."); }
  }
  veAnhSua();
}

$("edAnhFile").addEventListener("change", (e) => {
  themAnh(e.target.files).then(() => { e.target.value = ""; });
});
$("edNote").addEventListener("paste", (e) => {
  const tep = e.clipboardData && e.clipboardData.files;
  if (!tep || !tep.length) return;
  e.preventDefault();
  themAnh(tep);
});

function moSua(it, tab, veLai) {
  dangSua = { key: it.key, veLai: veLai || null };
  anhSua = (it.anh || []).slice();
  veAnhSua();
  $("edAnhLoi").textContent = "";
  // Một hộp sửa cho TẤT CẢ: nghĩa, câu ví dụ + bản dịch của nó, ghi chú, ảnh.
  $("edTitle").textContent = T("Sửa mục này");
  $("edIcon").innerHTML = window.Icon("pencil-simple", { size: 20 });
  $("edSub").textContent = T("Sửa nghĩa, câu ví dụ, ghi chú, ảnh và nguồn — tất cả ở một chỗ.");
  $("edOrig").textContent = it.word || "";
  $("edTrans").value = (it.means || []).join("\n");
  $("edNote").value = it.note || "";
  // Câu ví dụ do máy moi từ chỗ bạn gặp từ nên có lúc sai (lẫn tiếng Việt, cắt nhầm): sửa tay được.
  const coViDu = it.kind !== "sent";
  $("edViDuWrap").style.display = coViDu ? "" : "none";
  const hv = coViDu ? window.CauNghe.hienThi(it) : null;
  $("edViDu").value = hv ? hv.cau : "";
  $("edViDuDich").value = hv ? hv.dich : "";
  dangSua.viDu = { cau: $("edViDu").value, dich: $("edViDuDich").value };
  $("edViDuHint").textContent = (hv && hv.lan)
    ? T("Câu này có vẻ còn lẫn tiếng Việt mà app không tự lọc được — sửa lại cho đúng nhé.")
    : (hv && hv.sua ? T("Đây là câu bạn đã tự sửa; app sẽ không ghi đè lên nó.") : "");
  const goc = it.mOrig && it.mOrig.length ? it.mOrig.join("; ") : "";
  $("edOrigHint").textContent = goc ? T2("Bản máy dịch ban đầu: {ban}", { ban: goc }) : "";
  $("edRestore").style.display = goc ? "" : "none";
  $("editSheet").classList.add("show");
  const oFocus = tab === "note" ? "edNote" : (tab === "vidu" && coViDu) ? "edViDu" : "edTrans";
  const editSession = dangSua;
  setTimeout(() => {
    const sheet = $("editSheet");
    if (dangSua !== editSession || !sheet.classList.contains("show")) return;
    // The user may already be typing in another field when the entrance animation ends.
    if (!sheet.contains(document.activeElement)) $(oFocus).focus();
  }, 60);
}

function dongSua() { $("editSheet").classList.remove("show"); dangSua = null; }

async function luuSua() {
  if (!dangSua) return;
  const key = dangSua.key;
  const dong = $("edTrans").value.split("\n").map((x) => x.trim()).filter(Boolean);
  const ghiChu = $("edNote").value.trim();
  const viDu0 = dangSua.viDu || null;
  const gon = (x) => String(x || "").replace(/\s+/g, " ").trim();
  const cauMoi = gon($("edViDu").value), dichMoi = gon($("edViDuDich").value);
  const doiViDu = !!viDu0 && $("edViDuWrap").style.display !== "none"
    && (cauMoi !== gon(viDu0.cau) || dichMoi !== gon(viDu0.dich));

  const kq = await capNhat((nb) => {
    const e = nb[key];
    if (!e || e.del) return null;
    const cu = (e.means || []).map(meanToStr);
    const doi = dong.join("\n") !== cu.join("\n");
    const ne = Object.assign({}, e, { ts: Date.now() });
    if (doi) {
      // Cất bản gốc lại đúng MỘT lần: lần sửa thứ hai không được đè bản gốc bằng
      // chính bản sửa lần trước, nếu không nút khôi phục thành vô nghĩa.
      if (!ne.mOrig) ne.mOrig = cu;
      ne.means = dong;
      ne.mEdit = 1;
    }
    if (ghiChu) ne.note = ghiChu; else delete ne.note;
    if (doiViDu) {
      // `sua:1` = bản của người dùng: nền không được moi lại / lọc lại / ghi đè. Sửa câu mà
      // không sửa bản dịch thì bản dịch cũ không còn khớp câu -> bỏ để nền dịch lại.
      const cauDoi = cauMoi !== gon(viDu0.cau), dichDoi = dichMoi !== gon(viDu0.dich);
      ne.cauNghe = { cau: cauMoi, dich: (cauDoi && !dichDoi) ? "" : dichMoi, ts: Date.now(), sua: 1 };
      if (ne.nheChung) delete ne.nheChung;
    }
    if (anhSua.length) ne.anh = anhSua.slice(); else delete ne.anh;
    nb[key] = ne;
    return { doi: doi || doiViDu, ne };
  });
  const veLai = dangSua.veLai;
  if (!kq) { dongSua(); return; }
  const doiNghia = kq.doi;
  dongSua();
  // Cập nhật TẠI CHỖ đúng hàng vừa sửa: vẽ lại cả sổ làm danh sách nhảy về đầu
  // trang và chiếm cả giây trên sổ lớn.
  const idx = nbCtx.items.findIndex((x) => x.key === key);
  if (idx >= 0 && !kq.ne.del) {
    nbCtx.items[idx] = { key, ...kq.ne };
    taiChoNb(nbCtx.items[idx]);
  }
  if (veLai) { try { veLai(); } catch (e) { /* thẻ đã biến mất thì thôi */ } }
  const dangHoc = theCardHienTai();
  if (dangHoc && dangHoc.key === key) {
    Object.assign(dangHoc, kq.ne);
    showCard(true);
  }
  syncSoon();
  mung(await theoDoi.xetHuyHieu());
  toast(T("Đã lưu thay đổi"));
}

$("edSave").addEventListener("click", luuSua);
$("edCancel").addEventListener("click", dongSua);
$("edRestore").addEventListener("click", async () => {
  if (!dangSua) return;
  const nb = await getNB();
  const e = nb[dangSua.key];
  if (e && e.mOrig) $("edTrans").value = e.mOrig.join("\n");
});
$("editSheet").addEventListener("click", (e) => { if (e.target.id === "editSheet") dongSua(); });

/* ==================================================================== */
/* Màn Sổ tay                                                           */
/* ==================================================================== */

const ALL = "__all__", NONE = "__none__";
const LIKE = "__like__", DISLIKE = "__dislike__";
const HANTU = "__kanji__";   // sổ con ảo: chỉ những mục là MỘT chữ Hán
const DONGBANG = "__freeze__";   // sổ con ảo: những từ đã rút khỏi vòng ôn
let curDeck = ALL;

function dirLabel(d, language) {
  if (d === "kanji") return T("Hán tự");
  const course=Ngu.nguCuaKhoa((d||"")+":")||NGU;
  return Ngu.pair(course,language||Learner.mother(),d).label;
}
function deckName(decks, id) { const d = decks[id]; return d && !d.del ? d.name : null; }

async function setFav(key, val) {
  const next = await capNhat((nb) => {
    const e = nb[key];
    if (!e || e.del) return 0;
    const moi = (e.fav === val) ? 0 : val;
    const ne = Object.assign({}, e, { ts: Date.now() });
    if (moi) ne.fav = moi; else delete ne.fav;
    nb[key] = ne;
    return moi;
  });
  syncSoon();
  return next;
}

function favButtons(it, sauDo) {
  const wrap = el("span", "rowx");
  wrap.style.gap = "0";
  const mk = (val, iconTen, cls, ten) => {
    const on = it.fav === val;
    const b = el("button", "iconbtn " + cls + (on ? " on" : ""));
    b.type = "button";
    b.title = on ? T2("Bỏ khỏi {ten}", { ten: ten }) : ten;
    // Đang bật thì dùng icon đặc, tắt thì icon nét — nhìn là biết ngay trạng
    // thái mà không cần đọc màu.
    b.innerHTML = window.Icon(iconTen, { size: 18, weight: on ? "solid" : "line" });
    b.addEventListener("click", async (e) => {
      e.stopPropagation();
      it.fav = await setFav(it.key, val);
      if (sauDo) sauDo(); else taiChoNb(it);
    });
    return b;
  };
  wrap.appendChild(mk(1, "heart", "like", T("Thích")));
  wrap.appendChild(mk(-1, "thumbs-down", "dislike", T("Không thích")));
  return wrap;
}

/* ==================================================================== */
/* Hai công tắc rút bớt việc                                         */
/* ==================================================================== */

/**
 * Bật/tắt một cờ trên một mục (`dongBang`).
 *
 * Cả hai đều chỉ là một số 1 ghi vào mục; toàn bộ hệ quả nằm trong `srs.js`
 * (`Srs.denHan` và `Srs.duongCo` đọc chúng). Nên ở đây không có luật nào hết,
 * và đó là chủ ý: luật nằm một chỗ thì bản extension và bản này không lệch được.
 */

async function datLichRieng(key, duong, lenh, ngay) {
  const moi = await capNhat((nb) => {
    const it = nb[key]; if (!it || it.del) return null;
    const ne = window.Srs.datLich(it, duong, lenh, ngay, Date.now());
    ne.srs = window.Srs.gomSrs(ne) || ne.srs;
    nb[key] = ne; return Object.assign({ key: key }, ne);
  });
  syncSoon();
  await locHangDoiLich();
  return moi;
}
async function locHangDoiLich() {
  const nb = await getNB();
  if (session && session.queue && session.queue.length) {
    const cu = session.queue[0];
    session.queue = session.queue.filter((q) => nb[q.key] && !window.Srs.biChan(nb[q.key], q._d || "nhin", Date.now()));
    if (session.queue[0] !== cu) showCard();
  }
}

async function datCo(key, ten, bat) {
  await capNhat((nb) => {
    const e = nb[key];
    if (!e || e.del) return;
    const ne = Object.assign({}, e, { ts: Date.now() });
    if (bat) ne[ten] = 1; else delete ne[ten];
    nb[key] = ne;
  });
  syncSoon();
  return bat;
}

/**
 * Hai nút trên thẻ sổ tay: Đóng băng, và Tắt bài mạng nghĩa.
 *
 * ĐẶT Ở ĐÂY, không nhét vào khối nào khác: một khối trống thì cờ vẫn bật mà không
 * danh sách đều rỗng, nên nhét vào đó thì có trường hợp cờ đang bật mà không
 * còn nút nào để tắt.
 *
 * Trạng thái đọc được KHÔNG CẦN MÀU: bông tuyết đặc là đang đóng băng, còn
 * mạng nghĩa tắt thì icon đeo một gạch chéo (lớp `tat` trong CSS).
 */
function nutRutOn(it, sauDo) {
  const wrap = el("span", "rowx");
  wrap.style.gap = "0";

  const bang = !!it.dongBang;
  const b1 = el("button", "iconbtn bang" + (bang ? " on" : ""));
  b1.type = "button";
  b1.title = bang
    ? T("Đang đóng băng — bấm để đưa lại vào vòng ôn, từ sẽ tới hạn ngay")
    : T("Đóng băng — rút từ này khỏi chế độ học, điểm giữ nguyên");
  b1.innerHTML = window.Icon("snowflake", { size: 18, weight: bang ? "solid" : "line" });
  b1.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (await datCo(it.key, "dongBang", !bang)) it.dongBang = 1; else delete it.dongBang;
    if (sauDo) sauDo(); else taiChoNb(it);
  });
  wrap.appendChild(b1);

  wrap.appendChild(window.LichRiengUI.nut(it, datLichRieng, async (moi) => {
    // Lịch riêng đổi → dựng lại ĐÚNG hàng này, không vẽ lại cả sổ (hàng khỏi nhảy).
    const i = nbCtx.items.findIndex((x) => x.key === it.key);
    if (moi && i >= 0) { nbCtx.items[i] = { key: it.key, ...moi }; taiChoNb(nbCtx.items[i]); } else await drawNotebook();
  }));
  return wrap;
}

/**
 * Bật/tắt một cờ cho CẢ DANH SÁCH ĐANG HIỆN, một lượt ghi, một lần Hoàn tác.
 *
 * Một lượt `capNhat` chứ không phải N lượt: rà cả sổ là hàng trăm mục, mỗi mục
 * một lượt ghi + một lượt đồng bộ thì vừa chậm vừa có lúc chết giữa chừng.
 *
 * Chụp lại ĐÚNG NHỮNG MỤC THẬT SỰ ĐỔI — không phải cả danh sách. Hoàn tác mà
 * đi gỡ cờ của mấy mục vốn đã bật sẵn từ trước thì nó làm hơn những gì nó hứa.
 */
async function lamHangLoat(ds, ten, bat, chuXong, chuHoanTac) {
  const khoa = ds.filter((it) => !!it[ten] !== bat).map((it) => it.key);
  if (!khoa.length) return;
  await capNhat((nb) => {
    for (const k of khoa) {
      const e = nb[k];
      if (!e || e.del) continue;
      const ne = Object.assign({}, e, { ts: Date.now() });
      if (bat) ne[ten] = 1; else delete ne[ten];
      nb[k] = ne;
    }
  });
  await drawNotebook();
  syncSoon();
  toast(T2(chuXong, { n: khoa.length }), null, {
    chu: T("Hoàn tác"),
    lam: async () => {
      await capNhat((nb) => {
        for (const k of khoa) {
          const e = nb[k];
          if (!e) continue;
          const ne = Object.assign({}, e, { ts: Date.now() });
          if (bat) delete ne[ten]; else ne[ten] = 1;
          nb[k] = ne;
        }
      });
      await drawNotebook();
      syncSoon();
      toast(T2(chuHoanTac, { n: khoa.length }));
    }
  });
}

/**
 * Hàng thao tác hàng loạt — CHỈ BAO GIỜ MỜI BẠN GỠ, không bao giờ mời bạn LÀM.
 *
 * Bản 4.25.0 có hai nút làm-hàng-loạt ở đây ("Tắt mạng nghĩa (N)" và "Đóng
 * băng (N)") và cả hai đều sai, theo ba cách cùng lúc:
 *
 *   1. CỬA MỘT CHIỀU. Nút tắt dựng từ danh sách những từ CHƯA tắt, nên tắt
 *      hết rồi là nó biến mất — và không còn đường nào bật lại hàng loạt. Phải
 *      đi bấm lại từng từ một.
 *   2. MỘT NÚT TRƠN ngay đầu danh sách, không hỏi lại, chạm một cái là ghi
 *      lại N mục.
 *   3. CỬA SỔ HOÀN TÁC 6,5 GIÂY — đủ để đọc, không đủ để nhận ra mình
 *      vừa bấm nhầm rồi quyết định.
 *
 * Còn "đóng băng toàn bộ" thì ngay cả khi bấm đúng cũng vô nghĩa: rút hết từ
 * ra khỏi vòng ôn thì còn gì để học.
 *
 * LUẬT: hàng loạt được phép khi nó GỠ, không được phép khi nó LÀM. Làm thì
 * bấm từng từ bằng `nutRutOn` — một lần bấm, một từ, bấm lại là xong.
 *
 * Và hai nút gỡ KHÔNG bám theo ngăn nữa (trước đây "Gỡ băng tất cả" chỉ hiện
 * trong ngăn Đóng băng): chúng hiện khi danh sách ĐANG NHÌN có cái để gỡ. Bám
 * theo ngăn thì "Bật lại mạng nghĩa" chẳng có ngăn nào để nấp, và lại đẻ ra đúng
 * cái cửa một chiều vừa đi chữa.
 */
function veHangLoat(rows) {
  const o = $("hangLoat");
  if (!o) return;
  o.innerHTML = "";
  const nut = (chu, hanhDong) => {
    const b = el("button", "btn sm");
    b.type = "button";
    b.textContent = chu;
    b.addEventListener("click", hanhDong);
    o.appendChild(b);
  };
  const daBang = rows.filter((it) => !!it.dongBang);

  if (daBang.length) {
    nut(T2("Gỡ băng tất cả ({n})", { n: daBang.length }), () =>
      lamHangLoat(daBang, "dongBang", false,
        "Đã gỡ băng {n} từ — chúng tới hạn ngay từ buổi học tới",
        "Đã đóng băng lại {n} từ"));
  }
  o.style.display = o.children.length ? "" : "none";
}

/** Khối ghi chú riêng, hiện dưới phần nghĩa. */
/** Mở một đường link ngoài bằng trình duyệt của máy, như nút mở nguồn. */
function MO_LINK(url) {
  try { window.open(url, "_system"); }
  catch (e) { try { window.open(url, "_blank"); } catch (e2) { location.href = url; } }
}

/*
 * Khối ghi chú hiện ra khi có ghi chú HOẶC có link đoạn chat.
 *
 * Điều kiện cũ chỉ xét `note`, nên mục được ghi link mà chưa từng viết ghi chú
 * thì cả khối không dựng — link coi như mất, mà chẳng có gì báo.
 */
function coGhiChu(it) {
  return !!((it.note && it.note.trim()) || (it.hoiAi && it.hoiAi.url));
}

/**
 * Khối "Ghi chú của bạn" — chữ bạn viết, và link đoạn chat Gemini nếu có.
 *
 * Hai thứ nằm chung một khối nhưng KHÔNG chung một ô chữ. Nhét link vào thẳng
 * ghi chú thì chữ máy ghi lẫn chữ bạn viết: sửa ghi chú có thể xoá nhầm link,
 * và mỗi lần hỏi lại là ô ghi chú dài thêm một đoạn. Để rời thì mỗi bên một
 * việc, và cái nút mở nằm đúng chỗ mắt đang nhìn.
 *
 * @param {string} chu    ghi chú tự viết (có thể rỗng)
 * @param {{url:string, ts:number}} [hoiAi]  đoạn chat Gemini gần nhất
 */
function khoiGhiChu(chu, hoiAi) {
  const box = el("div", "mynote");
  const h = el("div", "nh");
  h.appendChild(ic("note-pencil", { size: 13 }));
  h.appendChild(el("span", null, T("Ghi chú của bạn")));
  box.appendChild(h);
  if (chu) box.appendChild(el("div", null, chu));
  if (hoiAi && hoiAi.url) {
    const hang = el("div", "hoiai");
    hang.appendChild(ic("sparkle", { size: 13 }));
    let ngay = "";
    try { ngay = new Date(hoiAi.ts).toLocaleDateString("vi-VN"); } catch (e) { ngay = ""; }
    hang.appendChild(el("span", "nhan", T("Hỏi Gemini") + (ngay ? " \u00b7 " + ngay : "")));
    const mo = el("button", "chip nho", T("Mở"));
    mo.type = "button";
    mo.title = hoiAi.url;
    mo.addEventListener("click", (ev) => { ev.stopPropagation(); MO_LINK(hoiAi.url); });
    hang.appendChild(mo);
    box.appendChild(hang);
  }
  return box;
}

// Mở lại trang nguồn trong trình duyệt hệ thống; đính kèm Text Fragment
// (#:~:text=…) để Chrome tự cuộn tới và tô sáng đúng vị trí đã lưu.
function buildTextFragment(src) {
  const s = (src.sel || "").replace(/\s+/g, " ").trim();
  if (!s) return "";
  const enc = encodeURIComponent;
  let core;
  if (s.length <= 60) core = enc(s);
  else {
    const w = s.split(" ");
    if (w.length >= 4) core = enc(w.slice(0, 6).join(" ")) + "," + enc(w.slice(-6).join(" "));
    else core = enc(s.slice(0, 12)) + "," + enc(s.slice(-12));
  }
  let frag = core;
  const pre = (src.prefix || "").split(" ").filter(Boolean).slice(-4).join(" ");
  const suf = (src.suffix || "").split(" ").filter(Boolean).slice(0, 4).join(" ");
  if (pre) frag = enc(pre) + "-," + frag;
  if (suf) frag = frag + ",-" + enc(suf);
  return frag;
}
/* ==================================================================== */
/* Hỏi Gemini                                                           */
/* ==================================================================== */

/**
 * Những thứ `hoi-gemini.js` không tự tính được, phải lấy từ màn này.
 *
 * `tenSo` truyền vào chứ không tự tra: ở sổ tay thì bảng sổ con đã nằm sẵn
 * trong tầm tay, còn ở buổi học thì phải đi hỏi kho — mà chỉ để ghi thêm một
 * dòng "nằm trong sổ X" thì không đáng bắt người ta chờ.
 */
function phuGemini(it, tenSo) {
  const p = {};
  const hv = hanVietOf(it.word);
  if (hv) p.hanViet = hv;
  if (it.dict === "kanji" && it.kanji && window.HanTu) {
    const m = window.HanTu.META(it.kanji);
    if (m) p.chuHan = m;
  }
  try {
    const d = window.Srs.diemTu(it);
    if (d && isFinite(d.tong)) p.diem = { tong: d.tong, ten: d.ten };
  } catch (e) { /* chưa có tiến độ thì thôi */ }
  if (tenSo) p.so = tenSo;
  return p;
}

/**
 * Chép một đoạn dài vào bộ nhớ tạm.
 *
 * WebView của Capacitor phục vụ trang qua https://localhost nên
 * `navigator.clipboard` thường chạy được — nhưng "thường" thì chưa đủ để dựa
 * vào, vì máy Android cũ và WebView bị hạ cấp thì nó vắng mặt. Ngả thứ hai là
 * `execCommand("copy")`: cũ kỹ, đã bị khai tử trên giấy tờ, nhưng vẫn chạy ở
 * đúng những chỗ mà cái mới không có.
 */
async function chepChu(chu) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(chu);
      return true;
    }
  } catch (e) { /* rơi xuống ngả dưới */ }
  try {
    const o = document.createElement("textarea");
    o.value = chu;
    o.setAttribute("readonly", "");
    // Ngoài khung nhìn chứ KHÔNG display:none — ô ẩn hẳn thì không chọn được
    // chữ trong đó, mà không chọn được thì không có gì để chép.
    o.style.cssText = "position:fixed;top:-1000px;left:-1000px;opacity:0";
    document.body.appendChild(o);
    o.select();
    o.setSelectionRange(0, chu.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(o);
    return !!ok;
  } catch (e) { return false; }
}

/**
 * Chép câu hỏi vào bộ nhớ tạm rồi mở Gemini.
 *
 * Bản đầu gửi câu hỏi qua `?q=` trên đường dẫn. Đo thật thì không chạy:
 * gemini.google.com nạp đúng đường dẫn ấy nhưng ô chat vẫn trống trơn. Và
 * hỏng theo kiểu im lặng — trang mở ra bình thường, không báo lỗi gì, người
 * dùng chỉ thấy ô trống và tưởng nút hỏng.
 *
 * Nên bộ nhớ tạm là đường CHÍNH chứ không còn là đường lui. Thêm đúng một
 * thao tác dán, đổi lại thì chắc chắn chạy.
 *
 * Chép hỏng thì KHÔNG mở Gemini. Mở ra một ô trống mà chẳng có gì để dán chỉ
 * làm người ta tưởng đã xong rồi loay hoay ở đầu bên kia.
 */
function coTroLy() {
  return typeof Plugins.NeutronMedia?.openAssistant === "function";
}

// Only pass learning fields to the native assistant. No notebook dump, notes,
// page URLs, settings or provider credentials cross this bridge.
async function hoiTu(it) {
  dungDongHo();
  const word = String(it.word || "").trim().slice(0,4000);
  const example = it.example || it.cauNghe?.cau || it.src?.cau || "";
  const means = Array.isArray(it.means) ? it.means.map(meanToStr).slice(0,6).join(" · ") : it.meaning;
  const context = [word, example, it.reading, means]
    .filter(v => typeof v === "string" && v.trim())
    .map(v => v.replace(/https?:\/\/\S+/gi,"").replace(/\s+/g," ").trim().slice(0,4000)).join("\n");
  try {
    await Plugins.NeutronMedia.openAssistant({context, language:NGU,
      question:T("Giải thích nghĩa, cách đọc và cách dùng. Cho một ví dụ khác.")});
  } catch(e) { toast(T("Không mở được trợ lý AI."), "bad"); }
}

function nutTroLy(it) {
  const b=nutIcon("sparkle",T("Hỏi AI"),"ask-word",19);
  b.setAttribute("aria-label",b.title);
  b.onclick=ev=>{ev.stopPropagation(); hoiTu(it);};
  return b;
}

async function moGemini(it, tenSo) {
  if (!it || !it.word) return;
  if (coTroLy()) return hoiTu(it);
  dungDongHo();                 // sang Gemini đọc thì cũng thôi là truy xuất
  const loi = window.HoiGemini.loiHoi(it, phuGemini(it, tenSo));
  if (!(await chepChu(loi))) {
    toast(T("Không chép được câu hỏi vào bộ nhớ tạm — bấm lại một lần nữa."), "bad");
    return;
  }
  const url = window.HoiGemini.GOC_URL;
  // "_system" = giao cho trình duyệt của máy, giống hệt nút mở nguồn. Mở trong
  // chính WebView thì Google chặn đăng nhập, mà không đăng nhập thì Gemini
  // không dùng được.
  try { window.open(url, "_system"); }
  catch (e) { try { window.open(url, "_blank"); } catch (e2) { location.href = url; } }
  // Trên điện thoại không có Ctrl+V — nói đúng thao tác thật của máy cảm ứng.
  toast(T("Đã chép câu hỏi — sang Gemini, chạm giữ vào ô chat rồi chọn Dán."));
}

/** Nút "hỏi Gemini" trong thẻ sổ tay. Thẻ học dùng nút riêng ở HTML (#stGemini). */
function nutGemini(it, tenSo) {
  if (coTroLy()) return nutTroLy(it);
  const b = nutIcon("sparkle", T("Hỏi Gemini về từ này kèm ngữ cảnh đã lưu"), "gemini", 18);
  b.addEventListener("click", (ev) => { ev.stopPropagation(); moGemini(it, tenSo); });
  return b;
}

/**
 * Chuẩn hoá một đường link nguồn người dùng dán vào, và CHỮA link đã lưu sai.
 *
 * Bản cũ gặp thứ gì không bắt đầu bằng http(s):// cũng gắn "https://" lên đầu — kể cả
 * `file:///Users/.../x.pdf` của một PDF trên ổ đĩa, thành `https://file///Users/...` rồi không mở
 * được nữa. Giờ: đã có scheme (file:, http:, https:, chrome-extension:…) thì giữ nguyên; chỉ link
 * trần kiểu `example.com/trang` mới được thêm https://. Link đã lưu hỏng đúng kiểu trên
 * (`https://file///…`, `https://file:///…`, `http://file/…`) được trả về dạng `file:///…`.
 */
function chuanHoaUrl(u) {
  let s = String(u || "").trim();
  if (!s) return "";
  const hong = /^https?:\/\/file:?\/+(.*)$/i.exec(s);
  if (hong) return "file:///" + hong[1].replace(/^\/+/, "");
  // Đường dẫn trần của máy: Windows `C:\Users\a b.pdf` hoặc macOS/Linux `/Users/a b.pdf` → file:///…
  if (/^[a-z]:[\\/]/i.test(s)) return "file:///" + encodeURI(s.replace(/\\/g, "/")).replace(/#/g, "%23");
  if (/^\/[^/]/.test(s)) return "file://" + encodeURI(s);
  if (/^[a-z][a-z0-9+.\-]*:/i.test(s) && !/^[a-z0-9.\-]+:\d+(\/|$)/i.test(s)) return s;   // đã có scheme (không phải host:port)
  return "https://" + s;
}

function openSourceExt(it) {
  if (window.NeutronMediaOpenSource && window.NeutronMediaOpenSource(it)) return;
  // Link đã lưu sai kiểu `https://file///…` thì chữa lại trước khi mở.
  if (it && it.src && it.src.url) { const u = chuanHoaUrl(it.src.url); if (u !== it.src.url) it = Object.assign({}, it, { src: Object.assign({}, it.src, { url: u }) }); }
  // Dừng ĐỒNG HỒ Ở ĐÂY, không ở từng nút: mọi đường mở nguồn đều đi qua đây.
  // Đặt ở nút thì sớm muộn có một lối quên, và quên thì không có gì báo.
  dungDongHo();
  if (!it.src || !it.src.url) return;
  const base = it.src.url;
  const frag = buildTextFragment(it.src) || encodeURIComponent((it.word || "").slice(0, 60));
  const url = base.indexOf("#") >= 0 ? base + ":~:text=" + frag : base + "#:~:text=" + frag;
  try { window.open(url, "_system"); }
  catch (e) { try { window.open(url, "_blank"); } catch (e2) { location.href = url; } }
}

// Thêm/sửa/xoá link nguồn bằng tay (dán URL từ thanh địa chỉ trình duyệt).
// Dùng khi trình duyệt lúc chia sẻ không kèm link.
async function addLink(it) {
  const cur = (it.src && it.src.url) || "";
  let url = (prompt('Dán đường link trang nguồn cho “' + it.word + '”\n(để trống rồi OK = xoá link):', cur) || "").trim();
  if (url === cur) return;
  if (url) url = chuanHoaUrl(url);   // tự thêm https:// nếu thiếu; file:// giữ nguyên
  await capNhat((nb) => {
    const e = nb[it.key]; if (!e || e.del) return;
    const ne = Object.assign({}, e, { ts: Date.now() });
    if (!url) {
      delete ne.src;
    } else {
      let title = "";
      try { title = new URL(url).hostname.replace(/^www\./, ""); } catch (e2) {}
      ne.src = { url: url, title: title, sel: (e.src && e.src.sel) || it.word };
    }
    nb[it.key] = ne;
  });
  drawNotebook();
  syncSoon();
}

/**
 * Bồi bản dịch ngữ cảnh cho những mục ĐÃ có trong sổ từ trước.
 *
 * Mở sổ tay là chạy một lượt, mỗi lượt tối đa 12 câu và 3 lượt dịch một lúc —
 * mở sổ vài lần là đủ hết mà không biến việc mở sổ thành mấy trăm lượt gọi mạng.
 * Xong thì vẽ lại sổ để bản dịch hiện ra.
 */
let dangBoiNguCanh = false;
async function boiNguCanhCu() {
  if (dangBoiNguCanh) return;
  dangBoiNguCanh = true;
  try {
    const nb = await getNB();
    const ks = Object.keys(nb).filter((k) => {
      const h = window.CauNghe.hienThi(nb[k]);
      return h && !h.dich;
    }).slice(0, 12);
    let ke = 0, duoc = 0;
    await Promise.all(new Array(Math.min(3, ks.length)).fill(0).map(async () => {
      while (ke < ks.length) {
        try { if (await dichNguCanh(ks[ke++])) duoc++; } catch (e) { /* mục sau */ }
      }
    }));
    if (duoc && manHienTai === "Notebook") drawNotebook();
  } finally { dangBoiNguCanh = false; }
}

/**
 * Sổ tay (Android) — chia làm ba việc để thao tác nhỏ không phải làm lại tất cả:
 *   drawNotebook   : ĐỌC kho + vá dữ liệu cũ, dựng `nbCtx`, rồi vẽ hai phần dưới;
 *   veChipNb       : hàng chip sổ con (số đếm theo từng ngăn);
 *   veDanhSachNb   : đếm + danh sách, VẼ THEO LÔ.
 * Gõ ô lọc, đổi ngăn, xoá, thích, đóng băng chỉ gọi các phần cần thiết thay vì
 * đọc lại kho và dựng lại cả danh sách như bản cũ.
 */
let nbCtx = { items: [], activeItems: [], decks: {}, activeDecks: [] };
let nbRows = [];
let nbQuanSat = null;
const TRANG_HANG_NB = 30;
const chonNb = new Set();

/** Sổ có cần vá dữ liệu cũ không — CHỈ ĐỌC. Xem canVaSoCu bên extension. */
function canVaSoCuNb(nb) {
  for (const k in nb) {
    const e = nb[k];
    if (!e) continue;
    if (Array.isArray(e.means) && e.means.some((m) => typeof m !== "string")) return true;
    if (e.srs && typeof e.srs.lv === "number" && typeof e.srs.ts !== "number") return true;
    if (viDuLanViet(e)) return true;
  }
  return false;
}

/** Ví dụ máy moi mà lẫn tiếng Việt và lọc được (bản người dùng tự sửa thì không đụng). */
function viDuLanViet(e) {
  if (!e || e.del || !e.word || !e.cauNghe || e.cauNghe.sua || !e.cauNghe.cau) return false;
  if (!window.CauNghe.coTiengViet(e.cauNghe.cau)) return false;
  return window.CauNghe.lamSach(e.cauNghe.cau, e.word).doi;
}

async function drawNotebook() {
  let nbTatCa = await getNB();
  if (canVaSoCuNb(nbTatCa)) {
    // Khôi phục các mục cũ bị lưu nghĩa dạng object ("[object Object]") -> chuỗi.
    // Đi qua hàng đợi vì đây cũng là một lượt ghi, và drawNotebook() hay chạy
    // ngay sau một lượt chấm bài. Chỉ vào đây khi THẬT SỰ có mục cần vá: bản cũ
    // lần nào cũng mở một lượt đọc–ghi cả sổ chỉ để quét.
    let daSuaCu = false;
    await capNhat((soTay) => {
      for (const k in soTay) {
        const e = soTay[k];
        if (e && Array.isArray(e.means)) {
          const nm = e.means.map(meanToStr);
          if (nm.some((v, i) => v !== e.means[i])) { e.means = nm; daSuaCu = true; }
        }
        if (viDuLanViet(e)) {
          // Lọc phần tiếng Việt khỏi câu ví dụ; bản dịch cũ gắn với câu cũ nên bỏ để dịch lại.
          const sach = window.CauNghe.lamSach(e.cauNghe.cau, e.word);
          e.cauNghe = { cau: sach.cau, dich: "", ts: Date.now() };
          daSuaCu = true;
        }
        // Đóng dấu mốc cho tiến độ ôn của các mục cũ — xem ghi chú cùng chỗ này
        // bên bản extension. KHÔNG đụng vào `e.ts`.
        if (e && e.srs && typeof e.srs.lv === "number" && typeof e.srs.ts !== "number") {
          e.srs = Object.assign({}, e.srs, { ts: e.ts || 0 });
          daSuaCu = true;
        }
      }
    });
    if (daSuaCu) { syncSoon(); nbTatCa = await getNB(); }
  }
  // Gom các từ cùng ngữ cảnh về MỘT đường nghe (xem CauNghe.nhomChung). Quét thử trên
  // bản vừa đọc; chỉ vào hàng đợi ghi khi thật sự có mục đổi.
  if (window.CauNghe.capNhatNheChung(nbTatCa, true)) {
    await capNhat((nb) => { window.CauNghe.capNhatNheChung(nb); });
    nbTatCa = await getNB();
  }
  // Thu lại URL của lượt vẽ trước rồi bỏ những blob không mục nào còn trỏ tới.
  if (window.Anh) {
    window.Anh.nhaUrl();
    window.Anh.quet(nbTatCa).catch(() => {});
  }
  // Vá furigana cho những mục cũ còn thiếu cách đọc. Chạy nền, xong tới đâu vẽ
  // lại tới đó — mở sổ không phải chờ mạng.
  if (laNhat() && !dangVaFurigana) {
    dangVaFurigana = true;
    vaFurigana(25).then((n) => { dangVaFurigana = false; if (n) drawNotebook(); },
                        () => { dangVaFurigana = false; });
  }
  // Chỉ phần của ngôn ngữ đang bật; dữ liệu bên kia vẫn nằm nguyên trong kho.
  const nb = window.Ngu.locSo(nbTatCa, NGU);
  // Sổ cũ chưa có nhãn ngôn ngữ thì suy từ mục đang dùng nó rồi ghi lại một lần.
  const gan = window.Ngu.ganNguChoSo(await getDecks(), nbTatCa);
  if (gan.doi) { await setDecks(gan.decks); syncSoon(); }
  const decks = window.Ngu.locSoCon(gan.decks, nbTatCa, NGU);

  const items = Object.entries(nb).map(([key, v]) => ({ key, ...v })).sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const activeItems = items.filter((it) => !it.del);
  // Nhớ lại danh sách từ đã có, cho mạng nghĩa ở cả sổ tay lẫn mặt sau thẻ học.
  mucDaLuu = activeItems;
  if (curDeck !== ALL && curDeck !== NONE && curDeck !== LIKE && curDeck !== DISLIKE
      && curDeck !== HANTU && curDeck !== DONGBANG && !deckName(decks, curDeck)) curDeck = ALL;
  const activeDecks = Object.values(decks).filter((d) => !d.del).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  nbCtx = { items, activeItems, decks, activeDecks };
  veChipNb();
  veDanhSachNb(manHienTai === "Notebook" && !!document.querySelector("#nbList .entry"));
}

/** Hàng chip sổ con. Đọc từ `nbCtx`, không đụng tới kho. */
function veChipNb() {
  /* --- hàng chip sổ con --- */
  const { activeItems, decks, activeDecks } = nbCtx;
  const bar = $("deckBar");
  bar.innerHTML = "";
  const countIn = (id) => setIn(activeItems, id).length;
  const denHanIn = (id) => { const now = Date.now(); return setIn(activeItems, id).filter((i) => isDue(i, now)).length; };
  /*
   * Mỗi ngăn là một CẶP: chip để mở ra xem, và nút học của riêng ngăn đó.
   *
   * Buổi học giờ chỉ lấy mục trong ngăn đang mở, nhưng muốn dùng thì phải tự
   * đoán ra luật ấy: bấm ngăn, rồi sang màn Học bấm tiếp. Nút học nằm ngay trên
   * ngăn thì "ôn nhanh đúng chỗ mình muốn" chỉ còn một cú chạm.
   *
   * Chỉ hiện khi ngăn ấy CÓ mục tới hạn: ngăn nào cũng đeo một nút thì hàng ngăn
   * dài gấp đôi mà phần lớn chạm vào chỉ nhận được câu "chưa tới hạn".
   */
  const mk = (id, label, iconTen) => {
    const cum = el("span", "chipgroup");
    const b = el("button", "chip" + (curDeck === id ? " active" : ""));
    b.type = "button";
    b.appendChild(ic(iconTen, { size: 15, weight: curDeck === id ? "solid" : "line" }));
    b.appendChild(el("span", null, label));
    b.appendChild(el("span", "n", String(countIn(id))));
    b.addEventListener("click", () => { curDeck = id; veChipNb(); veDanhSachNb(); });
    cum.appendChild(b);

    const den = denHanIn(id);
    if (den) {
      const h = el("button", "chip hoc");
      h.type = "button";
      h.title = T2("Ôn ngay {n} mục đến hạn trong “{ten}”", { n: den, ten: label });
      h.appendChild(ic("graduation-cap", { size: 14, weight: "solid" }));
      h.appendChild(el("span", "n", String(den)));
      h.addEventListener("click", async (e) => {
        e.stopPropagation();
        // Mở ngăn ra rồi mới sang màn Học: hết buổi quay lại là thấy đúng ngăn
        // vừa ôn, chứ không rơi về danh sách tất cả.
        curDeck = id;
        await drawNotebook();
        show("Study");
        await updateDueButton();
        $("stStart").click();
      });
      cum.appendChild(h);
    }
    bar.appendChild(cum);
  };
  mk(ALL, T("Tất cả"), "list-bullets");
  mk(NONE, T("Chưa phân loại"), "funnel");
  mk(LIKE, T("Thích"), "heart");
  mk(DISLIKE, T("Không thích"), "thumbs-down");
  // Học chữ và học từ là hai buổi khác nhau, nên Hán tự có ngăn riêng. Bên
  // tiếng Anh không có ngăn này.
  if (laNhat()) mk(HANTU, T("Hán tự"), "text-aa");
  /*
   * Ngăn Đóng băng KHÔNG bao giờ mọc nút Học, mà không phải vì có dòng nào
   * đi chặn: `denHanIn` gọi `isDue` → `Srs.denHan`, mà `denHan` đã trả rỗng cho
   * mọi từ đóng băng. Chỉ hiện khi đã có từ nào đóng băng.
   */
  if (countIn(DONGBANG)) mk(DONGBANG, T("Đóng băng"), "snowflake");
  activeDecks.forEach((d) => mk(d.id, d.name, "folder-simple"));

  const add = el("button", "chip add");
  add.type = "button";
  add.appendChild(ic("folder-plus", { size: 15 }));
  add.appendChild(el("span", null, T("Sổ mới")));
  add.addEventListener("click", async () => {
    const name = (prompt(T("Tên sổ con mới:")) || "").trim();
    if (!name) return;
    const d = await getDecks();
    const id = "d_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    d[id] = { id, name, ngu: NGU, ts: Date.now() };
    await setDecks(d); curDeck = id; drawNotebook(); syncSoon();
  });
  bar.appendChild(add);
  $("deckActions").style.display =
    (curDeck !== ALL && curDeck !== NONE && curDeck !== LIKE && curDeck !== DISLIKE
     && curDeck !== HANTU && curDeck !== DONGBANG) ? "" : "none";
}

/** Các mục đang hiện: sau cả ngăn lẫn ô lọc. */
function nbTinhHang() {
  const { activeItems } = nbCtx;
  const kw = $("filter").value.trim().toLowerCase();
  let rows = activeItems;
  if (curDeck === NONE) rows = rows.filter((i) => !i.deck);
  else if (curDeck === LIKE) rows = rows.filter((i) => i.fav === 1);
  else if (curDeck === DISLIKE) rows = rows.filter((i) => i.fav === -1);
  else if (curDeck === HANTU) rows = rows.filter((i) => i.dict === "kanji");
  else if (curDeck === DONGBANG) rows = rows.filter((i) => !!i.dongBang);
  else if (curDeck !== ALL) rows = rows.filter((i) => i.deck === curDeck);
  if (kw) {
    rows = rows.filter((it) =>
      // Có cả furigana của câu: gõ かな tìm được câu, dù trong câu chỉ có chữ Hán.
      (it.word + " " + (it.reading || "") + " " + ((it.ruby || []).join(" ")) + " "
        + (it.means || []).join(" ") + " " + (it.note || ""))
        .toLowerCase().includes(kw));
  }
  return rows;
}

/** Con số trên đầu danh sách + khối thao tác hàng loạt. */
function veDauNb() {
  const { activeItems } = nbCtx;
  const rows = nbTinhHang();
  $("nbCount").textContent = T2("Đang hiện {n} mục", { n: rows.length })
    + (rows.length !== activeItems.length ? " trong " + activeItems.length : "");
  veHangLoat(rows);
  return rows;
}

/**
 * Danh sách, VẼ THEO LÔ: chỉ dựng TRANG_HANG_NB mục rồi dựng tiếp khi cuộn tới
 * gần cuối. Bản cũ dựng DOM cho tất cả các mục (mỗi mục hàng chục phần tử, cả
 * chục nút kèm icon) sau mỗi thao tác — sổ vài trăm từ là cả giây, và trong lúc
 * đó điện thoại đứng hình nên bấm nút nào cũng thấy lag.
 */
function veDanhSachNb(giu) {
  // Chỉ nhận đúng `true` (hàm còn được gắn thẳng làm xử lý sự kiện nhập ô lọc).
  const giuViTri = giu === true;
  const vung = $("scroller");
  const top = giuViTri ? vung.scrollTop : 0;
  const daVe = giuViTri ? document.querySelectorAll("#nbList .entry").length : 0;
  const rows = veDauNb();
  if (chonNb.size) {
    const con = new Set(rows.map((it) => it.key));
    for (const k of Array.from(chonNb)) if (!con.has(k)) chonNb.delete(k);
  }
  nbRows = rows;
  veLoNb(true);
  if (giuViTri) {
    // Vẽ lại sau một thao tác thì giữ nguyên chỗ đang đứng: dựng bù đủ số hàng đã
    // hiện rồi trả thanh cuộn, đừng ném người dùng về đầu danh sách.
    while (nbRows.length && document.querySelectorAll("#nbList .entry").length < Math.min(daVe, 400, nbRows.length)) veLoNb(false);
    vung.scrollTop = top;
  }
  veThanhChonNb();
}

function veLoNb(lai) {
  const list = $("nbList");
  if (nbQuanSat) { nbQuanSat.disconnect(); nbQuanSat = null; }
  if (lai) list.textContent = "";
  else { const cu = $("nbMore"); if (cu) cu.remove(); }
  const { activeItems, decks, activeDecks } = nbCtx;

  if (!nbRows.length) {
    const d = el("div", "empty");
    d.appendChild(ic("notebook", { size: 38 }));
    d.appendChild(el("div", null, activeItems.length
      ? T("Không có mục nào ở đây.")
      : T("Chưa có mục nào. Sang tab Tra từ và bấm Lưu.")));
    list.appendChild(d);
    return;
  }
  const now = Date.now();
  const da = list.querySelectorAll(".entry").length;
  const frag = document.createDocumentFragment();
  for (const it of nbRows.slice(da, da + TRANG_HANG_NB)) frag.appendChild(veHangNb(it, decks, activeDecks, now));
  list.appendChild(frag);
  if (da + TRANG_HANG_NB < nbRows.length) {
    const more = el("button", "list-more", T2("Hiện thêm {n} mục", { n: nbRows.length - da - TRANG_HANG_NB }));
    more.id = "nbMore";
    more.type = "button";
    more.addEventListener("click", () => veLoNb(false));
    list.appendChild(more);
    if ("IntersectionObserver" in window) {
      nbQuanSat = new IntersectionObserver((ds) => {
        if (ds.some((d) => d.isIntersecting)) veLoNb(false);
      }, { rootMargin: "900px 0px" });
      nbQuanSat.observe(more);
    }
  }
}

/** Dựng DOM cho MỘT mục sổ tay. */
function veHangNb(it, decks, activeDecks, now) {
  const row = el("div", "entry" + (it.kind === "sent" || it.jlptExam ? " sent" : "") + (it.dict === "kanji" ? " kanji" : "")
    + (chonNb.has(it.key) ? " chon" : ""));
  row.dataset.key = it.key;
  // Ô chọn thay cho nút xoá từng mục: tích một hoặc nhiều từ rồi xoá một lượt.
  const oChon = el("label", "chon-o");
  const hop = document.createElement("input");
  hop.type = "checkbox";
  hop.checked = chonNb.has(it.key);
  hop.setAttribute("aria-label", T("Chọn từ này"));
  hop.addEventListener("change", () => {
    if (hop.checked) chonNb.add(it.key); else chonNb.delete(it.key);
    row.classList.toggle("chon", hop.checked);
    veThanhChonNb();
  });
  oChon.appendChild(hop);
  row.appendChild(oChon);
  const body = el("div", "body");

  const head = el("div", "head");
  // Cả câu thì furigana nằm TRÊN từng khúc chữ Hán (ruby), không phải một dòng
  // kana chạy dài ở bên cạnh — dòng đó đọc còn mệt hơn đọc chữ Hán.
  const wSpan = el("span", "w" + (laNhat() ? " ja" : ""));
  const rb = (it.ruby && it.ruby.length && window.Kana) ? window.Kana.htmlRuby(it.word, it.ruby) : "";
  if (rb) { wSpan.innerHTML = rb; wSpan.classList.add("co-ruby"); }
  else wSpan.textContent = it.word;
  if (rb && it.docSuy) wSpan.title = T("Cách đọc suy ra từ phiên âm, có thể chưa chuẩn");
  head.appendChild(wSpan);
  if (it.reading) {
    const r = el("span", "r", it.reading);
    // Cách đọc suy từ phiên âm La-tinh có thể trật (ō là おう hay おお?), nên
    // nói thẳng ra thay vì để người học tin nhầm là từ điển bảo thế.
    if (it.docSuy) { r.classList.add("suy"); r.title = T("Cách đọc suy ra từ phiên âm, có thể chưa chuẩn"); }
    head.appendChild(r);
  }
  const spk = nutIcon("speaker-high", T("Phát âm"), "", 18);
  spk.addEventListener("click", () => speak(it.word, it.audio));
  if (it.jlptExam?.skill!=="listening") head.appendChild(spk);
  // Ghi âm nằm NGAY CẠNH nút phát âm: nghe mẫu rồi đọc lại là một mạch, tách
  // hai nút ra hai chỗ thì mỗi vòng đọc theo lại phải đi tìm.
  head.appendChild(cumGhiAm(it.key));
  head.appendChild(favButtons(it));
  head.appendChild(nutRutOn(it));
  head.appendChild(el("span", "tag", dirLabel(it.dict,it.meaningLanguage)));
  if (it.mEdit) {
    const t = el("span", "tag edited");
    t.appendChild(ic("pencil-simple", { size: 12 }));
    t.appendChild(el("span", null, T("đã sửa")));
    head.appendChild(t);
  }
  // Điểm và hạn ôn đi cùng một chỗ — xem ghi chú cùng chỗ này bên bản
  // extension. Chip bấm được: mở bảng bốn đường và ôn ngay bài còn lại.
  head.appendChild(chipDiem(it, now));
  body.appendChild(head);

  const hvS = !it.jlptExam && hanVietOf(it.word);
  if (hvS) body.appendChild(el("div", "hv", T2("Hán Việt: {am}", { am: hvS })));
  if (it.dict === "kanji") {
    const km = window.HanTu.META(it.kanji);
    if (km) body.appendChild(el("div", "t-tiny faint", km));
  }
  if (it.means && it.means.length) body.appendChild(el("div", "m", it.means.slice(0, 4).join("; ")));
  // Ngữ cảnh + bản dịch NGAY SAU nghĩa.
  const ngc = khoiNguCanh(it, false);
  if (ngc) body.appendChild(ngc);
  if (it.jlptExam) window.JlptExam.context(body, it);
  if (coGhiChu(it)) body.appendChild(khoiGhiChu((it.note || "").trim(), it.hoiAi));
  if (it.anh && it.anh.length) {
    const hangAnh = el("div", "anh-hang");
    it.anh.forEach((f) => hangAnh.appendChild(oAnh(f, false)));
    body.appendChild(hangAnh);
  }

  if (it.src && it.src.url) {
    const meta = el("div", "meta");
    const s = el("span", "srcline");
    let hostn = it.src.url;
    try { hostn = new URL(it.src.url).hostname.replace(/^www\./, ""); } catch (e) {}
    s.appendChild(ic("link-simple", { size: 13 }));
    s.appendChild(el("span", null, hostn));
    meta.appendChild(s);
    body.appendChild(meta);
  }

  /* --- hàng nút điều khiển --- */
  const ctl = el("div", "ctl");

  const sel = document.createElement("select");
  sel.style.cssText = "font-size:12.5px;padding:8px 9px;border-radius:var(--r-xs)";
  const o0 = document.createElement("option");
  o0.value = NONE; o0.textContent = T("Chưa phân loại");
  sel.appendChild(o0);
  activeDecks.forEach((d) => {
    const o = document.createElement("option");
    o.value = d.id; o.textContent = d.name;
    sel.appendChild(o);
  });
  sel.value = it.deck && deckName(decks, it.deck) ? it.deck : NONE;
  sel.addEventListener("change", async () => {
    /* Từ đang nằm trong nhóm đã tick thì cả nhóm đi cùng. */
    const keys = chonNb.has(it.key) && chonNb.size > 1 ? Array.from(chonNb) : [it.key];
    const dich = sel.value;
    await capNhat((nb) => {
      for (const k of keys) {
        const e = nb[k]; if (!e) continue;
        const ne = Object.assign({}, e, { ts: Date.now() });
        if (dich === NONE) delete ne.deck; else ne.deck = dich;
        nb[k] = ne;
      }
    });
    for (const k of keys) {
      const m = nbCtx.items.find((x) => x.key === k);
      if (!m) continue;
      if (dich === NONE) delete m.deck; else m.deck = dich;
      taiChoNb(m);
    }
    syncSoon();
  });
  ctl.appendChild(sel);

  // Hỏi Gemini đứng ĐẦU hàng: mấy nút còn lại đều là sửa cái đã có, nút này
  // là đi hỏi thêm — việc khác loại, và là việc hay cần nhất lúc gặp lại một
  // từ mà không nhớ nó nằm trong câu nào.
  ctl.appendChild(nutGemini(it, deckName(decks, it.deck)));

  // MỘT nút sửa cho mọi thứ: nghĩa, câu ví dụ, ghi chú, ảnh.
  const sua = nutIcon("pencil-simple", T("Sửa nghĩa, câu ví dụ, ghi chú"), it.note ? "on" : "", 18);
  sua.addEventListener("click", () => moSua(it, "trans"));
  ctl.appendChild(sua);

  const lk = nutIcon("link-simple", it.src && it.src.url ? T("Mở lại trang nguồn") : T("Thêm link nguồn"),
    it.src && it.src.url ? "on" : "", 18);
  lk.addEventListener("click", () => { if (it.src && it.src.url) openSourceExt(it); else addLink(it); });
  // Giữ lâu trên nút link để sửa/xoá link — đỡ phải thêm một nút nữa vào hàng
  // vốn đã chật trên màn hình điện thoại.
  let giu = null;
  lk.addEventListener("touchstart", () => { giu = setTimeout(() => addLink(it), 550); }, { passive: true });
  ["touchend", "touchcancel", "touchmove"].forEach((ev) =>
    lk.addEventListener(ev, () => clearTimeout(giu), { passive: true }));
  ctl.appendChild(lk);
  body.appendChild(ctl);
  row.appendChild(body);
  return row;
}

$("filter").addEventListener("input", veDanhSachNb);

/* ==================================================================== */
/* Chọn nhiều + xoá hàng loạt (sổ tay)                                   */
/* ==================================================================== */
/*
 * Thay cho nút thùng rác trên từng hàng — nút ấy nằm sát mấy nút sửa nên dễ chạm
 * nhầm, và buộc xoá từng từ một. Giờ: tích ô ở đầu hàng (một hoặc nhiều từ), thanh
 * hành động hiện lên, bấm "Xoá" là xoá luôn (không hỏi lại, có "Hoàn tác"). Cả loạt
 * trong MỘT lượt ghi, màn hình đổi ngay (hàng biến mất trước, ghi đĩa sau).
 * Chế độ HỌC có nút xoá riêng ("Đã thuộc hẳn") và giữ nguyên.
 */
function veThanhChonNb() {
  const o = $("thanhChon");
  if (!o) return;
  const n = chonNb.size;
  // Chỉ hiện ở màn Sổ tay: sang tab khác thì thanh này vô nghĩa (và còn che nút).
  o.style.display = (n && manHienTai === "Notebook") ? "" : "none";
  if (!n) return;
  $("chonSo").textContent = T2("Đã chọn {n}", { n });
  const tatCa = nbRows.length && nbRows.every((it) => chonNb.has(it.key));
  $("chonTatCa").textContent = tatCa ? T("Bỏ chọn tất cả") : T2("Chọn tất cả ({n})", { n: nbRows.length });
}

function chonTatCaNb(bat) {
  if (bat) nbRows.forEach((it) => chonNb.add(it.key)); else chonNb.clear();
  document.querySelectorAll("#nbList .entry").forEach((r) => {
    const co = chonNb.has(r.dataset.key);
    r.classList.toggle("chon", co);
    const h = r.querySelector(".chon-o input");
    if (h) h.checked = co;
  });
  veThanhChonNb();
}

/** Sửa xong MỘT mục thì chỉ dựng lại đúng hàng đó + các con số, khỏi vẽ lại cả sổ. */
function taiChoNb(it) {
  const r = document.querySelector('#nbList .entry[data-key="' + CSS.escape(it.key) + '"]');
  nbCtx.activeItems = nbCtx.items.filter((x) => !x.del);
  mucDaLuu = nbCtx.activeItems;
  veChipNb();
  nbRows = veDauNb();
  if (r) {
    if (nbRows.some((x) => x.key === it.key)) {
      r.replaceWith(veHangNb(it, nbCtx.decks, nbCtx.activeDecks, Date.now()));
    } else { chonNb.delete(it.key); r.remove(); }
  }
  if (!nbRows.length) veLoNb(true);
  veThanhChonNb();
}

async function xoaCacMucNb(keys) {
  const bo = new Set(keys);
  if (!bo.size) return;
  const tenDau = ((nbCtx.items.find((it) => bo.has(it.key)) || {}).word) || "";

  // 1) Màn hình đổi ngay
  for (const it of nbCtx.items) if (bo.has(it.key)) it.del = true;
  nbCtx.activeItems = nbCtx.items.filter((x) => !x.del);
  mucDaLuu = nbCtx.activeItems;
  bo.forEach((k) => chonNb.delete(k));
  const list = $("nbList");
  list.querySelectorAll(".entry").forEach((r) => { if (bo.has(r.dataset.key)) r.remove(); });
  veChipNb();
  nbRows = veDauNb();
  if (!nbRows.length) veLoNb(true);
  else if (list.querySelectorAll(".entry").length < Math.min(TRANG_HANG_NB, nbRows.length)) veLoNb(false);
  veThanhChonNb();

  // 2) Ổ đĩa — một lượt ghi cho cả loạt
  const cu = {};
  try {
    await capNhat((nb) => {
      bo.forEach((k) => {
        if (nb[k] && !nb[k].del) { cu[k] = nb[k]; nb[k] = window.Muc.biaMo(nb[k]); }
      });
    });
  } catch (e) {
    toast(T("Không xoá được — đã nạp lại sổ tay."), "bad");
    await drawNotebook();
    return;
  }
  syncSoon(); refreshNotifications();
  const n = Object.keys(cu).length;
  toast(n === 1 ? T2("Đã xoá “{tu}”", { tu: tenDau.slice(0, 24) }) : T2("Đã xoá {n} từ", { n }),
    null, n ? { chu: T("Hoàn tác"), lam: async () => {
      await capNhat((nb) => { for (const k in cu) nb[k] = Object.assign({}, cu[k], { ts: Date.now() }); });
      await drawNotebook(); syncSoon(); refreshNotifications();
      toast(T("Đã khôi phục"));
    } } : null);
}

/*
 * Cử chỉ trên hàng sổ tay (hang-vuot.js): chạm đúp = sửa nghĩa, vuốt phải = xoá nhanh (vẫn có
 * Hoàn tác), vuốt trái = mở link nguồn. Đi qua đúng các hàm mà nút trên hàng đang dùng.
 */
const muc1Nb = (hang) => nbCtx.items.find((x) => x.key === hang.dataset.key && !x.del);
window.HangVuot.gan($("nbList"), {
  nhanPhai: T("Xoá"), nhanTrai: T("Mở link"),
  duocTrai: (hang) => { const it = muc1Nb(hang); return !!(it && it.src && it.src.url); },
  phai: (hang) => { const it = muc1Nb(hang); if (it) xoaCacMucNb([it.key]); },
  trai: (hang) => {
    const it = muc1Nb(hang);
    if (!it) return;
    if (it.src && it.src.url) openSourceExt(it);
    else toast(T("Từ này chưa có link nguồn"), "bad");
  },
  nhanDoi: (hang) => { const it = muc1Nb(hang); if (it) moSua(it, "trans"); }
});

$("chonTatCa").addEventListener("click", () =>
  chonTatCaNb(!(nbRows.length && nbRows.every((it) => chonNb.has(it.key)))));
$("chonBo").addEventListener("click", () => chonTatCaNb(false));
// Bấm Xoá là XOÁ NGAY, không hỏi lại; lỡ tay thì có "Hoàn tác" trên thông báo.
$("chonXoa").addEventListener("click", () => xoaCacMucNb(Array.from(chonNb)));


$("renameDeck").addEventListener("click", async () => {
  const decks = await getDecks(); const cur = deckName(decks, curDeck) || "";
  const name = (prompt(T("Đổi tên sổ:"), cur) || "").trim(); if (!name || name === cur) return;
  decks[curDeck] = Object.assign({}, decks[curDeck], { name, ts: Date.now() });
  await setDecks(decks); drawNotebook(); syncSoon();
});
$("deleteDeck").addEventListener("click", async () => {
  const decks = await getDecks(); const nm = deckName(decks, curDeck);
  if (!confirm(T2('Xoá sổ "{name}"? Mục trong sổ sẽ về "Chưa phân loại".',{name:nm}))) return;
  const cu = curDeck;
  await capNhat((nb) => {
    const now = Date.now();
    for (const k in nb) if (nb[k].deck === cu) { const e = Object.assign({}, nb[k], { ts: now }); delete e.deck; nb[k] = e; }
    decks[cu] = { id: cu, name: nm, del: true, ts: now };
  });
  await setDecks(decks); curDeck = ALL; drawNotebook(); syncSoon();
});

/* --- cấu hình đồng bộ --- */
async function saveShared() {
  await Store.set("syncChung", {url:$("syncUrl").value.trim(),token:$("syncToken").value.trim(),unified:true});
  window.Ngu.nhanCfg(await layCfg());
  $("syncStatus").textContent = T("Đã lưu cấu hình.");
  resumeSync();
}
$("saveCfg").addEventListener("click", saveShared);
$("gopCloud").addEventListener("click", async () => {
  try {
    await saveShared();
    await syncNow(NGU,true);
    $("gopStatus").textContent = T("Đã gộp dữ liệu.");
    await drawNotebook();
  } catch (err) { $("gopStatus").textContent = err.message; }
});
$("syncNow").addEventListener("click", async () => {
  $("syncStatus").textContent = T("Đang đồng bộ…");
  try {
    const n = await syncNow();
    $("syncStatus").textContent = T2("Đã đồng bộ · {n} mục · {gio}", { n: n, gio: new Date().toLocaleTimeString() });
    drawNotebook(); veChuoiNgay(); refreshNotifications();
  } catch (e) {
    $("syncStatus").textContent = T2("Lỗi: {loi}", { loi: (e && e.message) || e });
  }
});

/* --- nhắc học --- */
$("notifOn").addEventListener("click", async () => {
  await Store.set("notifCfg", { on: true, asked: false, since: Date.now() });
  const enabled=await refreshNotifications(true);
  $("notifStatus").textContent = T(enabled ? "Đã bật nhắc học tự động." : "Hãy cho phép thông báo trong cài đặt điện thoại.");
});
$("notifOff").addEventListener("click", async () => {
  await Store.set("notifCfg", { on: false });
  await refreshNotifications();
  $("notifStatus").textContent = T("Đã tắt nhắc nhở.");
});

/* --- bảng hướng dẫn đọc IPA --- */

/**
 * Dựng bảng IPA một lần rồi thôi (dataset.filled): bảng có gần trăm dòng, mở
 * đóng liên tục mà dựng lại mỗi lần thì thấy khựng ngay trên máy yếu.
 */
function fillIpaGuide() {
  const box = $("ipaGuideBody");
  if (!box || box.dataset.filled) return;
  const G = window.IPA_GUIDE;
  if (!G) return;
  const sec = (title, list) => {
    const h = el("div", "eyebrow", title);
    h.style.marginTop = "10px";
    box.appendChild(h);
    list.forEach((it) => {
      const row = el("div", "legrow");
      row.style.cssText = "padding:7px 0;border-bottom:1px solid var(--line-soft)";
      row.appendChild(el("span", "ls", it.s));
      const info = el("div", "grow");
      info.appendChild(el("div", null, T(it.vi)));
      info.appendChild(el("div", "le t-tiny", it.ex + " " + it.ipa));
      row.appendChild(info);
      const spk = nutIcon("speaker-high", T("Nghe ví dụ"), "", 18);
      spk.addEventListener("click", () => speak(it.ex));
      row.appendChild(spk);
      box.appendChild(row);
    });
  };
  sec(T("Nguyên âm"), G.VOWELS);
  sec(T("Nguyên âm đôi"), G.DIPH);
  sec(T("Phụ âm"), G.CONS);
  sec(T("Dấu nhấn & độ dài"), G.MARKS);
  box.dataset.filled = "1";
}
$("ipaBox").addEventListener("toggle", () => { if ($("ipaBox").open) fillIpaGuide(); });

$("creditBtn").addEventListener("click", () => $("aboutSheet").classList.add("show"));
$("abClose").addEventListener("click", () => $("aboutSheet").classList.remove("show"));
$("aboutSheet").addEventListener("click", (e) => {
  if (e.target.id === "aboutSheet") e.target.classList.remove("show");
});

/* ==================================================================== */
/* Màn Học                                                              */
/* ==================================================================== */

let session = { queue: [], done: 0, again: 0, deleted: 0 };
let lastDeleted = null;

/**
 * Các mục nằm trong một ngăn. Một chỗ duy nhất trả lời câu "ngăn này có gì", để
 * cái ĐẾM trên chip, cái HỌC của ngăn đó và danh sách đang hiện không bao giờ
 * nói ba con số khác nhau.
 */
function setIn(list, id) {
  if (id === ALL) return list;
  if (id === NONE) return list.filter((i) => !i.deck);
  if (id === LIKE) return list.filter((i) => i.fav === 1);
  if (id === DISLIKE) return list.filter((i) => i.fav === -1);
  if (id === HANTU) return list.filter((i) => i.dict === "kanji");
  /*
   * Từ đóng băng VẪN NẰM TRONG "Tất cả" — ngăn này là một lối xem, không
   * phải một chỗ cất. Ẩn chúng đi thì có từ "biến mất" khỏi sổ và khỏi ô
   * tìm kiếm, rồi vài tháng sau người ta tưởng mình đã xoá nhầm.
   */
  if (id === DONGBANG) return list.filter((i) => !!i.dongBang);
  return list.filter((i) => i.deck === id);
}

/** Tên đọc được của một ngăn dựng sẵn (sổ con thì hỏi deckName). */
function nhanNgan(id) {
  if (id === NONE) return T("Chưa phân loại");
  if (id === LIKE) return T("Thích");
  if (id === DISLIKE) return T("Không thích");
  if (id === HANTU) return T("Hán tự");
  if (id === DONGBANG) return T("Đóng băng");
  return "";
}

/**
 * Các mục đến hạn ôn — CHỈ trong ngăn đang mở.
 *
 * Trước đây hàm này đọc cả sổ, nên bấm vào một sổ con rồi sang màn Học vẫn ra
 * nguyên cả sổ tay: người ta muốn ôn nhanh đúng một thư mục thì không có cách
 * nào làm được.
 */
/**
 * Hàng đợi của một buổi học: mỗi phần tử là một cặp (mục, ĐƯỜNG), không phải
 * một mục. Một từ có thể đến hạn ở đường nhìn mà chưa đến hạn ở đường nghe.
 */
/* -------------------------------------------------------------------- */
/* Ôn kèm cả cụm                                                         */
/* -------------------------------------------------------------------- */
/**
 * Hàng đợi của một buổi học: mảng các KHỐI, mỗi khối là các thẻ của MỘT từ.
 *
 * Mỗi từ chỉ có một đường tới hạn mỗi lần (Srs.denHan), nên một khối thường chỉ có
 * một thẻ. Vẫn trả về khối để `startStudy` xáo theo khối như trước.
 *
 * @returns {Array<Array>} mỗi phần tử là một khối thẻ
 */
function hangDoiKhoi(scopeList) {
  const now = Date.now();
  const khoi = [];
  for (const it of scopeList) {
    if (it.del) continue;
    const han = window.Srs.denHan(it, now);
    if (han.length) khoi.push(han.map((d) => Object.assign({}, it, { _d: d })));
  }
  if (NGU === "ja") for (const q of (window.StudyGrammar?.queue(scopeList) || [])) khoi.push([q]);
  return khoi;
}

async function currentDueKhoi() {
  const nb = await getNBNgu();
  const ds = Object.entries(nb).map(([key, v]) => ({ key, ...v })).filter((it) => !it.del);
  return hangDoiKhoi(setIn(ds, curDeck));
}

/** Bản phẳng, cho nút đếm. Không kéo cụm — nút phải đếm đúng số tới hạn thật. */
async function currentDue() {
  const nb = await getNBNgu();
  const now = Date.now();
  const ds = Object.entries(nb).map(([key, v]) => ({ key, ...v })).filter((it) => !it.del);
  const ra = [];
  for (const it of setIn(ds, curDeck)) {
    for (const d of window.Srs.denHan(it, now)) ra.push(Object.assign({}, it, { _d: d }));
  }
  if (NGU === "ja") ra.push(...window.StudyGrammar.queue(setIn(ds, curDeck)));
  return ra;
}

async function updateDueButton() {
  const due = await currentDue();
  refreshStudyPlan();
  if (session.queue.length) return;   // đang học dở thì đừng đụng vào phần thân
  const view = await theoDoi.xem();
  $("stIdleIcon").innerHTML = window.Icon(due.length ? "graduation-cap" : "seal-check",
    { size: 52, weight: "duo" });
  // Nói thẳng buổi học sắp tới lấy mục ở đâu. Chỉ ghi "Có 5 mục đến hạn" thì
  // đang mở một sổ con mà nhìn vào, người ta vẫn tưởng đó là cả sổ tay.
  const dsSo = await getDecks();
  const tenNgan = curDeck === ALL ? "" : (deckName(dsSo, curDeck) || nhanNgan(curDeck));
  $("stIdleTitle").textContent = due.length
    ? (tenNgan ? T2("Tổng đang chờ: {n} bài ôn ({words} từ/câu).", { n: due.length, words:new Set(due.map(it=>it.key)).size }) + " · " + tenNgan
               : T2("Tổng đang chờ: {n} bài ôn ({words} từ/câu).", { n: due.length, words:new Set(due.map(it=>it.key)).size }))
    : (tenNgan ? T2("“{ten}” không còn mục nào đến hạn", { ten: tenNgan })
               : T("Không còn mục nào đến hạn"));
  $("stIdleSub").textContent = view.homNay.dat
    ? T2("Hôm nay đã đạt mục tiêu {dich} lượt. Chuỗi {n} ngày.", { dich: view.goal, n: Math.max(1, view.chuoi.hienTai) })
    : T2("Ôn thêm {n} lượt nữa là đạt mục tiêu hôm nay.", { n: view.homNay.conLai });
  $("stStart").disabled = due.length === 0;
  $("stIdleSub").textContent = await adaptiveSummaryText();
  refreshStudyPlan();
}

/**
 * Làm tươi bản chụp cả sổ (`mucDaLuu`) trước buổi học: bài điền khuyết lấy từ nhiễu ở đó,
 * mà vào thẳng màn Học thì chưa ai vẽ sổ tay nên bản chụp có thể còn trống.
 */
async function napMucDaLuu() {
  const nb = await getNBNgu();
  mucDaLuu = Object.entries(nb).map(([key, v]) => ({ key, ...v })).filter((it) => !it.del);
}

let studyLaunchVersion = 0, studyLaunching = false;
async function launchStudy(makeQueue, extra = false) {
  if(studyLaunching)return;
  studyLaunching = true;
  const version=++studyLaunchVersion,button=$("stStart");
  button.disabled=true;button.setAttribute("aria-busy","true");
  try {
    await napMucDaLuu();
    const nb=await getNBNgu();
    const fresh=Object.entries(nb).map(([key,v])=>({key,...v})).filter(it=>!it.del);
    const queue=makeQueue(setIn(fresh,curDeck));
    if(!queue.length){toast(T("Không có mục nào đến hạn. Quay lại sau nhé!"));return;}
    const selected=await prepareAdaptiveQueue(queue,extra);
    if(version!==studyLaunchVersion||!selected.queue.length)return;
    window.StudyShiro.reset();
    session={queue:selected.queue,adaptive:selected,adaptiveSpent:0,done:0,again:0,deleted:0};
    lastDeleted=null;baiDien=null;tiepBaiDien=null;
    $("stUndo").style.display="none";
    $("stIdle").style.display="none";$("stBody").style.display="";
    $("stStart").style.display="none";
    if($("stStartDuong"))$("stStartDuong").style.display="none";
    showCard();
  } catch(error) {
    console.error("Study entry failed",error);
    toast(T("Chưa mở được bài học. Hãy thử lại."),"bad");
  } finally {
    studyLaunching=false;button.disabled=false;button.removeAttribute("aria-busy");
    refreshStudyPlan();
  }
}
function startAdaptiveExtra(){return launchStudy(scope=>hangDoiKhoi(scope).flat(),true);}
$("stStart").addEventListener("click",()=>launchStudy(scope=>hangDoiKhoi(scope).flat()));

/**
 * Hàng đợi của "Ôn từng đường" — xem bản extension. Mỗi từ tới hạn ở một trong
 * các đường `ds` thành MỘT thẻ, và chỉ lấy thẻ ĐÃ tới hạn.
 */
function hangDoiDuong(scopeList, ds) {
  if (ds.includes("grammar")) return NGU === "ja" ? window.StudyGrammar.queue(scopeList) : [];
  const now = Date.now();
  const ra = [];
  for (const it of scopeList) {
    if (it.del) continue;
    const d = window.AdaptiveStudy.order(ds.filter(t=>window.Srs.denHanDuong(it,t,now)).map(t=>({...it,_d:t})),now)[0]?._d;
    if (d) ra.push(Object.assign({}, it, { _d: d }));
  }
  return ra;
}

async function startStudyDuong() {
  try {
    const snap=await readAdaptiveSnapshot(true);
    window.DuongRiengUI.mo(
      ds=>{
        const queue=hangDoiDuong(snap.scope,ds);
        const selected=window.AdaptiveStudy.select(queue,snap.state,snap.events,Date.now(),true,snap.inventory);
        return {count:selected.queue.length,total:queue.length};
      },
      ds=>launchStudy(scope=>hangDoiDuong(scope,ds),true));
  } catch(error) {
    console.error("Study routes failed",error);
    toast(T("Chưa mở được bài học. Hãy thử lại."),"bad");
  }
}
if ($("stStartDuong")) $("stStartDuong").addEventListener("click", startStudyDuong);

/**
 * Buổi ôn của MỘT từ, mở thẳng từ chip điểm.
 *
 * Dùng lại nguyên bộ máy của buổi học thường — xem ghi chú bên bản extension.
 * Bản Android khác một chỗ, và chỗ ấy đủ sức làm hỏng việc trong im lặng:
 *
 *   - Màn học ở đây là một VIEW chứ không phải lớp phủ như bên extension, nên
 *     phải show("Study") rồi mới dọn phần chờ. Thiếu bước ấy thì buổi học dựng
 *     xong mà màn hình vẫn đứng nguyên ở sổ tay.
 *
 * @param {string[]} ds tên các đường sẽ ôn, theo đúng thứ tự
 */
async function hocRieng(it, ds) {
  await napMucDaLuu();
  window.StudyShiro.reset();
  session = { queue: ds.map((d) => Object.assign({}, it, { _d: d })),
              done: 0, again: 0, deleted: 0, rieng: it.key };
  lastDeleted = null;
  show("Study");
  $("stUndo").style.display = "none";
  $("stIdle").style.display = "none";
  $("stBody").style.display = "";
  $("stStart").style.display = "none";
  if ($("stStartDuong")) $("stStartDuong").style.display = "none";
  showCard();
}

/**
 * Dòng tiến trình trên mặt thẻ học.
 *
 * Tách ra thành hàm riêng vì có hai chỗ cần vẽ nó: lúc đổi thẻ, và lúc chạm
 * "Tắt mạng nghĩa" ngay trên thẻ — tắt là trọng số chia lại nên ĐIỂM ĐỔI NGAY,
 * mà con số cũ nằm nguyên đó thì trông như nút không ăn.
 */
function veTienTrinh(it) {
  /*
   * Nói luôn ĐANG KIỂM ĐƯỜNG NÀO và từ này đang được mấy điểm.
   *
   * Từ khi mỗi đường một lịch riêng, cùng một từ có thể hiện ra dưới bốn kiểu
   * đề khác nhau. Không nói ra thì người học gặp đề nghe của một từ mình vừa
   * làm đề nhìn hôm qua và tưởng app hỏi lặp. Còn con số điểm thì đây là chỗ
   * nó cần có mặt nhất: ngay lúc người ta đang bỏ công ra làm cho nó lên.
   */
  const dTu = window.Srs.diemTu(it);
  $("stProg").textContent =
    T2("Còn {n} mục · đã xong {xong}", { n: session.queue.length, xong: session.done })
    + "\u3000·\u3000" + (it.jlptExam ? "JLPT · "+window.JlptExam.t(it.jlptExam.skill) : T(window.Srs.TEN_DUONG[it._d || "nhin"] || ""))
    + "\u3000·\u3000" + dTu.tong + "/100"
    // Không nói ra thì gặp một từ CHƯA tới hạn, người học tưởng app hỏi lặp.
    // Mốc là `_cum` chứ không phải `_som` nữa: thẻ này tới hạn của CHÍNH NÓ,
    // cụm chỉ đổi chỗ đứng chứ không thêm lượt ôn nào — gọi là "ôn kèm" thì
    // nói quá điều app vừa làm.
    + (it._cum ? "\u3000·\u3000" + T2("cùng cụm với {t}", { t: it._cum }) : "");
}

function renderStudyFav(it) {
  const box = $("stFav");
  box.innerHTML = "";
  const mk = (val, iconTen, chu) => {
    const on = it.fav === val;
    const b = el("button", "btn sm" + (on ? " tinted" : ""));
    b.type = "button";
    b.innerHTML = window.Icon(iconTen, { size: 17, weight: on ? "solid" : "line" });
    b.appendChild(el("span", "lb", chu));
    b.addEventListener("click", async () => {
      it.fav = await setFav(it.key, val);
      renderStudyFav(it);
    });
    return b;
  };
  box.appendChild(mk(1, "heart", T("Thích")));
  box.appendChild(mk(-1, "thumbs-down", T("Không thích")));

  /*
   * Hai công tắc rút bớt việc cũng nằm ở đây, vì ĐÂY MỚI LÀ LÚC NGHĨ RA.
   *
   * "Mấy từ đồng nghĩa này chẳng dính gì tới từ gốc" và "từ này mình thuộc hẳn
   * rồi" đều là ý nảy ra giữa buổi học, khi đang nhìn chính cái thẻ ấy. Bắt người
   * ta nhớ để lát nữa vào sổ tay tìm lại thì chẳng ai làm.
   */
  const co = (ten, iconTen, bat, chu, chuBat) => {
    const b = el("button", "btn sm" + (bat ? " tinted" : ""));
    b.type = "button";
    b.innerHTML = window.Icon(iconTen, { size: 17, weight: bat ? "solid" : "line" });
    b.appendChild(el("span", "lb", bat ? chuBat : chu));
    b.addEventListener("click", async () => {
      if (await datCo(it.key, ten, !bat)) it[ten] = 1; else delete it[ten];
      renderStudyFav(it);
      veTienTrinh(it);
      await locHangDoiLich();
    });
    return b;
  };
  box.appendChild(co("dongBang", "snowflake", !!it.dongBang,
    T("Đóng băng"), T("Đang đóng băng")));
  box.appendChild(window.LichRiengUI.nut(it, datLichRieng));
}

/** @param {boolean} giuLat  true = vẽ lại thẻ nhưng giữ nguyên trạng thái đã lật */
/* ==================================================================== */
/* Nhịp đọc & lời nhắc tập trung                                        */
/* ==================================================================== */

/** Mặc định; xem nhip-doc.js về việc cụm là gì và vì sao cần nhịp. */
const NHIP_MAC_DINH = { nhip: true, nhipToc: 320, nhacPhut: 0, coVu: true, tach: true };
let CAI_NHIP = Object.assign({}, NHIP_MAC_DINH);

function nhipTocHopLe(v) {
  const n = parseInt(v, 10);
  if (!n) return NHIP_MAC_DINH.nhipToc;
  return Math.max(window.NhipDoc.TOC_MIN, Math.min(window.NhipDoc.TOC_MAX, n));
}

/** Chạy nhịp trên câu ở mặt trước thẻ, nếu người dùng có bật. */
function batNhip() {
  if (!window.NhipDoc) return 0;
  if (CAI_NHIP.nhip === false) { window.NhipDoc.dung(); return 0; }
  // Câu trước, nghĩa sau — đúng thứ tự mắt cần đi.
  return window.NhipDoc.batDau([$("stWord"), $("stMean")], { toc: nhipTocHopLe(CAI_NHIP.nhipToc) });
}

/**
 * Hẹn lại đồng hồ nhắc tập trung. Mốc đếm tính từ lúc gọi — tức là từ lúc mở
 * app, và từ lúc bấm Lưu nếu vừa đổi số phút.
 */
function datLoiNhac() {
  if (!window.NhipDoc) return;
  window.NhipDoc.datNhac(CAI_NHIP.nhacPhut, () => {
    const ngu = NGU;
    const chu = window.NhipDoc.loiNhac(ngu);
    speak(chu, null, ngu);
    // Kèm một dòng chữ: tai nghe đang rút, hay máy không có giọng thứ tiếng
    // đó, thì ít ra mắt vẫn nhận được lời nhắc.
    toast(chu);
  });
}

// Tiếng tách khi bấm nút: gắn MỘT người nghe cho cả trang, hỏi lại cài đặt ở
// từng lượt bấm. Gắn từng nút một thì mỗi nút mới dựng ra sau này lại câm.
if (window.CoVu) window.CoVu.ngheNut(document, () => CAI_NHIP.tach !== false);

const HU_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
const HU_V = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.8l5 5L19.5 7"/></svg>';

/**
 * Dấu X (quên) hoặc dấu V (nhớ) ở góc lời thoại của Shiro.
 *
 * Phần tử dùng lại chứ không dựng mới mỗi lượt: bấm F/J dồn dập thì chỉ khởi
 * động lại hoạt ảnh, không đẻ thêm nút DOM. Không `await` gì cả — hiệu ứng phải
 * ra cùng lúc với cú bấm, trước cả lượt ghi sổ.
 */
function hieuUng(nho) {
  const ban = $("stHieuUng");
  if (!ban) return;
  let hu = ban.firstChild;
  if (!hu) { hu = document.createElement("div"); ban.appendChild(hu); }
  hu.className = "hu " + (nho ? "nho" : "quen");
  hu.innerHTML = nho ? HU_V : HU_X;
  void hu.offsetWidth;                    // buộc tính lại kiểu để hoạt ảnh chạy lại từ đầu
  hu.classList.add("chay");
}

/**
 * Cổ vũ một lượt chấm: tiếng chuông ngay, câu nói sau một nhịp ngắn.
 *
 * Gọi TRƯỚC mọi thứ khác trong grade() và không `await`: người ta bấm là muốn
 * nghe ngay, chờ ghi sổ với đồng bộ xong mới kêu thì tiếng lạc hẳn khỏi cái bấm.
 */
function coVu(nho) {
  if (!window.CoVu || CAI_NHIP.coVu === false) return;
  window.CoVu.chuong(nho);
  const ngu = NGU;
  setTimeout(() => speak(window.CoVu.loi(nho, ngu), null, ngu, { rate: 1.02, pitch: 1.12 }),
             window.CoVu.CHO_NOI);
}

async function napNhip() {
  CAI_NHIP = Object.assign({}, NHIP_MAC_DINH, (await Store.get("nhip")) || {});
  if ($("setNhip")) $("setNhip").checked = CAI_NHIP.nhip !== false;
  if ($("setNhipToc")) $("setNhipToc").value = CAI_NHIP.nhipToc || NHIP_MAC_DINH.nhipToc;
  if ($("setNhac")) $("setNhac").value = CAI_NHIP.nhacPhut || 0;
  if ($("setCoVu")) $("setCoVu").checked = CAI_NHIP.coVu !== false;
  if ($("setTach")) $("setTach").checked = CAI_NHIP.tach !== false;
  datLoiNhac();
}

async function luuNhip() {
  await Store.set("nhip", {
    nhip: $("setNhip").checked,
    nhipToc: nhipTocHopLe($("setNhipToc").value),
    nhacPhut: Math.max(0, Math.min(240, parseInt($("setNhac").value, 10) || 0)),
    coVu: $("setCoVu").checked,
    tach: $("setTach").checked
  });
  await napNhip();
  $("nhipStatus").textContent = T("Đã lưu.");
}
if ($("saveNhip")) $("saveNhip").addEventListener("click", luuNhip);

/*
 * Bấm giờ truy xuất — đo từ lúc thẻ hiện ra tới lúc bấm Nhớ. Quãng này gồm cả
 * thời gian ĐỌC đáp án sau khi lật, nên nó là thời gian truy xuất cộng một hằng
 * số; muốn tín hiệu sạch hơn thì đo tới lúc bấm "Hiện nghĩa".
 */
let mocHienThe = 0;
/**
 * Đồng hồ đã DỪNG ở mốc này (ms). null = đang chạy bình thường.
 *
 * `ms` sinh ra để đo THỌI GIAN TRUY XUẤT — mất bao lâu để moi từ ra khỏi đầu.
 * Mở nguồn ra đọc lại câu gốc, hay sang Gemini hỏi, thì đó không còn là truy
 * xuất nữa — mà đồng hồ thì vẫn chạy. Đọc năm phút rồi bấm Nhớ là lượt ấy
 * được ghi "rất chậm" (`MS_TOI_DA` kẹp ở 60 giây), và `T_NET.rat_cham = 0,85` thì
 * giãn cách CO LẠI — bị phạt vì đã chịu khó đi đọc lại.
 *
 * Dừng HẲN tại lúc rời thẻ chứ không tạm dừng rồi chạy tiếp: quay lại thì đã
 * nhìn thấy ngữ cảnh rồi, phần sau đó cũng chẳng đo được gì nữa.
 */
let msDaDung = null;

/** Dừng đồng hồ ngay tại đây. Gọi nhiều lần thì giữ mốc ĐẦU TIÊN. */
function dungDongHo() {
  window.AdaptiveStudy.pauseClock(true);
  if (msDaDung !== null) return;
  if (mocHienThe) msDaDung = Math.round(performance.now() - mocHienThe);
  else if (baiDien && baiDien.moc) msDaDung = Math.round(performance.now() - baiDien.moc);
}

/**
 * Thẻ ĐANG HIỆN TRÊN MÀN — không phải đầu hàng đợi. Hai thứ đó lệch nhau đúng
 * từ lúc bấm Nhớ (đã rút thẻ khỏi hàng) tới lúc vẽ thẻ kế; trong khoảng đó cửa
 * sổ "nghe lại nguồn?" đang mở, mặt thẻ vẫn là từ vừa chấm, mà mấy nút Sửa /
 * Ghi chú / loa / Xoá lại đọc đầu hàng, tức là từ KẾ TIẾP.
 */
let theTrenMan = null;
function theCardHienTai() { return theTrenMan || session.queue[0]; }

function shiroFeedback(key) {
  window.StudyShiro.react(key, () => CAI_NHIP.coVu !== false,
    (text, lang) => speak(text, null, lang, { rate: 1.02, pitch: 1.12 }));
}

function veNguPhapTrongHoc(it) {
  $("stBody").style.display = "none";
  const host = $("stGrammar"); host.style.display = "";
  $("stIdle").style.display = "none";
  window.StudyGrammar.render(host, it, {
    feedback: key => { if (session.queue[0] === it) shiroFeedback(key); },
    record: ghiNguPhap,
    translate: async cau => (await translateText(cau,"javi"))?.text || "",
    next: ({correct,retry}) => {
      if (session.queue[0] !== it) return;
      session.queue.shift();
      if (correct) session.done++; else session.again++;
      if (retry) session.queue.push({...it,_grammarRetry:true});
      showCard();
    }
  });
}

function showCard(giuLat, xem) {
  if (!xem && session.adaptive && session.adaptiveSpent >= session.adaptive.budgetMs) session.queue = [];
  dungNgheTrongHoc();
  $("stGrammar").style.display = "none";
  if (window.NhipDoc) window.NhipDoc.dung();   // thẻ mới: nhịp của thẻ cũ phải tắt
  // `xem`: đang xem lại một thẻ đã chấm (xemThe). Gọi không tham số = quay về thẻ đang học.
  if (!xem) session.xem = null;
  const it = xem || session.queue[0];
  theTrenMan = it;
  if (!xem && it) window.AdaptiveStudy.startClock(it);
  else window.AdaptiveStudy.clearClock();
  // Đang làm bài điền khuyết ở thẻ trước thì xoá trạng thái đó NGAY: sang thẻ khác bằng ›, ‹,
  // đóng buổi học… mà không xoá thì `baiDien` kẹt lại và chặn Space, F/J, vuốt trên cả thẻ thường.
  baiDien = null;
  $("stCard").style.visibility = "";            // thẻ bay đi đã giấu nó cho tới lúc này
  if (!it) { finishStudy(); return; }
  if (!giuLat) window.StudyShiro.card(it, !!xem);
  if (it._d === "grammar") { veNguPhapTrongHoc(it); return; }
  // Ngữ pháp ẩn mặt thẻ thường; phải hiện lại khi sang đường kế tiếp.
  $("stBody").style.display = "";
  $("stIdle").style.display = "none";
  // Bài điền khuyết: dựng đề TRƯỚC khi vẽ gì. Không dựng được (câu hay bản dịch vừa mất)
  // thì bỏ thẻ này khỏi buổi chứ không kẹt ở một màn trống.
  let de = null;
  if (it._d === "dien") {
    de = window.CauDien.dungDe(it, mucDaLuu || [], Math.random);
    if (!de) { session.queue.shift(); showCard(); return; }
  }
  const daLat = giuLat && $("stGrade").style.display !== "none";
  mocHienThe = performance.now();
  msDaDung = null;

  const laNghe = it._d === "nghe";
  const laDien = it._d === "dien";
  $("stNgheMat").style.display = laNghe ? "" : "none";
  $("stDienMat").style.display = laDien ? "" : "none";
  /*
   * Rời khỏi bài liên kết thì dọn sạch màn kết quả của nó.
   *
   * `veBaiDien` cũng dọn, nhưng chỉ chạy khi thẻ SAU lại là một bài điền khuyết
   * nữa. Thẻ sau là thẻ thường thì lớp `kq` và nút Tiếp nằm lại — ẩn theo
   * `#stDienMat` nên không ai thấy, tới lúc gặp bài điền khuyết kế tiếp mới lòi
   * ra: khung đã mang sẵn bố cục danh sách trước khi có gì để bày.
   */
  if (!laDien) {
    $("stDienO").classList.remove("kq");
    $("stDienTiep").style.display = "none";
    tiepBaiDien = null;
  }
  /*
   * BÀI LIÊN KẾT: GIẤU CẢ CỤM ĐẦU THẺ — NÓ CHÍNH LÀ ĐÁP ÁN.
   *
   * Chiều cũ thì tiêu đề thẻ là CÂU HỎI, nên hiện ra là đúng. Chiều đảo thì nó
   * là ĐÁP ÁN, và rò ở ba chỗ: `#stMatChu` (con chữ + nút loa ĐỌC TO từ gốc),
   * `#stThaoTac` ("Nghe lại" mở đúng câu chứa nó, "Ghi chú" có thể nhắc tên nó)
   * và `#stGhiAm` (bản thu của chính mình).
   *
   * Cùng một lẽ với thẻ NGHE, vốn đã giấu `#stMatChu` từ lâu. Không mất chức
   * năng nào: `veKetQuaDien` bày lại cả cụm ngay sau khi chấm.
   */
  $("stMatChu").style.display = (laNghe || laDien) ? "none" : "";
  for (const id of ["stThaoTac", "stGhiAm"]) {
    const o = $(id);
    if (o) o.style.display = laDien ? "none" : "";
  }
  $("stNgheCau").style.display = "none";
  $("stNgheCau").textContent = "";
  $("stNgheNguon").textContent = "";
  if (laNghe) {
    const lv = ((it.duong || {}).nghe || {}).lv;
    $("stNgheToc").textContent = T2("Tốc độ ×{t} — nhanh dần theo cấp", { t: window.Srs.tocDoNghe(lv) });
  }
  if (laDien) veBaiDien(it, de);

  veTienTrinh(it);
  $("stCard").className = "studycard" + (it.kind === "sent" || it.jlptExam ? " sent" : "") + (it.dict === "kanji" ? " kanji" : "");
  $("stWord").textContent = it.word;
  $("stSpk").style.display = it.jlptExam?.skill==="listening" ? "none" : "";
  const revealLabel = $("stReveal").querySelector(".lb");
  if (revealLabel) revealLabel.textContent = it.jlptExam ? window.JlptExam.t("answer") : T("Hiện nghĩa");
  if (it.jlptExam) {
    if (it.jlptExam.skill==="listening") $("stWord").textContent = it.jlptExam.title;
    window.JlptExam.reviewButton($("stWord"), it);
  }
  $("stWord").className = "cw" + (laNhat() ? " ja" : "");
  renderStudyFav(it);

  const src = $("stSrc");
  if (it.src && (it.src.url || it.src.yt?.v)) { src.style.display = ""; src.onclick = () => openSourceExt(it); }
  else { src.style.display = "none"; src.onclick = null; }

  // Cụm ghi âm dùng CHÍNH khoá của mục, nên bản thu ghi ở sổ tay thì mở buổi
  // học ra là nghe lại được ngay.
  const oGhi = $("stGhiAm");
  if (oGhi) { oGhi.textContent = ""; oGhi.appendChild(cumGhiAm(it.key)); }

  $("stRead").textContent = "";
  $("stMean").innerHTML = "";
  $("stMyNote").innerHTML = "";
  $("stReveal").style.display = laDien ? "none" : "";
  $("stGrade").style.display = "none";
  // Thẻ nghe tự phát một lượt ngay: bắt bấm thêm một nút nữa mới nghe là thừa.
  //
  // Nhớ lại hẹn giờ để HUỶ nó ở thẻ sau: bấm Nhớ trong vòng 120ms kể từ lúc thẻ
  // hiện ra thì hẹn cũ nổ trên thẻ mới, và người ta nghe câu của từ trước.
  if (henPhat) { clearTimeout(henPhat); henPhat = null; }
  if (laNghe && !daLat && !xem) henPhat = setTimeout(() => { henPhat = null; phatCauNghe(); }, 120);
  if (daLat || xem) revealCard();
  veXemLai(xem);
  window.TheVuot.vao($("stCard"));
}

/** Nhãn "xem lại" + trạng thái hai nút mũi tên dưới thẻ. */
function veXemLai(xem) {
  const b = xem && session.xem ? session.lichSu[session.xem.i] : null;
  const tag = $("stXemTag");
  if (tag) {
    tag.hidden = !b;
    if (b) tag.textContent = (b.nho ? T("Xem lại · đã chấm: Nhớ") : T("Xem lại · đã chấm: Quên"))
      + (laBaiChon(b.duong) ? " · " + T("bài chọn đáp án, chỉ để xem") : "");
    tag.className = "st-xemtag " + (b ? (b.nho ? "nho" : "quen") : "");
  }
  if (b && laBaiChon(b.duong)) $("stGrade").style.display = "none";
  const n = (session.lichSu || []).length;
  const truoc = $("stTruoc"), sau = $("stSau");
  if (truoc) truoc.disabled = !n || (!!session.xem && session.xem.i === 0);
  if (sau) sau.disabled = !session.xem && session.queue.length < 2;
}

/* ==================================================================== */
/* Bồi thêm sau khi lưu: câu ngữ cảnh và tập từ liên                    */
/* ==================================================================== */
/*
 * Cả hai đều phải gọi mạng, nên chạy SAU khi đã lưu và KHÔNG chờ — cùng nếp với
 * việc ghép furigana. Bấm Lưu thì phải lưu xong ngay; bắt nút Lưu đứng chờ một
 * lượt hỏi mạng chỉ để làm đẹp dữ liệu là đổi một thứ chắc chắn lấy một thứ hên
 * xui. Ghi qua `capNhat` nên chúng tự xếp hàng, không giẫm lên nhau.
 */
async function boiThem(key) {
  try {
    const nb = await getNB();
    const e = nb[key];
    if (!e || e.del) return;
    const laJa = String(e.dict || "").indexOf("ja") === 0;

    if (!e.cauNghe) {
      const c = window.CauNghe.tuNguon(e.src, e.word);
      if (c) {
        let dich = "";
        try { dich = await gtxTranslate(c.cau, e.dict === "zhvi" ? "zh-CN" : laJa ? "ja" : "en", Learner.code(Learner.mother())); } catch (er) { dich = ""; }
        if (dich && dich.trim() === c.cau.trim()) dich = "";
        await capNhat((n2) => {
          const x = n2[key];
          if (!x || x.del || x.cauNghe) return;
          n2[key] = Object.assign({}, x, { cauNghe: { cau: c.cau, dich: dich, ts: Date.now() } });
          window.CauNghe.capNhatNheChung(n2);
        });
      }
    }

    else if (!e.cauNghe.dich && e.cauNghe.cau) {
      // Câu đã có mà lượt dịch trước hụt: thử lại. Bài điền khuyết cần bản dịch làm lời hỏi.
      let dich = "";
      try { dich = await gtxTranslate(e.cauNghe.cau, e.dict === "zhvi" ? "zh-CN" : laJa ? "ja" : "en", Learner.code(Learner.mother())); } catch (er) { dich = ""; }
      if (dich && dich.trim() !== e.cauNghe.cau.trim()) {
        await capNhat((n2) => {
          const x = n2[key];
          if (!x || x.del || !x.cauNghe || x.cauNghe.dich) return;
          n2[key] = Object.assign({}, x, { cauNghe: Object.assign({}, x.cauNghe, { dich: dich, ts: Date.now() }) });
        });
      }
    }
  } catch (er) { /* không bồi được thì mục vẫn dùng bình thường */ }
}

/* ==================================================================== */
/* Cửa sổ 5 giây: quay lại nguồn nghe lại                               */
/* ==================================================================== */
/*
 * CỬA SỔ "MỞ LẠI NGUỒN NGHE LẠI?" ĐÃ BỊ GỠ HẲN.
 *
 * Nó từng chặn giữa hai thẻ: chấm xong một từ là hiện ra một câu hỏi kèm đếm
 * ngược ba giây. Ý định là "một cái cửa mở hé", nhưng đặt giữa mạch ôn thì nó
 * là một cái chắn: mỗi thẻ có nguồn đều phải bấm thêm một lần để đi tiếp, hoặc
 * ngồi đợi ba giây. Một buổi trăm thẻ là trăm lần như thế.
 *
 * Nút "Mở nguồn" vẫn nằm ngay trên mặt thẻ — cái cửa không mất, chỉ thôi tự
 * chìa ra trước mặt. Phần đáng lo của việc đi đọc nguồn — bị chấm là "rất
 * chậm" — nay do `dungDongHo` lo.
 */

/**
 * Phát câu nghe. Tốc độ theo cấp của chính đường nghe — cấp thấp nghe chậm cho
 * rõ từng chữ, lên cấp thì đẩy về tốc độ nói thật.
 */
let henPhat = null;
function dungNgheTrongHoc() {
  if (henPhat) { clearTimeout(henPhat); henPhat = null; }
  window.StudyListening?.cancel();
}

async function phatCauNghe() {
  window.StudyShiro.quiet();
  const it = theCardHienTai();
  if (!it || !it.cauNghe || !it.cauNghe.cau) return;
  const lv = ((it.duong || {}).nghe || {}).lv;
  const rate = window.Srs.tocDoNghe(lv), lang = NGU;
  const tts = () => speak(it.cauNghe.cau, null, lang, { rate });
  try {
    await window.StudyListening.play(it, {rate,tts,cache:()=>Store.get("ytKho"),
      excludeWait: ms => { if (theCardHienTai() === it && msDaDung === null) mocHienThe += ms; },
      status: text => { if (theCardHienTai() === it) $("stNgheNguon").textContent = text; }});
  } catch (_) { /* provider failures must not break the study queue */ }
}
if ($("stNghePhat")) $("stNghePhat").addEventListener("click", phatCauNghe);

/* ==================================================================== */
/* Bài điền khuyết: câu ngữ cảnh bị đục lỗ, chọn từ gốc                 */
/* ==================================================================== */
/*
 * Lời hỏi là BẢN DỊCH tiếng Việt của câu đã gặp từ; câu tiếng Nhật hiện bên dưới với
 * chỗ của từ bị đục lỗ; bốn ô là từ gốc lẫn ba từ nhiễu lấy từ chính sổ tay. Dựng đề ở
 * cau-dien.js (dùng chung với extension). Chọn một ô là chấm luôn: mỗi đề chỉ có MỘT
 * đáp án đúng nên không cần nút "Xong". Chấm qua `gradeWord` như mọi đường khác, đường
 * riêng "dien" có lịch và điểm riêng.
 */
let tiepBaiDien = null;
let baiDien = null;         // { it, de, moc }

function veBaiDien(it, de) {
  baiDien = { it: it, de: de, moc: performance.now() };
  msDaDung = null;
  $("stDienDich").textContent = de.dich;
  const cau = $("stDienCau");
  cau.textContent = "";
  cau.className = "dien-cau" + (laNhat() ? " ja" : "");
  de.doan.forEach((d, i) => {
    cau.appendChild(document.createTextNode(d));
    if (i < de.doan.length - 1) cau.appendChild(el("span", "dien-lo", window.CauDien.LO));
  });
  $("stDienKq").textContent = "";
  $("stDienTiep").style.display = "none";
  tiepBaiDien = null;
  const khung = $("stDienO");
  khung.textContent = "";
  khung.classList.remove("kq");
  de.o.forEach((w, i) => {
    const b = el("button", "dien-omot");
    b.type = "button";
    if (i < 9) b.dataset.phim = String(i + 1);
    b.appendChild(el("span", "dien-omot-tu" + (laNhat() ? " ja" : ""), w));
    b.addEventListener("click", () => chonDien(w));
    khung.appendChild(b);
  });
}

async function chonDien(chon) {
  if (!baiDien) return;
  // Chốt chặn: một cú bấm/phím rơi đúng lúc đề vừa hiện (nhấp đúp vào "Học ngay", ngón tay
  // lỡ chạm, phím giữ lâu) không được thành một câu trả lời — nó sẽ bị chấm SAI ngay.
  if (performance.now() - baiDien.moc < 350) return;
  const b = baiDien;
  baiDien = null;                                  // chặn bấm hai ô một lượt
  const ms = msDaDung !== null ? msDaDung : Math.round(performance.now() - b.moc);
  msDaDung = null;
  const nho = window.CauDien.cham(b.de, chon);
  veKetQuaDien(b, chon, nho, ms);
  hieuUng(nho);
  shiroFeedback(nho ? "right" : "retry");
  // BỎ thẻ này khỏi hàng đợi trước mọi lượt await, không thì showCard() dựng lại đúng đề này.
  session.queue.shift();
  const daCham = await gradeWord(b.it.key, nho, ms, "dien");
  if (!daCham) { showCard(); return; }
  if (daCham.vuaToiDa) toast(T("Đạt mức tối đa — từ này đã được đóng băng. Mở lại ở nút “Đang đóng băng”."), "good");
  let banSao = null;
  if (nho) session.done++;
  else { session.again++; if (daCham.retryAllowed) { banSao = Object.assign({}, b.it); session.queue.push(banSao); } }
  session.lichSu = (session.lichSu || []).concat([{
    the: b.it, key: b.it.key, duong: "dien", nho: nho,
    truoc: daCham.truoc, tkTruoc: daCham.tkTruoc, sau: daCham.duong, tkSau: daCham.tk, banSao: banSao,
    vuaToiDa: !!daCham.vuaToiDa
  }]).slice(-20);
  const moi = await theoDoi.ghiLuotOn(nho);
  veChuoiNgay();
  syncSoon();
  // KHÔNG tự sang thẻ kế: đứng lại chờ người học bấm Tiếp — đây đúng là lúc đáng đọc nhất.
  tiepBaiDien = () => {
    tiepBaiDien = null;
    mung(moi, showCard);
  };
  $("stDienTiep").style.display = "";
  $("stDienTiep").focus();
}

/**
 * Màn KẾT QUẢ: ô đúng xanh, ô chọn nhầm đỏ gạch; chỗ trống được điền lại bằng đúng đoạn
 * chữ trong câu; hiện từ gốc kèm nghĩa. Trả lại cụm đầu thẻ (con chữ, nút loa, Mở nguồn,
 * bản thu) vốn bị giấu lúc làm bài vì nó chính là đáp án.
 */
function veKetQuaDien(b, chon, nho, ms) {
  $("stMatChu").style.display = "";
  for (const id of ["stThaoTac", "stGhiAm"]) {
    const o = $(id);
    if (o) o.style.display = "";
  }
  const de = b.de;
  const khung = $("stDienO");
  khung.classList.add("kq");
  for (const nut of khung.querySelectorAll(".dien-omot")) {
    const w = nut.querySelector(".dien-omot-tu").textContent;
    nut.disabled = true;
    if (w === de.dung) nut.classList.add("dung");
    else if (w === chon) nut.classList.add("sai");
  }
  const cau = $("stDienCau");
  cau.textContent = "";
  de.doan.forEach((d, i) => {
    cau.appendChild(document.createTextNode(d));
    if (i < de.doan.length - 1) cau.appendChild(el("span", "dien-lap" + (nho ? "" : " sai"), de.mat));
  });
  const t = Math.round(ms / 100) / 10;
  const nghia = (b.it.means || []).slice(0, 2).join("; ");
  $("stDienKq").textContent = (nho ? T2("Đúng rồi · {t} giây", { t: t }) : T2("Chưa đúng · {t} giây", { t: t }))
    + " — " + de.dung + (nghia ? " : " + nghia : "");
}
if ($("stDienTiep")) $("stDienTiep").addEventListener("click", () => { if (tiepBaiDien) tiepBaiDien(); });

/**
 * Dịch câu NGỮ CẢNH của một mục để hiện ngay dưới nghĩa (xem khoiNguCanh).
 * Mục có câu nghe (`cauNghe`) thì lưu bản dịch ở đó, không thì ở `src.cauDich`.
 * Ghi qua `capNhat` và KHÔNG đụng `ts`: máy tự bồi thêm, không phải người sửa.
 */
async function dichNguCanh(key) {
  const nb = await getNB();
  const it = nb[key];
  const h = it && window.CauNghe.hienThi(it);
  if (!h) return "";
  if (h.dich) return h.dich;
  const laJa = String(it.dict || "").indexOf("ja") === 0;
  let dich = "";
  try { dich = await gtxTranslate(h.cau, it.dict === "zhvi" ? "zh-CN" : laJa ? "ja" : "en", Learner.code(Learner.mother())); } catch (e) { dich = ""; }
  if (!dich || dich.trim() === h.cau.trim()) return "";
  await capNhat((n2) => {
    const x = n2[key];
    const hx = x && !x.del && window.CauNghe.hienThi(x);
    if (!hx || hx.cau !== h.cau || hx.dich) return;
    if (x.cauNghe && x.cauNghe.cau) n2[key] = Object.assign({}, x, { cauNghe: Object.assign({}, x.cauNghe, { dich }) });
    else n2[key] = Object.assign({}, x, { src: Object.assign({}, x.src, { cauDich: dich }) });
  });
  return dich;
}

/**
 * Khối NGỮ CẢNH đặt ngay dưới nghĩa của từ: câu đã gặp từ ấy (từ được tô đậm)
 * và bản dịch của câu. Nghĩa từ điển là nghĩa chung; câu gốc mới cho thấy từ ấy
 * đang mang nghĩa nào, nên hai thứ phải nằm sát nhau.
 *
 * Chưa có bản dịch: `tuDich` (thẻ học, người đang đứng chờ) thì xin dịch ngay;
 * còn danh sách thì hiện nút "Dịch câu" — mở sổ hàng trăm mục mà tự bắn hàng
 * trăm lượt mạng là tệ.
 */
function khoiNguCanh(it, tuDich) {
  const h = window.CauNghe.hienThi(it);
  if (!h) return null;
  const box = el("div", "nguc");
  const c = el("div", "nguc-cau");
  if (h.tu) {
    c.appendChild(document.createTextNode(h.cau.slice(0, h.tu[0])));
    c.appendChild(el("mark", "nguc-tu", h.cau.slice(h.tu[0], h.tu[1])));
    c.appendChild(document.createTextNode(h.cau.slice(h.tu[1])));
  } else c.textContent = h.cau;
  box.appendChild(c);
  const d = el("div", "nguc-dich", h.dich);
  box.appendChild(d);
  // Chạm vào ví dụ = mở hộp sửa ngay ở ô ví dụ. Lẫn tiếng Việt mà không lọc được thì nói thẳng.
  box.classList.add("sua-duoc");
  box.addEventListener("click", (ev) => { if (ev.target.closest(".nut-lai")) return; moSua(it, "vidu"); });
  if (h.lan) {
    box.classList.add("lan");
    box.appendChild(el("div", "nguc-lan", T("Ví dụ có vẻ lẫn tiếng Việt — bấm để sửa")));
  }
  if (!h.dich) {
    const xin = async () => {
      d.className = "nguc-dich";
      d.onclick = null;
      d.textContent = T("Đang dịch câu…");
      let t = "";
      try { t = await dichNguCanh(it.key); } catch (e) { t = ""; }
      if (t) d.textContent = t;
      else { d.className = "nguc-dich nut-lai"; d.textContent = T("Dịch câu"); d.onclick = xin; }
    };
    if (tuDich) xin();
    else { d.className = "nguc-dich nut-lai"; d.textContent = T("Dịch câu"); d.onclick = xin; }
  }
  return box;
}

function revealCard() {
  if (theCardHienTai()?._d === "grammar") return;
  const it = theCardHienTai();
  if (!it) return;
  if (it._d === "nghe") {
    // Lật thẻ nghe: hiện CHỮ của câu vừa nghe + bản dịch.
    $("stMatChu").style.display = "";
    const o = $("stNgheCau");
    o.style.display = "";
    o.innerHTML = "";
    o.appendChild(el("div", "t-lead", (it.cauNghe || {}).cau || ""));
    if ((it.cauNghe || {}).dich) o.appendChild(el("div", "t-small muted", it.cauNghe.dich));
  }
  const hvS = !it.jlptExam && hanVietOf(it.word);
  $("stRead").textContent = (it.reading || "") + (hvS ? ((it.reading ? "\u3000·\u3000" : "") + T2("Hán Việt: {am}", { am: hvS })) : "");
  // Lật thẻ một CÂU: cách đọc của nó là ruby trên chính câu ở mặt trước.
  const rbS = (it.ruby && it.ruby.length && window.Kana) ? window.Kana.htmlRuby(it.word, it.ruby) : "";
  const oW = $("stWord");
  if (rbS) { oW.innerHTML = rbS; oW.classList.add("co-ruby"); }
  $("stMean").innerHTML = "";
  if (it.dict === "kanji") {
    const km = window.HanTu.META(it.kanji);
    if (km) $("stMean").appendChild(el("div", "t-small faint", km));
  }
  if (it.means && it.means.length) {
    const ul = document.createElement("ul");
    it.means.slice(0, 5).forEach((m) => ul.appendChild(el("li", null, m)));
    $("stMean").appendChild(ul);
  }
  // Ngữ cảnh + bản dịch ngay sau nghĩa. Thẻ NGHE đã bày cả câu ở trên rồi.
  if (it._d !== "nghe") {
    const ngc = khoiNguCanh(it, true);
    if (ngc) $("stMean").appendChild(ngc);
  }
  if (it.jlptExam) {
    $("stWord").textContent = it.jlptExam.prompt;
    window.JlptExam.context($("stMean"), it);
  }
  // Ghi chú riêng chỉ hiện SAU khi lật thẻ — nó thường chứa luôn đáp án.
  $("stMyNote").innerHTML = "";
  if (coGhiChu(it)) $("stMyNote").appendChild(khoiGhiChu((it.note || "").trim(), it.hoiAi));
  if (it.anh && it.anh.length) {
    const hangAnh = el("div", "anh-hang");
    it.anh.forEach((f) => hangAnh.appendChild(oAnh(f, false)));
    $("stMyNote").appendChild(hangAnh);
  }
  $("stReveal").style.display = "none";
  $("stGrade").style.display = "";
  // Chạy nhịp SAU CÙNG: nó bọc cụm cho cả câu lẫn phần nghĩa, nên phải đợi
  // nghĩa được vẽ xong đã.
  batNhip();
}

$("stReveal").addEventListener("click", revealCard);
$("stSpk").addEventListener("click", () => { const it = theCardHienTai(); if (it) speak(it.word, it.audio); });
$("stGemini").addEventListener("click", () => { const it = theCardHienTai(); if (it) moGemini(it); });
$("stEdit").addEventListener("click", () => { const it = theCardHienTai(); if (it) moSua(it, "trans"); });

async function grade(remembered, tuVuot) {
  if (theCardHienTai()?._d === "grammar") return;
  // Đang xem lại một thẻ đã chấm: bấm Nhớ/Quên là chấm lại thẻ ấy.
  if (session.xem) { await chamLaiXem(remembered, tuVuot); return; }
  // Bài liên kết tự chấm bằng nút Xong; đừng để nút Nhớ/Quên cướp lượt.
  if (session.queue[0] && session.queue[0]._d === "dien") return;
  // Chấm ĐÚNG thẻ đang hiện trên màn, rồi mới rút nó ra khỏi hàng.
  const it = theCardHienTai();
  if (!it) return;
  const vt = session.queue.indexOf(it);
  if (vt >= 0) session.queue.splice(vt, 1); else session.queue.shift();
  // Thẻ bay đi (vuốt đã tự dựng bản sao rồi), thẻ kế hiện lên ngay sau.
  if (!tuVuot) window.TheVuot.bay($("stCard"), remembered, 0);
  hieuUng(remembered);
  shiroFeedback(remembered ? "right" : "retry");
  // Chốt giờ TRƯỚC mọi lượt await: chờ ghi sổ xong mới đo là đo cả tốc độ ổ đĩa.
  const ms = msDaDung !== null ? msDaDung
    : (mocHienThe ? Math.round(performance.now() - mocHienThe) : 0);
  msDaDung = null;
  mocHienThe = 0;
  // Điểm TRƯỚC lượt chấm, để lời báo nói được là nó vừa nhích lên bao nhiêu.
  const truocDiem = window.Srs.diemTu(it).tong;
  const kqCham = await gradeWord(it.key, remembered, ms, it._d || "nhin");
  if (!kqCham) { showCard(); return; }
  if (kqCham.vuaToiDa) toast(T("Đạt mức tối đa — từ này đã được đóng băng. Mở lại ở nút “Đang đóng băng”."), "good");
  else toast(chuBaoCham(remembered, truocDiem, (await getNB())[it.key], it._d || "nhin"));
  let banSao = null;
  if (remembered) session.done++;
  else { session.again++; if (kqCham.retryAllowed) { banSao = Object.assign({}, it); session.queue.push(banSao); } }
  // Nhớ lại lượt chấm để nút ‹ lấy về xem hoặc chấm lại. Chỉ giữ vài lượt gần nhất.
  session.lichSu = (session.lichSu || []).concat([{
    the: it, key: it.key, duong: it._d || "nhin", nho: remembered,
    truoc: kqCham.truoc, tkTruoc: kqCham.tkTruoc, sau: kqCham.duong, tkSau: kqCham.tk,
    banSao: banSao, vuaToiDa: !!kqCham.vuaToiDa
  }]).slice(-20);

  // Mọi lượt chấm đều được ghi vào tiến độ, kể cả lượt "quên": công sức bỏ ra là
  // như nhau, mà đếm cả lượt quên mới khuyến khích người ta dám chấm thật.
  const moi = await theoDoi.ghiLuotOn(remembered);
  veChuoiNgay();
  syncSoon();
  // Chờ xem hết chúc mừng rồi mới sang thẻ tiếp — nếu không thì popup che mất
  // thẻ mới và người dùng bấm nhầm.
  // Sau khi NHỚ, mục có nguồn thì hỏi có muốn quay lại nghe không.
  const tiep = () => showCard();
  mung(moi, tiep);
}
$("gKnow").addEventListener("click", () => grade(true));
$("gForgot").addEventListener("click", () => grade(false));

/**
 * Hai giá trị có CÙNG NỘI DUNG không, không kể thứ tự khoá.
 *
 * So bằng JSON.stringify trần thì sai ngay: chrome.storage trả object với khoá
 * xếp theo ABC, còn bản trong bộ nhớ giữ thứ tự lúc tạo — cùng một lượt chấm mà
 * hai chuỗi khác nhau, và hoàn tác lúc nào cũng bị từ chối là "đã thay đổi ở cửa
 * sổ khác".
 */
function cungNoiDung(a, b) {
  const chuan = (v) => {
    if (Array.isArray(v)) return v.map(chuan);
    if (v && typeof v === "object") {
      const r = {};
      for (const k of Object.keys(v).sort()) r[k] = chuan(v[k]);
      return r;
    }
    return v;
  };
  return JSON.stringify(chuan(a)) === JSON.stringify(chuan(b));
}

/**
 * HOÀN TÁC một lượt chấm đã ghi (phần tử của `session.lichSu`) — xem bản extension.
 * Chỉ làm khi đường ấy của mục vẫn đúng như ngay sau lượt chấm; không thì từ chối,
 * vì quay về `truoc` sẽ xoá mất một lượt chấm MỚI hơn.
 * @returns {Promise<boolean>}
 */
async function huyLuot(b) {
  const daHoanTac = await xepHang(async () => {
    const nb = await getNB(), e = nb[b.key];
    if (!e || e.del || window.Srs.biChan(e, b.duong, Date.now())) return false;
    if (b.sau && !cungNoiDung((e.duong || {})[b.duong], b.sau)) return false;
    const d = Object.assign({}, e.duong || {});
    if (b.truoc) d[b.duong] = b.truoc; else delete d[b.duong];
    // Keep an undo timestamp so a stale device cannot restore the reverted route.
    if (d[b.duong]) d[b.duong] = Object.assign({}, d[b.duong], { reviewedAt: d[b.duong].reviewedAt || d[b.duong].ts || 0, ts: Math.max(Date.now(), (e.duong?.[b.duong]?.ts || 0)+1) });
    else d[b.duong] = { lv: -1, ngay: 0, due: Date.now(), reviewedAt: 0, reviewReset: true, ts: Math.max(Date.now(), (e.duong?.[b.duong]?.ts || 0)+1) };
    const moi = Object.assign({}, e, { duong: d, ts: Date.now() });
    moi.reviewLog = window.AdaptiveStudy.undoReview(e.reviewLog, b.sau?.reviewId);
    if (b.vuaToiDa) delete moi.dongBang;
    moi.srs = window.Srs.gomSrs(moi) || { lv: -1, due: Date.now(), ts: Date.now() };
    nb[b.key] = moi;
    const tk = (await Store.get("nhipMs")) || {};
    if (b.tkTruoc && typeof b.tkTruoc.n === "number"
        && (!b.tkSau || cungNoiDung(tk[b.duong], b.tkSau))) tk[b.duong] = b.tkTruoc;
    await setNB(nb); await Store.set("nhipMs", tk); nhipMs = tk;
    return true;
  });
  if (!daHoanTac) return false;
  const vi = (session.lichSu || []).indexOf(b);
  if (vi >= 0) session.lichSu.splice(vi, 1);
  if (b.nho) session.done = Math.max(0, session.done - 1);
  else {
    session.again = Math.max(0, session.again - 1);
    const i = session.queue.indexOf(b.banSao);
    if (i >= 0) session.queue.splice(i, 1);
  }
  return true;
}

/** Bài chọn đáp án tự chấm theo kết quả chọn, nên xem lại chỉ để xem. */
const laBaiChon = (d) => d === "dien";

function xemThe(i) {
  const b = (session.lichSu || [])[i];
  if (!b) return;
  session.xem = { i: i };
  const the = b.the;
  showCard(false, laBaiChon(the._d) ? Object.assign({}, the, { _d: "nhin", _xem: true }) : the);
}
function xemTruoc() {
  const n = (session.lichSu || []).length;
  const i = session.xem ? session.xem.i - 1 : n - 1;
  if (!n || i < 0) { toast(T("Không còn thẻ nào để quay lại"), "bad"); return; }
  xemThe(i);
}
/** Để dành thẻ này xuống cuối hàng, KHÔNG chấm (thẻ đã chấm rồi thì chỉ đi tiếp). */
function boQuaThe() {
  const it = theCardHienTai();
  if (!it) return;
  const i = session.queue.indexOf(it);
  if (i < 0) { showCard(); return; }
  if (session.queue.length < 2) { toast(T("Chỉ còn mỗi thẻ này thôi"), "bad"); return; }
  session.queue.splice(i, 1);
  session.queue.push(it);
  showCard();
}
function xemSau() {
  if (!session.xem) { boQuaThe(); return; }
  const i = session.xem.i + 1;
  if (i >= session.lichSu.length) { session.xem = null; showCard(); } else xemThe(i);
}
/** Chấm lại một thẻ đang xem: huỷ lượt cũ rồi chấm lượt mới. */
async function chamLaiXem(nho, tuVuot) {
  const b = session.lichSu[session.xem.i];
  if (!b || laBaiChon(b.duong)) return false;
  if (b.nho === nho) { toast(T("Giữ nguyên kết quả đã chấm")); xemSau(); return true; }
  if (!(await huyLuot(b))) {
    toast(T("Tiến độ đã thay đổi ở cửa sổ khác. Không thể hoàn tác lượt cũ."), "bad");
    return false;
  }
  session.xem = null;
  session.queue.unshift(b.the);
  theTrenMan = b.the;
  await grade(nho, tuVuot);
  return true;
}
$("stTruoc").innerHTML = window.Icon("arrow-left", { size: 20 });
$("stSau").innerHTML = window.Icon("arrow-right", { size: 20 });
$("stTruoc").addEventListener("click", xemTruoc);
$("stSau").addEventListener("click", xemSau);
/*
 * Cử chỉ trên thẻ học. Chấm được NGAY, không cần lật thẻ trước: vuốt phải = Nhớ, trái = Quên.
 * Bài điền khuyết chấm bằng đáp án chọn nên không vuốt chấm được; thẻ xem lại của bài ấy chỉ để xem.
 * Chạm đúp vào chỗ trống của thẻ = sửa nghĩa. Vuốt dọc để cuộn trang nên bản chạm không có lệnh
 * lên/xuống — hai lệnh đó dành cho chuột (extension).
 */
/**
 * Bài điền khuyết chỉ chấm bằng ô đáp án (chạm/click, hoặc phím 1–4). Space, Enter, F, J và vuốt
 * ngang ở đây KHÔNG làm gì — cố ý, vì lật hay chấm sẽ lộ đáp án — nhưng im lặng thì người học
 * tưởng phím/cử chỉ hỏng ("vài từ bấm Space không ăn rồi tự hết"). Nên nhắc: lắc nhẹ các ô và báo.
 */
let nhacCuoi = 0;
function nhacDien() {
  const nay = performance.now();
  if (!baiDien || nay - nhacCuoi < 1500) return;
  nhacCuoi = nay;
  toast(T("Bài điền khuyết: hãy chọn một trong các ô (phím 1–4)"));
  const o = $("stDienO");
  o.classList.remove("nhac"); void o.offsetWidth; o.classList.add("nhac");
}

function choPhepChamNgay() {
  if (baiDien || !theCardHienTai()) return false;
  const b = session.xem ? (session.lichSu || [])[session.xem.i] : null;
  return !(b && laBaiChon(b.duong));
}
window.TheVuot.gan($("stCard"), {
  duocKeo: choPhepChamNgay,
  chamXong: (nho) => grade(nho, true),
  chuaDuoc: nhacDien,
  nhanDoi: () => { const it = theCardHienTai(); if (it && !baiDien) moSua(it, "trans"); }
});

async function deleteCurrentCard() {
  const it = session.queue[0];
  if (!it) return;
  await capNhat((nb) => {
    const original = nb[it.key];
    lastDeleted = original ? { key: it.key, entry: Object.assign({}, original) } : null;
    nb[it.key] = window.Muc.biaMo(it);
  });
  // Bỏ hết bản sao của mục này khỏi hàng đợi (khi "Quên" nó bị xếp lại cuối hàng).
  session.queue = session.queue.filter((x) => x.key !== it.key);
  session.deleted += 1;
  $("stUndoWord").textContent = it.word;
  $("stUndo").style.display = "";
  syncSoon(); refreshNotifications();
  showCard();
}
$("stDel").addEventListener("click", deleteCurrentCard);
$("stUndoBtn").addEventListener("click", async () => {
  if (!lastDeleted) return;
  const cu = lastDeleted;
  await capNhat((nb) => {
    nb[cu.key] = Object.assign({}, cu.entry, { ts: Date.now() });
  });
  lastDeleted = null;
  $("stUndo").style.display = "none";
  updateDueButton(); syncSoon(); refreshNotifications();
});

/** Dừng buổi học giữa chừng (nút Quay lại của máy). */
function ketThucSom() {
  window.StudyShiro.reset();
  ++studyLaunchVersion;
  baiDien=null;tiepBaiDien=null;
  if(window.NhipDoc)window.NhipDoc.dung();
  window.AdaptiveStudy.clearClock();
  dungNgheTrongHoc();
  session = { queue: [], done: 0, again: 0, deleted: 0 };
  theTrenMan = null;
  $("stGrammar").style.display = "none";
  $("stBody").style.display = "none";
  $("stIdle").style.display = "";
  $("stStart").style.display = "";
  if ($("stStartDuong")) $("stStartDuong").style.display = "";
  $("stProg").textContent = "";
  updateDueButton();
}

async function finishStudy() {
  window.StudyShiro.finish();
  window.AdaptiveStudy.clearClock();
  dungNgheTrongHoc();
  $("stGrammar").style.display = "none";
  if (window.NhipDoc) window.NhipDoc.dung();
  theTrenMan = null;
  $("stBody").style.display = "none";
  $("stIdle").style.display = "";
  $("stStart").style.display = "";
  if ($("stStartDuong")) $("stStartDuong").style.display = "";
  $("stProg").textContent = "";

  $("stIdleIcon").innerHTML = window.Icon("confetti", { size: 52, weight: "duo" });
  /*
   * Buổi ôn riêng thì tổng kết bằng CHÍNH CON SỐ đã hứa lúc bấm vào chip.
   * Người ta bấm vào "72/100" vì muốn thấy nó nhích lên; báo lại chuỗi ngày và
   * mục tiêu hôm nay là trả lời một câu hỏi khác hẳn câu họ vừa hỏi.
   */
  if (session.rieng) {
    const m = (await getNB())[session.rieng];
    const d = m ? window.Srs.diemTu(m) : null;
    $("stIdleTitle").textContent = T("Xong rồi!");
    $("stIdleSub").textContent = d
      ? T2("{t} giờ được {d}/100 · {b}", { t: m.word, d: d.tong, b: T(d.ten) })
      : T2("Đã ôn {n} bài", { n: session.done });
    session = { queue: [], done: 0, again: 0, deleted: 0 };
    const dueR = await currentDue();
    refreshStudyPlan();
    $("stStart").disabled = dueR.length === 0;
    veChuoiNgay(); syncSoon(); refreshNotifications();
    return;
  }

  const view = await theoDoi.xem();
  $("stIdleTitle").textContent = T("Xong buổi học!");
  const phan = [T2("Đã thuộc {n} mục", { n: session.done })];
  if (session.again) phan.push(T2("học lại {n} lượt", { n: session.again }));
  if (session.deleted) phan.push(T2("đã xoá {n} mục", { n: session.deleted }));
  phan.push(view.homNay.dat
    ? T2("Hôm nay đạt mục tiêu — chuỗi {n} ngày.", { n: Math.max(1, view.chuoi.hienTai) })
    : T2("Còn {n} lượt nữa là đạt mục tiêu hôm nay.", { n: view.homNay.conLai }));
  $("stIdleTitle").textContent=T("Đã xong chặng học");
  $("stIdleSub").textContent = await adaptiveSummaryText();
  refreshStudyPlan();

  session = { queue: [], done: 0, again: 0, deleted: 0 };
  const due = await currentDue();
  refreshStudyPlan();
  $("stStart").disabled = due.length === 0;
  veChuoiNgay(); syncSoon(); refreshNotifications();
}

/* ==================================================================== */
/* Kéo dữ liệu mới từ Drive rồi làm tươi màn đang xem                    */
/* ==================================================================== */

let pulling = false;
async function pullAndRefresh() {
  if (pulling) return;
  const cfg = await layCfg(NGU);
  if (!cfg.url) return;
  pulling = true;
  try {
    await syncNow();
    if (manHienTai === "Notebook") drawNotebook();
    if (manHienTai === "Study") updateDueButton();
    if (manHienTai === "Progress") veTienDo();
    veChuoiNgay();
    refreshNotifications();
  } catch (e) { /* mất mạng -> bỏ qua */ } finally { pulling = false; }
}

// Kéo xuống ở đầu màn để làm mới — cử chỉ ai dùng Android cũng thử trước tiên.
window.ChamVuot.keoDeLamMoi($("scroller"), async () => {
  const cfg = await layCfg(NGU);
  if (!cfg.url) { toast(T("Chưa cấu hình đồng bộ Google Drive"), "bad"); return; }
  await pullAndRefresh();
  toast(T("Đã làm mới"));
});

/* ==================================================================== */
/* Nhận chữ từ menu bôi đen của Android                                 */
/* ==================================================================== */

async function checkProcessText() {
  try {
    const data = await Store.get("processText");
    if (!data || !data.word) return;
    await Store.remove("processText");
    if (Date.now() - (data.ts || 0) > 30000) return;   // quá cũ -> bỏ
    show("Lookup");
    runLookup(data.word);
  } catch (e) { /* bỏ qua */ }
}
window.addEventListener("neutrondict-process-text", checkProcessText);

/* ==================================================================== */
/* Nhận nội dung Chia sẻ (ACTION_SEND) — kèm link nếu app nguồn gửi      */
/* ==================================================================== */

// Lấy đoạn tô sáng từ Text Fragment (#:~:text=…) khi app nguồn chỉ chia sẻ link.
function textFragmentOf(url) {
  const i = (url || "").indexOf("#:~:text=");
  if (i < 0) return "";
  let frag = url.slice(i + 9).split("&")[0];
  const parts = frag.split(",");
  const core = parts.filter((p) => p && !p.endsWith("-") && !p.startsWith("-"));
  const pick = core[0] || parts[0] || "";
  try { return decodeURIComponent(pick).trim(); } catch (e) { return pick; }
}

// Tách chuỗi chia sẻ thành { url, sel, title }. Chrome có thể gửi "đoạn chọn +
// link", chỉ link (kèm #:~:text=), hoặc chỉ chữ (không link).
function parseShare(rawText, subject) {
  const text = (rawText || "").trim();
  const title = (subject || "").trim();
  const strip = (s) => (s || "")
    .replace(/[「」『』（）()【】〈〉《》“”‘’"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.,;:・\-–—]+|[.,;:・\-–—]+$/g, "")
    .trim();
  let url = "", sel = "";
  const m = text.match(/https?:\/\/[^\s]+/);
  if (m) {
    url = m[0].replace(/[)\].,;>」』”’"']+$/, "");
    const rest = strip(text.replace(m[0], ""));
    sel = rest || textFragmentOf(url);
  } else {
    sel = strip(text);
  }
  return { url, sel: sel.slice(0, 400), title };
}

async function checkShare() {
  try {
    const data = await Store.get("shareData");
    if (!data || !data.text) return;
    await Store.remove("shareData");
    if (Date.now() - (data.ts || 0) > 60000) return;   // quá cũ -> bỏ
    const p = parseShare(data.text, data.subject);
    if (!p.sel) return;                                 // không rút được từ/câu -> bỏ qua
    const src = p.url ? { url: p.url, title: p.title || "", sel: p.sel } : null;
    show("Lookup");
    runLookup(p.sel, src);
    if (!src) setTimeout(() => toast(T("Trình duyệt không gửi kèm link. Giữ lâu nút link trong Sổ tay để dán tay."), "bad"), 400);
  } catch (e) { /* bỏ qua */ }
}
window.addEventListener("neutrondict-share", checkShare);
let openingN2 = false;
async function openN2Reminder() {
  if (!window.NeutronReady || openingN2) return;
  openingN2 = true;
  try {
    const stamp = await Store.get("n2Launch");
    if (!stamp) return;
    await Store.remove("n2Launch");
    if (Date.now() - stamp > 60000) return;
    show("Jlpt");
    await jlptSan;
    await window.JlptUI.moMon("n2");
  } finally { openingN2 = false; }
}
window.addEventListener("rakulang-n2", openN2Reminder);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) { checkProcessText(); checkShare(); pullAndRefresh(); }
});

/* ==================================================================== */
/* Gắn icon vào khung tĩnh của HTML                                     */
/* ==================================================================== */

function gaiIcon() {
  $("brandMark").innerHTML = '<img src="brand-mark.png" alt="RaKuLanG" width="28" height="28" style="display:block;object-fit:contain">';
  $("icChu").innerHTML = window.Icon("translate", { size: 18 });
  $("icSync").innerHTML = window.Icon("cloud-arrow-up", { size: 18 });
  $("icBell").innerHTML = window.Icon("bell-ringing", { size: 18 });
  $("icIpa").innerHTML = window.Icon("text-aa", { size: 18 });
  $("icNhip").innerHTML = window.Icon("lightning", { size: 18 });
  ["cr0", "cr1", "cr2", "cr3", "cr4"].forEach((id) => { $(id).innerHTML = window.Icon("caret-right", { size: 16 }); });
  $("q").parentElement.insertBefore(ic("magnifying-glass", { size: 18 }), $("q"));
  $("filter").parentElement.insertBefore(ic("magnifying-glass", { size: 18 }), $("filter"));
  $("stSpk").innerHTML = window.Icon("speaker-high", { size: 22 });

  const gan = (id, ten, chu, size) => {
    $(id).innerHTML = window.Icon(ten, { size: size || 16 }) + '<span class="lb" data-chu>' + chu + "</span>";
  };
  gan("go", "magnifying-glass", "Tra");
  gan("paste", "clipboard-text", "Dán &amp; tra");
  gan("tabWord", "book-open-text", "Từ vựng");
  gan("tabDetail", "article", "Chi tiết");
  gan("stSrc", "link-simple", "Mở nguồn", 15);
  gan("stGemini", "sparkle", coTroLy() ? "Hỏi AI" : "Hỏi Gemini", 15);
  gan("stEdit", "pencil-simple", "Sửa", 15);
  gan("stReveal", "eye", "Hiện nghĩa", 19);
  gan("gForgot", "arrow-counter-clockwise", "Quên", 18);
  gan("gKnow", "check", "Nhớ", 18);
  gan("stDel", "trash", "Đã thuộc hẳn — xoá mục này", 17);
  gan("renameDeck", "pencil-simple", "Đổi tên sổ", 15);
  gan("deleteDeck", "trash", "Xoá sổ", 15);
  gan("saveCfg", "floppy-disk", "Lưu cấu hình", 15);
  gan("syncNow", "arrows-clockwise", "Đồng bộ ngay", 15);
  gan("saveNhip", "floppy-disk", "Lưu", 15);
  gan("notifOn", "bell-ringing", "Bật nhắc nhở", 15);
  gan("notifOff", "bell-slash", "Tắt", 15);

  const st = $("stStart");
  const den = st.querySelector(".tag");
  st.innerHTML = window.Icon("graduation-cap", { size: 20 }) + '<span class="lb" data-chu>Bắt đầu học</span>';
  st.appendChild(den);

  // Lá cờ trong hộp "Về tác giả" — vẽ tay, không phải emoji.
  $("abFlag").innerHTML =
    '<svg width="30" height="20" viewBox="0 0 30 20" style="border-radius:3px;box-shadow:var(--sh-1)">' +
    '<rect width="30" height="20" fill="#da251d"/>' +
    '<polygon points="15,3.5 16.5,7.94 21.18,8 17.43,10.79 18.82,15.26 15,12.55 11.18,15.26 12.57,10.79 8.82,8 13.5,7.94" fill="#ffff00"/></svg>';

  veNav();
}

/* ==================================================================== */
/* Khởi động                                                            */
/* ==================================================================== */

/** Các hướng tra có nghĩa với từng ngôn ngữ. */
const HUONG_NGU = {
  en: [["auto", "Tự động"], ["envi", "Anh→Việt"], ["vien", "Việt→Anh"]],
  zh: [["zhvi", "Trung→Việt"], ["vizh", "Việt→Trung"]],
  ja: [["javi", "Nhật→Việt"], ["vija", "Việt→Nhật"]]
};

function veNgu() {
  // Tab "Chi tiết" là IPA/định nghĩa Anh; "Hán tự" chỉ có nghĩa với tiếng Nhật.
  $("tabDetail").style.display = NGU !== "en" ? "none" : "";
  $("tabKanji").style.display = laNhat() ? "" : "none";

  $("navJlpt").style.display = laNhat() ? "" : "none";
  if (!laNhat() && (manHienTai === "Grammar" || manHienTai === "Jlpt")) show("Notebook");
  $("ipaGuideBtn") && ($("ipaGuideBtn").style.display = NGU !== "en" ? "none" : "");
  const b = $("nguBtn");
  b.textContent = T(Ngu.ten(NGU));
  b.title = T2("Đang tra {huong} — chạm để đổi", { huong: Learner.custom() ? Learner.pair() : NGU === "zh" ? T("Trung–Việt") : laNhat() ? T("Nhật–Việt") : T("Anh–Việt") });
  const sel = $("dir"), cu = sel.value;
  sel.innerHTML = "";
  HUONG_NGU[NGU].forEach(([v, t]) => {
    const o = document.createElement("option");
    o.value = v; o.textContent = T(t);
    sel.appendChild(o);
  });
  if ([...sel.options].some((o) => o.value === cu)) sel.value = cu;
  sel.style.display = HUONG_NGU[NGU].length > 1 ? "" : "none";
  Learner.directions(sel);
  Mobile.language();
}

$("nguBtn").addEventListener("click", async () => {
  await doiNgu(Learner.next());
  Mobile.clear();
  veNgu();
  // Đổi ngôn ngữ là đổi cả sổ tay, tiến độ lẫn cloud — nạp lại hết.
  await theoDoi.nap(true);
  const cfg = await layCfg(NGU);
  $("syncUrl").value = cfg.url || "";
  $("syncToken").value = cfg.token || "";
  window.Ngu.nhanCfg(cfg);
  await drawNotebook();
  await veChuoiNgay();
  updateDueButton();
  toast(T2("Đã chuyển sang {huong}", { huong: Learner.custom() ? Learner.pair() : NGU === "zh" ? T("Trung–Việt") : laNhat() ? T("Nhật–Việt") : T("Anh–Việt") }));
});

/** Xoá huy hiệu của ngôn ngữ chưa hề có hoạt động nào — xem Ngu.donHuyHieuLac. */
async function donHuyHieu() {
  const kq = window.Ngu.donHuyHieuLac(await Store.get("hoc"), await getNB());
  if (!kq.doi.length) return;
  await Store.set("hoc", kq.hoc);
}

(async () => {
  gaiIcon();
  await Learner.init();
  await napChu();      // sau gaiIcon: nhãn do nó dựng ra mới có mặt để dịch
  await RaKuPastel.start({
    read: async () => Plugins.NeutronMedia?.pastelTheme ? (await Plugins.NeutronMedia.pastelTheme({})).key : Store.get("pastelTheme"),
    write: async key => {
      if (Plugins.NeutronMedia?.pastelTheme) await Plugins.NeutronMedia.pastelTheme({key});
      else await Store.set("pastelTheme",key);
    }
  });
  await napNgu();
  veNgu();
  showPending(await Store.get("syncQueue"));
  await donHuyHieu();
  await theoDoi.nap();
  await veChuoiNgay();
  const oChu = $("chuNgu");
  if (oChu) oChu.addEventListener("change", () => doiChu(oChu.value));

  const cfg = await layCfg(NGU);
  window.Ngu.nhanCfg(cfg);
  if (cfg.url) {
    $("syncUrl").value = cfg.url;
    $("syncToken").value = cfg.token || "";
    syncNow(NGU).then((n) => {
      $("syncStatus").textContent = T2("Đã đồng bộ · {n} mục", { n: n });
      drawNotebook(); veChuoiNgay(); refreshNotifications(); Mobile.refresh();
    }).catch(() => {});
  }
  await napNhip();      // đồng hồ nhắc tập trung đếm từ đây — lúc mở app
  if(Plugins.LocalNotifications?.addListener) {
    Plugins.LocalNotifications.addListener("localNotificationActionPerformed", event => {
      if(event.notification?.extra?.study){show("Study");updateDueButton();}
    });
  }
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshNotifications().catch(()=>{});});

  updateDueButton();
  refreshNotifications();
  checkProcessText();
  checkShare();
  window.NeutronReady = true;
  openN2Reminder().catch(() => {});
  window.dispatchEvent(new Event("neutrondict-ready"));
  Learner.ready();

  // Xét lại huy hiệu lúc mở app: có mốc chỉ phụ thuộc số mục trong sổ (lưu từ
  // máy tính, hoặc lưu qua menu Chia sẻ) nên không đi qua đường chấm bài.
  mung(await theoDoi.xetHuyHieu());
})();

/* Shared daily plan: full language collection, independent of the selected deck. */
async function readAdaptiveSnapshot(withQueue=false){
  const nb=withQueue?await getNBNgu():window.Ngu.locSo(await getNB(),NGU), hoc=window.Ngu.tachHoc(await Store.get("hoc"));
  const all=Object.entries(nb).map(([key,v])=>({key,...v}));
  if(!withQueue)return {state:hoc[NGU]?.study,events:window.AdaptiveStudy.allEvents(all)};
  const scope=setIn(all.filter(it=>!it.del),curDeck),inventory=hangDoiKhoi(all).flat();
  return {state:hoc[NGU]?.study,events:window.AdaptiveStudy.allEvents(all),scope,inventory,queue:hangDoiKhoi(scope).flat()};
}
async function changeAdaptiveState(fn){
  await xepHang(async()=>{
    const nb=await getNB(), hoc=window.Ngu.tachHoc(await Store.get("hoc"));
    const old=hoc[NGU]||{};
    hoc[NGU]={...old,study:fn(old.study)};
    await Store.set("hoc",hoc);
  });
  syncSoon();
  await refreshNotifications();
}
async function prepareAdaptiveQueue(queue,extra=false){
  let selected;
  await xepHang(async()=>{
    const nb=await getNB(), hoc=window.Ngu.tachHoc(await Store.get("hoc"));
    const all=Object.entries(window.Ngu.locSo(nb,NGU)).map(([key,v])=>({key,...v}));
    selected=window.AdaptiveStudy.select(queue,hoc[NGU]?.study,window.AdaptiveStudy.allEvents(all),Date.now(),extra,hangDoiKhoi(all).flat());
    hoc[NGU]={...(hoc[NGU]||{}),study:selected.state};
    await Store.set("hoc",hoc);
  });
  if(!selected.queue.length)toast(window.StudyPlanUI.emptyMessage(selected));
  return selected;
}
async function adaptiveSummaryText(){
  const snap=await readAdaptiveSnapshot(),s=window.AdaptiveStudy.summary(snap.state,snap.events);
  return s.done?T("Đã xong kế hoạch hôm nay"):T2("{done}/{goal} phút · còn khoảng {left} phút",{done:Math.floor(s.doneMs/60000),goal:Math.round(s.goalMs/60000*10)/10,left:s.minutes});
}
let adaptivePlanUI;
function refreshStudyPlan(){
  if(!adaptivePlanUI)adaptivePlanUI=window.StudyPlanUI.mount($("adaptivePlan"),{
    read:()=>readAdaptiveSnapshot(true),change:changeAdaptiveState,startExtra:startAdaptiveExtra,
    preview:next=>{
      $("dueCount").textContent=next.queue.length?T2("{n} bài",{n:next.queue.length}):T(next.reason==="goal"?"Đã đủ hôm nay":"Chưa có bài phù hợp");
      $("stStart").disabled=studyLaunching||!next.queue.length;
      $("stStart").title=next.queue.length?"":window.StudyPlanUI.emptyMessage(next);
    }
  });
  else adaptivePlanUI.refresh().catch(()=>{});
}
window.addEventListener("rakulang-language",refreshStudyPlan);
setTimeout(refreshStudyPlan,0);
