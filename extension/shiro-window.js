(async()=>{
  const {settings}=await chrome.storage.local.get("settings");
  window.Chu.dat(window.Chu.hopLe(settings?.chu));
  const dialog=document.getElementById("shiroChat");
  const port=chrome.runtime.connect({name:"shiro:"+location.hash.slice(1)});
  port.onMessage.addListener(data=>{
    window.ShiroChat.contextual(data.scope,data.text,data.video?"n2":"n4",settings?.ngu);
  });
  dialog.addEventListener("close",()=>window.close());
})();
