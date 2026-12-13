// Local fixtures, no account or YouTube traffic. Exercise the page bridge and full transcript UI.
import assert from "node:assert/strict";
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import {readFileSync} from "node:fs";
const browser=await chromium.launch({channel:"chromium"});
const json=s=>JSON.stringify({events:[{tStartMs:1300,dDurationMs:2800,segs:[{utf8:s}]}]});
try{
 for(const [lang,ma,mode,expected] of [
  ["zh","zh-Hans","late","我喜欢学习中文"],["en","en-GB","xml","How are you"],
  ["ja","ja-JP","asr","日本語が好きです"],["zh","zh-TW","srv3","這是中文"],
  ["en","en-US","watch","Good morning"],["ja","ja","dom","日本の春です"],
  ["zh","zh-CN","none","Chưa tìm thấy phụ đề"],["en","en-US","switch","new track"]]){
  const p=await browser.newPage({viewport:{width:1480,height:880}});
  const errors=[],calls=[];
  p.on("pageerror",e=>errors.push(e.message));
  const track=(code,kind)=>({languageCode:code,kind,baseUrl:"https://www.youtube.com/api/timedtext?v=fixture1234&lang="+code+"&kind="+kind+"&fmt=srv3"});
  const tracks=mode==="dom"||mode==="none"?[]:[track(lang==="ja"?"en":"ja","manual"),track(ma,mode==="late"?"asr":"manual")];
  if(mode==="asr")tracks.push(track("ja","asr"));
  const videoDetails={videoId:"fixture1234",title:"test"};
  const pr={videoDetails,captions:{playerCaptionsTracklistRenderer:{captionTracks:tracks}}};
  const html=`<!doctype html><meta charset="utf-8"><style>#columns{display:flex}#primary{flex:1}#secondary{width:460px}</style>
    <ytd-watch-flexy><div id=columns><div id=primary><div id=movie_player><video></video></div></div><div id=secondary><div id=secondary-inner></div></div></div></ytd-watch-flexy>
    ${mode==="dom"?'<ytd-transcript-segment-renderer><span class="segment-timestamp">0:03</span><span class="segment-text">日本の春です。</span></ytd-transcript-segment-renderer>':""}
    <script>var ytInitialPlayerResponse=${JSON.stringify(pr)};<\/script>`;
  await p.route("**/*",async r=>{
    const u=new URL(r.request().url());
    if(u.pathname==="/watch")return r.fulfill({contentType:"text/html",body:html});
    if(u.pathname!=="/api/timedtext")return r.abort();
    const f=u.searchParams.get("fmt"), code=u.searchParams.get("lang");
    calls.push([code,f,u.searchParams.getAll("fmt").length]);
    let body=json(expected);
    if(mode==="asr" && u.searchParams.get("kind")!=="asr") body="";
    if(mode==="xml") body=f==="json3"?"":'<transcript><text start="1" dur="2">How are you?</text></transcript>';
    if(mode==="srv3") body='<timedtext><body><p t="1200" d="1200"><s>這是中文</s></p></body></timedtext>';
    if(mode==="switch" && code===ma){await new Promise(r=>setTimeout(r,700));body=json("stale result");}
    await r.fulfill({body});
  });
  await p.goto("https://www.youtube.com/watch?v=fixture1234");
  await p.evaluate(({mode,lang})=>{
    let n=0;
    window.db={settings:{ngu:lang,ytTuBat:true}};
    chrome.storage={onChanged:{addListener(){}}};chrome.runtime={onMessage:{addListener(){}}};
    window.Song={khiChet(){},doc:async()=>structuredClone(db),ghi:async o=>Object.assign(db,o),gui:()=>{}};
    document.querySelector("#movie_player").getPlayerResponse=()=>{
      n++;
      if(mode==="watch")return {videoDetails:{videoId:"old"}};
      if(mode==="late"&&n===1)return {videoDetails:ytInitialPlayerResponse.videoDetails};
      return ytInitialPlayerResponse;
    };
  },{mode,lang});
  for(const script of ["chu-bang","chu","icons","ngu","cat-cau","pos-core","phu-de-trang","phu-de"])
    await p.addScriptTag({content:readFileSync("extension/"+script+".js","utf8")});
  if(mode==="switch"){
    await p.waitForFunction(()=>document.querySelector("[data-ndict-yt]")?.shadowRoot?.querySelector("select")?.options.length===2);
    await p.locator("[data-ndict-yt] select").selectOption("0");
  }
  try{
    await p.waitForFunction(text=>document.querySelector("[data-ndict-yt]")?.shadowRoot?.textContent.includes(text),expected,{timeout:10000});
  }catch(err){console.log(errors,calls,await p.evaluate(()=>document.querySelector("[data-ndict-yt]")?.shadowRoot?.textContent.slice(-256)));throw err;}
  if(mode==="switch")await p.waitForTimeout(950);
  if(calls.length)assert.equal(calls[0][0],ma);
  assert.ok(calls.every(c=>c[2]===1));
  if(mode==="asr")assert.ok(calls.some(c=>c[0]==="ja"));
  if(mode==="dom"||mode==="none")assert.equal(await p.evaluate(()=>Object.keys(db.ytKho||{}).length),0);
  if(mode==="switch")assert.ok(!(await p.locator("[data-ndict-yt] .ln").first().innerText()).includes("stale result"));
  assert.deepEqual(errors,[]);
  console.log("OK",lang,ma,mode,calls.length);
  await p.close();
 }
}finally{await browser.close()}
