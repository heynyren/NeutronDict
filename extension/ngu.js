/** Các ngôn ngữ học có sổ và tiến độ riêng trong cùng một gói Drive. */
(function (goc) {
  "use strict";

  const DS = ["ja", "en", "zh"];

  /** Ngôn ngữ nào gồm những ngăn sổ tay nào. ĐỌC KỸ chú thích đầu tệp. */
  const NGAN = {
    ja: ["javi", "kanji", "vija"],
    en: ["envi", "vien"],
    zh: ["zhvi", "vizh"]
  };

  /** Ngăn mặc định khi lưu một từ mới. */
  const NGAN_CHINH = { ja: "javi", en: "envi", zh: "zhvi" };

  /** Nhãn hiện ra trên nút chuyển. */
  const TEN = { ja: "Nhật", en: "Anh", zh: "Trung" };

  // The old *vi keys identify notebook shelves, never a hard-coded target.
  const code = lang => lang==="zh" ? "zh-CN" : lang;
  function mother(settings, course) {
    const lang=settings?.motherTongue || settings?.chu;
    return ["vi","en","ja","zh","ko"].includes(lang) && lang!==course ? lang : "vi";
  }
  function directions(course, native) {
    return [[course+"vi",course,native],["vi"+course,native,course]].map(([key,from,to])=>
      [key,from.toUpperCase()+" → "+to.toUpperCase(),from,to]);
  }
  function pair(course,native,dir) {
    const row=directions(course,native)[dir?.startsWith("vi")?1:0];
    return {from:code(row[2]),to:code(row[3]),label:row[1]};
  }

  const cacNgu = ["en", "ja", "zh"];
  function tiep(n) { return cacNgu[(cacNgu.indexOf(n) + 1) % cacNgu.length]; }
  function tts(n) { return ({ en:"en-US", ja:"ja-JP", zh:"zh-CN" })[n] || "en-US"; }

  async function traTrung(text, dict, dich, phienAm) {
    const nguoc = dict === "vizh";
    let g;
    try { g = await dich(text, nguoc ? "vi" : "zh-CN", nguoc ? "zh-CN" : "vi"); }
    catch { return []; }
    if (!g?.main) return [];
    const means = nguoc ? [text] : [g.main, ...(g.senses || []).flatMap(s => s.terms || [])];
    return [{ word: nguoc ? g.main : text, reading: phienAm(g.data, nguoc ? 2 : 3),
      means: [...new Set(means.filter(Boolean))].slice(0, 10), dict: "zhvi" }];
  }

  function hopLe(ngu) { return DS.indexOf(ngu) >= 0 ? ngu : "en"; }

  /** Tiền tố khoá sổ tay của một ngôn ngữ: ["javi:", "kanji:"]. */
  function tienTo(ngu) { return NGAN[hopLe(ngu)].map((x) => x + ":"); }

  /** Khoá này có thuộc về ngôn ngữ đó không. */
  function thuoc(khoa, ngu) {
    const t = tienTo(ngu);
    for (const p of t) if (String(khoa).indexOf(p) === 0) return true;
    return false;
  }

  /** Ngôn ngữ của một khoá, hoặc "" nếu không nhận ra (đừng đoán bừa). */
  function nguCuaKhoa(khoa) {
    for (const n of DS) if (thuoc(khoa, n)) return n;
    return "";
  }

  /** Chỉ giữ lại phần sổ tay thuộc về ngôn ngữ này. */
  function locSo(nb, ngu) {
    const ra = {};
    for (const k in (nb || {})) if (thuoc(k, ngu)) ra[k] = nb[k];
    return ra;
  }

  /** Ngược lại: mọi thứ KHÔNG thuộc ngôn ngữ này (kể cả khoá lạ chưa biết). */
  function boPhanKhac(nb, ngu) {
    const ra = {};
    for (const k in (nb || {})) if (!thuoc(k, ngu)) ra[k] = nb[k];
    return ra;
  }

  /**
   * Tiến độ học tách theo ngôn ngữ: { ja: {...}, en: {...} }.
   *
   * Bản cũ chỉ có một object phẳng. Nó là tiến độ TIẾNG ANH (extension này vốn
   * là NeutronDict), nên chuyển nguyên vào ngăn "en" — không mất lượt nào.
   */
  function tachHoc(hoc, cu = "en") {
    const h = hoc || {};
    if (DS.some(n => h[n] !== undefined)) return { ja: null, en: null, zh: null, ...h };
    const co = Object.keys(h).length ? h : null;
    return { ja: null, en: null, zh: null, [cu]: co };
  }

  /**
   * Sổ con thuộc ngôn ngữ nào.
   *
   * Sổ con vốn không mang thông tin ngôn ngữ — hồi còn hai extension thì không
   * cần, mỗi bên một kho riêng. Gộp lại thì phải phân biệt, nếu không ở chế độ
   * tiếng Nhật vẫn thấy lù lù mấy sổ tiếng Anh với số đếm 0.
   *
   * Ba nấc, theo thứ tự tin cậy:
   *   1. `ngu` ghi thẳng trên sổ — sổ tạo từ bản này trở đi đều có.
   *   2. Suy từ các mục ĐANG dùng sổ đó: mục "javi:"/"kanji:" thì sổ là tiếng
   *      Nhật. Đây là cách nhận ra đám sổ cũ, và nó chính xác vì sổ sinh ra là
   *      để chứa mục.
   *   3. Không có gì để suy (sổ rỗng, tạo từ bản cũ) -> trả "" và được hiện ở
   *      CẢ HAI bên. Thà thừa còn hơn giấu mất sổ của người ta.
   */
  function nguCuaSo(id, so, nb) {
    if (so && hopLeChat(so.ngu)) return so.ngu;
    for (const k in (nb || {})) {
      const e = nb[k];
      if (!e || e.del || e.deck !== id) continue;
      const n = nguCuaKhoa(k);
      if (n) return n;
    }
    return "";
  }

  function hopLeChat(n) { return DS.indexOf(n) >= 0; }

  /** Chỉ giữ những sổ con thuộc ngôn ngữ này (kèm sổ chưa rõ ngôn ngữ). */
  function locSoCon(decks, nb, ngu) {
    const n = hopLe(ngu), ra = {};
    for (const id in (decks || {})) {
      const cua = nguCuaSo(id, decks[id], nb);
      if (!cua || cua === n) ra[id] = decks[id];
    }
    return ra;
  }

  /**
   * Gắn nhãn ngôn ngữ cho những sổ cũ chưa có, suy từ mục đang dùng chúng.
   * Chạy một lần lúc mở app; sổ rỗng không suy được thì để nguyên.
   */
  function ganNguChoSo(decks, nb) {
    const ra = {};
    let doi = 0;
    for (const id in (decks || {})) {
      const d = decks[id];
      if (d && hopLeChat(d.ngu)) { ra[id] = d; continue; }
      const cua = nguCuaSo(id, d, nb);
      if (!cua) { ra[id] = d; continue; }
      ra[id] = Object.assign({}, d, { ngu: cua });
      doi += 1;
    }
    return { decks: ra, doi };
  }

  /**
   * Dọn huy hiệu bị rò từ ngôn ngữ khác sang.
   *
   * Bản gộp đời đầu có một lỗi: khi đổi ngôn ngữ, tiến độ đang nạp sẵn KHÔNG
   * được đọc lại, nên huy hiệu tính từ số liệu tiếng Nhật lại bị ghi vào ngăn
   * tiếng Anh. Lỗi ấy đã sửa, nhưng dữ liệu đã bẩn thì vẫn nằm đó — và còn
   * được đẩy lên cloud.
   *
   * Luật dọn cố ý hẹp đến mức không thể oan: chỉ xoá huy hiệu của một ngôn ngữ
   * khi ngôn ngữ đó KHÔNG có lấy một ngày hoạt động nào VÀ sổ tay của nó rỗng.
   * Không học buổi nào, không lưu từ nào, thì không thể có huy hiệu — không có
   * trường hợp thật nào rơi vào đây. Ngược lại, chỉ cần có một ngày trong nhật
   * ký hay một mục trong sổ là không đụng tới, vì huy hiệu có thể là thành tích
   * cũ mà số liệu hôm nay không còn phản ánh (đã xoá bớt từ chẳng hạn).
   *
   * @returns {{hoc: object, doi: string[]}} bản đã dọn và các ngôn ngữ bị dọn.
   */
  function donHuyHieuLac(hoc, soTay) {
    const h = tachHoc(hoc);
    const doi = [];
    for (const n of DS) {
      const d = h[n];
      if (!d || !d.badges || !Object.keys(d.badges).length) continue;
      const coNgay = d.log && Object.keys(d.log).length > 0;
      const coMuc = Object.keys(locSo(soTay || {}, n)).some((k) => !(soTay[k] || {}).del);
      if (coNgay || coMuc) continue;
      h[n] = Object.assign({}, d, { badges: {} });
      doi.push(n);
    }
    return { hoc: h, doi };
  }

  // Một URL duy nhất. Không tự chọn đích nếu hai hồ sơ cũ khác nhau.
  function cauHinh(chung, cu = {}) {
    const old = Object.entries(cu).filter(([,v]) => v?.url)
      .map(([ngu,v]) => ({ngu, url:v.url, token:v.token || ""}));
    const many = new Set(old.map(o=>JSON.stringify([o.url,o.token]))).size > 1;
    const dest = chung ?? (many ? {} : old[0] || {});
    return {url:dest.url || "", token:dest.token || "", chung:true,
      old, conflict: !dest.url && many, flat: old.find(o=>o.url===dest.url)?.ngu || "en"};
  }
  async function docCfg() {
    const d = await chrome.storage.local.get(["syncUrlChung","syncTokenChung","syncUrl","syncToken","syncUrlJa","syncTokenJa","syncUnified"]);
    return cauHinh(d.syncUrlChung || d.syncUnified ? {url:d.syncUrlChung, token:d.syncTokenChung} : null,
      {en:{url:d.syncUrl,token:d.syncToken},ja:{url:d.syncUrlJa,token:d.syncTokenJa}});
  }
  function hopHoc(a,b) {
    const h = {...a,...b};
    for (const n of DS) h[n] = goc.TienDo.tron(a[n],b[n]);
    return h;
  }
  // Đọc tất cả nguồn trước khi ghi. Không đẩy ngược sang bất kỳ kho cũ nào.
  async function goiChung(cfg, doc, nhap) {
    const get = async o => {
      const r = await doc(o);
      if (r?.ok === false || !r?.data || typeof r.data !== "object" || Array.isArray(r.data))
        throw new Error(r?.error || "Gói đồng bộ không hợp lệ");
      const d = r.data.notebook === undefined ? {notebook:r.data} : r.data;
      if (!d.notebook || typeof d.notebook !== "object" || Array.isArray(d.notebook))
        throw new Error("Sổ tay không hợp lệ. Chưa ghi dữ liệu.");
      return {...d, hoc:tachHoc(d.hoc,o.ngu)};
    };
    let d = await get({...cfg, ngu:cfg.flat});
    if (!nhap) return d;
    const seen = new Set([cfg.url]);
    for (const o of cfg.old) {
      if (seen.has(o.url)) continue;
      seen.add(o.url);
      const x = await get(o);
      const joined = {...x,...d,hoc:hopHoc(d.hoc,x.hoc),
        soDoSrs:goc.Srs.tronSoDo(d.soDoSrs || {},x.soDoSrs || {}),
        jlpt:goc.JlptTienDo.tron(d.jlpt,x.jlpt)};
      for (const k of ["notebook","decks","luyenNoi","phuDeSua","nguPhapSrs"])
        joined[k] = goc.Muc.tron(d[k] || {},x[k] || {});
      d = joined;
    }
    return d;
  }
  function nhanCfg(cfg) {
    const msg = document.getElementById("syncNhan");
    msg.textContent = cfg.conflict ? "Có hai kho cũ. Nhập URL đích và mã, sau đó bấm Gộp dữ liệu. Chưa ghi lên kho nào." :
      goc.T("Một Apps Script chung cho tiếng Nhật, Anh và Trung.");
    document.getElementById("gopCloud").hidden = !cfg.old.some(x=>x.url!==cfg.url);
  }
  goc.Ngu = {
    cauHinh, docCfg, hopHoc, goiChung, nhanCfg,
    mother, code, pair, directions, DS, NGAN, TEN, tiep, tts, traTrung,
    hopLe, tienTo, thuoc, nguCuaKhoa, locSo, boPhanKhac, tachHoc, donHuyHieuLac,
    nguCuaSo, locSoCon, ganNguChoSo,
    nganChinh: (ngu) => NGAN_CHINH[hopLe(ngu)],
    ten: (ngu) => TEN[hopLe(ngu)]
  };
})(typeof self !== "undefined" ? self : this);
