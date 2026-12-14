import { readFileSync as read } from "node:fs";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";
const src = file => read(new URL("../" + file,import.meta.url),"utf8");
for(const file of ["jlpt-world.js","jlpt-voyage.js","jlpt-giao-dien.js","jlpt/lib/three.js","jlpt/lib/three-LICENSE.txt"]){
  assert.ok(src("extension/"+file) === src("android/www/"+file),file);
}
const langs = ["vi","en","ja","zh","ko"];
let current;
const window={Chu:{dang:()=>current}};
runInNewContext(src("extension/jlpt-voyage.js"),{window});
let scenes=0;
for(const id of ["n5","n4","n3","n2","kaiwa"]){
  const count=JSON.parse(src("extension/jlpt/"+id+".json")).chuong.length+1;
  for(let n=0;n<count;n++){
    const lines=langs.map(code=>{
      current=code;
      const text=window.ShiroVoyage.tale(id,n);
      assert.ok(text?.trim() && window.ShiroVoyage.label()?.trim(),[id,n,code].join("/"));
      return text;
    });
    assert.equal(new Set(lines).size,langs.length);
    scenes++;
  }
}
console.log(scenes,"stops ×",langs.length,"languages, Android and extension match");
