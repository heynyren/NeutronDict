/** Nhạc gốc JLPT, tổng hợp ngoại tuyến bằng Web Audio. Tắt khi rời màn. */
(function (goc) {
  "use strict";

  /** Hạt giống → bộ số ngẫu nhiên lặp lại được (mulberry32). */
  function gieo(h) {
    let a = h >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Original 4/4 themes. Each group is a bar in eighth notes, "-" lets
  // the previous string ring. Scale degrees 5 and a are the two upper tonics.
  const BAI = {
    n5: { // Kyoto, falling petals · yo
      bpm: 104, goc: 146.83, thang: [0,2,5,7,9], swing: 0.05,
      bass: [0,2,3,0, 0,2,3,0], beat: "D--k-dk-",
      gio: {tan:1300, q:0.65, to:0.013},
      a: "5-68-986 7-5-2-35 6-89-a98 5---3-46 5-68-986 7-5-7-9- 8-65-356 5-------",
      b: "a-9-8656 7-9-a-c- b-a986-8 9---8-68 a-9-8656 7-57-97- 8-6-3568 5-------"
    },
    n4: { // Snow at the village gate · hirajoshi
      bpm: 84, goc: 174.61, thang: [0,2,3,7,8], swing: 0,
      bass: [0,2,4,3, 0,4,3,0], beat: "D-----k-",
      gio: {tan:1050, q:0.7, to:0.021},
      a: "8---987- 7-65---7 9--8754- 3----356 8---987- 9-a--987 6--5356- 5-------",
      b: "a--bc-a- 7---867- 9--a98-7 6-----78 a--bc-a- 9-8754-- 3-6-78-6 5-------"
    },
    n3: { // Fuji ascent · miyako-bushi
      bpm: 92, goc: 164.81, thang: [0,1,5,7,8], swing: 0.02,
      bass: [0,2,0,3, 0,4,3,0], beat: "D--d-kd-",
      gio: {tan:860, q:0.65, to:0.026},
      a: "5-5-678- 7--5323- 5-5-6789 8----873 5-5-678- 9-a-98-7 8-73-565 5-------",
      b: "8--98-65 7-8-a-c- b-a-865- 8---7-35 8--98-65 9-a-98-7 8--73-36 5-------"
    },
    n2: { // Okinawa reef · Ryukyu
      bpm: 112, goc: 196, thang: [0,4,5,7,11], swing: 0.14,
      bass: [0,3,2,0, 0,3,2,0], beat: "D-k--dk-",
      gio: {tan:420, q:0.8, to:0.04},
      a: "5-68-685 3-48-763 7-57-8a8 6---5368 5-68-685 8-9-a-98 7-65-376 5-----34",
      b: "a-8-6-58 9-a-98-6 7-8a-cba 8-6--568 a-8-6-58 9-a-9863 7-6-3576 5-------"
    }
  };

  function soan(b, part = "a") {
    return Array.from(b[part].replace(/ /g, ""), c => c === "-" ? -1 : parseInt(c, 16));
  }
  const tanSo = (b, vt) => b.goc * 2 ** (Math.floor(vt / 5) + b.thang[vt % 5] / 12);

  let ctx = null, chinh = null, hoiAm = null, tiengGio = null;
  let hen = 0, dang = null, buoc = 0, tiep = 0, bai = null, giaiDieu = [];
  let an = false;

  function moMay() {
    if (!ctx) {
      const C = goc.AudioContext || goc.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch { return null; }
    }
    return ctx;
  }

  // Give each score its own output. Fading a level also fades its queued
  // notes and delay tail, even if the next level starts immediately.
  function mix(b) {
    chinh = ctx.createGain(); chinh.gain.value = 0;
    hoiAm = ctx.createGain();
    const tre = ctx.createDelay(1);
    tre.delayTime.value = 45 / b.bpm;
    const hoi = ctx.createGain(); hoi.gain.value = 0.22;
    const loc = ctx.createBiquadFilter(); loc.type = "lowpass"; loc.frequency.value = 1950;
    const ra = ctx.createGain(); ra.gain.value = 0.18;
    hoiAm.connect(chinh);
    hoiAm.connect(tre); tre.connect(loc); loc.connect(hoi); hoi.connect(tre); loc.connect(ra); ra.connect(chinh);
    chinh.connect(ctx.destination);
  }

  function pan(node, x) {
    if (!ctx.createStereoPanner || !x) { node.connect(hoiAm); return; }
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = x;
    node.connect(stereo); stereo.connect(hoiAm);
  }

  // A plucked string loses its bright harmonics before the fundamental.
  // The short upper pair gives the Okinawan sanshin a more percussive edge.
  function gay(f, t, vol, length, side, bend = false) {
    const out = ctx.createGain();
    pan(out, side);
    const island = dang === "n2";
    const harmonics = island ? [1,.56,.45,.21,.12] : [1,.56,.24,.09];
    harmonics.forEach((amount, i) => {
      const osc = ctx.createOscillator(), amp = ctx.createGain();
      const hz = f * (i + 1) * (1 + i * i * 0.00045);
      const end = t + length / (1 + i * .85);
      osc.frequency.setValueAtTime(hz * 1.006, t);
      osc.frequency.linearRampToValueAtTime(hz, t + .032);
      if (bend && i < 2) {
        osc.frequency.linearRampToValueAtTime(hz * 1.042, t + .14);
        osc.frequency.linearRampToValueAtTime(hz, t + .31);
      }
      amp.gain.setValueAtTime(.0001, t);
      amp.gain.linearRampToValueAtTime(vol * amount, t + .005);
      amp.gain.exponentialRampToValueAtTime(.0001, end);
      osc.connect(amp); amp.connect(out);
      osc.start(t); osc.stop(end + .02);
    });
  }

  // Bent entrance, sustained tone and a narrow late vibrato. A little air
  // from the shared wind buffer follows the flute's envelope.
  function sao(f, t, length, vol) {
    const out = ctx.createGain(), osc = ctx.createOscillator();
    out.gain.value = 0; // mute the continuous air source until this phrase starts
    const vibrato = ctx.createOscillator(), depth = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f * .947, t);
    osc.frequency.linearRampToValueAtTime(f, t + .09);
    vibrato.frequency.value = 5.1;
    depth.gain.setValueAtTime(0,t);
    depth.gain.linearRampToValueAtTime(f * .006, t + length * .7);
    vibrato.connect(depth); depth.connect(osc.frequency);
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(vol, t + .11);
    out.gain.linearRampToValueAtTime(vol * .8, t + length * .72);
    out.gain.linearRampToValueAtTime(0, t + length);
    const breath = ctx.createBiquadFilter();
    breath.type = "bandpass"; breath.frequency.value = 1750; breath.Q.value = 1.5;
    const air = tiengGio.s;
    air.connect(breath); breath.connect(out);
    osc.onended = () => air.disconnect(breath);
    osc.connect(out); pan(out, .24);
    for (const o of [osc, vibrato]) { o.start(t); o.stop(t + length + .02); }
  }

  function trong(t, kind, v) {
    const rim = kind === "k";
    const f = rim ? 680 : kind === "D" ? 77 : 113;
    for (const ratio of [1, 1.52]) {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      const end = t + (rim ? .085 : .62) / ratio;
      osc.frequency.setValueAtTime(f * ratio * (rim ? 1.07 : 1.82), t);
      osc.frequency.exponentialRampToValueAtTime(f * ratio, t + .054);
      g.gain.setValueAtTime(.0001,t);
      g.gain.linearRampToValueAtTime(v * (ratio === 1 ? 1 : .38),t + .003);
      g.gain.exponentialRampToValueAtTime(.0001,end);
      osc.connect(g); g.connect(chinh); osc.start(t); osc.stop(end + .01);
    }
  }

  function xep() {
    if (!ctx || !bai) return;
    const nhip = 30 / bai.bpm;
    if (tiep < ctx.currentTime) tiep = ctx.currentTime + .02;
    while (tiep < ctx.currentTime + .9) {
      // A, B, a quieter A with flute, B with a final drum fill.
      const section = Math.floor(buoc / 64) % 4;
      const k = buoc % 64, bar = Math.floor(k / 8), step = k % 8;
      const notes = giaiDieu[section % 2], vt = notes[k];
      const t = tiep + (step % 2 ? bai.swing * nhip : 0);
      const root = bai.bass[bar], f = tanSo(bai, root);
      const quiet = section === 2 || bar === 7;
      if (step === 0 || (step === 5 && !quiet && dang !== "n4")) {
        gay(f / 2, t, step === 0 ? .16 : .075, nhip * (step === 0 ? 10 : 4), 0);
      }
      if (step === 2 || step === 6 || (step === 3 && section % 2)) {
        const arpeggio = step === 2 ? 0 : step === 3 ? 2 : 3;
        gay(tanSo(bai, root + arpeggio), t + .012, .058, 1.45, -.36);
      }
      if (vt >= 0) {
        let span = 1;
        while (k + span < notes.length && notes[k + span] < 0) span++;
        const freq = tanSo(bai, vt);
        const flute = (section === 2 || bar % 4 === 3 || (section === 1 && bar < 4));
        if (flute && span >= 2) sao(freq, t, span * nhip * .95, .092);
        const vol = (step === 0 ? .162 : .123) * (flute && span >= 2 ? .49 : 1);
        if (bar % 4 === 0 && step === 0 && vt > 2)
          gay(tanSo(bai, vt - 1), t - .055, .063, .38, -.18);
        gay(freq, t, vol, (dang === "n2" ? .94 : 1.42) + span * .16, -.12, span >= 3);
      }
      const hit = bai.beat[step];
      if (hit !== "-" && (!quiet || step === 0)) {
        const vol = hit === "D" ? .185 : hit === "k" ? .032 : .093;
        trong(t, hit, vol * (dang === "n4" ? .52 : 1));
      }
      if (bar === 7 && section === 3 && step >= 5) trong(t,"d",.046 + (step - 5) * .026);
      tiep += nhip; buoc++;
    }
  }

  /** Gió hoặc sóng: tiếng ồn lọc thông dải, to nhỏ theo một nhịp rất chậm. */
  function dungGio(b) {
    const dai = 2;
    const buf = ctx.createBuffer(1, ctx.sampleRate * dai, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let x = 0;
    for (let i = 0; i < d.length; i++) { x = x * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = x * 6; }
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    const l = ctx.createBiquadFilter(); l.type = "bandpass"; l.frequency.value = b.gio.tan; l.Q.value = b.gio.q;
    const g = ctx.createGain(); g.gain.value = b.gio.to;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = dang === "n2" ? 0.11 : 0.07; lg.gain.value = b.gio.to * 0.7;
    lfo.connect(lg); lg.connect(g.gain);
    s.connect(l); l.connect(g); g.connect(chinh);
    s.start(); lfo.start();
    tiengGio = { s, lfo };
  }

  function dungTat() {
    if (tiengGio) { try { tiengGio.s.stop(); tiengGio.lfo.stop(); } catch (e) { /* đã dừng */ } tiengGio = null; }
  }

  /** Máy có phát được âm thanh không (để ẩn nút khi không). */
  function kha() { return !!(goc.AudioContext || goc.webkitAudioContext); }

  /** Bật nhạc của màn `monId` (nếu màn đó không có bài riêng thì im lặng). Gọi ngay sau một cú bấm. */
  function bat(monId) {
    const b = BAI[monId];
    if (!b) { tat(); return; }
    if (dang === monId && hen) { if (ctx && ctx.state === "suspended" && !goc.document?.hidden) ctx.resume(); return; }
    const c = moMay();
    if (!c) return;
    tat(true);
    if (c.state === "suspended" && c.resume) { try { c.resume(); } catch (e) { /* chờ cú bấm sau */ } }
    dang = monId; bai = b; giaiDieu = [soan(b), soan(b, "b")]; buoc = 0; tiep = c.currentTime + 0.15;
    mix(b);
    dungGio(b);
    chinh.gain.cancelScheduledValues(c.currentTime);
    chinh.gain.setValueAtTime(chinh.gain.value, c.currentTime);
    chinh.gain.linearRampToValueAtTime(0.52, c.currentTime + .28);
    xep();
    hen = setInterval(xep, 200);
  }

  /** Tắt nhạc (êm dần). `ngay` = bỏ qua hiệu ứng tắt dần, dùng khi sắp bật bài khác. */
  function tat(ngay) {
    if (hen) { clearInterval(hen); hen = 0; }
    dungTat();
    dang = null; bai = null;
    if (ctx && chinh) {
      const t = ctx.currentTime;
      chinh.gain.cancelScheduledValues(t);
      chinh.gain.setValueAtTime(chinh.gain.value, t);
      const previous = chinh;
      const fade = ngay ? .12 : .5;
      previous.gain.linearRampToValueAtTime(0, t + fade);
      setTimeout(() => previous.disconnect(), (fade + .1) * 1000);
      chinh = hoiAm = null;
    }
  }

  function dangPhat() { return !!hen; }

  // Ẩn tab / app xuống nền thì treo hẳn bộ âm thanh (không tốn pin), quay lại thì chạy tiếp.
  if (goc.document && goc.document.addEventListener) {
    goc.document.addEventListener("visibilitychange", () => {
      if (!ctx || !hen) return;
      an = goc.document.hidden;
      try { if (an) ctx.suspend(); else ctx.resume(); } catch (e) { /* không sao */ }
    });
  }

  goc.JlptNhac = { bat, tat, kha, dangPhat, BAI, soan, gieo };
})(typeof self !== "undefined" ? self : this);
