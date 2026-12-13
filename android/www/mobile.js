/* The feed reads existing notebook entries. Only a deliberate save writes to storage. */
window.Mobile = (() => {
  "use strict";
  const paths = {
    Lookup:'M3 10 12 2.8 21 10v9a2 2 0 0 1-2 2h-4.8v-7h-4.4v7H5a2 2 0 0 1-2-2Z',
    Notebook:'M5 4.5A2 2 0 0 1 7 2.5h10a2 2 0 0 1 2 2v17L12 17l-7 4.5Z',
    Study:'M3 10q0-2 2-2h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z M5 5h14M8 2h8',
    Jlpt:'M2 4q10 3.8 20 0M4 10h16M7 6 5.5 21M17 6l1.5 15M12 6v4',
    Speak:'M9 5.5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0ZM5 11a7 7 0 0 0 14 0M12 18v4',
    Progress:'M4 20v-6m6 6V9m6 11v-8m5 8V4',
    audio:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
    search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM16 16l5 5',
    share:'M2 10 21.5 2.5 15 22l-4.5-8.5ZM10.5 13.5l11-11',
    clear:'M6 6l12 12M6 18 18 6',
    next:'M4 12h16m-7-7 7 7-7 7',
    mediaYouTube:'M2 7q0-3 4-3h12q4 0 4 3v10q0 3-4 3H6q-4 0-4-3ZM10 9l5 3-5 3Z',
    mediaNews:'M3 3h15v15a3 3 0 0 0 3 3H6q-3 0-3-3ZM21 8v13M7 8h7M7 12h7M7 16h4',
    mediaAi:'M10 3Q11 12 19 13 11 14 10 22 9 14 1 13 9 12 10 3ZM19 2v6m-3-3h6',
    swap:'M3 8h17l-4-4M21 16H4l4 4'
  };
  function icon(name, on=false) {
    if (!paths[name]) return "";
    return '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="'+
      (on ? "currentColor" : "none")+'" stroke="currentColor" stroke-width="'+
      (on ? 2.4 : 1.85)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
  }

  // Same order as the six illustrations in jlpt/hanh-trinh.webp.
  const lessons = {
    ja:[
      ["桜","さくら","hoa anh đào","桜の下で会いましょう。","Hẹn gặp nhau dưới gốc anh đào nhé."],
      ["雪景色","ゆきげしき","phong cảnh tuyết phủ","窓から雪景色が見えます。","Từ cửa sổ có thể nhìn thấy cảnh tuyết phủ."],
      ["紅葉","こうよう","lá đổi màu mùa thu","紅葉が湖に映っています。","Lá thu soi bóng xuống hồ."],
      ["海亀","うみがめ","rùa biển","海亀と一緒に泳ぎました。","Tôi đã bơi cùng rùa biển."],
      ["提灯","ちょうちん","đèn lồng giấy","川沿いに提灯が並んでいます。","Đèn lồng xếp thành hàng dọc bờ sông."],
      ["花火","はなび","pháo hoa","今夜は花火を見に行こう。","Tối nay cùng đi xem pháo hoa nhé."]
    ],
    en:[
      ["Blossom","/ˈblɒs.əm/","hoa nở trên cây","The cherry trees are in full blossom.","Những cây anh đào đang nở rộ."],
      ["Snowfall","/ˈsnəʊ.fɔːl/","tuyết rơi","We woke up to the first snowfall of winter.","Khi thức dậy, chúng tôi đón đợt tuyết đầu đông."],
      ["Reflection","/rɪˈflek.ʃən/","hình phản chiếu","I saw the mountain’s reflection in the lake.","Tôi thấy bóng núi in trên mặt hồ."],
      ["Reef","/riːf/","rạn đá hoặc san hô","A sea turtle glides over the reef.","Một chú rùa biển lướt qua rạn san hô."],
      ["Lantern","/ˈlæn.tən/","đèn lồng","Each shop has a red lantern.","Mỗi cửa hàng đều có một chiếc đèn lồng đỏ."],
      ["Fireworks","/ˈfaɪə.wɜːks/","pháo hoa","The fireworks lit up the night sky.","Pháo hoa thắp sáng bầu trời đêm."]
    ],
    zh:[
      ["樱花","yīnghuā","hoa anh đào","公园里的樱花开了。","Hoa anh đào trong công viên đã nở."],
      ["下雪","xià xuě","tuyết rơi","昨晚下雪了。","Đêm qua tuyết đã rơi."],
      ["倒影","dàoyǐng","bóng phản chiếu","湖面上有山的倒影。","Trên mặt hồ có bóng núi."],
      ["海龟","hǎiguī","rùa biển","海龟慢慢地游过来。","Rùa biển chầm chậm bơi tới."],
      ["灯笼","dēnglong","đèn lồng","河边挂满了红灯笼。","Dọc bờ sông treo đầy đèn lồng đỏ."],
      ["烟花","yānhuā","pháo hoa","我们一起去看烟花吧！","Chúng ta cùng đi xem pháo hoa nhé!"]
    ]
  };
  const positions = new Map();
  let saved=false, revision=0, ready=false;
  const place = v => NGU+":"+v+(v==="Lookup" ? ":"+saved : "");
  const remember = v => {
    if (v==="Notebook" || (v==="Lookup" && $("lookupResults").hidden))
      positions.set(place(v),$("scroller").scrollTop);
  };
  const resetScroll = v => { $("scroller").scrollTop=positions.get(place(v)) || 0; };
  function restore(v) {
    if(v==="Lookup" && $("lookupResults").hidden) refresh();
    if(v==="Notebook" || (v==="Lookup" && $("lookupResults").hidden)) resetScroll(v);
  }
  function top(v) {
    const sc=$("scroller");
    if(sc.scrollTop>1) sc.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"});
    else $(v==="Lookup"?"q":"filter").focus();
  }
  function tabs() {
    const feed=$("lookupResults").hidden;
    $("discover").setAttribute("aria-pressed",feed&&!saved);
    $("savedFeed").setAttribute("aria-pressed",feed&&saved);
    $("clearSearch").hidden=!$("q").value;
  }
  function results() {
    if(manHienTai==="Lookup") remember("Lookup");
    $("wordFeed").hidden=true;
    $("lookupResults").hidden=false;
    if(manHienTai==="Lookup") $("scroller").scrollTop=0;
    tabs();
  }
  function clear() {
    $("q").value="";
    $("wordFeed").hidden=false;
    $("lookupResults").hidden=true;
    tabs();
    const position=positions.get(place("Lookup")) || 0;
    refresh().then(()=>{
      if(manHienTai==="Lookup" && $("lookupResults").hidden) $("scroller").scrollTop=position;
    });
  }
  function back() {
    if($("lookupResults").hidden && !$("q").value) return false;
    clear(); return true;
  }
  function choose(value) {
    if(value===saved && !$("q").value) return top("Lookup");
    remember("Lookup");
    saved=value;
    clear();
  }
  function language() {
    if(!ready) return;
    $("nguBtn").innerHTML=icon("swap");
    $("nguBtn").append({en:"EN",ja:"日",zh:"中"}[NGU]);
    $("nguBtn").setAttribute("aria-label",$("nguBtn").title);
    $("dir").setAttribute("aria-label",T("Hướng dịch"));
    $("q").setAttribute("aria-label",$("q").placeholder);
    $("clearSearch").setAttribute("aria-label",T("Xóa tìm kiếm"));
    tabs(); refresh();
  }

  function action(symbol,label,click) {
    const b=el("button","feed-action");
    b.type="button"; b.title=label; b.setAttribute("aria-label",label);
    b.innerHTML=icon(symbol);
    b.onclick=click;
    return b;
  }
  async function share(text) {
    try {
      if(navigator.share) await navigator.share({text});
      else { await navigator.clipboard.writeText(text); toast(T("Đã sao chép")); }
    } catch(e) { if(e.name!=="AbortError") toast(T("Không thể chia sẻ"),"bad"); }
  }
  function post(item, known) {
    const {key,word,reading,meaning,example,translation,picture,dict,audio}=item;
    const article=el("article","word-post");
    const head=el("div","word-head");
    const lang=dict?.startsWith("vi")?"vi":NGU;
    const open=()=>{
      if([...$("dir").options].some(o=>o.value===dict)) $("dir").value=dict;
      runLookup(word);
    };
    const title=el("button","word-title",word);
    title.type="button"; title.onclick=open; title.lang=lang;
    const info=el("div","word-main");
    info.append(title);
    if(reading) info.append(el("span","word-reading",reading));
    head.append(info);
    const mark=action("Notebook",T("Lưu"),()=>known ? show("Notebook") : save());
    function indicate(){
      mark.innerHTML=icon("Notebook",known);
      mark.setAttribute("aria-pressed",known);
      mark.title=T(known?"Sổ tay":"Lưu");
      mark.setAttribute("aria-label",mark.title);
    }
    indicate();
    head.append(mark);
    article.append(head,el("div","word-meaning",meaning));
    const buttons=el("div","word-actions");
    const play=action("audio",T("Phát âm"),()=>speak(word,audio,lang));
    const find=action("search",T("Tra"),open);
    find.append(el("span","",T("Tra")));
    const send=action("share",T("Chia sẻ"),()=>share([word,reading,meaning,example,translation].filter(Boolean).join("\n")));
    buttons.append(play,find);
    if(coTroLy()) {
      const ask=action("mediaAi",T("Hỏi AI"),()=>hoiTu(item));
      ask.classList.add("ask-word");
      ask.append(el("span","","AI"));
      buttons.append(ask);
    }
    buttons.append(send);
    let busy=false;
    async function save(){
      if(busy || known) return;
      busy=true;
      try {
        const added=await capNhat(nb=>{
          const old=nb[key];
          if(old && !old.del) return false;
          const entry={word,reading,dict,means:[meaning],meaningLanguage:Chu.dang(),ts:Date.now(),
            cauNghe:{cau:example,dich:translation,ts:Date.now()}};
          window.Muc.nhatLaiBanSua(entry,old);
          nb[key]=entry;
          return true;
        });
        known=true; indicate();
        article.classList.add("just-saved");
        toast(T("Đã lưu"));
        if(added) {
          syncSoon(); refreshNotifications();
          if(window.Ngu.nganChinh(NGU)===dict) mung(await theoDoi.ghiLuu(1));
        }
      } catch(e) { if(!known) toast(T("Chưa lưu được từ"),"bad"); }
      finally { busy=false; }
    }
    if(picture!=null) {
      const photo=el("div","word-photo");
      photo.style.backgroundPosition=(picture%2*100)+"% "+(Math.floor(picture/2)*50)+"%";
      photo.setAttribute("role","img"); photo.setAttribute("aria-label",meaning);
      photo.innerHTML=icon("Notebook",true);
      let prev;
      photo.onclick=e=>{
        if(prev && e.timeStamp-prev.timeStamp<350 && Math.hypot(e.clientX-prev.clientX,e.clientY-prev.clientY)<38){
          prev=null;
          if(known) toast(T("Đã lưu")); else save();
        } else prev=e;
      };
      article.append(photo);
    }
    article.append(buttons);
    if(example) {
      const line=el("button","word-example",example);
      line.type="button"; line.lang=lang;
      line.onclick=()=>speak(example,null,lang);
      article.append(line,el("div","word-translation",translation));
    }
    return article;
  }
  async function refresh() {
    if(!ready || !$("lookupResults").hidden) return;
    const rev=++revision;
    const nb=window.Ngu.locSo(await getNB(),NGU);
    if(rev!==revision || !$("lookupResults").hidden) return;
    const feed=$("wordFeed");
    const nodes=document.createDocumentFragment();
    if(saved) {
      const keys=Object.keys(nb).filter(k=>nb[k]?.word && !nb[k].del).sort((a,b)=>nb[b].ts-nb[a].ts);
      if(!keys.length) {
        nodes.append(el("p","feed-empty",T("Chạm vào dấu trang để lưu từ vào sổ tay.")));
      }
      let offset=0;
      const more=el("button","btn block",T("Xem thêm"));
      const append=root=>{
        for(const key of keys.slice(offset,offset+20)){
          const entry=nb[key];
          const means=Array.isArray(entry.means)?entry.means:[entry.means];
          root.append(post({...entry,key,meaning:means.map(meanToStr).join(" · "),
            example:entry.cauNghe?.cau,translation:entry.cauNghe?.dich},true));
        }
        offset+=20;
        if(offset<keys.length) root.append(more);
      };
      more.onclick=()=>{more.remove();append(feed);};
      append(nodes);
    } else {
      const dict=window.Ngu.nganChinh(NGU);
      lessons[NGU].forEach(([word,reading,meaning,example,translation],picture)=>{
        const key=dict+":"+word;
        nodes.append(post({key,dict,word,reading,meaning:T(meaning),example,translation:T(translation),picture},!!nb[key]&&!nb[key].del));
      });
    }
    feed.replaceChildren(nodes);
  }
  window.addEventListener("neutrondict-ready",()=>{
    ready=true;
    for(const id of ["mediaYouTube","mediaNews","mediaAi"]) $(id).insertAdjacentHTML("afterbegin",icon(id));
    $("go").querySelector("svg").outerHTML=icon("next");
    $("clearSearch").innerHTML=icon("clear");
    $("clearSearch").onclick=clear;
    $("q").addEventListener("input",()=>{ if(!$("q").value) clear(); else tabs(); });
    $("discover").onclick=()=>choose(false);
    $("savedFeed").onclick=()=>choose(true);
    language();
  },{once:true});
  return {icon,restore,remember,top,language,results,clear,back,refresh};
})();
