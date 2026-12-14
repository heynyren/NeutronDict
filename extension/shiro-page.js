// Only install the companion on video and article surfaces. This isolated script
// never renders an API key field, an AI response, or an assistant bridge into a site.
(() => {
  if (window !== top || !/^https?:$/.test(location.protocol)) return;
  const youtube = /(^|\.)youtube\.com$/.test(location.hostname);
  const holder=document.createElement("div");
  holder.dataset.rakuCompanion="";
  const root=holder.attachShadow({mode:"closed"});
  const button=document.createElement("button");
  button.type="button";
  const sheet=chrome.runtime.getURL("jlpt/shiro-"+(youtube?"n2":"n4")+"-small.webp");
  const css=document.createElement("style");
  css.textContent=`
    :host{all:initial!important;display:block!important}
    button{position:fixed;bottom:110px;right:12px;z-index:2147483646;width:55px;height:55px;padding:2px;
      background:white;border-radius:50%;border:1px solid #79adbf88;box-shadow:0 3px 16px #05243340;
      cursor:grab;touch-action:none;user-select:none}
    i{display:block;width:100%;height:100%;background:url("${sheet}") 0 0/800% 800% no-repeat}
    button::after{content:"•••";font:bold 11px/16px system-ui;background:#20546a;color:white;
      position:absolute;bottom:0;right:-2px;border-radius:9px 9px 9px 2px;padding:1px 4px}
    @media(prefers-reduced-motion:no-preference){
      i{animation:x .64s steps(8,end) 8,y 5.12s steps(8,end)}
      button:hover i{animation-iteration-count:infinite}
      button.party i{animation:x .64s steps(8,end) 8,y 5.12s steps(8,end),hop 1.024s ease-in-out 5}
      @keyframes hop{30%{transform:translateY(-11%) rotate(-11deg)}65%{transform:rotate(9deg)}}
    }
    @keyframes x{to{background-position-x:114.285714%}}
    @keyframes y{to{background-position-y:114.285714%}}`;
  root.append(css,button);button.appendChild(document.createElement("i"));
  const name=({vi:"Hỏi Shiro",en:"Ask Shiro",ja:"シロに聞く",zh:"问问 Shiro",ko:"시로에게 물어보기"})[globalThis.Chu?.dang()]||"Shiro";
  button.setAttribute("aria-label",name);button.title=name;
  function mount(){
    const article=document.querySelector('meta[property="og:type"][content="article"],[itemprop="articleBody"],article p');
    if(!youtube && !article){holder.remove();return;}
    const parent=document.fullscreenElement || document.documentElement;
    if(parent && parent!==holder.parentNode)parent.appendChild(holder);
  }
  mount();
  document.addEventListener("fullscreenchange",mount);
  if(!youtube){
    window.addEventListener("pageshow",mount);
    window.addEventListener("popstate",()=>setTimeout(mount,360));
    window.navigation?.addEventListener("navigatesuccess",()=>setTimeout(mount,650));
    setTimeout(mount,2000);
  }
  const visible=node=>{
    const b=node.getBoundingClientRect();
    return b.width>0 && b.height>0 && b.bottom>0 && b.top<innerHeight && b.right>0 && b.left<innerWidth;
  };
  function capture(){
    const sel=getSelection(),el=sel?.anchorNode?.parentElement;
    if(!sel?.isCollapsed && el && visible(el) && !el.closest("input,textarea,form,[contenteditable]"))
      return sel.toString();
    if(youtube){
      const current=globalThis.rakuShiroCaption?.();
      if(current)return current;
      const caption=Array.from(document.querySelectorAll(".ytp-caption-segment")).filter(visible).map(s=>s.innerText).join(" ");
      return caption || document.querySelector("ytd-watch-metadata h1,ytm-slim-video-metadata-section-renderer h2")?.innerText || document.title;
    }
    let nearest="",distance=Infinity;
    for(const p of document.querySelectorAll('article p,[itemprop="articleBody"] p,main p,article blockquote')){
      if(!visible(p) || p.closest("aside,nav,form,footer,[contenteditable]"))continue;
      const box=p.getBoundingClientRect(),d=Math.abs((box.top+box.bottom)/2-innerHeight*.45);
      if(d<distance && p.innerText.trim()){nearest=p.innerText;distance=d;}
    }
    return nearest || document.querySelector("h1")?.innerText || document.title;
  }
  let start=null,drag=false;
  function move(x,y){
    button.style.left=Math.max(3,Math.min(x,innerWidth-58))+"px";
    button.style.top=Math.max(3,Math.min(y,innerHeight-58))+"px";
  }
  button.onpointerdown=e=>{
    if(!e.isTrusted||e.button!==0)return;
    const b=button.getBoundingClientRect();
    start={x:e.clientX,y:e.clientY,left:b.left,top:b.top};drag=false;
    button.setPointerCapture(e.pointerId);
  };
  button.onmousedown=e=>e.preventDefault();
  button.onpointermove=e=>{
    if(!start)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(Math.hypot(dx,dy)>6)drag=true;
    if(drag)move(start.left+dx,start.top+dy);
  };
  button.onpointerup=button.onpointercancel=()=>{start=null;};
  window.addEventListener("resize",()=>{if(button.style.left)move(parseFloat(button.style.left),parseFloat(button.style.top));});
  button.onclick=e=>{
    if(!e.isTrusted || drag && e.detail)return;
    e.stopPropagation();
    button.classList.remove("party");
    void button.offsetWidth;
    button.classList.add("party");
    chrome.runtime.sendMessage({type:"SHIRO_PAGE",text:capture().trim().slice(0,900),video:youtube}).catch(()=>{});
  };
})();
