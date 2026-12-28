/**
 * ĐỒNG BỘ SỔ TAY "NeutronDict" QUA GOOGLE DRIVE
 * ---------------------------------------------
 * Cách dùng:
 * 1. Vào https://script.google.com  ->  New project.
 * 2. Dán toàn bộ file này vào, thay TOKEN bên dưới bằng một chuỗi bí mật bạn tự nghĩ ra
 *    (ví dụ: "neutron-nhien-2026-x7k"). ĐỪNG dùng mật khẩu Google của bạn ở đây.
 * 3. Deploy -> New deployment -> chọn loại "Web app".
 *      - Execute as: Me
 *      - Who has access: Anyone
 *    Bấm Deploy, cấp quyền cho script khi Google hỏi.
 * 4. Copy "Web app URL" (kết thúc bằng /exec).
 * 5. Mở trang Sổ tay của extension -> mục "Đồng bộ Google Drive" -> dán URL + TOKEN -> Lưu cấu hình.
 *
 * LƯU Ý: file này còn lo cả chức năng DỊCH CÂU (dùng Google Dịch qua LanguageApp) làm dự phòng.
 *        Có hai lối: 'translate' (một câu) và 'translateMany' (cả loạt trong MỘT lượt —
 *        bảng lời thoại YouTube dùng lối này, nhanh hơn hẳn).
 * khi gọi thẳng Google Dịch không được. Nếu đã deploy bản cũ, dán đè code mới rồi Deploy
 * -> Manage deployments -> sửa deployment hiện có -> "New version" -> Deploy. URL giữ nguyên.
 *
 * Dữ liệu được lưu vào một file JSON trong Google Drive của bạn (mặc định tên dưới đây).
 */

var TOKEN = "DAT_MOT_MA_BI_MAT_O_DAY";          // <-- ĐỔI chuỗi này
var FILE_NAME = "neutrondict-notebook.json";     // tên file lưu trên Drive (có thể giữ nguyên)

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (!TOKEN || TOKEN === "DAT_MOT_MA_BI_MAT_O_DAY" || req.token !== TOKEN) return json_({ ok: false, error: "unauthorized" });

    if (req.action === "save") {
      return json_(saveWithN2Receipt_(req.data || {}, req.baseRevision));
    }
    if (req.action === "load") {
      var txt = load_();
      return json_({ ok: true, revision: revision_(txt), data: txt ? JSON.parse(txt) : {} });
    }
    if (req.action === "translate") {
      var text = String(req.text || "");
      if (!text) return json_({ ok: false, error: "Không có nội dung cần dịch" });
      if (text.length > 5000) text = text.substring(0, 5000);
      var from = req.from || "en";
      var to = req.to || "vi";
      var out = LanguageApp.translate(text, from, to);
      return json_({ ok: true, text: out });
    }
    /*
     * Dịch CẢ LOẠT trong MỘT lượt gọi.
     *
     * Đây là chỗ chữa cái chậm mà người dùng kêu. Mỗi lượt gọi Apps Script mất
     * một hai giây chỉ để dựng máy — bảng lời thoại YouTube có bốn chục dòng,
     * gọi riêng từng dòng là bốn chục lần cái phí ấy, ngồi đợi cả phút. Gộp lại
     * thì vẫn bấy nhiêu câu, nhưng chỉ trả phí dựng máy MỘT lần.
     *
     * Câu nào dịch hỏng thì trả chuỗi rỗng ở đúng ô của nó, chứ không kéo cả
     * loạt xuống theo — mất một dòng còn hơn mất cả bảng.
     */
    if (req.action === "translateMany") {
      var ds = req.texts || [];
      if (!ds.length) return json_({ ok: true, texts: [] });
      if (ds.length > 100) ds = ds.slice(0, 100);
      var f2 = req.from || "en", t2 = req.to || "vi";
      var ra = [];
      for (var i = 0; i < ds.length; i++) {
        var x = String(ds[i] || "");
        if (x.length > 5000) x = x.substring(0, 5000);
        if (!x) { ra.push(""); continue; }
        try { ra.push(LanguageApp.translate(x, f2, t2)); }
        catch (e2) { ra.push(""); }
      }
      return json_({ ok: true, texts: ra });
    }
    return json_({ ok: false, error: "unknown action" });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getFile_() {
  var it = DriveApp.getFilesByName(FILE_NAME);
  return it.hasNext() ? it.next() : null;
}

// Drive File.setContent is limited to 10 MB. Keep small notebooks readable.
// A null notebook prevents an older deployment treating a compressed archive
// as an empty or legacy dictionary. Clients always receive normal JSON.
function unpack_(raw) {
  if (!raw || raw.indexOf('{"rakulangGzipV1":') !== 0) return raw;
  var obj = JSON.parse(raw);
  var gzip = Utilities.newBlob(Utilities.base64Decode(obj.rakulangGzipV1), "application/x-gzip");
  var text = Utilities.ungzip(gzip).getDataAsString("UTF-8");
  if (revision_(text) !== obj.sha256) throw new Error("Notebook checksum mismatch");
  return text;
}
function save_(text) {
  var encoded = text;
  // A UTF-16 code unit uses at most three UTF-8 bytes.
  if (text.length >= 2600000) {
    var blob = Utilities.newBlob(text, "application/json", "notebook.json");
    if (blob.getBytes().length >= 8000000) {
      encoded = JSON.stringify({
        rakulangGzipV1: Utilities.base64Encode(Utilities.gzip(blob).getBytes()),
        notebook: null, sha256: revision_(text)
      });
      if (encoded.length >= 9900000) throw new Error("Notebook too large for Drive sync");
      if (unpack_(encoded) !== text) throw new Error("Notebook compression failed");
    }
  }
  var f = getFile_();
  if (f) f.setContent(encoded);
  else DriveApp.createFile(FILE_NAME, encoded, MimeType.PLAIN_TEXT);
}

function load_() {
  var f = getFile_();
  return f ? unpack_(f.getBlob().getDataAsString()) : null;
}

/* Optional JLPT reminder for the owner of this personal sync deployment.
 * Run installN2Reminder once from the editor and authorize sending mail.
 * See docs/JLPT-N2-reminders.md. All timestamps are epoch milliseconds.
 */
function installN2Reminder() {
  var owner = Session.getEffectiveUser().getEmail();
  if (!owner || Session.getActiveUser().getEmail() !== owner) throw new Error("Run this function from your personal Apps Script editor.");
  // Fail before altering a working trigger if granular OAuth excluded mail.
  MailApp.getRemainingDailyQuota();
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    var timers = ScriptApp.getProjectTriggers().filter(function(t) {
      return t.getHandlerFunction() === "sendN2Reminder_";
    });
    var id = props.getProperty("n2MinuteTrigger");
    if (!timers.some(function(t) { return t.getUniqueId() === id; })) {
      // The old ten-minute timer could start at 22:09. Wake once a minute
      // and let the learner's local clock decide when to send.
      id = ScriptApp.newTrigger("sendN2Reminder_").timeBased().everyMinutes(1).create().getUniqueId();
      props.setProperty("n2MinuteTrigger", id);
    }
    timers.forEach(function(t) { if (t.getUniqueId() !== id) ScriptApp.deleteTrigger(t); });
    props.setProperty("n2Owner", owner);
  } finally { lock.releaseLock(); }
}

function n2Installed_(props) {
  try {
    var id = props.getProperty("n2MinuteTrigger");
    if (!id || !props.getProperty("n2Owner")) return false;
    MailApp.getRemainingDailyQuota();
    return ScriptApp.getProjectTriggers().some(function(t) {
      return t.getHandlerFunction() === "sendN2Reminder_" && t.getUniqueId() === id;
    });
  } catch (error) {
    // A missing permission must not prevent a learner from saving progress.
    return false;
  }
}

function n2State_(props) {
  return JSON.parse(props.getProperty("n2Reminder") || "{}");
}

function mergeJlptProgress_(old, incoming) {
  if (!incoming) return old;
  function merge(a, b) {
    if (a === undefined) return b;
    if (b === undefined) return a;
    if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
      var result = Object.create(null);
      Object.keys(a).concat(Object.keys(b)).forEach(function(k) {
        if (k !== "__proto__" && k !== "constructor" && k !== "prototype" && !(k in result)) result[k] = merge(a[k], b[k]);
      });
      return result;
    }
    if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
    return a > b ? a : b;
  }
  var merged = merge(old, incoming);
  if (old.n2Goal || incoming.n2Goal) {
    var a = old.n2Goal, b = incoming.n2Goal;
    merged.n2Goal = !a ? b : !b || a.revision > b.revision ||
      (a.revision === b.revision && JSON.stringify(a) >= JSON.stringify(b)) ? a : b;
  }
  if (old.ngayCuoi !== incoming.ngayCuoi)
    merged.chuoi = (old.ngayCuoi || "") > (incoming.ngayCuoi || "") ? old.chuoi : incoming.chuoi;
  var records = merged.mon && merged.mon.n2 && merged.mon.n2.chang || {};
  Object.keys(records).forEach(function(id) {
    var dates = [old, incoming].map(function(side) {
      return side.mon && side.mon.n2 && side.mon.n2.chang && side.mon.n2.chang[id];
    }).filter(function(stage) { return stage && (stage.xong || stage.lan > 0); })
      .map(function(stage) { return stage.firstAt || 0; });
    if (dates.length) records[id].firstAt = Math.min.apply(null, dates);
  });
  return merged;
}

// Bind a save to the exact snapshot the client merged, even across deployments.
function revision_(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, text || "", Utilities.Charset.UTF_8));
}
function saveWithN2Receipt_(data, baseRevision) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    var state = n2State_(props);
    // Two devices can both load before either saves. Merge their progress while holding the lock.
    var previous = load_();
    if (baseRevision !== undefined && baseRevision !== revision_(previous)) {
      return {ok:false, conflict:true, error:"sync conflict"};
    }
    var old = previous ? JSON.parse(previous).jlpt : null;
    if (old) data.jlpt = mergeJlptProgress_(old, data.jlpt);
    var jlpt = data.jlpt;
    if (jlpt && typeof jlpt === "object") {
      var goal = jlpt.n2Goal;
      if (goal && /^\d{4}-\d{2}-\d{2}$/.test(goal.date) && Number.isSafeInteger(goal.revision)
          && typeof goal.zone === "string" && goal.zone.length <= 80 && goal.days > 0 && goal.days <= 127) {
        Utilities.formatDate(new Date(), goal.zone, "yyyy-MM-dd");
        if (!state.goal || goal.revision > state.goal.revision ||
            (goal.revision === state.goal.revision && JSON.stringify(goal) >= JSON.stringify(state.goal))) {
          state.goal = goal;
        }
      }
      if (state.goal) jlpt.n2Goal = state.goal;
      var stages = jlpt.mon && jlpt.mon.n2 && jlpt.mon.n2.chang || {};
      var now = Date.now();
      Object.keys(stages).forEach(function(id) {
        var stage = stages[id];
        if (stage && (stage.xong === true || stage.lan > 0) && Number.isSafeInteger(stage.ts)
            && stage.ts <= now + 60000) {
          state.lastStudy = Math.max(state.lastStudy || 0, Math.min(now, stage.ts));
        }
      });
    }
    save_(JSON.stringify(data));
    props.setProperty("n2Reminder", JSON.stringify(state));
    return { ok: true, n2Receipt: { revision: state.goal && state.goal.revision || 0,
      lastStudy: state.lastStudy || 0, installed: n2Installed_(props) } };
  } finally { lock.releaseLock(); }
}

function sendN2Reminder_() {
  // Avoid contention with notebook sync outside the reminder window.
  var planned = n2State_(PropertiesService.getScriptProperties()).goal;
  if (!planned || planned.mail !== true ||
      Utilities.formatDate(new Date(), planned.zone, "yyyy-MM-dd HH:mm").slice(11,13) < "22") return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    var props = PropertiesService.getScriptProperties();
    var state = n2State_(props), goal = state.goal, owner = props.getProperty("n2Owner");
    if (!owner || !goal || goal.mail !== true) return;
    var now = new Date();
    var local = Utilities.formatDate(now, goal.zone, "yyyy-MM-dd HH:mm");
    var day = local.slice(0, 10), hour = Number(local.slice(11, 13));
    var weekday = new Date(day + "T00:00:00Z").getUTCDay();
    if (hour < 22 || day >= goal.date || !(goal.days & (1 << weekday)) || state.muted === day) return;
    if (state.lastStudy && Utilities.formatDate(new Date(state.lastStudy), goal.zone, "yyyy-MM-dd") === day) return;
    var slot = local.slice(0, 15); // yyyy-MM-dd HH:m (one ten-minute interval)
    var minute = Math.floor(now.getTime() / 60000);
    // No catch-up burst if the previous invocation ran late.
    if (state.slot === slot || minute - state.sentMinute < 10 || MailApp.getRemainingDailyQuota() < 1) return;
    var nonce = state.linkDay === day ? state.nonce : Utilities.getUuid();
    var url = ScriptApp.getService().getUrl();
    var message = "Bạn còn một chặng N2 để giữ nhịp hôm nay. Mở RaKuLanG → Ôn thi JLPT → N2. " +
      "Email sẽ dừng khi điện thoại hoặc máy tính đồng bộ chặng đầu tiên.\n\n" +
      "Học tiếp: " + url + "?n2=study\nTắt nhắc hôm nay: " + url + "?n2=mute&key=" + encodeURIComponent(nonce);
    // Reserve under the same lock as sync. If delivery is ambiguous, never replay this slot.
    state.linkDay = day; state.nonce = nonce; state.slot = slot; state.sentMinute = minute;
    props.setProperty("n2Reminder", JSON.stringify(state));
    MailApp.sendEmail(owner, "RaKuLanG · Một chặng N2 hôm nay", message);
  } finally { lock.releaseLock(); }
}

// Opening a mail scanner's GET must not automatically mute a reminder.
function doGet(e) {
  var p = e && e.parameter || {};
  if (p.n2 === "mute" && /^[a-zA-Z0-9-]{32,40}$/.test(p.key || "")) {
    var button = '<button onclick="this.disabled=true;google.script.run.withSuccessHandler(show).muteN2Today(this.dataset.key)" data-key="' + p.key + '">Tắt nhắc hôm nay</button>';
    return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width,initial-scale=1"><h2>RaKuLanG · N2</h2>' +
      button + '<p id="result"></p><script>function show(s){document.getElementById("result").textContent=s}</script>');
  }
  return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width,initial-scale=1"><h2>RaKuLanG · N2</h2><p><a target="_top" href="intent://jlpt/n2#Intent;scheme=rakulang;package=com.neutrondict.app.preview;end">Học tiếp trên Android</a></p><p>Trên máy tính, mở sổ tay RaKuLanG → Ôn thi JLPT → N2 → Học chặng tiếp theo.</p>');
}

function muteN2Today(key) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties(), state = n2State_(props);
    if (!state.goal || !key || state.nonce !== key) return "Liên kết đã hết hạn.";
    var day = Utilities.formatDate(new Date(), state.goal.zone, "yyyy-MM-dd");
    if (state.linkDay !== day) return "Liên kết đã hết hạn.";
    state.muted = day; props.setProperty("n2Reminder", JSON.stringify(state));
    return "Đã tắt nhắc đến hết hôm nay.";
  } finally { lock.releaseLock(); }
}
