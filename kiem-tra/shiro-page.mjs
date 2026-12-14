import {chromium} from "/opt/node22/lib/node_modules/playwright/index.mjs";
import {mkdtempSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import assert from "node:assert/strict";
const ext=resolve(process.argv[2]||"extension");
const ctx=await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(),"shiro-")),{
  headless:true,channel:"chromium",args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`]
});
try{
  const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker",{timeout:20000});
  const id=sw.url().split("/")[2];
  const p=await ctx.newPage();
  p.setDefaultTimeout(12000);
  await p.setViewportSize({width:920,height:740});
  await p.route("https://news.example.org/**",r=>r.fulfill({contentType:"text/html; charset=utf-8",body:
    '<article><p>Some other content</p><p id="line">The chosen phrase</p></article><input type=password value="never-include">'}));
  await p.goto("https://news.example.org/story");
  await p.waitForSelector("[data-raku-companion]",{state:"attached"});
  await p.evaluate(()=>getSelection().selectAllChildren(document.querySelector("#line")));
  const opened=ctx.waitForEvent("page",{timeout:15000});
  await p.mouse.click(881,605);
  const win=await opened;
  win.setDefaultTimeout(12000);
  await win.waitForURL("chrome-extension://"+id+"/shiro.html#*");
  await win.waitForSelector("#scExcerpt");
  assert.equal(await win.locator("#scExcerpt").innerText(),"The chosen phrase");
  assert.equal(await p.locator("#scKey").count(),0);
  assert.ok(!win.url().includes("chosen"));
  await p.bringToFront();
  await p.route("https://www.youtube.com/**",r=>r.fulfill({contentType:"text/html; charset=utf-8",body:
    '<title>Test video</title><div class="ytp-caption-segment">字幕テスト</div>'}));
  await p.goto("https://www.youtube.com/watch?v=ZYXWVUTSRQP");
  await p.waitForSelector("[data-raku-companion]",{state:"attached"});
  await p.mouse.click(881,605);
  await win.waitForFunction(()=>document.getElementById("scExcerpt").textContent==="字幕テスト");
  assert.equal(await win.locator("#scExcerpt").innerText(),"字幕テスト");
  await sw.evaluate(async()=>{
    self.dichTu=async t=>({main:t,senses:[],data:null});
    self.fetchDictionary=async()=>null;
    self.gtxTranslate=async()=>"translation";
    await chrome.storage.local.set({settings:{ngu:"en",inline:true,translate:true}});
  });
  await p.bringToFront();
  await p.route("https://lookup.example.org/",r=>r.fulfill({contentType:"text/html; charset=utf-8",body:
    '<p style="font:20px sans-serif;margin:60px">dictionary</p>'}));
  await p.goto("https://lookup.example.org/");
  await p.waitForTimeout(600);
  await p.dblclick("p",{position:{x:24,y:12}});
  await p.locator("button.ask-shiro").click();
  await win.waitForFunction(()=>document.getElementById("scExcerpt").textContent==="dictionary");
  await win.close();
  const popup=await ctx.newPage();
  await popup.goto("chrome-extension://"+id+"/popup.html");
  await popup.locator("#shiroFollow").click({timeout:10000});
  assert.ok(await popup.locator("#shiroChat").isVisible());
  console.log("Shiro on article selection, YouTube captions and both dictionary popups OK");
}finally{await ctx.close();}
