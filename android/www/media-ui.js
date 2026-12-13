/* The trusted Capacitor page is the only writer of the NeutronDict notebook. */
(function () {
  "use strict";
  const native = () => window.Capacitor?.Plugins?.NeutronMedia;
  const byId = id => document.getElementById(id);
  let importing = null, news = null, pageSize = 30, onlySaved = false;
  const notifyError = e => toast(T(e?.message || String(e)), "bad");

  async function importItem(raw) {
    const item = window.NeutronMediaImport.normalize(raw);
    const target=Learner.mother();
    let status;
    await capNhat(nb => {
      const key = item.dict + ":" + item.word;
      const result = window.NeutronMediaImport.merge(nb[key],item,Date.now());
      nb[key] = result.item; status = result.status;
    });
    if (status === "deleted") throw new Error(T("Từ này đã được xóa. Khôi phục trong sổ tay trước khi lưu lại."));
    // Optional enrichment happens only after the source is safely persisted.
    if (!item.meaning || !item.meaningLanguage.startsWith(target)) {
      const found=target==="vi"?lookup(item.word,item.dict):
        dichTu(item.word,Learner.code(item.language),Learner.code(target)).then(g=>g?.main?[{means:[g.main]}]:[]);
      found.then(entries => capNhat(nb => {
        const key = item.dict + ":" + item.word, current = nb[key], en = entries[0];
        if (!current || current.del || current.mEdit || current.means?.length || !en) return;
        nb[key] = {...current,means:en.means || [],reading:current.reading || en.reading || "",ts:Date.now()};
      })).then(()=>syncNow(item.language)).catch(()=>{});
    }
    // A full sentence can span several display rows; translate that exact sentence,
    // never attach a single row's translation to the full listening example.
    if (item.src.cau && !item.src.cauDich) {
      gtxTranslate(item.src.cau,Learner.code(item.language),Learner.code(target)).then(translation => {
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
      const g=await dichTu(word,Learner.code(lang),Learner.code(Learner.mother()));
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
        if(Learner.mother()==="vi" && result.source!=="notebook" && ["ja","en"].includes(lang)) {
          const first=window.ThuatNgu.tron([{word:raw.word,reading:result.reading,docSuy:result.docSuy,
            means:result.meaning ? result.meaning.split("\n") : []}],raw.word,lang)[0];
          result={...result,reading:first.reading || "",meaning:first.means.map(meanToStr).join("\n")};
        }
      } else if (request.op === "save") {
        // Request stays inside the live Capacitor instance; no second notebook writer.
        result = await importItem({...raw,id:raw.id || crypto.randomUUID()});
        window.Mobile?.refresh();
        if(manHienTai==="Notebook") await drawNotebook();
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
  const paths = {
    newsClose:"M15 5l-7 7 7 7",
    newsSearchToggle:"M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 15l5 6",
    newsRefresh:"M20 5v5h-5M20 10a8.2 8.2 0 1 0-.6 6",
    newsLatest:"M4 4h13v15a2 2 0 0 0 4 0V8h-4M4 4v15a2 2 0 0 0 2 2h13M8 9h5M8 13h5M8 17h2",
    newsSaved:"M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z",
    newsManage:"M4 6h4m4 0h8M4 12h10m4 0h2M4 18h2m4 0h10M8 4h4v4H8zM14 10h4v4h-4zM6 16h4v4H6z"
  };
  function svg(name) {
    const ns="http://www.w3.org/2000/svg", icon=document.createElementNS(ns,"svg");
    icon.setAttribute("viewBox","0 0 24 24");icon.setAttribute("aria-hidden","true");
    const path=document.createElementNS(ns,"path");path.setAttribute("d",paths[name]);
    icon.append(path);return icon;
  }
  function label(node,text) { node.setAttribute("aria-label",text);node.title=text; }
  function localizeNews() {
    label(byId("newsClose"),T("Đóng đọc báo"));label(byId("newsSearchToggle"),T("Tìm bài"));
    label(byId("newsRefresh"),T("Cập nhật"));label(byId("newsLanguage"),T("Ngôn ngữ tin"));
    label(byId("newsSearch"),T("Tìm bài"));
  }
  function age(time) {
    if(!Number.isFinite(+time)||time<=0)return "";
    const mins=Math.max(0,Math.round((Date.now()-time)/60000));
    const fmt=new Intl.RelativeTimeFormat(Chu.dang(),{numeric:"auto"});
    if(mins<60)return fmt.format(-mins,"minute");
    if(mins<1440)return fmt.format(-Math.floor(mins/60),"hour");
    if(mins<10080)return fmt.format(-Math.floor(mins/1440),"day");
    return new Date(time).toLocaleDateString(Chu.dang(),{month:"short",day:"numeric",year:"numeric"});
  }
  const hash=s=>Array.from(s).reduce((v,ch)=>(v*31+ch.codePointAt(0))>>>0,0);
  // Missing photos get clearly illustrative artwork, never an unrelated article's photograph.
  function artFor(article) {
    const text=article.title.toLowerCase();
    if(/足球|サッカー|野球|スポーツ|五輪|大谷|bóng đá|football|soccer|league|sport|baseball|nba/.test(text))return 4;
    if(/経済|経営|株式|株価|円安|日銀|金融|市場|经济|kinh tế|tài chính|stocks?|market|business|bank|trade/.test(text))return 2;
    if(/技術|人工知能|科学|半導体|宇宙|科技|công nghệ|khoa học|tech|science|chip|robot|\bai\b/i.test(text))return 3;
    if(/文化|文学|映画|書籍|芸術|音楽|読書|giáo dục|văn hóa|film|music|book|culture/.test(text))return 5;
    if(/日本|東京|京都|大阪|沖縄|北海道|nhật bản|japan|tokyo/.test(text))return 0;
    return /^ja/.test(article.language)&&hash(text)%2===0 ? 0:1;
  }
  const photos=new Map();
  const lazy = new IntersectionObserver(entries=>{
    for(const {isIntersecting,target} of entries) {
      if(!isIntersecting||!target.isConnected||!byId("newsDialog").open)continue;
      lazy.unobserve(target);
      const url=target.dataset.photo;
      if(!photos.has(url)) {
        if(photos.size>=36)photos.delete(photos.keys().next().value);
        const request=native().newsImage({url}).then(r=>r.data).catch(()=>{photos.delete(url);return "";});
        photos.set(url,request);
      }
      photos.get(url).then(data=>{
        if(!target.isConnected||!data?.startsWith("data:image/jpeg;base64,"))return;
        const img=document.createElement("img");img.alt="";img.decoding="async";
        img.onload=()=>target.classList.add("has-photo");img.onerror=()=>img.remove();
        img.src=data;target.append(img);
      });
    }
  },{root:byId("newsScroll"),rootMargin:"180px 0px"});
  function cover(article) {
    const node=document.createElement("span");node.className="news-cover";node.setAttribute("aria-hidden","true");
    const art=artFor(article);
    const mat=document.createElement("span");mat.className="news-art";
    mat.style.left=-(art%2*100)+"%";mat.style.top=-(Math.floor(art/2)*100)+"%";
    node.append(mat);
    if(article.image?.startsWith("https://")&&typeof native()?.newsImage==="function"){
      node.dataset.photo=article.image;lazy.observe(node);
    }
    return node;
  }
  function span(cls,text) {
    const el=document.createElement("span");el.className=cls;el.textContent=text;return el;
  }
  let section="newsLatest", sequence=0;
  function switchNews(id) {
    section=id;onlySaved=id==="newsSaved";pageSize=30;
    for(const tab of ["newsLatest","newsSaved","newsManage"])byId(tab).setAttribute("aria-pressed",String(id===tab));
    byId("newsStream").hidden=byId("newsSearchToggle").hidden=id==="newsManage";
    byId("newsSettings").hidden=id!=="newsManage";
    byId("newsScroll").scrollTop=0;
    if(id==="newsManage")configure();else renderNews();
  }
  async function refresh(force=false) {
    if(!native())return;
    const seq=++sequence, button=byId("newsRefresh");button.disabled=true;
    const status=byId("newsStatus");
    status.textContent=force?T("Đang cập nhật tin…"):T("Đang mở danh sách…");
    byId("newsDialog").setAttribute("aria-busy","true");
    try{
      const next=await native().news({refresh:force});
      if(seq!==sequence)return;
      news=next;
      renderNews();
      status.textContent=[news.updatedAt?T2("Cập nhật {time}",{time:new Date(news.updatedAt).toLocaleString(Chu.dang())}):"",
        ...(news.errors||[]).map(e=>e.title+" · "+e.message)].filter(Boolean).join(" · ");
    }catch(e){if(seq===sequence)status.textContent=e.message||String(e);}
    finally{if(seq===sequence){button.disabled=false;byId("newsDialog").setAttribute("aria-busy","false");}}
  }
  function renderNews() {
    const select=byId("newsLanguage"), language=select.value, query=byId("newsSearch").value.toLowerCase().trim();
    byId("newsFilterText").textContent=language?select.selectedOptions[0].textContent.split(" · ").pop():T("Tất cả");
    byId("newsHeading").textContent=onlySaved?T("Bài đã lưu"):T("Tin nổi bật");
    const list=(onlySaved?news?.bookmarks:news?.articles)||[], bookmarks=new Set((news?.bookmarks||[]).map(x=>x.url));
    const filtered=list.filter(x=>(!language||x.language?.split("-")[0]===language)&&(!query||(x.title+" "+x.source).toLowerCase().includes(query)));
    const root=byId("newsList");
    lazy.disconnect();root.replaceChildren();
    for(const [i,a] of filtered.slice(0,pageSize).entries()) {
      const card=document.createElement("article");card.className="news-card"+(!onlySaved&&i===0?" is-lead":"");
      const source=a.source||new URL(a.url).hostname, suffix=" - "+source;
      const headline=a.title.endsWith(suffix)?a.title.slice(0,-suffix.length):a.title;
      const read=addButton(card,"",()=>openReader(a).catch(notifyError),"news-read");
      const title=span("news-title",headline);title.lang=a.language||"";title.dir="auto";
      const brand=span("news-source",""),bullet=span("news-initial",Array.from(source)[0]);
      bullet.setAttribute("aria-hidden","true");bullet.style.backgroundColor="hsl("+hash(source)%360+" 56% 35%)";
      brand.append(bullet,span("news-name",source));
      const time=span("news-age",[age(a.date),a.offline?T("Đã lưu đọc offline"):""].filter(Boolean).join(" · "));
      if(card.classList.contains("is-lead")) {
        const meta=span("news-meta","");meta.append(brand,time);read.append(cover(a),title,meta);
      } else read.append(cover(a),brand,title,time);
      const saved=bookmarks.has(a.url);
      const save=addButton(card,"",async()=>{
        save.disabled=true;
        try{
          await native().bookmark({article:a,saved:!saved});await refresh();
          const next=root.children[Math.min(i,root.childElementCount-1)]?.querySelector(".news-mark");
          if(next)next.focus({preventScroll:true});
        }catch(e){save.disabled=false;notifyError(e);}
      },"news-icon news-mark");
      save.append(svg("newsSaved"));save.setAttribute("aria-pressed",String(saved));
      label(save,(saved?T("Bỏ lưu"):T("Lưu bài"))+" · "+headline);
      root.appendChild(card);
    }
    if(!filtered.length) {
      const msg=query||language?T("Không có bài phù hợp. Thử từ khóa hoặc ngôn ngữ khác."):
        onlySaved?T("Chưa có bài đã lưu. Bấm biểu tượng đánh dấu trên bài để đọc sau."):T("Chưa có bài phù hợp. Thêm nguồn hoặc cập nhật tin.");
      const empty=span("news-empty",msg);
      if(!query&&!language&&!onlySaved)addButton(empty,T("Nguồn tin và cập nhật"),()=>switchNews("newsManage"));
      root.append(empty);
    }
    byId("newsMore").hidden=filtered.length<=pageSize;
    byId("newsMinutes").value=String(news?.minutes??30);
  }
  function configure() {
    const root=byId("newsFeeds");root.replaceChildren();
    for(const feed of news?.feeds || []) {
      const row=document.createElement("div");row.className="rowx";
      const label=document.createElement("span");label.className="grow";label.textContent=feed.title+" · "+feed.language;row.appendChild(label);
      addButton(row,T("Xóa"),async()=>{if(!confirm(T("Xóa nguồn này?")))return;try{await native().configureNews({feeds:news.feeds.filter(x=>x.url!==feed.url),minutes:news.minutes});await refresh();configure();}catch(e){notifyError(e);}});
      root.appendChild(row);
    }
  }
  function boot() {
    if (!native()) return;
    byId("mediaBar").hidden=false;
    for(const id of Object.keys(paths))byId(id).prepend(svg(id));
    localizeNews();
    for(const id of ["newsLatest","newsSaved","newsManage"])byId(id).onclick=()=>switchNews(id);
    byId("newsDialog").addEventListener("close",()=>lazy.disconnect());
    byId("newsSearchToggle").onclick=()=>{
      const input=byId("newsSearch");input.hidden=!input.hidden;
      byId("newsSearchToggle").setAttribute("aria-expanded",String(!input.hidden));
      if(input.hidden){input.value="";renderNews();}else input.focus();
      byId("newsScroll").scrollTop=0;
    };
    byId("mediaYouTube").onclick=()=>{dungDongHo();native().openYouTube({}).catch(notifyError);};
    byId("mediaNews").onclick=()=>{
      dungDongHo();napGoi().catch(()=>{});byId("newsDialog").showModal();
      refresh().then(()=>{configure();if(!news?.updatedAt || Date.now()-news.updatedAt>30*60000)refresh(true);});
    };
    byId("mediaAi").onclick=()=>{
      dungDongHo();
      const selected=manHienTai==="Settings" ? "" : window.getSelection()?.toString().trim();
      if(selected) return hoiTu({word:selected});
      if(manHienTai==="Study" && theCardHienTai()) return hoiTu(theCardHienTai());
      if(manHienTai==="Lookup" && byId("q").value.trim()) return hoiTu({word:byId("q").value});
      const context=manHienTai==="Jlpt" ? byId("jlptRoot").innerText.slice(0,4000) : "";
      native().openAssistant({context,language:NGU}).catch(notifyError);
    };
    byId("newsClose").onclick=()=>byId("newsDialog").close();
    byId("newsRefresh").onclick=()=>refresh(true);
    byId("newsMore").onclick=()=>{pageSize+=30;renderNews();};
    byId("newsLanguage").onchange=()=>{pageSize=30;renderNews();};
    byId("newsSearch").oninput=()=>{pageSize=30;renderNews();};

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
    window.addEventListener("rakulang-language",()=>{if(byId("newsDialog").open){renderNews();configure();}localizeNews();});
    native().news({}).then(snapshot=>native().configureNews({feeds:snapshot.feeds,minutes:snapshot.minutes})).catch(notifyError);
  }
  if(window.NeutronReady)boot();else window.addEventListener("neutrondict-ready",boot,{once:true});
})();

window.addEventListener("neutron-voice-fallback",e=>toast(T(e.detail)));
