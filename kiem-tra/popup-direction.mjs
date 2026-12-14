// Exercise both real extension UIs, including selection on a normal web page.
// Stub the network boundary at the worker to assert the actual requested direction.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ext = resolve(process.argv[2] || "extension");
const profile = mkdtempSync(join(tmpdir(), "raku-directions-"));
const ctx = await chromium.launchPersistentContext(profile, { channel:"chromium", headless:true,
  args:["--disable-extensions-except="+ext, "--load-extension="+ext] });
try {
  ctx.setDefaultTimeout(6000);
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  const url = "chrome-extension://" + new URL(sw.url()).host + "/popup.html";
  await sw.evaluate(async () => {
    handleLookup = async (text, dict) => {
      if (text === "chậm" && dict === "javi") await new Promise(r => setTimeout(r, 600));
      return { ok:true, dict, entries:[{ word:dict, means:[text], dict }], saved:{} };
    };
    handleTranslate = async (text, from, to) => ({
      ok:true, text:from + ">" + to, target:to
    });
    await chrome.storage.local.set({ settings:{ ngu:"ja", motherTongue:"vi", chu:"vi" } });
  });
  await ctx.route("https://example.test/**", r => r.fulfill({
    contentType:"text/html; charset=utf-8", body:"<!doctype html><p>test</p>"
  }));
  const web = await ctx.newPage();
  web.on("pageerror", e=>console.log(e.message));
  await web.goto("https://example.test/lookup");
  const open = async () => {
    const p = await ctx.newPage();
    await p.goto(url);
    await p.waitForFunction(() => document.querySelector("#dir").options.length === 3);
    return p;
  };
  let popup = await open();
  const selectText = async text => {
    await web.bringToFront();
    await web.keyboard.press("Escape");
    await web.locator("p").evaluate((p,t) => {
      p.textContent = t;
      const r = document.createRange();
      r.selectNodeContents(p);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }, text);
    await web.dispatchEvent("p","mouseup",{clientX:50,clientY:35});
    await web.locator(".lookup-direction select").waitFor();
  };
  const inline = web.locator(".lookup-direction select");
  const toolbar = () => popup.locator("#dir");
  const match = async (p, selector, text) => {
    await p.locator(selector).filter({hasText:text}).first().waitFor();
  };
  assert.equal(await toolbar().inputValue(), "auto");
  await toolbar().selectOption("vija");
  await popup.close();
  popup = await open();
  assert.equal(await toolbar().inputValue(), "vija");
  await selectText("日本語");
  await match(web, ".box .w", "vija");
  await selectText("chậm");
  assert.equal(await inline.inputValue(), "vija");
  await match(web,".box .w","vija");
  // Native keyboard changes in the shadow tree. A late result cannot replace the new one.
  await inline.press("ArrowUp");
  await popup.waitForFunction(() => document.querySelector("#dir").value === "javi");
  await inline.press("Home");
  await popup.waitForFunction(() => document.querySelector("#dir").value === "auto");
  await web.waitForTimeout(750);
  assert.equal(await web.locator(".box .w").first().innerText(), "vija");
  await selectText("金融");
  await match(web,".box .w","javi");
  await selectText("Chào buổi sáng!");
  await match(web,".box .tr","vi>ja");
  await web.locator(".box .sv").first().click();
  await web.locator(".box .sv.on").first().waitFor();
  const saved = await sw.evaluate(async () => (await chrome.storage.local.get("notebook")).notebook);
  assert.deepEqual(saved["javi:vi>ja"].means, ["Chào buổi sáng!"]);
  assert.equal(saved["javi:vi>ja"].src.sel, "Chào buổi sáng!");
  await toolbar().selectOption("vija");
  await popup.close();

  const sample = {ja:"おはよう。", en:"Good morning!", zh:"你好吗？", vi:"Chào buổi sáng!", ko:"안녕하세요!"};
  const code = l => l === "zh" ? "zh-CN" : l;
  for (const course of ["ja","en","zh"]) {
    for (const native of Object.keys(sample).filter(l => l !== course)) {
      await sw.evaluate(([ngu,motherTongue]) => chrome.storage.local.set({
        settings:{ngu,motherTongue,chu:"vi"}
      }), [course,native]);
      popup = await open();
      if (course === "ja" && native === "vi") {
        assert.equal(await toolbar().inputValue(),"vija");
        await toolbar().selectOption("auto");
      }
      assert.equal(await toolbar().inputValue(),"auto");
      for (const [a,b] of [[course,native],[native,course]]) {
        const expected = code(a)+">"+code(b);
        await popup.locator("#q").fill(sample[a]);
        await popup.locator("#go").click();
        await match(popup,"#result .tr",expected);
        await selectText(sample[a]);
        await match(web,".box .tr",expected);
        assert.equal(await inline.inputValue(),"auto");
        assert.equal(await web.locator(".lookup-direction output").innerText(),
          await popup.locator("#resolvedDir").innerText());
      }
      console.log("Both popups",course,"↔",native,"OK");
      await popup.close();
    }
  }
} finally {
  await ctx.close();
  rmSync(profile,{recursive:true,force:true});
}
