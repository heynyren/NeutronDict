import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {resolve,extname} from "node:path";
import assert from "node:assert/strict";
const web=resolve("android/www");
const server=createServer((req,res)=>{
 try {
  const f=resolve(web,"."+new URL(req.url,"http://localhost").pathname);
  if(!f.startsWith(web+"/"))throw Error();
  const type={".js":"text/javascript",".html":"text/html",".css":"text/css",".webp":"image/webp",".png":"image/png"}[extname(f)]||"application/octet-stream";
  res.setHeader("Content-Type",type);res.end(readFileSync(f));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const b=await chromium.launch({channel:"chromium"});
try{
 const p=await b.newPage({viewport:{width:393,height:851},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(9000);
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>{
   const articles=[
     ["東京の街を彩る春の光、富士山を望む朝の風景","東京だより","ja"],
     ["AIと半導体の未来、研究者たちが切り開く新しい世界","科学通信","ja"],
     ["長い物語を短い言葉で伝える、読書の新しいかたち","文化新聞","ja"],
     ["サッカー日本代表、次の試合に向けて始動","スポーツ","ja"],
     ["Markets open higher in Asia","Finance Daily","en"],
     ["新技术与城市生活","科技日报","zh-CN"]
   ].map(([title,source,language],i)=>({title,source,language,date:Date.now()-3600000*(i+1),url:"https://example.org/"+i}));
   articles[1].image="https://images.example.org/bad.jpg";
   articles[5].image="https://images.example.org/good.jpg";
   window.dbNews={articles,feeds:[{title:"Sample",language:"ja",url:"https://example.org/feed"}],bookmarks:[],minutes:30,updatedAt:Date.now()};
   window.Capacitor={Plugins:{NeutronMedia:{
     news:async()=>structuredClone(dbNews),inbox:async()=>({items:[]}),
     configureNews:async a=>Object.assign(dbNews,a),
     openArticle:async a=>window.openedArticle=a.url,
     bookmark:async ({article,saved})=>dbNews.bookmarks=saved?[article]:[],
     newsImage:async({url})=>{
       if(url.endsWith("bad.jpg"))throw Error();
       const canvas=document.createElement("canvas");canvas.width=160;canvas.height=120;
       return {data:canvas.toDataURL("image/jpeg")};
     },
     pastelTheme:async()=>({key:"blue"}),interfaceLanguage:async()=>({language:"vi",explicit:true}),
     voiceSettings:async()=>({enabled:false,region:"japaneast",hasKey:false})
   }}};
 });
 await p.goto("http://127.0.0.1:"+server.address().port+"/index.html");
 await p.waitForFunction(()=>window.NeutronReady);
 await p.locator("#mediaNews").click();
 await p.waitForSelector(".is-lead");
 await p.waitForTimeout(500);
 if(process.env.SNAPSHOT)await p.screenshot({path:"../sample-news.png"});
 console.log(await p.locator("#newsDialog").innerText().then(t=>t.slice(0,120)));
 assert.equal(await p.locator(".news-card").count(),6);
 await p.locator("#newsDialog #shiroFollow").click();
 await p.locator("#scExcerpt").waitFor({state:"visible"});
 assert.ok(await p.evaluate(()=>dbNews.articles.some(a=>a.title===document.querySelector("#scExcerpt").textContent)));
 await p.locator("#scClose").click();
 assert.ok(await p.locator("#newsDialog").isVisible());
 assert.equal(await p.locator(".news-card:nth-child(2) .has-photo").count(),0);
 await p.click(".is-lead .news-title");
 assert.equal(await p.evaluate(()=>openedArticle),"https://example.org/0");
 await p.click(".is-lead .news-mark");
 await p.waitForSelector(".is-lead .news-mark[aria-pressed=true]");
 await p.click("#newsSaved");assert.equal(await p.locator(".news-card").count(),1);
 await p.click(".news-mark");await p.waitForSelector(".news-empty");
 await p.click("#newsLatest");await p.selectOption("#newsLanguage","zh");
 await p.waitForSelector(".news-cover.has-photo img");
 assert.equal(await p.locator(".news-card").count(),1);
 await p.selectOption("#newsLanguage","");await p.click("#newsSearchToggle");await p.fill("#newsSearch","半導体");
 assert.equal(await p.locator(".news-card").count(),1);
 await p.click("#newsSearchToggle");await p.click("#newsManage");
 await p.selectOption("#newsMinutes","60");await p.waitForFunction(()=>dbNews.minutes===60);
 await p.click("#newsLatest");await p.emulateMedia({colorScheme:"dark"});
 if(process.env.SNAPSHOT)await p.screenshot({path:"../sample-dark.png"});
 for(const width of [320,430,768]){
   await p.setViewportSize({width,height:780});
   assert.ok(await p.evaluate(()=>document.querySelector("#newsScroll").scrollWidth<=document.querySelector("#newsScroll").clientWidth+1));
 }
 await p.click("#newsClose");assert.deepEqual(errors,[]);
 console.log("News passed: images, fallback, open, bookmark, sources, filter, search, mobile and tablet.");
}finally{await b.close();server.close();}
