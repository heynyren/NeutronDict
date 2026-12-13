#!/usr/bin/env node
/**
 * NeutronDict MCP server — cho trợ lý AI đọc VÀ SỬA sổ tay của bạn.
 *
 * Chạy: node neutrondict-mcp.mjs
 * Không cần cài gì. Nói JSON-RPC 2.0 qua stdio, đúng như MCP quy định — viết
 * tay chừng này còn hơn kéo về một cây phụ thuộc chỉ để gói mấy dòng JSON.
 *
 * === Lấy dữ liệu ở đâu ===
 *
 * MCP server chạy trên máy, KHÔNG với tay vào chrome.storage của extension
 * được — hai thế giới tách biệt. Nên có hai lối, chọn bằng biến môi trường:
 *
 *   ND_SYNC_URL + ND_SYNC_TOKEN : đi qua chính máy chủ Apps Script mà extension
 *       vẫn dùng để đồng bộ. Đây là lối NÊN DÙNG: sửa xong, mở app bấm "Đồng
 *       bộ ngay" là về máy, không phải chép tay tệp nào.
 *   ND_FILE : đường dẫn tới tệp sổ tay đã Xuất ra. Dành cho ai không dùng cloud.
 *
 * === Về việc cho AI SỬA sổ ===
 *
 * Có, và đó là chủ ý — nhưng phải kèm dây an toàn, vì đây là dữ liệu học tập
 * gom góp lâu ngày của bạn:
 *
 *   1. MỌI lượt ghi đều sao lưu trước, ra tệp .bak-<mốc giờ>.json cạnh sổ.
 *   2. TUYỆT ĐỐI không đụng vào `srs` — tiến độ ôn là thứ bạn đổi bằng công
 *      sức thật, sửa lại nghĩa một từ không được phép làm nó tụt cấp.
 *   3. Công cụ ghi đều HẸP: sửa từng mục một, có tên rõ ràng. Không có lối nào
 *      "ghi đè cả sổ" — thứ mà một lượt gọi nhầm có thể xoá sạch mọi thứ.
 *   4. Xoá là dựng BIA MỘ (del:1) đúng như app làm, để lượt đồng bộ sau không
 *      hồi sinh mục đã xoá.
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXT = path.join(HERE, "..", "extension");

/* Dùng lại nguyên xi phần logic thuần của extension — không chép lại dòng nào. */
globalThis.self = globalThis;
for (const f of ["kana.js", "han-tu.js", "cat-cau.js", "muc.js", "ngu.js"]) {
  const p = path.join(EXT, f);
  if (fs.existsSync(p)) { try { new Function(fs.readFileSync(p, "utf8"))(); } catch (e) {} }
}
const Kana = globalThis.Kana, HanTu = globalThis.HanTu, CatCau = globalThis.CatCau, Muc = globalThis.Muc;

/* ==================== kho sổ tay ==================== */
const SYNC_URL = process.env.ND_SYNC_URL || "";
const SYNC_TOKEN = process.env.ND_SYNC_TOKEN || "";
const FILE = process.env.ND_FILE || "";

if (!SYNC_URL && !FILE) {
  process.stderr.write("NeutronDict MCP: chưa có nguồn dữ liệu.\n" +
    "  Đặt ND_SYNC_URL (+ND_SYNC_TOKEN) để dùng cloud Apps Script,\n" +
    "  hoặc ND_FILE=<đường dẫn tệp sổ tay đã Xuất>.\n");
}

function goiSo(data) {
  const object = o => o && typeof o === "object" && !Array.isArray(o);
  if (!object(data)) throw new Error("Gói dữ liệu không hợp lệ.");
  const goi = Object.hasOwn(data,"notebook") ? data : {notebook:data};
  if (!object(goi.notebook)) throw new Error("Sổ tay không hợp lệ.");
  return goi;
}

// Keep a cloud revision on the matching snapshot, outside serialized study data.
const cloudRevisions = new WeakMap();
async function docGoi() {
  if (SYNC_URL && FILE) throw new Error("Chọn một nguồn, ND_SYNC_URL hoặc ND_FILE.");
  if (SYNC_URL) {
    const r = await fetch(SYNC_URL, {
      method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ token: SYNC_TOKEN, action: "load" })
    });
    const d = await r.json();
    if (!r.ok || !d || d.ok === false) throw new Error(d?.error || "Máy chủ từ chối");
    const snapshot = goiSo(d.data);
    cloudRevisions.set(snapshot, d.revision);
    return snapshot;
  }
  if (!FILE) throw new Error("Chưa đặt ND_SYNC_URL hoặc ND_FILE.");
  if (!fs.existsSync(FILE)) return {notebook:{}};
  return goiSo(JSON.parse(fs.readFileSync(FILE, "utf8")));
}

async function docSo() { return (await docGoi()).notebook; }

// Apps Script thay toàn bộ tệp. Đọc lại gói mới nhất và chỉ sửa đúng một khoá.
async function ghiMuc(key, cu, moi) {
  const goi = await docGoi();
  if (JSON.stringify(goi.notebook[key]) !== JSON.stringify(cu))
    throw new Error("Mục đã thay đổi trên thiết bị khác. Hãy đọc lại trước khi sửa.");
  const data = {...goi, notebook:{...goi.notebook, [key]:moi}};
  const suffix = ".bak-" + Date.now() + "-" + randomUUID() + ".json";
  if (FILE) {
    if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE.replace(/\.json$/i, "") + suffix, fs.constants.COPYFILE_EXCL);
    const tmp = FILE + "." + randomUUID() + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(data,null,1), {mode:0o600,flag:"wx"});
    fs.renameSync(tmp, FILE);
    return;
  }
  fs.writeFileSync(path.join(HERE, "sotay" + suffix), JSON.stringify(goi,null,1), {mode:0o600,flag:"wx"});
  const r = await fetch(SYNC_URL, {
    method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ token: SYNC_TOKEN, action: "save", baseRevision: cloudRevisions.get(goi), data })
  });
  const d = await r.json();
  if (!r.ok || !d || d.ok === false) throw new Error(d?.error || "Máy chủ từ chối lượt ghi");
}

const gonMuc = (k, e) => ({
  khoa: k, tu: e.word || "", cachDoc: e.reading || "",
  nghia: e.means || [], ghiChu: e.note || "",
  tuDien: e.dict || "", so: e.deck || "",
  cap: e.srs && typeof e.srs.lv === "number" ? e.srs.lv : null,
  denHan: e.srs && e.srs.due ? new Date(e.srs.due).toISOString().slice(0, 10) : null,
});

/* ==================== các công cụ ==================== */
const CONG_CU = [
  { name: "tim_tu", description:
      "Tìm trong sổ tay NeutronDict theo chữ, cách đọc, nghĩa hoặc ghi chú. Trả về danh sách mục kèm khoá để sửa.",
    inputSchema: { type: "object", properties: {
      tu_khoa: { type: "string", description: "chữ cần tìm" },
      gioi_han: { type: "number", description: "số mục tối đa, mặc định 30" } }, required: ["tu_khoa"] } },

  { name: "xem_muc", description: "Xem đầy đủ một mục trong sổ tay theo khoá.",
    inputSchema: { type: "object", properties: { khoa: { type: "string" } }, required: ["khoa"] } },

  { name: "den_han", description:
      "Những từ đến hạn ôn (theo lịch SRS). Dùng để soạn bài ôn hoặc câu ví dụ.",
    inputSchema: { type: "object", properties: {
      gioi_han: { type: "number", description: "mặc định 50" } } } },

  { name: "thong_ke", description: "Tổng quan sổ tay: số mục, phân bố cấp SRS, số mục theo từ điển.",
    inputSchema: { type: "object", properties: {} } },

  { name: "sua_nghia", description:
      "SỬA nghĩa của một mục. Ghi đè danh sách nghĩa. KHÔNG đụng tiến độ ôn (srs). Có sao lưu tự động.",
    inputSchema: { type: "object", properties: {
      khoa: { type: "string" },
      nghia: { type: "array", items: { type: "string" }, description: "danh sách nghĩa mới" } },
      required: ["khoa", "nghia"] } },

  { name: "sua_ghi_chu", description: "SỬA ghi chú của một mục. Không đụng tiến độ ôn. Có sao lưu tự động.",
    inputSchema: { type: "object", properties: {
      khoa: { type: "string" }, ghi_chu: { type: "string" } }, required: ["khoa", "ghi_chu"] } },

  { name: "them_muc", description:
      "Thêm một từ mới vào sổ tay. Nếu khoá đã có thì báo lỗi chứ không đè.",
    inputSchema: { type: "object", properties: {
      tu: { type: "string" }, tu_dien: { type: "string", description: "javi | envi | zhvi | vija | vizh | vien | kanji" },
      nghia: { type: "array", items: { type: "string" } },
      cach_doc: { type: "string" }, ghi_chu: { type: "string" } },
      required: ["tu", "tu_dien", "nghia"] } },

  { name: "xoa_muc", description:
      "Xoá một mục (dựng bia mộ đúng như app, để lượt đồng bộ sau không hồi sinh nó). Có sao lưu tự động.",
    inputSchema: { type: "object", properties: { khoa: { type: "string" } }, required: ["khoa"] } },

  { name: "furigana", description:
      "Sinh furigana cho một chữ/câu tiếng Nhật, từ cách đọc kana. Dùng chính bộ luật của NeutronDict.",
    inputSchema: { type: "object", properties: {
      chu: { type: "string" }, cach_doc: { type: "string", description: "cách đọc bằng kana" } },
      required: ["chu", "cach_doc"] } },

  { name: "han_viet", description: "Âm Hán Việt của một chữ/cụm chữ Hán.",
    inputSchema: { type: "object", properties: { chu: { type: "string" } }, required: ["chu"] } },

  { name: "cat_cau", description:
      "Cắt một đoạn tiếng Nhật (hoặc Anh/Việt) thành từng câu, theo bộ luật của NeutronDict.",
    inputSchema: { type: "object", properties: {
      doan: { type: "string" }, ngu: { type: "string", description: "ja | en | vi, mặc định ja" } },
      required: ["doan"] } },
];

async function chay(ten, dl) {
  dl = dl || {};
  if (ten === "tim_tu") {
    const nb = await docSo();
    const q = String(dl.tu_khoa || "").toLowerCase();
    const ra = [];
    for (const k in nb) {
      const e = nb[k];
      if (!e || e.del) continue;
      const kho = [e.word, e.reading, (e.means || []).join(" "), e.note].join(" ").toLowerCase();
      if (kho.includes(q)) ra.push(gonMuc(k, e));
      if (ra.length >= (dl.gioi_han || 30)) break;
    }
    return { tim_thay: ra.length, muc: ra };
  }
  if (ten === "xem_muc") {
    const nb = await docSo();
    const e = nb[dl.khoa];
    if (!e || e.del) throw new Error("Không có mục nào mang khoá " + dl.khoa);
    return Object.assign(gonMuc(dl.khoa, e), { nguon: e.src || null, srs_day_du: e.srs || null });
  }
  if (ten === "den_han") {
    const nb = await docSo();
    const now = Date.now();
    const ra = [];
    for (const k in nb) {
      const e = nb[k];
      if (!e || e.del || !e.srs) continue;
      if ((e.srs.due || 0) <= now) ra.push(gonMuc(k, e));
    }
    ra.sort((a, b) => (a.cap || 0) - (b.cap || 0));
    return { den_han: ra.length, muc: ra.slice(0, dl.gioi_han || 50) };
  }
  if (ten === "thong_ke") {
    const nb = await docSo();
    const cap = {}, tuDien = {};
    let song = 0, coSrs = 0;
    for (const k in nb) {
      const e = nb[k];
      if (!e || e.del) continue;
      song++;
      tuDien[e.dict || "?"] = (tuDien[e.dict || "?"] || 0) + 1;
      if (e.srs && typeof e.srs.lv === "number") { coSrs++; cap["cấp " + e.srs.lv] = (cap["cấp " + e.srs.lv] || 0) + 1; }
    }
    return { tong_muc: song, da_hoc: coSrs, theo_cap: cap, theo_tu_dien: tuDien };
  }
  if (ten === "sua_nghia" || ten === "sua_ghi_chu") {
    const nb = await docSo();
    const e = nb[dl.khoa];
    if (!e || e.del) throw new Error("Không có mục nào mang khoá " + dl.khoa);
    const truoc = ten === "sua_nghia" ? (e.means || []) : (e.note || "");
    // Giữ NGUYÊN srs: sửa lại nghĩa không được phép làm tụt tiến độ ôn.
    const moi = Object.assign({}, e, { ts: Date.now() });
    if (ten === "sua_nghia") {
      const ds = (dl.nghia || []).map((x) => String(x).trim()).filter(Boolean);
      if (!ds.length) throw new Error("Danh sách nghĩa rỗng — muốn xoá mục thì dùng xoa_muc");
      if (!moi.mOrig) moi.mOrig = e.means || [];    // cất bản gốc đúng một lần
      moi.means = ds; moi.mEdit = 1;
    } else {
      moi.note = String(dl.ghi_chu || "");
    }
    await ghiMuc(dl.khoa, e, moi);
    return { da_sua: dl.khoa, truoc, sau: ten === "sua_nghia" ? moi.means : moi.note,
      luu_y: "Tiến độ ôn (srs) giữ nguyên. Mở NeutronDict bấm 'Đồng bộ ngay' để kéo về máy." };
  }
  if (ten === "them_muc") {
    const nb = await docSo();
    const k = (dl.tu_dien || "envi") + ":" + String(dl.tu || "").trim();
    if (nb[k] && !nb[k].del) throw new Error("Sổ đã có mục này rồi: " + k);
    const ds = (dl.nghia || []).map((x) => String(x).trim()).filter(Boolean);
    if (!ds.length) throw new Error("Phải có ít nhất một nghĩa");
    const moi = { word: String(dl.tu).trim(), dict: dl.tu_dien || "envi", reading: dl.cach_doc || "",
      means: ds, note: dl.ghi_chu || "", ts: Date.now() };
    await ghiMuc(k, nb[k], moi);
    return { da_them: k, luu_y: "Mở NeutronDict bấm 'Đồng bộ ngay' để kéo về máy." };
  }
  if (ten === "xoa_muc") {
    const nb = await docSo();
    const e = nb[dl.khoa];
    if (!e || e.del) throw new Error("Không có mục nào mang khoá " + dl.khoa);
    const moi = Muc && Muc.biaMo ? Muc.biaMo(e) : { del: 1, ts: Date.now() };
    await ghiMuc(dl.khoa, e, moi);
    return { da_xoa: dl.khoa, luu_y: "Đã dựng bia mộ nên lượt đồng bộ sau không hồi sinh mục này." };
  }
  if (ten === "furigana") {
    if (!Kana) throw new Error("Không nạp được kana.js");
    const rb = Kana.gonRuby(Kana.ghepFurigana(dl.chu, dl.cach_doc));
    return { chu: dl.chu, cach_doc: dl.cach_doc, furigana: rb,
      html: rb.length ? Kana.htmlRuby(dl.chu, rb) : "",
      ghi_chu: rb.length ? "" : "Không canh khớp được — thà không có furigana còn hơn đặt sai chỗ." };
  }
  if (ten === "han_viet") {
    if (!HanTu) throw new Error("Không nạp được han-tu.js");
    const chu = String(dl.chu || "");
    const ra = [...chu].map((c) => ({ chu: c, han_viet: (HanTu.HV && HanTu.HV(c)) || null }));
    return { chu, tung_chu: ra };
  }
  if (ten === "cat_cau") {
    if (!CatCau) throw new Error("Không nạp được cat-cau.js");
    const cue = [{ s: String(dl.doan || ""), t: 0, d: 5 }];
    return { cau: CatCau.ghepCau(cue, dl.ngu || "ja").map((x) => x.s) };
  }
  throw new Error("Không có công cụ tên " + ten);
}

/* ==================== tự kiểm ==================== */
/*
 * `node neutrondict-mcp.mjs --tu-kiem` — chạy TRƯỚC khi nạp vào Claude.
 *
 * Cài MCP mà sai một chữ trong đường dẫn hay token thì Claude chỉ im lặng
 * không hiện công cụ nào, chẳng nói vì sao. Chạy cái này thì biết ngay hỏng ở
 * khâu nào: đọc được sổ chưa, có bao nhiêu mục, mấy tệp logic có nạp đủ không.
 */
if (process.argv.includes("--tu-kiem")) {
  (async () => {
    const in_ = (x) => process.stdout.write(x + "\n");
    in_("NeutronDict MCP — tự kiểm\n");
    in_("  Node:            " + process.version + (Number(process.version.slice(1).split(".")[0]) >= 18
      ? "  ✓" : "  ✗ CẦN Node 18 trở lên (bản cũ không có fetch)"));
    in_("  Nguồn dữ liệu:   " + (SYNC_URL ? "cloud Apps Script" : FILE ? "tệp " + FILE : "✗ CHƯA ĐẶT"));
    for (const [ten, co] of [["kana.js", !!Kana], ["cat-cau.js", !!CatCau], ["han-tu.js", !!HanTu], ["muc.js", !!Muc]]) {
      in_("  " + (ten + ":").padEnd(17) + (co ? "✓ nạp được" : "✗ KHÔNG nạp được — đặt thư mục mcp/ cạnh extension/"));
    }
    if (!SYNC_URL && !FILE) {
      in_("\n  ✗ Chưa có nguồn dữ liệu. Đặt ND_SYNC_URL (+ND_SYNC_TOKEN) hoặc ND_FILE.");
      process.exit(1);
    }
    try {
      const nb = await docSo();
      const song = Object.keys(nb).filter((k) => nb[k] && !nb[k].del).length;
      in_("  Đọc sổ tay:      ✓ " + song + " mục");
      in_("\n  Xong. Nạp vào Claude được rồi.");
      process.exit(0);
    } catch (e) {
      in_("  Đọc sổ tay:      ✗ " + ((e && e.message) || e));
      in_("\n  Kiểm lại URL/token (cloud) hoặc đường dẫn tệp.");
      process.exit(1);
    }
  })();
} else {

/* ==================== JSON-RPC qua stdio ==================== */
function guiDi(o) { process.stdout.write(JSON.stringify(o) + "\n"); }

async function xuLy(msg) {
  const { id, method, params } = msg;
  if (method === "initialize") {
    return { protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "neutrondict", version: "1.0.0" } };
  }
  if (method === "tools/list") return { tools: CONG_CU };
  if (method === "tools/call") {
    const kq = await chay(params.name, params.arguments);
    return { content: [{ type: "text", text: JSON.stringify(kq, null, 1) }] };
  }
  if (method === "ping") return {};
  throw new Error("method lạ: " + method);
}

// Hai yêu cầu trong hai gói stdin khác nhau cũng phải chạy theo thứ tự.
let queue = Promise.resolve();
let dem = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (mieng) => {
  dem += mieng;
  let i;
  while ((i = dem.indexOf("\n")) >= 0) {
    const dong = dem.slice(0, i).trim();
    dem = dem.slice(i + 1);
    if (!dong) continue;
    let msg;
    try { msg = JSON.parse(dong); } catch (e) { continue; }
    // Thông báo (không có id) thì không được trả lời — đúng luật JSON-RPC.
    if (msg.id === undefined) continue;
    queue = queue.then(() => xuLy(msg)).then(
      result => guiDi({ jsonrpc: "2.0", id: msg.id, result }),
      e => guiDi({ jsonrpc: "2.0", id: msg.id, error: { code: -32000, message: e?.message || String(e) } })
    );
  }
});

}
