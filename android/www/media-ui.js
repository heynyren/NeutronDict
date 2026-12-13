/* The trusted Capacitor page is the only writer of the NeutronDict notebook. */
(function () {
  "use strict";
  const native = () => window.Capacitor?.Plugins?.NeutronMedia;
  const byId = id => document.getElementById(id);
  let importing = null, news = null, pageSize = 30, onlySaved = false;
  const notifyError = e => toast(T(e?.message || String(e)), "bad");

  async function importItem(raw) {
    const item = window.NeutronMediaImport.normalize(raw);
    let status;
    await capNhat(nb => {
      const key = item.dict + ":" + item.word;
      const result = window.NeutronMediaImport.merge(nb[key],item,Date.now());
      nb[key] = result.item; status = result.status;
    });
    if (status === "deleted") throw new Error(T("Từ này đã được xóa. Khôi phục trong sổ tay trước khi lưu lại."));
    // Optional enrichment happens only after the source is safely persisted.
    if (!item.meaning || !item.meaningLanguage.startsWith("vi")) {
      lookup(item.word,item.dict).then(entries => capNhat(nb => {
        const key = item.dict + ":" + item.word, current = nb[key], en = entries[0];
        if (!current || current.del || current.mEdit || current.means?.length || !en) return;
        nb[key] = {...current,means:en.means || [],reading:current.reading || en.reading || "",ts:Date.now()};
      })).then(()=>syncNow(item.language)).catch(()=>{});
    }
    // A full sentence can span several display rows; translate that exact sentence,
    // never attach a single row's translation to the full listening example.
    if (item.src.cau && !item.src.cauDich) {
      gtxTranslate(item.src.cau,item.language,"vi").then(translation => {
        if (!translation) return;
        return capNhat(nb => {
          const key=item.dict+":"+item.word, current=nb[key];
          if (!current || current.del || !current.cauNghe || current.cauNghe.sua ||
              current.cauNghe.cau!==item.src.cau || current.cauNghe.dich) return;
          nb[key]={...current,cauNghe:{...current.cauNghe,dich:translation},ts:Date.now()};
        });
      }).then(()=>syncNow(item.language)).catch(()=>{});
    }
    syncNow(item.language).catch(()=>{});
    return {status,key:item.dict + ":" + item.word};
  }
  async function drain() {
    if (!native()) return;
    if (importing) return importing;
    importing = (async () => {
      const {items=[]} = await native().inbox();
      const ack = [];
      for (const item of items) {
        try { await importItem(item); ack.push(item.id); }
        catch (e) {
          // Unsupported languages remain in DualSub's own library; tombstones stay deleted.
          if (!["ja","en","zh"].includes(String(item.language || item.wordLanguage).split(/[-_]/)[0])) { ack.push(item.id); continue; }
          const normalized = window.NeutronMediaImport.normalize(item);
          const nb = await getNB();
          if (nb[normalized.dict + ":" + normalized.word]?.del) { ack.push(item.id); continue; }
          throw e;
        }
      }
      if (ack.length) {
        await native().acknowledge({ids:ack});
        if (manHienTai === "Notebook") await drawNotebook();
        updateDueButton();
        toast(T2("Đã nhận {n} mục từ YouTube",{n:ack.length}));
      }
    })().finally(()=>{ importing=null; });
    return importing;
  }
  const fastReader=window.NeutronReaderLookup.create({
    getNotebook:getNB,
    translate:async(word,lang)=>{
      const g=await dichTu(word,lang,"vi");
      const meaning=meansFromSenses(g.main,g.senses).map(meanToStr).join("\n");
      const reading=lang==="zh" ? gtxRomaji(g.data,3) : lang==="ja" ? (window.Kana.docSan(word) ||
        (g.data ? window.Kana.tuRomajiCum(gtxRomaji(g.data,3)) : "")) : "";
      return {meaning,reading,docSuy:lang==="ja" && !!reading && !window.Kana.docSan(word),source:"translation"};
    }
  });
  window.NeutronReaderRequest = async request => {
    let result, error;
    try {
      const raw = request.item || {};
      if (request.op === "lookup") {
        const lang=String(raw.language||"ja").split(/[-_]/)[0].toLowerCase();
        napGoi().catch(()=>{}); // Never wait for packs or sentence translation in the quick popup.
        try { result = await fastReader.lookup(raw); }
        catch(e) {
          if(!["ja","en"].includes(lang) || !window.ThuatNgu.tra(raw.word,lang))throw e;
          result={meaning:"",reading:"",source:"local"};
        }
        if(result.source!=="notebook" && ["ja","en"].includes(lang)) {
          const first=window.ThuatNgu.tron([{word:raw.word,reading:result.reading,docSuy:result.docSuy,
            means:result.meaning ? result.meaning.split("\n") : []}],raw.word,lang)[0];
          result={...result,reading:first.reading || "",meaning:first.means.map(meanToStr).join("\n")};
        }
      } else if (request.op === "save") {
        // Request stays inside the live Capacitor instance; no second notebook writer.
        result = await importItem({...raw,id:raw.id || crypto.randomUUID()});
      } else if (request.op === "drain") {
        await drain(); result={ok:true};
      } else throw new Error(T("Thao tác không hợp lệ."));
    } catch(e) { error=T(e.message || String(e)); }
    await native()?.readerReply({requestId:request.requestId,result:result || {},error:error || null});
  };
  function openReader(article) {
    napGoi().catch(()=>{}); // Local terminology loads while the article opens.
    return native().openArticle(article);
  }
  window.NeutronMediaOpenSource = it => {
    if (!native()) return false;
    const youtube=window.NeutronMediaImport.sourceYouTube(it);
    if (youtube) { dungDongHo(); native().openYouTube({url:youtube}).catch(notifyError); return true; }
    if (!it?.src?.url) return false;
    let u; try { u=new URL(it.src.url); } catch(_) { return false; }
    if (u.protocol !== "https:") return false;
    dungDongHo();
    if (u.hostname==="youtu.be" || u.hostname==="youtube.com" || u.hostname.endsWith(".youtube.com")) {
      native().openYouTube({url:it.src.url}).catch(notifyError); return true;
    }
    if (/\.pdf$/i.test(u.pathname)) return false;
    // Let the reader restore only the saved word, without a browser text-fragment
    // highlight painting the entire source sentence at the same time.
    const directive=u.hash.indexOf(":~:");
    if(directive>=0)u.hash=u.hash.slice(1,directive);
    const selected=String(it.src.sel || "").trim();
    openReader({url:u.href,language:it.src.language || (it.dict==="zhvi"?"zh":it.dict==="javi"?"ja":"en"),
      word:selected && selected!==it.src.cau && selected.length<=200 ? selected : it.word,
      sentence:it.src.cau || it.src.sel || it.word,
      prefix:String(it.src.prefix || "").slice(-200),suffix:String(it.src.suffix || "").slice(0,200),
      title:it.src.title || ""}).catch(notifyError);
    return true;
  };
  function addButton(parent,label,action,classes="btn sm") {
    const button=document.createElement("button");
    button.type="button";button.className=classes;button.textContent=label;button.onclick=action;
    parent.appendChild(button);return button;
  }
  async function refresh(force=false) {
    if (!native()) return;
    const button=byId("newsRefresh");button.disabled=true;
    byId("newsStatus").textContent=force?T("Đang cập nhật tin…"):T("Đang mở danh sách…");
    try {
      news=await native().news({refresh:force});
      renderNews();
      byId("newsStatus").textContent=(news.updatedAt?T2("Cập nhật {time}",{time:new Date(news.updatedAt).toLocaleString(Chu.dang())}):T("Chưa có tin — bấm Cập nhật"))
        +(news.errors?.length?" · "+news.errors.map(e=>e.title+": "+e.message).join(" · "):"");
    }catch(e){byId("newsStatus").textContent=e.message || String(e);}
    finally{button.disabled=false;}
  }
  function renderNews() {
    const language=byId("newsLanguage").value, query=byId("newsSearch").value.toLowerCase().trim();
    const list=(onlySaved?news?.bookmarks:news?.articles)||[], bookmarks=new Set((news?.bookmarks||[]).map(x=>x.url));
    const filtered=list.filter(x=>(!language||x.language?.split("-")[0]===language)&&(!query||(x.title+" "+x.source).toLowerCase().includes(query)));
    const root=byId("newsList");root.replaceChildren();
    for(const article of filtered.slice(0,pageSize)) {
      const card=document.createElement("article");card.className="card news-card";
      const title=document.createElement("button");title.type="button";title.className="news-title";title.textContent=article.title;
      title.onclick=()=>openReader(article).catch(notifyError);card.appendChild(title);
      const meta=document.createElement("p");meta.className="t-tiny muted";meta.textContent=[article.source,article.language,
        article.date?new Date(article.date).toLocaleDateString():"",article.offline?T("Đã lưu đọc offline"):""].filter(Boolean).join(" · ");
      card.appendChild(meta);
      addButton(card,bookmarks.has(article.url)?T("★ Đã đánh dấu"):T("☆ Đọc sau"),async()=>{
        try{await native().bookmark({article,saved:!bookmarks.has(article.url)});await refresh();}catch(e){notifyError(e);}
      });
      root.appendChild(card);
    }
    if (!filtered.length) {const p=document.createElement("p");p.textContent=T("Chưa có bài phù hợp. Thêm nguồn hoặc cập nhật tin.");root.appendChild(p);}
    byId("newsMore").hidden=filtered.length<=pageSize;
    byId("newsMinutes").value=String(news?.minutes ?? 30);
  }
  function configure() {
    const root=byId("newsFeeds");root.replaceChildren();
    for(const feed of news?.feeds || []) {
      const row=document.createElement("div");row.className="rowx";
      const label=document.createElement("span");label.className="grow";label.textContent=feed.title+" · "+feed.language;row.appendChild(label);
      addButton(row,T("Xóa"),async()=>{try{await native().configureNews({feeds:news.feeds.filter(x=>x.url!==feed.url),minutes:news.minutes});await refresh();configure();}catch(e){notifyError(e);}});
      root.appendChild(row);
    }
  }
  function boot() {
    if (!native()) return;
    byId("mediaBar").hidden=false;
    byId("mediaYouTube").onclick=()=>{dungDongHo();native().openYouTube({}).catch(notifyError);};
    byId("mediaNews").onclick=()=>{
      dungDongHo();napGoi().catch(()=>{});byId("newsDialog").showModal();
      refresh().then(()=>{configure();if(!news?.updatedAt || Date.now()-news.updatedAt>30*60000)refresh(true);});
    };
    byId("mediaAi").onclick=()=>{
      dungDongHo();
      const screen=document.querySelector(".view.show");
      const context=(window.getSelection()?.toString() || screen?.innerText || "").slice(0,14000);
      // Never read values from settings fields (tokens, URLs, keys).
      native().openAssistant({context:T2("Màn hình {screen}",{screen:manHienTai})+"\n"+context,language:NGU}).catch(notifyError);
    };
    byId("newsClose").onclick=()=>byId("newsDialog").close();
    byId("newsRefresh").onclick=()=>refresh(true);
    byId("newsMore").onclick=()=>{pageSize+=30;renderNews();};
    byId("newsLanguage").onchange=()=>{pageSize=30;renderNews();};
    byId("newsSearch").oninput=()=>{pageSize=30;renderNews();};
    byId("newsSaved").onclick=()=>{onlySaved=!onlySaved;byId("newsSaved").textContent=onlySaved?T("Xem tất cả tin"):T("★ Bài đã lưu");renderNews();};
    byId("newsMinutes").onchange=async()=>{
      try{await native().configureNews({feeds:news.feeds,minutes:Number(byId("newsMinutes").value)});await refresh();}
      catch(e){notifyError(e);}
    };
    byId("newsAddFeed").onsubmit=async event=>{
      event.preventDefault();
      const url=byId("newsFeedUrl").value.trim(),language=byId("newsFeedLanguage").value.trim().toLowerCase();
      try {
        const u=new URL(url);if(u.protocol!=="https:")throw new Error(T("Dùng địa chỉ HTTPS của nguồn RSS/Atom."));
        const feed={url,language,title:byId("newsFeedTitle").value.trim()||u.hostname};
        await native().configureNews({feeds:[...(news.feeds||[]),feed],minutes:news.minutes});
        event.target.reset();await refresh(true);configure();
      }catch(e){notifyError(e);}
    };
    document.addEventListener("visibilitychange",()=>{if(!document.hidden){drain().catch(notifyError);if(byId("newsDialog").open)refresh();}});
    window.addEventListener("neutrondict-media",()=>drain().catch(notifyError));
    drain().catch(notifyError);
    window.addEventListener("rakulang-language",()=>{if(byId("newsDialog").open){renderNews();configure();}byId("newsSaved").textContent=T(onlySaved?"Xem tất cả tin":"★ Bài đã lưu");});
    native().news({}).then(snapshot=>native().configureNews({feeds:snapshot.feeds,minutes:snapshot.minutes})).catch(notifyError);
  }
  if(window.NeutronReady)boot();else window.addEventListener("neutrondict-ready",boot,{once:true});
})();

window.addEventListener("neutron-voice-fallback",e=>toast(T(e.detail)));
