/* Each row is a scene in Shiro's travel journal, in interface language order.
 * Learning state is owned exclusively by JlptTienDo. Touring never grants stars. */
(function(g){
"use strict";
const lang=()=>Math.max(0,["vi","en","ja","zh","ko"].indexOf(g.Chu?.dang()));
const line=row=>row.split("|")[lang()];
const tales={
n4:[
"Đèn ở cổng tắt rồi! Mình phải đưa ngọn lửa cuối cùng về làng trước khi tuyết lấp đường.|The gate lanterns went out! I must bring the last flame home before snow buries the path.|門の灯りが消えた！雪で道が埋まる前に、最後の火を村に届けなきゃ。|村口的灯灭了！我要趁大雪封路前把最后一簇火送回村里。|마을 어귀의 불이 꺼졌어! 눈길이 막히기 전에 마지막 불씨를 가져가야 해.",
"Dấu chân cáo biến mất dưới tán thông. Kìa, có khói trà bên kia rừng!|The fox tracks vanish under the pines. Is that tea steam beyond the trees?|松の下でキツネの足跡が消えた。向こうにお茶の湯気が見えるよ！|狐狸的脚印在松树下消失了。看，林子那头有茶香袅袅！|소나무 아래서 여우 발자국이 끊겼어. 저 너머 찻집에서 김이 나!",
"Bà chủ quán trà cho mình một tờ giấy dầu. Bọc đèn lại, gió sẽ không thổi tắt lửa.|The tea shop owner gave me oiled paper. Wrapped around my lamp, it will keep the wind out.|茶屋のおばあさんが油紙をくれた。灯りを包めば風が吹いても大丈夫。|茶馆奶奶给了我一张油纸。裹住灯，就不怕风了。|찻집 할머니가 기름종이를 주셨어. 등을 감싸면 바람을 막을 수 있어.",
"Cầu trơn quá. Mình ôm đèn bằng hai tay, còn bạn đếm nhịp bước nhé!|The bridge is icy. I’ll hold the lamp. Count my steps with me!|橋が凍ってる。両手で灯りを守るから、歩数を数えてね！|桥面结冰了。我来护灯，你帮我数步子吧！|다리가 얼었어. 내가 등을 꼭 잡을 테니 발걸음을 세어 줘!",
"Một ô cửa sáng lên, rồi hai, rồi ba… Mọi người đang chuyền ngọn lửa của mình!|One window lights up, then two, then three… They’re passing my flame along!|窓に一つ、二つ、三つ…ぼくの火が次々と渡っていく！|一扇窗亮了，两扇，三扇……大家在传递我的火种！|창문 하나, 둘, 셋… 다들 내 불씨를 나눠 가졌어!",
"Cả làng sáng rồi! Bên chiếc đèn lớn nhất, chú cáo lúc nãy đang đợi mình.|The village shines! The fox is waiting by the biggest lantern.|村中が明るくなった！一番大きな灯籠のそばに、あのキツネがいるよ。|全村都亮了！那只狐狸在最大的灯笼旁等我。|마을이 환해졌어! 아까 그 여우가 가장 큰 등 옆에서 날 기다려."
],
n5:[
"Gió cuốn mất chiếc quạt bà vẽ cho lễ hội. Mình thấy một dải lụa hồng ở cổng Kyoto!|The wind took Grandma’s festival fan. I see its pink ribbon by the Kyoto gate!|お祭りの扇子が飛ばされた。京都の門に、ばあばのピンクのひもが！|奶奶画的扇子被风吹走了。京都门口有条粉丝带！|할머니의 축제 부채가 날아갔어. 교토 문 앞에 분홍 끈이 보여!",
"Mỗi cơn gió lại cuốn cánh hoa về phía sông. Mình đuổi theo nhé!|Each gust carries petals toward the river. Let’s follow them!|花びらが川へ飛んでいく。追いかけよう！|花瓣随风飘向河边。我们追吧！|꽃잎이 강 쪽으로 날아가. 따라가자!",
"Trên mặt nước có bóng chiếc quạt. Nhìn lên nào, nó mắc trên cành cây!|A fan in the water? Look up! It’s caught in a branch.|水に扇子が映ってる。見上げて！枝に引っかかってるよ。|水里有扇子的倒影！抬头看，它挂在树枝上。|물에 부채가 비쳐. 위를 봐! 나뭇가지에 걸렸어.",
"Mình mượn cây sào của bác làm vườn. Chỉ cần với cao thêm chút nữa…|The gardener lent me a pole. Just a little higher…|庭師さんに棒を借りた。あと少しで届く…|园丁借给我一根竹竿。再高一点……|정원사에게 장대를 빌렸어. 조금만 더 높이…",
"Bắt được rồi! Mặt sau có nét vẽ ngôi chùa. Đó là nơi bà đợi mình.|Got it! The temple drawn on the back is where Grandma is waiting.|取れた！裏に描かれたお寺でばあばが待ってる。|拿到了！奶奶在扇背画的那座寺庙等我。|잡았다! 부채 뒷면에 그려진 절에서 할머니가 기다리셔.",
"Bà mở quạt. Cả con đường chúng mình vừa đi hiện ra giữa ngàn cánh hoa.|Grandma opens the fan. Our whole journey is painted among the blossoms.|ばあばが扇子を開くと、桜の中に歩いてきた道が見えた。|奶奶展开扇子，花丛中画着我们走过的路。|할머니가 부채를 펴시자 꽃 사이로 우리가 걸어온 길이 보여."
],
n3:[
"Quạ Kuro xé mất Bình Minh Thư. Mình phải tìm chín trang trước lúc trời sáng.|Kuro tore up the Dawn Scroll. I need all nine pages by sunrise.|クロが夜明けの巻物を破った。日の出までに九枚集めよう。|小黑撕碎了黎明卷轴。日出前得找到九页。|쿠로가 새벽 두루마리를 찢었어. 해 뜨기 전에 아홉 장을 찾자.",
"Chiếc lông đen vướng trên ngọn tùng. Kuro vừa bay qua đây.|A black feather in the pines. Kuro flew this way.|松に黒い羽。クロはここを通ったんだ。|松枝上有黑羽毛。小黑飞过这里。|소나무에 검은 깃털이 있어. 쿠로가 지나갔어.",
"Mực nhòe trong nước suối. Mình hong trang giấy bên đèn nhé.|The stream blurred the ink. I’ll dry the page by the lamp.|水で墨がにじんだ。灯りで紙を乾かそう。|溪水晕开了墨迹。我在灯边烘干纸吧。|개울물에 먹이 번졌어. 등불 옆에서 말리자.",
"Dưới lớp rêu có nét chữ vàng. Giữ dây cho mình với!|Gold letters under the moss. Hold my rope!|苔の下に金の文字！ロープを持ってて！|苔藓下有金字。帮我拉住绳子！|이끼 밑에 금빛 글씨가 있어. 줄을 잡아 줘!",
"Ở trạm năm, mình ghép các mảnh giấy thành bản đồ.|At the fifth station I fit the scraps together. A map!|五合目で紙をつなぐと地図になった！|在五合目，碎纸拼成了一张地图！|다섯 번째 역에서 종이를 맞추니 지도가 됐어!",
"Tro núi lửa che mất dấu chân. Mình đi theo tiếng quạ.|Ash hides the trail. I’ll follow Kuro’s calls.|灰で道が見えない。クロの声を追おう。|火山灰盖住了脚印。跟着叫声走。|화산재로 길이 안 보여. 쿠로의 울음소리를 따라가자.",
"Trên biển mây, mình thấy Kuro đang ôm chặt trang giấy.|Above the clouds, Kuro clutches a page.|雲の上でクロが一枚抱えてる。|云海之上，小黑紧抱着一页纸。|구름 위에서 쿠로가 종이를 꼭 쥐고 있어.",
"Kuro run vì lạnh. Mình chia cho cậu ấy một nửa khăn quàng.|Kuro is shivering. I’ll share my scarf.|クロが震えてる。マフラーを一緒に巻こう。|小黑在发抖。我们一起围围巾吧。|쿠로가 떨고 있어. 목도리를 같이 두르자.",
"Trang cuối cùng đây rồi. Cùng mình đọc lại từ đầu nhé!|The final page! Let’s read it from the beginning.|最後の一枚だ！一緒に最初から読もう。|最后一页！一起从头读吧。|마지막 장이야! 함께 처음부터 읽자.",
"Mặt trời lên. Từ đỉnh Phú Sĩ, mình thấy cả ngôi làng thức giấc.|Sunrise! From Fuji I can see the whole village waking up.|日の出だ！富士山から村が目覚めるのが見える。|日出了！从富士山顶看见村庄醒来了。|해가 떠! 후지산에서 마을이 깨어나는 게 보여."
],
n2:[
"Ông Umi mất tích khi đi tìm ngọc. Mình tìm thấy trang nhật ký đầu tiên ở rạn san hô.|Grandpa Umi vanished searching for a pearl. I found his first diary page on the reef.|真珠を探して消えたウミじいちゃん。サンゴ礁に日記の一枚目があった。|海爷爷寻珠时失踪了。我在珊瑚礁找到了第一页日记。|진주를 찾다 사라진 우미 할아버지의 일기 첫 장을 산호초에서 찾았어.",
"Rong biển quấn quanh chiếc la bàn của ông. Kim vẫn chỉ về phía con tàu.|His compass is tangled in kelp. It points to a ship.|昆布に絡んだじいちゃんの羅針盤が船を指してる。|海带缠住了爷爷的罗盘。指针指向一艘船。|다시마에 걸린 할아버지의 나침반이 배를 가리켜.",
"Trên cột buồm gãy có một mũi tên chỉ xuống hang.|An arrow on the broken mast points down to a cave.|折れたマストの矢印は洞窟を指してる。|断桅上的箭头指向下方的洞穴。|부러진 돛대의 화살표가 동굴을 가리켜.",
"Mình nghe tiếng gõ trong hang. Ba tiếng ngắn, hai tiếng dài.|Knocking in the cave. Three short, two long.|洞窟から音がする。短く三回、長く二回。|洞里传来敲击声。三短两长。|동굴에서 소리가 나. 짧게 세 번, 길게 두 번.",
"Mình men theo vách đá, gõ lại tín hiệu của ông.|I follow the cliff and tap back his signal.|崖沿いに進み、じいちゃんの合図を返すよ。|我沿着岩壁游，敲出爷爷的暗号。|절벽을 따라가며 할아버지의 신호에 답해.",
"Đèn lặn vụt tắt. Đừng buông tay mình nhé!|My dive light went out. Hold on to me!|ライトが消えた。手を離さないで！|潜水灯灭了。别松手！|잠수등이 꺼졌어. 손을 놓지 마!",
"Bầy cá phát sáng xếp thành một con đường.|The glowing fish are forming a path.|光る魚が道を作ってる。|发光的鱼排成一条路。|빛나는 물고기들이 길을 만들어.",
"Qua rãnh sâu rồi. Mình ghép lại các trang nhật ký bị xé.|Across the trench at last. I piece the torn pages together.|海溝を越えた。破れた日記をつなごう。|越过海沟了。我把日记拼了起来。|해구를 건넜어. 찢어진 일기를 맞춰 보자.",
"Cánh cửa đá rung lên theo nhịp gõ của mình.|The stone door trembles with each knock.|たたくたびに岩の扉が震える。|石门随着我的敲击颤动。|두드릴 때마다 돌문이 흔들려.",
"Viên ngọc đang sáng lên! Ông ơi, cháu là Shiro đây!|The pearl is glowing! Grandpa, it’s me, Shiro!|真珠が光ってる！じいちゃん、シロだよ！|珍珠亮了！爷爷，我是小白！|진주가 빛나! 할아버지, 저 시로예요!"
],
kaiwa:[
"Quán nhà mình sắp mở cửa. Mưa làm nhòe công thức của bố. Đi hỏi hàng xóm với mình nhé!|Our stall opens soon. Rain blurred Dad’s recipe. Let’s ask the neighbors!|もうすぐ開店。雨で父さんのレシピがにじんだ。近所に聞こう！|小店快开门了。雨水弄花了爸爸的食谱。去问邻居吧！|곧 가게를 열어. 비에 아빠의 요리법이 번졌어. 이웃에게 물어보자!",
"Bác bán cá nói nhanh quá. Mình thử nhắc lại lời bác nhé.|The fishmonger speaks fast. Let me repeat that.|魚屋さんは早口だね。まねしてみるよ。|鱼店老板说得好快。我来重复一遍。|생선 가게 아저씨 말이 빨라. 따라 해 볼게.",
"Mình vừa nghe được bí quyết nấu nước dùng. Ghi lại mau!|I caught the stock recipe. Quick, write it down!|だしの秘密が分かった。メモして！|听到高汤的秘诀了。快记下！|육수 비법을 들었어. 빨리 적어 줘!",
"Chị hàng xóm nháy mắt. Chắc chị ấy đang đùa về lượng muối!|She winked. That much salt must be a joke!|ウインクしたよ。塩の量は冗談だね！|她眨眼了。盐的用量是开玩笑的吧！|윙크했어. 소금 양은 농담이겠지!",
"Qua cầu Osaka là chợ. Để mình hỏi mua bột.|The market is across the bridge. I’ll ask for flour.|橋の向こうが市場だ。小麦粉を買おう。|过桥就是市场。我去买面粉。|다리 건너가 시장이야. 밀가루를 사 올게.",
"Người bán đưa nhầm túi rồi. Mình cần nói sao cho lịch sự?|Wrong bag! How can I say that politely?|袋が違うよ。どう言えば丁寧かな？|拿错袋子了。怎么说才礼貌？|봉투가 바뀌었어. 어떻게 정중히 말할까?",
"Mẻ đầu đã chín. Cậu nếm thử giúp mình nhé!|The first batch is ready. Will you taste it?|最初のたこ焼きができた。味見して！|第一锅好了。帮我尝尝吧！|첫 판이 다 익었어. 맛봐 줄래?",
"Khách đến rồi. Mình cúi chào, bạn cùng mình mời khách nhé!|Customers! I’ll bow. Help me welcome them!|お客さんだ。一緒に挨拶しよう！|客人来了。一起打招呼吧！|손님이야. 같이 인사하자!",
"Bố cười rồi. Hóa ra cả phố đã giúp mình nấu lại món nhà!|Dad smiles. The whole street helped bring our recipe back!|父さんが笑った。町のみんなでうちの味を取り戻したよ！|爸爸笑了。整条街帮我找回了家的味道！|아빠가 웃으셔. 온 동네가 우리 집 맛을 되찾아 줬어!"
]};
const opening={
  n4:"Tuyết rơi dày quá. Bạn đi cùng mình thắp đèn cho lễ hội nhé!|It’s snowing hard. Come light the festival lanterns with me!|すごい雪だね。一緒にお祭りの灯りをともそう！|雪下得真大。和我一起去点亮庆典的灯笼吧！|눈이 많이 오네. 나랑 같이 축제의 등불을 켜러 가자!",
  n5:"Hôm nay mình hẹn bà đi ngắm hoa ở Kyoto. Ơ, gió nổi lên rồi!|I’m meeting Grandma for the blossoms in Kyoto. Oh, the wind’s picking up!|今日はおばあちゃんと京都でお花見だよ。あれ、風が強くなってきた！|今天我约了奶奶去京都赏花。咦，起风了！|오늘은 할머니랑 교토에서 꽃구경하기로 했어. 어, 바람이 세지네!",
  kaiwa:"Hôm nay mình trông quán thay bố. Tập nói tiếng Nhật với mình trước khi khách đến nhé!|I’m running Dad’s shop today. Let’s practice Japanese before the customers arrive!|今日はお父さんの代わりに店番だよ。お客さんが来る前に一緒に日本語を練習しよう！|今天我替爸爸看店。客人来之前，陪我练练日语吧！|오늘은 아빠 대신 가게를 봐. 손님이 오기 전에 같이 일본어를 연습하자!"
};
const copy={
  tour:"Đi cùng Shiro|Explore with Shiro|シロと探検|跟着 Shiro 探索|시로와 탐험",
  map:"Đến chặng học|Go to lessons|学習へ|前往关卡|학습하러 가기",
  close:"Đóng|Close|閉じる|关闭|닫기",prev:"Điểm trước|Previous stop|前の場所|上一站|이전 장소",
  next:"Điểm tiếp theo|Next stop|次の場所|下一站|다음 장소",
  ask:"Hỏi Shiro|Ask Shiro|シロに聞く|问问 Shiro|시로에게 물어보기",
  dance:"Shiro nhảy múa|Make Shiro dance|シロと踊る|让 Shiro 跳舞|시로와 춤추기"
};
const tale=(id,k)=>line(tales[id][k]);
function create(map,host,id,chapters,translate,art,progress){
  const canvas=document.createElement("canvas");
  canvas.className="jl-world";canvas.setAttribute("aria-hidden","true");host.append(canvas);
  let renderer,disposed=false,route=0,stop=0,asleep=false;
  const count=chapters.length;
  const dlg=document.createElement("dialog");
  dlg.className="jl-voyage";dlg.setAttribute("aria-label",line(copy.tour));
  dlg.setAttribute("data-khong-vuot-tab","");
  dlg.innerHTML='<div class="jv-view"></div><div class="jv-top"><b></b><button class="jv-close">×</button></div>'+
   '<button class="jv-pet"></button><section><div class="jv-row"><strong>Shiro</strong><small></small><button class="jv-ask"></button></div>'+
   '<p dir="auto"></p><div class="jv-controls"><button class="jv-prev">‹</button><button class="jv-map"></button><button class="jv-next">›</button></div></section>';
  const q=key=>dlg.querySelector(key);
  const view=q(".jv-view"),pet=q(".jv-pet");
  for(const key of ["close","prev","next","map","ask"]){
    const btn=q(".jv-"+key);btn.type="button";btn.setAttribute("aria-label",line(copy[key]));
    if(key==="map"||key==="ask")btn.textContent=line(copy[key]);
  }
  pet.type="button";pet.setAttribute("aria-label",line(copy.dance));
  const fallback=document.createElement("div");fallback.className="jv-art";view.append(fallback);
  function target(){
    renderer?.go(dlg.open?stop:route,dlg.open);
  }
  function arrive(k){
    stop=Math.max(0,Math.min(count-1,k));dlg.dataset.stop=String(stop);
    q(".jv-top b").textContent=translate(chapters[stop].ten);
    q("section small").textContent=(stop+1)+" / "+count+"  ·  "+progress[stop];
    q("p").textContent=tale(id,stop);
    q(".jv-next").disabled=stop===count-1;q(".jv-prev").disabled=!stop;
    fallback.innerHTML=art(stop);
    renderer?.turn(0);target();
  }
  function close(){
    if(!dlg.open)return;
    dlg.close();host.append(canvas);dlg.remove();renderer?.turn(0);target();
  }
  function open(k){
    if(dlg.open||disposed)return;
    map.appendChild(dlg);view.append(canvas);dlg.showModal();arrive(k);
  }
  q(".jv-prev").onclick=()=>arrive(stop-1);
  q(".jv-next").onclick=()=>arrive(stop+1);
  q(".jv-close").onclick=close;
  q(".jv-map").onclick=()=>{
    close();
    map.querySelectorAll(".jl-chuong")[stop]?.querySelector(".jl-ten-chuong")?.scrollIntoView({block:"center"});
  };
  q(".jv-ask").onclick=()=>g.ShiroChat?.contextual("journey-"+id+"-"+stop,tale(id,stop),id,"ja");
  pet.onclick=()=>{renderer?.dance();g.JlptTheme.dance(fallback);};
  dlg.oncancel=e=>{e.preventDefault();close();};
  dlg.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();arrive(stop+(e.key==="ArrowRight"?1:-1));
    }
  };
  let down;
  view.onpointerdown=e=>{down=e.clientX;view.setPointerCapture(e.pointerId);};
  view.onpointermove=e=>{if(down!=null)renderer?.turn((e.clientX-down)/60);};
  view.onpointercancel=view.onpointerup=()=>{down=null;renderer?.turn(0);};
  function lost(e){canvas.classList.remove("ready");map.classList.remove("jl-live");renderer?.pause(true);}
  canvas.addEventListener("webglcontextlost",lost);
  g.ShiroWorld.create(canvas,id,count-1).then(world=>{
    if(!world)return;
    if(disposed){world.destroy();return;}
    renderer=world;map.classList.add("jl-live");target();renderer.pause(asleep);
  });
  return {
    open,close,
    move(u){route=Math.max(0,Math.min(count-1,u-.12));if(!dlg.open)target();},
    pause(v){asleep=v;canvas.hidden=v;renderer?.pause(v);},
    destroy(){
      disposed=true;close();canvas.removeEventListener("webglcontextlost",lost);
      renderer?.destroy();canvas.remove();
    }
  };
}
g.ShiroVoyage={create,tale,intro:id=>line(opening[id]||tales[id][0]),label:()=>line(copy.tour)};
})(window);
