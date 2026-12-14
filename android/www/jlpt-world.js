/* Local, procedural Shiro dioramas. One renderer while the map is open, no remote assets. */
(function(g){
"use strict";
let library;
function engine(){
  if(g.Raku3D)return Promise.resolve(g.Raku3D);
  return library ||= new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.onload=()=>resolve(g.Raku3D);script.onerror=reject;
    script.src="jlpt/lib/three.js"; document.head.appendChild(script);
  });
}
function world(T,canvas,id,last){
  const snow=id==="n4",spring=id==="n5",sea=id==="n2",city=id==="kaiwa",fuji=id==="n3";
  const PI=Math.PI,{sin,cos}=Math;
  const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
  // Scale down after persistently slow frames (including software WebGL).
  let slow=0,quality=1;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.08,72);
  const sky=new T.HemisphereLight(0xfff8f4,0xbebadf,1.8);
  const sun=new T.DirectionalLight(0xffedd2,2.05);
  sun.position.set(-7,9,4);scene.add(sky,sun);
  scene.fog=new T.Fog(0x9cd6ed,7,34);
  const shape={
    box:new T.BoxGeometry(),ball:new T.SphereGeometry(1,20,14),rock:new T.IcosahedronGeometry(1,0),
    cloud:new T.IcosahedronGeometry(1,1),cone:new T.ConeGeometry(1,1,9),
    roof:new T.CylinderGeometry(.34,1,1,4,1,false,PI/4),tube:new T.CylinderGeometry(1,1,1,12),
    bell:new T.CylinderGeometry(.74,1,1,12),ring:new T.TorusGeometry(1,.1,7,28)
  };
  const lit=new T.MeshLambertMaterial(),bright=new T.MeshBasicMaterial();
  const materials=new Map();
  function group(parent,x=0,y=0,z=0){
    const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;
  }
  function part(parent,k,c,x,y,z,a,b,d,angle=0){
    if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial({color:c}));
    const o=new T.Mesh(shape[k],materials.get(c));parent.add(o);
    o.position.set(x,y,z);o.scale.set(a,b,d);o.rotation.z=angle;return o;
  }
  function spot(){
    const image=document.createElement("canvas");image.width=image.height=96;
    const ctx=image.getContext("2d"),r=ctx.createRadialGradient(48,48,0,48,48,48);
    for(const [t,v] of [[0,1],[.12,.75],[.35,.26],[1,0]])r.addColorStop(t,"rgba(255,255,255,"+v+")");
    ctx.fillStyle=r;ctx.fillRect(0,0,96,96);
    return new T.CanvasTexture(image);
  }
  const halo=spot(), glow=new T.SpriteMaterial({map:halo,color:0xff802b,fog:false,opacity:.82,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const shadowMat=new T.SpriteMaterial({map:halo,color:0x14213c,transparent:true,depthWrite:false,opacity:.65});
  const ink=0x172234,white=0xfffcf4,red=0xd84228,wood=0x542b27,gold=0xffae37;
  const jacket=snow?0xe54d24:spring?0xdc5077:sea?0x0094ae:fuji?0xe18c22:0x313c81;
  const hero=group(scene),torso=group(hero),head=group(torso,0,1.04,0),arms=[],feet=[];
  const oval=(o,c,x,y,z,w,h,d,r)=>part(o,"ball",c,x,y,z,w,h,d,r);
  oval(torso,jacket,0,.565,0,.385,.435,.32);
  oval(torso,white,0,.47,.258,.215,.246,.089);
  oval(head,white,0,0,0,.416,.369,.36);
  oval(head,white,0,-.1,.301,.221,.146,.119);
  oval(head,ink,0,-.052,.408,.089,.058,.044);
  const eyes=[];
  for(const s of [-1,1]){
    oval(head,white,.318*s,.225,0,.106,.109,.09);
    oval(head,0xf5b6ad,.328*s,.224,.055,.065,.063,.038);
    eyes.push(oval(head,ink,.14*s,.061,.34,.033,.045,.027));
    oval(head,ink,.147*s,.147,.324,.085,.018,.017,.34*s);
    oval(head,0xffb6b2,.235*s,-.038,.294,.063,.024,.015);
    const arm=group(torso,.345*s,.73,0);
    oval(arm,jacket,0,-.105,0,.132,.198,.136);
    oval(arm,white,0,-.29,.03,.118,.141,.129);
    arms.push(arm);
    const foot=group(hero,.174*s,.244,0);
    oval(foot,white,0,-.064,.032,.143,.16,.173);
    oval(foot,sea?0x10a8aa:ink,0,-.153,.06,.153,.093,sea?.31:.184);
    feet.push(foot);
  }
  // Each expedition carries its own equipment, attached to the skeleton.
  if(sea){
    oval(torso,0xffc03d,0,.61,-.325,.265,.367,.18);
    for(const s of [-1,1])part(head,"ring",0x10a8aa,.145*s,.064,.371,.154,.12,.18);
    part(head,"tube",gold,.389,.19,.096,.036,.46,.036);
    part(head,"tube",red,.389,.415,.096,.04,.095,.04);
  }else{
    const band=city?0xf35e2c:snow?0x147a87:fuji?0xa73925:0xffcb5a;
    oval(torso,band,0,.79,.018,.386,.108,.344);
    oval(torso,band,-.17,.64,.298,.068,.21,.049,-.29);
    if(snow||city){
      oval(head,snow?red:ink,0,.28,-.015,.377,.215,.325);
      oval(head,snow?0xff753b:red,0,.24,0,.411,.078,.351);
      if(snow)oval(head,white,0,.5,0,.084,.083,.084);
    }else{
      part(head,"bell",spring?0xffbabb:0x408075,0,.31,0,.33,.205,.3);
      oval(head,spring?0xff9298:0x325c56,0,.22,0,.482,.044,.42);
    }
    part(torso,"box",0x7b402d,0,.553,-.29,.475,.44,.23);
    part(torso,"box",0xd58945,0,.69,-.385,.485,.16,.091);
    if(snow||city){
      const lamp=group(arms[1],0,-.46,.115);
      part(lamp,"tube",gold,0,0,0,.096,.185,.096);
      for(const v of [-.1,.1])part(lamp,"tube",ink,0,v,0,.1,.025,.1);
      const light=new T.Sprite(glow);lamp.add(light);light.position.z=.108;light.scale.setScalar(.68);
    }
  }
  // Story props travel with Shiro or wait beside the trail at their own stop.
  const fox=snow?group(scene):null;
  if(fox){
    const ginger=0xe77521;
    oval(fox,ginger,0,.32,0,.205,.26,.185);
    oval(fox,white,0,.31,.097,.15,.2,.1);
    oval(fox,ginger,0,.605,0,.294,.249,.22);
    oval(fox,white,0,.548,.154,.243,.14,.12);
    for(const s of [-1,1]){
      part(fox,"cone",ginger,s*.178,.823,0,.12,.33,.117,-s*.21);
      oval(fox,ink,s*.112,.636,.21,.027,.036,.025);
      oval(fox,wood,s*.101,.103,.044,.079,.068,.096);
    }
    oval(fox,ink,0,.563,.275,.047,.037,.025);
    oval(fox,ginger,.254,.249,-.053,.12,.298,.12,-.79);
    oval(fox,white,.419,.412,-.056,.094,.14,.098,-.79);
  }
  const prize=group(arms[0],0,-.28,.146);
  if(spring){
    for(let i=-4;i<=4;i++){
      const a=i*.239;
      part(prize,"box",i%2?0xf98393:white,.16*sin(a),.16*cos(a),.017+i*.004,.101,.31,.012,-a);
      part(prize,"box",wood,.052*sin(a),.052*cos(a),.046,.014,.154,.012,-a);
    }
  }else if(fuji){
    part(prize,"box",0xffe8b8,0,.051,.021,.235,.327,.028);
    for(const y of [-.114,.216])part(prize,"tube",wood,0,y,.027,.029,.29,.029,PI/2);
    for(let i=0;i<4;i++)part(prize,"box",ink,0,i*.041,.038,.13,.014,.01);
  }else if(city){
    part(prize,"box",0xf7dcc3,0,0,0,.42,.06,.25);
    for(let i=-1;i<=1;i++)oval(prize,0xba621f,.126*i,.064,0,.068,.068,.068);
  }
  const shadow=new T.Sprite(shadowMat);scene.add(shadow);shadow.scale.set(2,.28,1);
  const blocks=new Map(),step=25;
  function build(k){
    const root=group(scene,0,0,-k*step), batches={};
    let seed=899+k*71;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function add(type,c,x,y,z,a,b,d,roll=0,yaw=0,light=false){
      const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,yaw,roll)),new T.Vector3(a,b,d));
      (batches[type+(light?"!":"")] ||= []).push([m,new T.Color(c)]);
    }
    const box=(...a)=>add("box",...a),rock=(...a)=>add("rock",...a);
    const fire=(x,y,z,size)=>{
      const l=new T.Sprite(glow);l.position.set(x,y,z);l.scale.setScalar(size);root.add(l);
    };
    const ice=snow?0xc9dff5:0x273549;
    function lamp(x,y,z,s=1){
      add("bell",city?0xff6037:0xffc35a,x,y,z,.175*s,.46*s,.175*s,0,0,true);
      for(const side of [-1,1])add("tube",ink,x,y+side*.25*s,z,.167*s,.062*s,.167*s);
      fire(x,y,z+.16*s,1.75*s);
    }
    function post(x,z,h){
      box(wood,x,h/2,z,.103,h,.103);box(wood,x,h,z,.66,.084,.12);
      lamp(x-Math.sign(x)*.232,h-.36,z);
      if(snow)box(white,x,h+.067,z,.69,.081,.15);
    }
    function pine(x,z,h){
      add("tube",wood,x,h*.24,z,h*.029,h*.48,h*.029);
      for(let j=0;j<4;j++){
        const r=h*(.23-j*.043),y=h*(.39+j*.152);
        add("cone",j%2?0x185765:0x183b4a,x,y,z,r,h*.448,r,0,j);
        if(snow||fuji&&k>6)add("cone",0xc7dfef,x,y+.059*h,z,r*.88,h*.39,r*.88,0,j);
      }
    }
    function cherry(x,z,h){
      add("tube",wood,x,h*.36,z,.13,h*.76,.14,.07);
      for(let j=0;j<8;j++){
        const dx=sin(j*4)*h*.26;
        add("tube",wood,x+dx/2,h*.63,z,.059,h*.45,.06,-dx/h*2);
        add("cloud",[0xff98b8,0xffc3cc,0xef8ea5,0xffdae0][j%4],x+dx,h*(.85+rand()*.18),z+cos(j*4)*h*.24,h*.281,h*.16,h*.23);
      }
    }
    function gate(z,w=1){
      for(const s of [-1,1]){
        add("tube",red,s*1.84*w,1.73*w,z,.167*w,3.65*w,.167*w,s*.049);
        add("tube",ink,s*1.92*w,.22*w,z,.231*w,.44*w,.231*w);
        box(red,s*2.25*w,3.69*w,z,1.45*w,.21*w,.48*w,.154*s);
        box(ink,s*2.25*w,3.86*w,z,1.52*w,.16*w,.55*w,.154*s);
        if(snow)box(white,s*2.25*w,3.97*w,z,1.52*w,.09*w,.57*w,.154*s);
        lamp(s*1.39*w,2.54*w,z+.06,w);
      }
      box(red,0,3.59*w,z,3.4*w,.22*w,.48*w);box(ink,0,3.76*w,z,3.34*w,.16*w,.56*w);
      if(snow)box(white,0,3.89*w,z,3.34*w,.105*w,.59*w);
      box(red,0,2.97*w,z,4.79*w,.154*w,.19*w);
      box(wood,0,3.299*w,z+.21,.516*w,.688*w,.12);
      for(let i=0;i<3;i++)box(gold,0,(3.11+i*.184)*w,z+.28,.16*w,.075*w,.03);
    }
    function house(x,z,floors){
      const front=x-Math.sign(x)*1.83;
      for(let j=0;j<floors;j++){
        const y=j*2.14;
        box(wood,x,y+1.09,z,3.62,2.18,4.28);
        box(0xffbf6d,front,y+1.04,z,.055,1.21,3.9,0,0,true);
        for(let u=-6;u<=6;u++)box(wood,front,y+1,z+u*.319,.118,1.55,.047);
        for(const u of [.49,1.23,1.62])box(wood,front,y+u,z,.123,.062,4.05);
        for(let u=-2;u<=2;u++){
          box(0xffbc65,x+u*.547,y+1.13,z+2.16,.43,.87,.052,0,0,true);
          box(wood,x+u*.547,y+1.14,z+2.2,.46,.074,.04);
        }
        add("roof",ice,x,y+2.59,z,3.35,1.13,3.87);
        box(ink,x,y+2.055,z,4.8,.17,5.52);
        if(j===0){
          for(let u=-2;u<=2;u++)box(city?0xd72e35:0x194a6f,front-Math.sign(x)*.2,1.745,z+.375*u,.05,.39,.36);
          lamp(front-Math.sign(x)*.32,1.63,z+1.82,1.38);
        }
      }
    }
    function pagoda(x,z,n){
      for(let i=0;i<n;i++){
        const r=2.28-i*.24,y=i*1.52;
        box(red,x,y+.69,z,r*1.39,1.38,r*1.39);
        for(let u=-2;u<=2;u++)box(0xffdd91,x+u*.226*r,y+.68,z+.7*r,r*.126,.78,.06,0,0,true);
        add("roof",ice,x,y+1.61,z,r*1.76,1.01,r*1.76);
        box(wood,x,y+1.11,z,r*2.45,.11,r*2.45);
      }
      add("cone",gold,x,n*1.52+.68,z,.16,1.8,.16);
    }
    const ground=sea?0x2a8085:snow?0xcadef2:spring?0x90b487:fuji?(k<5?0x5a866b:k>7?0xe4dad9:0x715359):0x394165;
    box(ground,0,-.28,0,90,.55,step+.04);
    const bridge=snow&&k===3||spring&&k===2||city&&k===4;
    if(!sea){
      box(bridge?0x227893:snow?0xb6c9e7:city?0x515675:0xb18d82,0,0,0,bridge?14:3.45,.05,step);
      for(let i=0;i<25;i++){
        const z=i-12;
        if(bridge)box(0x96513b,0,.068,z,3.56,.078,.963);
        else for(const s of [-1,1])box(snow?0xcde1ef:city?0x64698a:0xc9aa91,s*.834,.039,z+.06*rand(),1.61,.025,.919);
        if(bridge)for(const s of [-1,1]){
          if(i%2===0)box(red,s*1.72,.49,z,.14,.96,.14);
          box(0xb9311b,s*1.72,.92,z,.145,.13,1.02);
          box(red,s*1.72,.53,z,.09,.08,1.02);
          box(0x81e4ee,s*(2+rand()*3),.046,z,.32+rand(),.022,.18);
        }
      }
    }
    for(const s of [-1,1]){
      for(let i=0;i<12;i++){
        const z=rand()*24-12,x=s*(6+rand()*6);
        if(sea){
          rock(0x17536a,x*.725,0,z,2,1+rand()*5,2);
        }else if(city){
          const h=6+rand()*11;
          box(0x283252,x,h*.5,z,2,h,2.7);
          for(let n=1;n<h;n+=1.4)box(n%3>1?0x745993:0x62c9dc,x,n,z+1.367,1.34,.37,.088,0,0,true);
        }else if(spring)cherry(x,z,3+rand()*5);
        else if(!fuji||k<6)pine(x,z,4+rand()*6);
      }
      for(let i=0;i<26;i++){
        const z=rand()*24-12,x=s*(1.9+rand()*3);
        if(!bridge&&!city)rock(sea?0x23657b:fuji&&k>4?0x5c4956:snow?0xe8f4ff:0x598a52,x,.08,z,.22+rand()*.61,.16+rand()*.48,.43);
        if(sea && i%2===0){
          const c=[0xff8963,0xf3be50,0xcf5197,0x55d2ae][i%7%4];
          for(let u=-2;u<=2;u++)add("cone",k===1?0x179c71:c,x+u*.116,.34,z,.11,rand()*(k===1?4:1.5)+.36,.11,-u*.26);
        }
      }
      for(let j=-1;j<=1;j++){
        const z=8*j;
        if(city||snow&&[2,4,5].includes(k)||spring&&k===0)house(4.95*s,z,city?2+(k+j+1)%3:k===2?1:2+(j+1)%2);
        else if(!sea&&!bridge&&(!fuji||k<5)){
          if(spring)cherry(3.9*s,z,3.5+rand()*1.9);else pine(s*3.88,z,3.8+rand()*3);
        }
        if(!sea&&(!fuji||Math.abs(j)===0))post(1.96*s,z+2,1.6+(j+1)*.29);
      }
    }
    if(snow&&k===1){
      for(let j=0;j<27;j++)add("cloud",0x859cba,.79+.18*sin(j*.59)+(-1)**j*.088,.068,4-j*.48,.057,.009,.081);
    }
    if(sea&&k>=5){
      for(let j=0;j<25;j++){
        const x=(j%2?1:-1)*(1.81+.38*sin(j*.77)),z=j-12;
        add("cloud",0x65f6f5,x,.55+.32*sin(j),z,.116,.085,.11,0,0,true);
        fire(x,.55+.32*sin(j),z,.94);
      }
    }
    if(sea&&k===4||sea&&k===7)for(let j=-5;j<=5;j++)for(const s of [-1,1])
      rock(k===7?0x122949:0x17536a,4.4*s,1.64,j*2,2.3,3+rand()*4,2);
    if(snow && k===2){
      house(-2.78,-4,1);
      for(let i=-2;i<=2;i++)box(0xad2d28,-2.78+.425*i,1.59,-1.721,.411,.62,.058);
      for(const side of [-1,1])lamp(-2.78+side*1.48,1.51,-1.54,1.62);
    }
    if(sea){
      if([2,3,8].includes(k)){
        for(const s of [-1,1])rock(0x18435d,2.87*s,1.29,0,1.36,3.56,2.7);
        for(let i=0;i<7;i++)rock(0x185072,cos(i*PI/6)*2.98,2+sin(i*PI/6)*2.7,-.21,1.32,1.12,1.36);
      }
      if(k===2){
        box(0x643b29,-2.3,.892,-3,4.7,1.51,1.9,.29);
        box(wood,-1.605,2.6,-3,.18,5.3,.18,.28);box(wood,-2.06,4,-3,3.85,.133,.13,.28);
      }
      if(k===last){
        for(let i=-4;i<=4;i++)add("cloud",0xed94b2,i*.289,.464,-1,.32,.19,1.3,i*.114);
        add("ball",0xffeeff,0,1.16,-1,.61,.61,.61,0,0,true);fire(0,1.21,-.34,3.5);
      }
    }else{
      if(k===0||k===last||fuji&&k===4||spring&&k===1)gate(-.38,1.09);
      if(spring&&k===3||fuji&&k===4||k===last)pagoda(-2.48,-8.5,4);
      if(city){
        const color=[0xff5632,0x16b5df,0xff68ad,0x2ac18a][k%4];
        for(const s of [-1,1]){
          box(color,s*2.34,3.437,1.6,.79,1.9,.328,0,0,true);
          for(let j=-2;j<=2;j++)box(white,s*2.34,3.437+j*.31,1.79,.42,.134,.073);
        }
        if(k===6||k===3)for(const s of [-1,1])for(let j=0;j<5;j++)add("ball",0xfc8644,s*2,.99,j-2,.38,.38,.38);
      }
      if(city&&k%2===1||k===last||snow&&k===4||spring&&k===4){
        for(const z of [-8,-2,5]){
          box(wood,0,3.45,z,6,.04,.042);
          for(let i=-4;i<=4;i++)lamp(i*.591,3.13,z,.825);
        }
      }
      if(fuji){
        if(k<8){
          add("cone",0x566791,0,2,-10,8.21,12,7.5);
          add("cone",0xfff8ef,0,6.6,-10,2.09,3.06,1.98);
        }
        if(k===2)for(let i=0;i<10;i++)box(0x7abfdb,1.8,.098,-i+4,1.43,.039,.961);
        if(k===3||k===5)for(let i=0;i<14;i++)rock(k===3?0x39634d:0x904a46,(-1)**i*4.51,0,i*1.5-11,2.38,1+rand()*4.24,1.9);
        if(k===4)house(4.7,-3,1);
        if(k>4)for(let i=0;i<17;i++)rock(k>7?0xf8f5ff:0x685469,rand()*2.7-1.32,.077,rand()*24-12,.3,.12,.28);
        for(const s of [-1,1])add("cone",k>=6?0xb7adbd:0x52697f,s*11.35,0,-7,9.3,7+k*.56,10.25);
        if(k>=6)for(let i=0;i<14;i++)add("cloud",0xffe2dd,(i%2?1:-1)*(6+rand()*11),.25,rand()*23-12,3.19,1.15,2.77);
      }
    }
    for(const [key,items] of Object.entries(batches)){
      const mesh=new T.InstancedMesh(shape[key.replace("!","")],key.endsWith("!")?bright:lit,items.length);
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      root.add(mesh);
    }
    blocks.set(k,root);
  }
  const particles=new Float32Array(3*(snow?850:250));
  for(let i=0;i<particles.length;i+=3){
    particles[i]=(Math.random()-.5)*20;
    particles[i+1]=Math.random()*11;
    particles[i+2]=Math.random()*21;
  }
  const dots=new T.BufferGeometry();dots.setAttribute("position",new T.Float32BufferAttribute(particles,3));
  const motes=new T.PointsMaterial({color:snow?0xffffff:sea?0x95ffff:spring?0xffacc4:0xffd165,
    size:snow?.225:.146,transparent:true,opacity:.85,depthWrite:false,map:halo,alphaTest:.18});
  const flakes=new T.Points(dots,motes);flakes.frustumCulled=false;scene.add(flakes);
  const companions=[];
  if(sea||fuji){
    for(let i=0;i<(sea?11:1);i++){
      const actor=group(scene),c=sea?[gold,0x95dbdf,0xff6959][i%3]:ink;
      oval(actor,c,0,0,0,.24,.122,.072);
      oval(actor,ink,.15,.039,.062,.023,.025,.019);
      if(sea)part(actor,"cone",c,-.264,0,0,.123,.195,.036,-1.57);
      else for(const s of [-1,1])oval(actor,ink,-.04,0,.176*s,.101,.044,.238);
      companions.push(actor);
    }
  }
  const colors=sea?[0x30b7cc,0x07183e]:fuji?[0x566b9e,0xffb083]:snow?[0x7195c4,0x292856]:spring?[0xffc7ae,0xca819c]:[0x9e6898,0x312051];
  const startColor=new T.Color(colors[0]),endColor=new T.Color(colors[1]);
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const danceSeconds=5.76;
  let frame=0,previous=0,t=0,pos=0,goal=0,walking=0,angle=0,party=0,aim=0,look=0,cinema=false;
  let active=true,shown=true,first=true,force=true,ended=false,w=0,h=0;
  function drop(k){
    const chunk=blocks.get(k);chunk.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    scene.remove(chunk);blocks.delete(k);
  }
  function schedule(){
    if(!ended && active && shown && !document.hidden && !frame)frame=requestAnimationFrame(draw);
  }
  function draw(now){
    frame=0;
    if(ended||!active||!shown||document.hidden)return;
    const still=reduce.matches;
    if(!force && now-previous<(cinema||party||pos!==goal?32:60)){schedule();return;}
    if(!still && previous && now-previous>115 && now-previous<1200){
      if(++slow>=4 && quality>.62){quality*=.78;w=0;slow=0;}
    }else if(now-previous<80)slow=Math.max(0,slow-1);
    const dt=Math.min(.25,Math.max(.001,(now-previous)*.001));previous=now;
    if(!still)t+=dt;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    if(width!==w||height!==h){
      w=width;h=height;
      gl.setPixelRatio(quality*Math.min(devicePixelRatio||1,1.55,Math.sqrt(850000/(w*h))));
      gl.setSize(w,h,false);camera.aspect=w/h;
      camera.fov=2*Math.atan(Math.max(.485,.258/camera.aspect))*180/PI;camera.updateProjectionMatrix();
    }
    let delta=goal-pos;
    const jump=still||Math.abs(delta)>1.65;
    const move=jump?delta:Math.sign(delta)*Math.min(Math.abs(delta),dt*(cinema?.54:1.36),Math.abs(delta)*(1-Math.exp(-dt*6.1)));
    pos+=move;
    if(Math.abs(goal-pos)<.0008)pos=goal;
    const speed=jump?0:Math.min(1,Math.abs(move)/dt*6);
    walking+=Math.min(1,dt*9)*(speed-walking);
    if(still){party=0;walking=0;}
    const k=Math.floor(pos+.15);
    for(const old of blocks.keys())if(old<k-1||old>k+1)drop(old);
    for(let n=Math.max(0,k-1);n<=Math.min(last+1,k+1);n++)if(!blocks.has(n))build(n);
    const z=-pos*step;
    const fraction=Math.min(1,Math.max(0,pos/last));
    scene.fog.color.copy(startColor).lerp(endColor,fraction);
    scene.fog.far=sea?22-fraction*8:snow?30-fraction*5:32;
    const tone=scene.fog.color.getStyle();
    canvas.style.background='radial-gradient(circle at 72% 23%, '+(sea?'#91fffa55':snow?'#fcf4da':'#fff4b9')+' 2%, transparent 10%),linear-gradient('+
      (sea?'#0b859f':spring?'#6caede':fuji?'#41497c':'#13234f')+','+tone+' 46%,'+tone+')';
    sky.intensity=sea?1.7-fraction*.5:snow?1.88-fraction*.4:2;
    sun.intensity=sea?1.4:city?1.45:2.18;
    look+=still?aim-look:(aim-look)*Math.min(1,dt*5);
    const off=look+(still?0:.28*sin(t*.55+pos*6));
    const dist=10+Math.max(0,.58-camera.aspect)*5;
    camera.position.set(off,2.26+(still?0:.026*sin(t*1.6)),z+dist);
    camera.lookAt(0,.75,z+1);
    const running=sin(t*10.8),u=party>0?1-party/danceSeconds:0;
    const hop=party>0?Math.pow(Math.abs(sin(PI*u*6)),1.3):0;
    angle+=(walking*PI-angle)*Math.min(1,dt*8);
    hero.position.set((cinema||camera.aspect>1.15?0:-Math.min(.9,camera.aspect*1.18))+.067*walking*running,
      (sea?.59+.11*sin(t*1.8):.059)+hop*.45,z+dist-5.58);
    hero.rotation.y=angle+.135*sin(t*.9)+(party>0?PI*2*(u-sin(u*2*PI)/(2*PI)):0);
    hero.rotation.x=sea?.31+walking*.63:-.08;
    torso.position.y=.044*walking*Math.abs(running)+.011*sin(t*2.6);
    torso.rotation.z=.08*running*walking+hop*.22*sin(12*PI*u);
    head.rotation.y=.19*sin(t*1.3)+look*.21;
    head.rotation.z=.066*sin(t*2.1);
    head.rotation.x=-.108+.049*cos(t*1.8);
    eyes.forEach(o=>o.scale.y=(!still&&t%3.73<.113)?.007:.045);
    for(let i=0;i<2;i++){
      const s=i?1:-1;
      arms[i].rotation.z=s*(.32+.06*sin(t*3)+hop*2.16+(sea?.93+.47*sin(t*2):0));
      arms[i].rotation.x=-.24+running*walking*s*.81;
      feet[i].rotation.x=-running*walking*s*.88+(sea?.32*sin(t*4)*s:0);
    }
    shadow.position.set(hero.position.x,.112,hero.position.z+.05);
    shadowMat.opacity=sea?.24:.72-.31*hop;
    const points=dots.attributes.position;
    for(let i=0;i<points.count;i++){
      const j=i*3,depth=particles[j+2];
      const fall=((particles[j+1]+t*(snow?.78:city?.14:.49)*(1+i%4*.17))%11);
      points.setXYZ(i,particles[j]+sin(t*.8+i)*.59,(sea||city?fall-2:8-fall),camera.position.z-.9-depth);
    }
    points.needsUpdate=true;
    companions.forEach((o,i)=>{
      o.position.set(2.74*sin(t*.44+i*.53),2.38+.47*sin(t*1.2+i)+i%3*.21,z+1.6-(i%4)*1.18);
      o.rotation.y=PI*(cos(t*.44+i*.53)<0?1:0)+.32*sin(t*3+i);
      if(fuji)for(let j=2;j<4;j++)o.children[j].rotation.x=(j===2?-1:1)*sin(t*6)*.8;
    });
    if(fox){
      fox.visible=k===1||k===last;
      fox.position.set(.89,.071+.039*Math.abs(sin(t*3)),z+3.51);
      fox.rotation.y=-.4+.19*sin(t*2);
    }
    prize.visible=spring&&k>=4||fuji&&k>0||city&&k>=6;
    // Distant chapters can contain hundreds of overlapping crowns and lights.
    // Cull whole streets before sorting individual draw calls.
    blocks.forEach((chunk,index)=>{
      const distance=(index-pos)*step+dist;
      chunk.visible=distance>-13&&distance<scene.fog.far+13;
    });
    gl.render(scene,camera);
    canvas.dataset.chapter=String(Math.round(pos));
    canvas.classList.add("ready");
    force=false;party=Math.max(0,party-dt);
    // On slow devices let the map settle after walking. Drag, taps, and the full
    // exploration view still animate, while reading text no longer burns GPU time.
    const resting=!cinema&&quality<.7&&pos===goal&&walking<.001&&party===0;
    if(!still&&!resting)schedule();
  }
  function refresh(){force=true;schedule();}
  const size=new ResizeObserver(refresh);size.observe(canvas);
  const visible=new IntersectionObserver(entries=>{shown=entries[0].isIntersecting;refresh();});visible.observe(canvas);
  document.addEventListener("visibilitychange",refresh);
  reduce.addEventListener("change",refresh);
  return {
    go(value,focus=false){
      cinema=focus;goal=Math.max(0,Math.min(last,value));
      if(first){first=false;pos=goal-(reduce.matches?0:.155);}
      refresh();
    },
    dance(){party=danceSeconds;refresh();},
    turn(x){aim=Math.max(-2.6,Math.min(2.6,x));refresh();},
    pause(value){active=!value;refresh();},
    destroy(){
      ended=true;cancelAnimationFrame(frame);size.disconnect();visible.disconnect();
      document.removeEventListener("visibilitychange",refresh);reduce.removeEventListener("change",refresh);
      for(const k of blocks.keys())drop(k);
      for(const r of [...Object.values(shape),...materials.values(),lit,bright,glow,shadowMat,dots,halo,motes])r.dispose();
      gl.dispose();gl.forceContextLoss();canvas.remove();
    }
  };
}
g.ShiroWorld={async create(canvas,id,last){
  try{
    const engine3d=await engine();
    if(!canvas.isConnected||!canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"}))return null;
    return world(engine3d,canvas,id,last);
  }catch(error){console.warn("3D unavailable",error);return null;}
}};
})(window);
