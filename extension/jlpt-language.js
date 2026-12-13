/* Transform a fresh course copy, before its lookup indexes and questions are built.
   All progress keys and the Japanese source sentences stay unchanged. */
(function(g){
  "use strict";
  const textFields=["m","gt","v","why","sense","nho","p","cn","j","w"];
  const normalize=s=>s.toLowerCase().trim().replace(/\s+/g," ");
  function localize(course, pack, id) {
    const {text,kanji}=pack;
    const translate=s=>typeof s==="string" && Object.hasOwn(text,s)?text[s]:s;
    function lines(obj){
      if(typeof obj==="string")return translate(obj);
      if(obj && typeof obj==="object") for(const k in obj)obj[k]=lines(obj[k]);
      return obj;
    }
    if(id.startsWith("truyen-"))return lines(course);
    const all=[];
    for(const chapter of course.chuong)for(const lesson of chapter.bai) {
      if(lesson.ten)lesson.ten=translate(lesson.ten);
      for(const item of [...lesson.tu,...lesson.han,...lesson.pp,...lesson.vd]) {
        for(const key of textFields) if(item[key])item[key]=translate(item[key]);
        if(item.c) item.hv=kanji[item.c];
        else if(item.hv) item.hv="";
        if(!item.quiz)continue;
        const q=item.quiz;
        for(const key of ["explanation","translation"])if(q[key])q[key]=translate(q[key]);
        if(item.c) q.answer=item.hv;
        else { q.answer=translate(q.answer); q.wrong=q.wrong.map(translate); }
        all.push(item);
      }
    }
    // Different distractors occasionally have the same translation. Use other
    // unique entries of the same type, and keep the correct answer fixed.
    const groups={};
    for(const item of all) (groups[item.quiz.kind] ||= []).push(item.quiz.answer);
    for(let i=0;i<all.length;i++){
      const item=all[i], q=item.quiz;
      const seen=new Set([normalize(q.answer)]);
      const out=[];
      function add(s){
        if(!s || seen.has(normalize(s)))return;
        seen.add(normalize(s));out.push(s);
      }
      if(!item.c)for(const v of q.wrong)add(v);
      const pool=groups[q.kind];
      for(let n=0;n<pool.length && out.length<3;n++)add(pool[(i+n)%pool.length]);
      q.wrong=out;
    }
    return course;
  }
  let bundle;
  async function read(id,fetchJSON){
    const lang=g.Chu?.dang()||"vi";
    if(lang==="vi")return fetchJSON(id);
    if(!bundle || bundle.lang!==lang)bundle={lang,data:fetchJSON("locales/"+lang)};
    try {
      const [data,pack]=await Promise.all([fetchJSON(id),bundle.data]);
      return localize(data,pack,id);
    }catch(e){bundle=null;throw e;}
  }
  g.JlptLanguage={read,localize};
  if(typeof module!=="undefined")module.exports=g.JlptLanguage;
})(globalThis);
