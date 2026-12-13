/* The language of explanations is separate from the course and its progress. */
window.Learner = (() => {
  "use strict";
  const names={vi:"Tiếng Việt",en:"English",zh:"简体中文",ko:"한국어",ja:"日本語"};
  const copy={
    vi:["Ngôn ngữ mẹ đẻ của bạn là gì?","Bạn đang học ngôn ngữ nào?","Tiếp tục","Bắt đầu","Quay lại","Chọn ngôn ngữ để hiển thị giao diện, nghĩa từ và lời giải.","Bạn có thể đổi khóa học bất cứ lúc nào. Tiến độ từng ngôn ngữ được giữ riêng.","Lưu","Hủy"],
    en:["What’s your native language?","Which language are you learning?","Continue","Get started","Back","Choose the language for menus, definitions and explanations.","You can switch courses anytime. Each language keeps its own progress.","Save","Cancel"],
    zh:["你的母语是什么？","你正在学习哪种语言？","继续","开始学习","返回","请选择界面、释义和讲解使用的语言。","你可以随时切换课程，各语言的学习进度会分别保存。","保存","取消"],
    ko:["모국어가 무엇인가요?","어떤 언어를 공부하고 있나요?","계속","시작하기","뒤로","메뉴, 단어 뜻, 해설에 사용할 언어를 선택하세요.","언제든지 학습 언어를 바꿀 수 있어요. 진도는 언어별로 저장됩니다.","저장","취소"],
    ja:["母語は何ですか？","どの言語を学んでいますか？","次へ","始める","戻る","画面の表示や単語の意味、解説に使う言語を選んでください。","学習言語はいつでも変更できます。進捗は言語ごとに保存されます。","保存","キャンセル"]
  };
  let first=false, mother="vi";
  const code=l=>l==="zh"?"zh-CN":l;
  const pair=()=>NGU.toUpperCase()+" → "+mother.toUpperCase();
  const custom=()=>mother!=="vi" && mother!==NGU;
  const courseList=()=>["en","ja","zh"].filter(k=>k!==mother);
  const next=()=>{const list=courseList();return list[(list.indexOf(NGU)+1)%list.length];};
  async function init(){
    const pending=await Store.get("chooseLanguages");
    // Older installs already have a locale or study data. Never replace that preference.
    if(Cap?.isNativePlatform?.() && pending==null && !(await Store.get("chu")) &&
        !(await Store.get("ngu")) && !(await Store.get("hoc")) && !(await Store.get("notebook"))){
      await Store.set("chooseLanguages",true); first=true;
    } else first=pending===true;
    const saved=await Store.get("motherTongue");
    if(Object.hasOwn(names,saved)) mother=saved;
  }
  function open(initial=false) {
    const dlg=$("chooseLanguages");
    if(dlg.open)return;
    const device=(navigator.language||"vi").split("-")[0];
    let lang=initial && names[device] ? device : mother;
    let studying=initial?"ja":NGU;
    let page=0;
    const render=()=>{
      const txt=copy[lang],available=page?["ja","en","zh"].filter(l=>l!==lang):Object.keys(names);
      if(page && !available.includes(studying)) studying=available[0];
      dlg.lang=lang;
      const body=el("div","profile-inner");
      const top=el("div","profile-top");
      const brand=el("img");brand.src="brand-mark.png";brand.alt="";brand.width=32;brand.height=32;
      top.append(brand,el("strong","","RaKuLanG"),el("span","",page?"2 / 2":"1 / 2"));
      const title=el("h1","",txt[page]);title.id="languagePrompt";
      const sub=el("p","",txt[5+page]);
      const list=el("div","profile-list");
      const populate=()=>{
        for(const id of available){
          const button=el("button","profile-choice");
          button.type="button"; button.lang=id;
          const on=id===(page?studying:lang);
          button.setAttribute("aria-pressed",on);
          button.append(el("span","profile-lang",id.toUpperCase()),el("span","",names[id]),el("span","profile-check",on?"✓":""));
          button.onclick=()=>{
            if(page) studying=id; else lang=id;
            render();dlg.querySelector("[aria-pressed=true]").focus({preventScroll:true});
          };
          list.append(button);
        }
      };
      populate();
      const actions=el("div","profile-footer");
      if(page || !initial){
        const back=el("button","btn",txt[page?4:8]);back.type="button";
        back.onclick=()=>{if(page){page=0;render();}else dlg.close();};
        actions.append(back);
      }
      const proceed=el("button","btn primary grow",txt[page?(initial?3:7):2]);
      proceed.id="profileNext";proceed.type="button";
      proceed.onclick=async()=>{
        if(!page){page=1;render();dlg.scrollTop=0;return;}
        proceed.disabled=true;
        try{
          await Store.set("motherTongue",lang);
          await Store.set("chu",lang);
          await Store.set("ngu",studying);
          await Store.set("chooseLanguages",false);
          // Android can recreate the Activity when switching locale. Commit both choices first.
          await Plugins.NeutronMedia?.interfaceLanguage?.({language:code(lang)});
          location.reload();
        }catch(e){proceed.disabled=false;actions.append(el("span","",String(e.message||e)));}
      };
      actions.append(proceed);
      body.append(top,title,sub,list,actions);
      dlg.replaceChildren(body);
    };
    render();
    dlg.oncancel=e=>{ if(initial||page){e.preventDefault();if(page){page=0;render();}} };
    dlg.showModal();
  }
  function ready(){
    $("editLanguages").onclick=()=>open(false);
    $("profilePair").textContent=names[mother]+" → "+names[NGU];
    if(first)open(true);
  }
  function directions(sel){
    $("profilePair").textContent=names[mother]+" → "+names[NGU];
    if(!custom())return;
    for(const o of [...sel.options]){
      if(o.value==="auto")o.remove();
      else o.textContent=o.value.startsWith("vi")?mother.toUpperCase()+" → "+NGU.toUpperCase():pair();
    }
    $("nguBtn").title=pair();
  }
  const direction=dir=>dir.startsWith("vi")?[code(mother),code(NGU)]:[code(NGU),code(mother)];
  async function lookupLocal(word,dir){
    const [from,to]=direction(dir);
    const reverse=dir.startsWith("vi");
    const lang=NGU;
    try{
      const g=await dichTu(word,from,to);
      if(!g?.main)return [];
      return [{word:reverse?g.main:word,reading:gtxRomaji(g.data,reverse?2:3),
        means:reverse?[word]:[g.main],dict:window.Ngu.nganChinh(lang),meaningLanguage:mother}];
    }catch(e){lastLookupError=T("Bạn cần kết nối mạng để dịch từ này.");return [];}
  }
  return {init,ready,open,custom,pair,directions,direction,next,lookupLocal,code,mother:()=>mother};
})();
