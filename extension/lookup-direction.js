// A direction belongs to a course + mother tongue, independently of UI locale.
// The legacy "vi" part of a dictionary key denotes the native side of the pair.
(() => {
  async function detect(text, course, native) {
    const pair = [course, native];
    const s = text.normalize("NFC").replace(/https?:\/\/\S+/gi, "");
    const count = re => (s.match(re) || []).length;
    const kana = count(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
    const han = count(/\p{Script=Han}/gu);
    const hangul = count(/\p{Script=Hangul}/gu);
    const latin = count(/\p{Script=Latin}/gu);
    const western = pair.filter(l => l === "vi" || l === "en");
    const eastern = pair.filter(l => l === "ja" || l === "zh");

    if (western.length && latin > han + kana + hangul) {
      if (western.length === 1) return western[0];
      if (/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/iu.test(s)) return "vi";
      if (/\b(xin chao|cam on|tam biet|toi muon|hom nay|ngay mai|tieng viet|tai chinh)\b/i.test(s)) return "vi";
    } else if (hangul && pair.includes("ko") && hangul >= kana) {
      return "ko";
    } else if (kana && pair.includes("ja")) {
      return "ja";
    } else if (han && eastern.length) {
      if (eastern.length === 1) return eastern[0];
      // Shared Han script. Check common expressions and regional forms first.
      if (/你好|中文|[这说们汉语车门见书读听爱谢请问吗时欢谁钱买电话]/u.test(s)) return "zh";
      if (/日本語|中国語|[駅働込畑読気円帰図広発毎]/u.test(s)) return "ja";
    } else {
      return course;
    }
    // Latin (English/Vietnamese) and Han (Japanese/Chinese) overlap.
    // Chrome's local detector needs no external request or additional permissions.
    try {
      const result = await chrome.i18n.detectLanguage(s);
      const first = result.languages[0];
      const lang = first?.language.split("-")[0];
      if (pair.includes(lang) && first.percentage >= 70) return lang;
    } catch { /* Unavailable in some browsers. */ }
    return western.length === 2 ? "en" : course;
  }

  function create(settings) {
    const course = Ngu.hopLe(settings.ngu);
    const native = Ngu.mother(settings, course);
    const key = "lookupDirection:" + course + ":" + native;
    const rows = Ngu.directions(course, native);
    const valid = value => rows.some(([id]) => value === id) ? value : "auto";
    return {
      key, course, native, valid,
      async read() {
        const data = await chrome.storage.local.get(key);
        return valid(data[key]);
      },
      save(value) { return chrome.storage.local.set({ [key]: valid(value) }); },
      fill(select, value) {
        select.setAttribute("aria-label", T("Hướng tra"));
        select.replaceChildren(new Option(T("Tự động"), "auto"),
          ...rows.map(([id, label]) => new Option(label, id)));
        select.value = valid(value);
      },
      async resolve(text, mode) {
        let dict = valid(mode);
        if (dict === "auto") {
          const source = await detect(text, course, native);
          dict = rows[source === course ? 0 : 1][0];
        }
        return { dict, ...Ngu.pair(course, native, dict) };
      }
    };
  }
  globalThis.LookupDirection = { create };
})();
