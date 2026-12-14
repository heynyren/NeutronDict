// Read only the learning content under the user's gaze, at the moment of the tap.
(function(g) {
  "use strict";
  const q = selector => document.querySelector(selector);
  const visible = node => {
    if (!node) return false;
    const rect = node.getBoundingClientRect();
    return rect.height > 0 && rect.width > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
  };
  function nearest(selector) {
    let winner=null, best=Infinity;
    for (const node of document.querySelectorAll(selector)) {
      if (!visible(node)) continue;
      const r=node.getBoundingClientRect();
      const distance=Math.abs((r.top+r.bottom)/2-innerHeight*.45);
      if(distance<best){ winner=node;best=distance; }
    }
    return winner;
  }
  const text=node=>node?.innerText?.trim() || "";
  const fields=(node,selector)=>Array.from(node?.querySelectorAll(selector)||[],text).filter(Boolean).join(" · ");
  const pet=document.createElement("button");
  pet.id="shiroFollow";pet.type="button";pet.hidden=true;
  pet.setAttribute("data-khong-vuot-tab","");pet.setAttribute("aria-haspopup","dialog");
  pet.setAttribute("aria-controls","shiroChat");
  document.body.appendChild(pet);
  const names={vi:"Hỏi Shiro",en:"Ask Shiro",ja:"シロに聞く",zh:"问问 Shiro",ko:"시로에게 물어보기"};
  function screen(){
    if(q("#newsDialog[open]"))return "news";
    return q(".view.show")?.id || "popup";
  }
  function update(){
    const id=screen();
    pet.dataset.view=id;
    const parent=q("#newsDialog[open]") || document.body;
    if(pet.parentElement!==parent)parent.appendChild(pet);
    pet.hidden=!!q("#chooseLanguages[open]") || (!!q("#stShiro:not([hidden])") &&
      (id==="viewStudy" || !!q("#studyOverlay.show")));
    const name=names[g.Chu.dang()] || names.en;
    pet.setAttribute("aria-label",name);pet.title=name;
    const look=({viewJlpt:"n5",viewSpeak:"kaiwa",viewProgress:"n3",news:"n4",viewLookup:"n3",popup:"n3",viewStudy:"n3"})[id]||"n4";
    if(pet.dataset.look!==look){
      pet.dataset.look=look;
      pet.innerHTML=g.JlptTheme.nhanVat(look);
    }
  }
  function excerpt(id){
    if(id==="viewSettings" || (id==="news" && !q("#newsSettings")?.hidden))return "";
    const selection=g.getSelection();
    const anchor=selection?.anchorNode?.parentElement;
    if(anchor && !selection.isCollapsed && visible(anchor) &&
       anchor.closest("#result,#detail,#kanji,.word-post,.entry .w,.entry .m,.news-title,#spList,.jl-de,.jl-lua,.jl-flip,.np-original") &&
       !anchor.closest("input,textarea,[contenteditable],#shiroChat"))return selection.toString();
    if(id==="news")return text(nearest(".news-title"));
    if(id==="popup"||id==="viewLookup"){
      const post=nearest(".word-post");
      if(post)return fields(post,".word-title,.word-reading,.word-meaning,.word-example,.word-translation");
      const result=nearest("#result .entry");
      if(result)return fields(result,".w,.r,.m,.hv");
      const query=q("#q")?.value.trim()||"";
      return [query,text(nearest("#detail,#kanji,#result .tr,#result .kmean"))].filter(Boolean).join(" · ");
    }
    if(id==="viewList" || id==="viewNotebook")return fields(nearest(".entry"),".head .w,.head .r,.m,.hv");
    if(id==="viewJlpt")return text(nearest(".jl-de,.jl-the-mat")) || text(nearest(".jl-to-ten,.jl-the-ten,.jl-chay-tieu"));
    if(id==="viewSpeak")return text(nearest("#spList .sporig,#spList .sptext,#spList .spcau,#spList .ja"));
    if(id==="viewGrammar")return text(nearest(".np-original,.np-pieces"));
    return "";
  }
  let origin=null,moved=false,position=null,selection="";
  function place(x,y){
    position={x:Math.max(4,Math.min(innerWidth-pet.offsetWidth-4,x)),y:Math.max(5,Math.min(innerHeight-pet.offsetHeight-6,y))};
    Object.assign(pet.style,{left:position.x+"px",top:position.y+"px",bottom:"auto",right:"auto"});
  }
  pet.onpointerdown=e=>{
    if(e.button!==0)return;
    const box=pet.getBoundingClientRect();
    origin={x:e.clientX,y:e.clientY,left:box.left,top:box.top};
    moved=false;selection=excerpt(screen());
    pet.setPointerCapture(e.pointerId);
  };
  pet.onpointermove=e=>{
    if(!origin)return;
    const dx=e.clientX-origin.x,dy=e.clientY-origin.y;
    if(Math.hypot(dx,dy)>7)moved=true;
    if(moved)place(origin.left+dx,origin.top+dy);
  };
  pet.onpointerup=pet.onpointercancel=()=>{origin=null;};
  pet.onclick=e=>{
    if(moved && e.detail){moved=false;selection="";return;}
    const id=screen();
    pet.dataset.view=id;
    const value=e.detail && selection ? selection : excerpt(id);
    selection="";
    g.JlptTheme.dance(pet);
    g.ShiroChat.contextual(id,value,pet.dataset.look,id==="viewJlpt"?"ja":typeof NGU==="string"?NGU:"");
  };
  g.addEventListener("resize",()=>{if(position && !pet.hidden)place(position.x,position.y);});
  g.addEventListener("rakulang-language",update);
  function boot(){
    const changes=new MutationObserver(update);
    document.querySelectorAll(".view,#newsDialog,#chooseLanguages,#studyOverlay,#stShiro").forEach(node=>
      changes.observe(node,{attributes:true,attributeFilter:["hidden","class","open"]}));
    update();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})(window);
