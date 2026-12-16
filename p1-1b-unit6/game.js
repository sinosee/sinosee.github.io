/* game.js — 線條跳跳樂（小一 1上B 單元六 線和長度）
   四種玩法：jump 跳跳收集 / sort 拖拉分類 / find 找找線條 / len 對齊比長短
   沒有龍虎榜，不收集班別或學號。
*/
(function(){
"use strict";
const $ = function(id){ return document.getElementById(id); };
const ART = window.ART;

const MODE_NAME = {jump:"跳跳收集", sort:"拖拉分類", find:"找找線條", len:"對齊比長短"};
const state = {role:"student", sound:true, mode:null, idx:0, total:0, score:0, firstTry:true, locked:false, stars:{}};

/* ---------- sound ---------- */
let actx = null;
function tone(freq, dur, type, delay){
  if(!state.sound) return;
  try{
    actx = actx || new (window.AudioContext||window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type||"sine"; o.frequency.value = freq;
    const t = actx.currentTime + (delay||0);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t+0.02); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t+dur+0.02);
  }catch(e){}
}
const sndOK = function(){ tone(660,.12); tone(880,.16,"sine",.1); };
const sndBad = function(){ tone(220,.2,"triangle"); };
const sndJump = function(){ tone(520,.08,"square"); };

/* ---------- screens ---------- */
function show(id){ ["scrHome","scrPlay","scrEnd"].forEach(function(s){ $(s).classList.toggle("on", s===id); }); window.scrollTo(0,0); }
function fb(text, kind){ const f=$("fb"); f.textContent = text||""; f.className = "fb" + (kind? " "+kind:""); }
function actions(list){
  const a = $("actions"); a.innerHTML = "";
  list.forEach(function(b){ if(!b) return; const el=document.createElement("button"); el.className="btn "+(b.cls||""); el.textContent=b.text; el.id=b.id||""; el.onclick=b.on; if(b.disabled) el.disabled=true; a.appendChild(el); });
}
function setProgress(){ $("progPill").textContent = "第 " + Math.min(state.idx+1, state.total) + " / " + state.total + " 題"; $("starPill").textContent = "⭐ " + state.score; }
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

function startMode(mode){
  state.mode = mode; state.idx = 0; state.score = 0; state.locked = false;
  $("modePill").textContent = MODE_NAME[mode];
  $("teacherPill").classList.toggle("hidden", state.role!=="teacher");
  show("scrPlay");
  MODES[mode].start();
}
function goHome(){ stopJump(); show("scrHome"); }

function finishMode(){
  stopJump();
  const ratio = state.score / state.total;
  const stars = ratio>=0.9?3 : ratio>=0.65?2 : ratio>=0.35?1 : 0;
  state.stars[state.mode] = Math.max(state.stars[state.mode]||0, stars);
  $("endTitle").textContent = MODE_NAME[state.mode] + " 完成了！";
  $("endStars").textContent = "⭐".repeat(stars) + "☆".repeat(3-stars);
  $("endText").textContent = (state.mode==="sort"||state.mode==="find")
    ? "一次就完成 " + state.score + " / " + state.total + " 題"
    : "第一次就答對 " + state.score + " / " + state.total + " 題";
  const s = $("endSummary"); s.innerHTML = "";
  Object.keys(MODE_NAME).forEach(function(m){ const d=document.createElement("div"); d.textContent = MODE_NAME[m] + "：" + (state.stars[m]!=null ? "⭐".repeat(state.stars[m]) + "☆".repeat(3-state.stars[m]) : "未玩"); s.appendChild(d); });
  show("scrEnd"); sndOK();
}
function nextOrEnd(nextFn){
  state.idx++;
  if(state.idx >= state.total){ finishMode(); } else { state.locked=false; state.firstTry=true; nextFn(); }
}
function teacherRevealBtn(fn){ return state.role==="teacher" ? {text:"💡 顯示答案", id:"btnReveal", on:fn} : null; }

/* =========================================================
   MODE 2: 拖拉分類 (drag and drop, plus tap-to-place fallback)
   ========================================================= */
const sort = {rounds:[], cards:[], selected:null, mistakes:0};
function buildSortRounds(){
  const r = [];
  // 第 1 題：單條線（直線和曲線）
  r.push({kind:"lines", items: shuffle([
    {id:"l1", cls:"line", svg: lineSVG("s1")}, {id:"l2", cls:"line", svg: lineSVG("s2")},
    {id:"c1", cls:"curve", svg: lineSVG("c1")}, {id:"c2", cls:"curve", svg: lineSVG("c2")},
    {id:"l3", cls:"line", svg: lineSVG("s3")}, {id:"c3", cls:"curve", svg: lineSVG("c3")}
  ]), bins:["line","curve"], prompt:"把每條線拖進正確的籃子：<span class='hl' style='background:#eef5ff;color:#2f6fd6'>直線</span>或<span class='hl' style='background:#fff5ea;color:#d4741a'>曲線</span>"});
  // 第 2–3 題：數字卡（課本影片中的寫法）
  const ds = shuffle(["0","1","2","3","4","5","6","7","8","9"]);
  [ds.slice(0,5), ds.slice(5,10)].forEach(function(group){
    r.push({kind:"digits", items: group.map(function(d){ return {id:"d"+d, cls:ART.DIGIT_CLASS[d], svg:ART.digitSVG(d)}; }), bins:["line","curve","mix"],
      prompt:"看看數字卡，把它們拖進正確的籃子"});
  });
  // 第 4–5 題：圖形
  [["triangle","circle","icecream","square","wave","balloon"],["zigzag","snail","lollipop","triangle","circle","icecream"]].forEach(function(group, gi){
    let g = shuffle(group);
    r.push({kind:"shapes", items: g.map(function(k,i){ const s=ART.shapeCard(k); return {id:"s"+gi+"_"+i, cls:s.cls, svg:s.svg, name:s.name}; }), bins:["line","curve","mix"],
      prompt:"看看圖形，把它們拖進正確的籃子"});
  });
  return r;
}
function lineSVG(k){
  const P = {
    s1:'<path d="M14 70 H106" />', s2:'<path d="M60 16 V124" />', s3:'<path d="M20 118 L100 22" />',
    c1:'<path d="M14 92 Q60 8 106 92" />', c2:'<path d="M14 70 Q32 30 50 70 T86 70 T106 70" />', c3:'<path d="M28 110 C-4 60 50 10 86 40 C112 62 80 100 60 80" />'
  };
  const col = k[0]==="s" ? "#2f6fd6" : "#f28c28";
  return '<svg viewBox="0 0 120 140"><rect x="4" y="4" width="112" height="132" rx="14" fill="#fffdf6" stroke="#b9c3da" stroke-width="3"/><g fill="none" stroke="'+col+'" stroke-width="10" stroke-linecap="round">'+P[k]+'</g></svg>';
}
function startSort(){ sort.rounds = buildSortRounds(); state.total = sort.rounds.length; renderSort(); }
function renderSort(){
  setProgress(); fb(""); state.locked=false; state.firstTry=true; sort.selected=null; sort.mistakes=0;
  const R = sort.rounds[state.idx];
  $("prompt").innerHTML = R.prompt;
  const binName = {line: R.kind==="lines"?"直線":ART.CLASS_NAME.line, curve: R.kind==="lines"?"曲線":ART.CLASS_NAME.curve, mix: ART.CLASS_NAME.mix};
  const binCls = {line:"b-line", curve:"b-curve", mix:"b-mix"};
  $("stage").innerHTML = '<div class="sortArea"><div class="tray" id="tray"></div><div class="bins" id="bins" style="grid-template-columns:repeat('+R.bins.length+',1fr)">' +
    R.bins.map(function(b){ return '<div class="bin '+binCls[b]+'" data-bin="'+b+'"><h3>'+binName[b]+'</h3><div class="drop"></div></div>'; }).join("") +
    '</div></div><p style="text-align:center;color:#5d6a8c;font-size:19px;margin:6px 0 0">可以拖拉，也可以先點選卡片，再點選籃子。</p>';
  const tray = $("tray");
  R.items.forEach(function(it){
    const c = document.createElement("div"); c.className="card"; c.dataset.id=it.id; c.dataset.cls=it.cls; c.innerHTML=it.svg; c.setAttribute("role","button"); c.setAttribute("aria-label","卡片");
    tray.appendChild(c); enableDrag(c);
  });
  sort.remaining = R.items.length;
  actions([teacherRevealBtn(revealSort)]);
}
function enableDrag(card){
  let sx=0, sy=0, moved=false, ghost=null, pid=null;
  card.addEventListener("pointerdown", function(e){
    if(card.classList.contains("placed") || state.locked) return;
    pid = e.pointerId; sx=e.clientX; sy=e.clientY; moved=false;
    try{ card.setPointerCapture(pid); }catch(err){}
    e.preventDefault();
  });
  card.addEventListener("pointermove", function(e){
    if(pid===null || e.pointerId!==pid) return;
    if(!moved && Math.hypot(e.clientX-sx, e.clientY-sy) > 8){
      moved = true;
      ghost = card.cloneNode(true); ghost.classList.add("ghost"); ghost.style.width=card.offsetWidth+"px"; ghost.style.height=card.offsetHeight+"px";
      document.body.appendChild(ghost);
    }
    if(moved && ghost){
      ghost.style.left=e.clientX+"px"; ghost.style.top=e.clientY+"px";
      document.querySelectorAll(".bin").forEach(function(b){ b.classList.remove("hot"); });
      const b = binAt(e.clientX, e.clientY); if(b) b.classList.add("hot");
    }
  });
  function end(e){
    if(pid===null || e.pointerId!==pid) return;
    pid = null;
    document.querySelectorAll(".bin").forEach(function(b){ b.classList.remove("hot"); });
    if(ghost){ ghost.remove(); ghost=null; }
    if(moved){ const b = binAt(e.clientX, e.clientY); if(b) placeCard(card, b); }
    else { selectCard(card); }
  }
  card.addEventListener("pointerup", end);
  card.addEventListener("pointercancel", function(e){ if(ghost){ ghost.remove(); ghost=null; } pid=null; });
}
function binAt(x,y){
  const els = document.querySelectorAll(".bin");
  for(const b of els){ const r=b.getBoundingClientRect(); if(x>=r.left && x<=r.right && y>=r.top && y<=r.bottom) return b; }
  return null;
}
function selectCard(card){
  if(card.classList.contains("placed")) return;
  const was = card.classList.contains("sel");
  document.querySelectorAll(".card").forEach(function(c){ c.classList.remove("sel"); });
  sort.selected = was ? null : card;
  if(sort.selected) card.classList.add("sel");
}
document.addEventListener("click", function(e){
  if(state.mode!=="sort" || !$("scrPlay").classList.contains("on")) return;
  const bin = e.target.closest && e.target.closest(".bin");
  if(bin && sort.selected){ const c = sort.selected; sort.selected=null; c.classList.remove("sel"); placeCard(c, bin); }
});
function placeCard(card, bin){
  if(card.classList.contains("placed") || state.locked) return;
  const ok = card.dataset.cls === bin.dataset.bin;
  if(ok){
    card.classList.add("placed","right","inbin"); card.classList.remove("sel");
    bin.querySelector(".drop").appendChild(card);
    sort.remaining--; sndOK();
    fb("放對了！", "ok");
    if(sort.remaining===0){
      state.locked = true;
      if(sort.mistakes===0) state.score++;
      setProgress();
      fb(sort.mistakes===0 ? "全部放對了！真棒！" : "全部分好了！下一題再試一次不看提示。", "ok");
      actions([{text: state.idx+1>=state.total ? "看看成績 ▶" : "下一題 ▶", cls:"primary", id:"btnNext", on:function(){ nextOrEnd(renderSort); }}]);
    }
  }else{
    sort.mistakes++; state.firstTry=false; sndBad();
    card.classList.remove("wrong"); void card.offsetWidth; card.classList.add("wrong");
    setTimeout(function(){ card.classList.remove("wrong"); }, 500);
    const R = sort.rounds[state.idx];
    const nm = R.kind==="lines" ? (card.dataset.cls==="line"?"直線":"曲線") : ART.CLASS_NAME[card.dataset.cls];
    fb("再看看：這張卡" + nm + "。", "bad");
  }
}
function revealSort(){
  document.querySelectorAll("#tray .card").forEach(function(card){
    const bin = document.querySelector('.bin[data-bin="'+card.dataset.cls+'"]');
    if(bin){ card.classList.add("placed","inbin"); bin.querySelector(".drop").appendChild(card); sort.remaining--; }
  });
  state.locked = true; sort.mistakes = 99;
  fb("答案已顯示。", "ok");
  actions([{text: state.idx+1>=state.total ? "看看成績 ▶" : "下一題 ▶", cls:"primary", id:"btnNext", on:function(){ nextOrEnd(renderSort); }}]);
}

/* =========================================================
   MODE 3: 找找線條 (tap lines in a picture)
   ========================================================= */
const find = {rounds:[], found:0, need:0, wrongs:0};
function seg(id, type, d, color){
  return '<g class="hit" data-id="'+id+'" data-type="'+type+'"><path d="'+d+'" stroke="transparent" stroke-width="34" fill="none" stroke-linecap="round"/><path class="vis" d="'+d+'" stroke="'+(color||"#3b4a78")+'" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>';
}
function picSVG(name){
  let inner = "";
  if(name==="house"){
    // 與課本影片相似的房子：全部由直線組成
    inner += '<rect x="0" y="0" width="800" height="520" fill="#f4fbff"/>';
    inner += seg("roofL","line","M150 210 L400 70","#2f5fb8") + seg("roofR","line","M400 70 L650 210","#2f5fb8") + seg("roofB","line","M150 210 H650","#2f5fb8");
    inner += seg("wallL","line","M190 210 V470","#2f5fb8") + seg("wallR","line","M610 210 V470","#2f5fb8") + seg("wallB","line","M190 470 H610","#2f5fb8");
    inner += seg("w1a","line","M240 250 H330","#2f5fb8") + seg("w1b","line","M330 250 V330","#2f5fb8") + seg("w1c","line","M330 330 H240","#2f5fb8") + seg("w1d","line","M240 330 V250","#2f5fb8");
    inner += seg("w2a","line","M470 250 H560","#2f5fb8") + seg("w2b","line","M560 250 V330","#2f5fb8") + seg("w2c","line","M560 330 H470","#2f5fb8") + seg("w2d","line","M470 330 V250","#2f5fb8");
    inner += seg("d1","line","M360 470 V360","#2f5fb8") + seg("d2","line","M360 360 H440","#2f5fb8") + seg("d3","line","M440 360 V470","#2f5fb8");
    // 曲線裝飾：太陽、雲、小路、小鳥
    inner += '<circle cx="80" cy="90" r="40" fill="#ffe27a"/>';
    inner += seg("sun","curve","M80 50 A40 40 0 1 1 79.9 50","#f2a51a");
    inner += seg("cloud","curve","M600 80 q10 -40 50 -30 q20 -30 50 -5 q35 -5 35 30 q0 20 -25 20 h-90 q-25 0 -20 -15","#8fb6e6");
    inner += seg("path","curve","M690 488 q30 10 12 26","#b58b5a");
    inner += seg("bird","curve","M250 110 q15 -18 30 0 q15 -18 30 0","#5d6a8c");
  } else if(name==="boat"){
    inner += '<rect x="0" y="0" width="800" height="520" fill="#eaf7ff"/>';
    inner += seg("hullL","line","M200 330 L260 430","#2f5fb8") + seg("hullB","line","M260 430 H540","#2f5fb8") + seg("hullR","line","540 430 L600 330".replace(/^/,"M"),"#2f5fb8") + seg("hullT","line","M200 330 H600","#2f5fb8");
    inner += seg("mast","line","M400 330 V90","#7a5230");
    inner += seg("sailL","line","M414 110 L530 310","#e2556b") + seg("sailB","line","M530 310 H414","#e2556b") + seg("sailH","line","M414 110 V310","#e2556b");
    inner += seg("flag1","line","M400 90 L330 110","#f2a51a") + seg("flag2","line","M330 110 L400 130","#f2a51a");
    inner += seg("wave1","curve","M40 470 q40 -30 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0","#3f8fd6");
    inner += seg("wave2","curve","M60 505 q40 -25 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0","#3f8fd6");
    inner += seg("sun","curve","M700 60 A36 36 0 1 1 699.9 60","#f2a51a");
    inner += '<circle cx="700" cy="60" r="34" fill="#ffe27a" pointer-events="none"/>';
    inner += seg("cloud","curve","M90 90 q10 -36 46 -26 q20 -28 48 -4 q32 -4 32 28 q0 18 -24 18 h-84 q-22 0 -18 -16","#8fb6e6");
    inner += seg("bird","curve","M520 70 q15 -18 30 0 q15 -18 30 0","#5d6a8c");
  } else if(name==="snail"){
    inner += '<rect x="0" y="0" width="800" height="520" fill="#f3fbe9"/>';
    inner += seg("shell","curve","M420 300 m0 0 a20 20 0 1 1 -20 20 a45 45 0 1 1 45 -45 a72 72 0 1 1 -72 72 a98 98 0 1 1 98 -98","#c98a36");
    inner += seg("body","curve","M200 430 q40 -10 80 -70 q20 -40 20 -80","#7fb069");
    inner += seg("bodyB","curve","M200 430 q200 30 420 0","#7fb069");
    inner += seg("ant1","curve","M300 280 q-10 -50 -40 -70","#7fb069") + seg("ant2","curve","M320 282 q10 -55 40 -72","#7fb069");
    inner += '<circle cx="258" cy="206" r="9" fill="#3b4a78" pointer-events="none"/><circle cx="362" cy="206" r="9" fill="#3b4a78" pointer-events="none"/>';
    inner += seg("rainbow1","curve","M520 200 A170 170 0 0 1 780 200","#e2556b");
    inner += seg("rainbow2","curve","M550 200 A140 140 0 0 1 750 200","#f2a51a");
    // 直線：草地、圍欄、梯子
    inner += seg("ground","line","M30 440 H770","#5a8f3a");
    inner += seg("post1","line","M70 440 V350","#a0703c") + seg("post2","line","M140 440 V350","#a0703c") + seg("rail","line","M50 380 H160","#a0703c");
    inner += seg("lad1","line","M680 440 V300","#a0703c") + seg("lad2","line","M730 440 V300","#a0703c") + seg("rung1","line","M680 340 H730","#a0703c") + seg("rung2","line","M680 390 H730","#a0703c");
  }
  return '<svg viewBox="0 0 800 520" role="img" aria-label="'+name+'">'+inner+'</svg>';
}
function buildFindRounds(){
  return [
    {pic:"house", target:"line",  prompt:'圖中的房子和周圍有很多線。點選所有<span class="hl" style="background:#eef5ff;color:#2f6fd6">直線</span>。'},
    {pic:"house", target:"curve", prompt:'再看一次這幅圖。點選所有<span class="hl" style="background:#fff5ea;color:#d4741a">曲線</span>。'},
    {pic:"boat",  target:"curve", prompt:'點選圖中所有<span class="hl" style="background:#fff5ea;color:#d4741a">曲線</span>。'},
    {pic:"snail", target:"line",  prompt:'點選圖中所有<span class="hl" style="background:#eef5ff;color:#2f6fd6">直線</span>。'},
    {pic:"boat",  target:"line",  prompt:'點選圖中所有<span class="hl" style="background:#eef5ff;color:#2f6fd6">直線</span>。'}
  ];
}
function startFind(){ find.rounds = buildFindRounds(); state.total = find.rounds.length; renderFind(); }
function distSeg(q, a, b){
  const vx=b.x-a.x, vy=b.y-a.y, wx=q.x-a.x, wy=q.y-a.y;
  const L2 = vx*vx+vy*vy;
  let t = L2 ? (wx*vx+wy*vy)/L2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(q.x-(a.x+t*vx), q.y-(a.y+t*vy));
}
function nearestHit(svg, e, hits){
  // 把點選位置轉成 SVG 座標，揀最近的一條線（小朋友點得不準也沒關係）
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const m = svg.getScreenCTM(); if(!m) return null;
  const q = pt.matrixTransform(m.inverse());
  const scale = Math.hypot(m.a, m.b) || 1;
  let best=null, bestD=Infinity, bestFound=null, bestFD=Infinity;
  Array.prototype.forEach.call(hits, function(h){
    const path = h.querySelector(".vis");
    const len = path.getTotalLength();
    const n = Math.max(8, Math.ceil(len/6));
    let d = Infinity, prev = null;
    for(let k=0;k<=n;k++){
      const pp = path.getPointAtLength(len*k/n);
      const dd = prev ? distSeg(q, prev, pp) : Math.hypot(pp.x-q.x, pp.y-q.y);
      if(dd<d) d=dd;
      prev = pp;
    }
    if(h.classList.contains("found")){ if(d<bestFD){ bestFD=d; bestFound=h; } }
    else if(d<bestD){ bestD=d; best=h; }
  });
  const tol = Math.max(22, 26/scale);
  // 如果點選位置明顯在一條已找到的線上，就不要改選旁邊未找到的線
  if(bestFound && bestFD<=tol && bestFD + 3 < bestD) return null;
  if(best && bestD<=tol) return best;
  return null;
}
function renderFind(){
  setProgress(); fb(""); state.locked=false; find.wrongs=0;
  const R = find.rounds[state.idx];
  $("prompt").innerHTML = R.prompt;
  const tname = R.target==="line" ? "直線" : "曲線";
  $("stage").innerHTML = '<div class="findWrap"><div class="findPic" id="findPic">'+picSVG(R.pic)+'</div>' +
    '<div class="side"><div class="counter" id="findCount">找到 0 條</div><div class="legend"><span><i style="background:#2fa36b"></i>已找到的'+tname+'</span></div>' +
    '<button class="btn good" id="btnFindDone" style="font-size:26px">找完了 ✓</button></div></div>';
  const hits = document.querySelectorAll("#findPic .hit");
  find.need = Array.prototype.filter.call(hits, function(h){ return h.dataset.type===R.target; }).length;
  find.found = 0;
  const svgEl = document.querySelector("#findPic svg");
  svgEl.addEventListener("click", function(e){
    const h = nearestHit(svgEl, e, hits);
    if(h) h.dispatchEvent(new Event("pick"));
  });
  hits.forEach(function(h){
    h.addEventListener("pick", function(){
      if(state.locked || h.classList.contains("found")) return;
      if(h.dataset.type===R.target){
        h.classList.add("found"); find.found++; sndOK();
        $("findCount").textContent = "找到 " + find.found + " 條";
        fb(find.found===find.need ? "全部找到了！按「找完了」。" : "找到一條" + tname + "！", "ok");
      }else{
        find.wrongs++; sndBad();
        h.classList.add("miss"); setTimeout(function(){ h.classList.remove("miss"); }, 600);
        fb("這是" + (h.dataset.type==="line"?"直線":"曲線") + "，不是" + tname + "。", "bad");
      }
    });
  });
  $("btnFindDone").onclick = checkFind;
  actions([teacherRevealBtn(revealFind)]);
}
function checkFind(){
  if(state.locked) return;
  const R = find.rounds[state.idx];
  const tname = R.target==="line" ? "直線" : "曲線";
  if(find.found===find.need){
    state.locked = true;
    if(find.wrongs===0) state.score++;
    setProgress(); sndOK();
    fb("正確！圖中共有 " + find.need + " 條" + tname + "。", "ok");
    actions([{text: state.idx+1>=state.total ? "看看成績 ▶" : "下一題 ▶", cls:"primary", id:"btnNext", on:function(){ nextOrEnd(renderFind); }}]);
  }else{
    find.wrongs++; sndBad();
    fb("還有 " + (find.need-find.found) + " 條" + tname + "未找到，再找找看。", "bad");
  }
}
function revealFind(){
  const R = find.rounds[state.idx];
  document.querySelectorAll("#findPic .hit").forEach(function(h){ if(h.dataset.type===R.target) h.classList.add("found"); });
  find.found = find.need; find.wrongs = 99;
  $("findCount").textContent = "找到 " + find.found + " 條";
  fb("答案已顯示：共 " + find.need + " 條。", "ok");
}

/* =========================================================
   MODE 4: 對齊比長短
   ========================================================= */
const len = {rounds:[], aligned:false, answered:false};
function buildLenRounds(){
  // lens: 長度（畫面單位），off: 起始位置偏移；ask: 問題
  return [
    {objs:[{len:420,color:"#f6c453",edge:"#c99a2e",kind:"pencil"},{len:280,color:"#7fb7f0",edge:"#3f7fc4",kind:"pencil"}], off:[60,60],
     ask:{type:"which", word:"較長", target:0}, note:"兩條已經一端對齊。"},
    {objs:[{len:300,color:"#f29bb5",edge:"#c96585",kind:"ribbon"},{len:470,color:"#9ad48a",edge:"#5a9a4a",kind:"ribbon"}], off:[60,220],
     ask:{type:"which", word:"較長", target:1}, note:"兩條的起點沒有對齊，先把它們的左端對齊。"},
    {objs:[{len:460,color:"#b9a0ee",edge:"#7d62c4",kind:"crayon"},{len:310,color:"#ffb07a",edge:"#d47b45",kind:"crayon"}], off:[230,70],
     ask:{type:"which", word:"較短", target:1}, note:"兩條的起點沒有對齊，先把它們的左端對齊。"},
    {objs:[{len:380,color:"#7fd1d8",edge:"#3f9aa3",kind:"stick"},{len:380,color:"#f6a6c1",edge:"#c96585",kind:"stick"}], off:[70,210],
     ask:{type:"same"}, note:"兩條的起點沒有對齊，先把它們的左端對齊。"},
    {objs:[{len:300,color:"#f6c453",edge:"#c99a2e",kind:"pencil"},{len:470,color:"#7fb7f0",edge:"#3f7fc4",kind:"pencil"},{len:380,color:"#f29bb5",edge:"#c96585",kind:"pencil"}], off:[150,60,240],
     ask:{type:"which", word:"最長", target:1}, note:"三條的起點沒有對齊，先把它們的左端對齊。"},
    {objs:[{len:440,color:"#9ad48a",edge:"#5a9a4a",kind:"ribbon"},{len:270,color:"#b9a0ee",edge:"#7d62c4",kind:"ribbon"},{len:360,color:"#ffb07a",edge:"#d47b45",kind:"ribbon"}], off:[60,200,120],
     ask:{type:"which", word:"最短", target:1}, note:"三條的起點沒有對齊，先把它們的左端對齊。"}
  ];
}
function objSVG(o){
  if(o.kind==="pencil"){
    return '<svg viewBox="0 0 '+o.len+' 80" preserveAspectRatio="none"><rect x="0" y="18" width="34" height="44" rx="8" fill="#f7a8b8" stroke="'+o.edge+'" stroke-width="4"/><rect x="34" y="18" width="'+(o.len-34-46)+'" height="44" fill="'+o.color+'" stroke="'+o.edge+'" stroke-width="4"/><path d="M'+(o.len-46)+' 18 L'+o.len+' 40 L'+(o.len-46)+' 62 Z" fill="#ffe2b8" stroke="'+o.edge+'" stroke-width="4" stroke-linejoin="round"/><path d="M'+(o.len-14)+' 33 L'+o.len+' 40 L'+(o.len-14)+' 47 Z" fill="#3b4a78"/></svg>';
  }
  if(o.kind==="crayon"){
    return '<svg viewBox="0 0 '+o.len+' 80" preserveAspectRatio="none"><rect x="0" y="16" width="'+(o.len-40)+'" height="48" rx="6" fill="'+o.color+'" stroke="'+o.edge+'" stroke-width="4"/><rect x="20" y="16" width="16" height="48" fill="#ffffff88"/><path d="M'+(o.len-40)+' 16 L'+o.len+' 40 L'+(o.len-40)+' 64 Z" fill="'+o.color+'" stroke="'+o.edge+'" stroke-width="4" stroke-linejoin="round"/></svg>';
  }
  if(o.kind==="ribbon"){
    return '<svg viewBox="0 0 '+o.len+' 80" preserveAspectRatio="none"><path d="M4 40 Q'+(o.len*0.25)+' 10 '+(o.len*0.5)+' 40 T'+(o.len-30)+' 40" fill="none" stroke="'+o.color+'" stroke-width="26" stroke-linecap="round"/><path d="M'+(o.len-30)+' 40 L'+(o.len-2)+' 18 V62 Z" fill="'+o.color+'"/></svg>';
  }
  return '<svg viewBox="0 0 '+o.len+' 80" preserveAspectRatio="none"><rect x="2" y="22" width="'+(o.len-4)+'" height="36" rx="10" fill="'+o.color+'" stroke="'+o.edge+'" stroke-width="4"/><path d="M40 22 V40 M80 22 V34 M120 22 V40" stroke="'+o.edge+'" stroke-width="3"/></svg>';
}
const LEN_BASE = 60; // 對齊線位置
function startLen(){ len.rounds = buildLenRounds(); state.total = len.rounds.length; renderLen(); }
function renderLen(){
  setProgress(); fb(""); state.locked=false; state.firstTry=true; len.answered=false;
  const R = len.rounds[state.idx];
  len.aligned = R.off.every(function(o){ return o===R.off[0]; });
  const names = ["甲","乙","丙"];
  let q;
  if(R.ask.type==="same") q = "甲和乙的長度有甚麼關係？";
  else if(R.objs.length===2) q = "哪一條<b>" + R.ask.word + "</b>？";
  else q = "哪一條<b>" + R.ask.word + "</b>？";
  $("prompt").innerHTML = q;
  let rows = R.objs.map(function(o,i){ return '<div class="lenRow"><div class="lenObj" data-i="'+i+'" style="left:'+R.off[i]+'px;width:'+o.len+'px"><span class="lab">'+names[i]+'</span>'+objSVG(o)+'</div></div>'; }).join("");
  $("stage").innerHTML = '<div class="lenStage" id="lenStage">'+rows+'<div class="startLine" id="startLine"><span>對齊線</span></div></div>' +
    '<p id="lenNote" style="text-align:center;font-size:22px;color:#5d6a8c;margin:6px 0 0">'+R.note+'</p>' +
    '<div class="choices" id="lenChoices"></div>';
  fitLen();
  const ch = $("lenChoices");
  const opts = R.ask.type==="same" ? [{k:"longer",t:"甲較長"},{k:"shorter",t:"甲較短"},{k:"same",t:"一樣長"}]
    : R.objs.map(function(o,i){ return {k:i, t:names[i]}; });
  opts.forEach(function(op){ const b=document.createElement("button"); b.className="choice"; b.textContent=op.t; b.dataset.k=op.k; b.onclick=function(){ answerLen(op.k, b); }; ch.appendChild(b); });
  if(!len.aligned){
    document.querySelectorAll(".lenObj").forEach(enableLenDrag);
    actions([{text:"↔ 對齊左端", id:"btnAlign", on:alignLen}, teacherRevealBtn(revealLen)]);
  }else{
    actions([teacherRevealBtn(revealLen)]);
  }
}
let lenScale = 1;
function fitLen(){
  const st = $("lenStage"); if(!st) return;
  const R = len.rounds[state.idx];
  const maxRight = Math.max.apply(null, R.objs.map(function(o,i){ return R.off[i]+o.len; }));
  const avail = st.clientWidth - 20;
  lenScale = Math.min(1, avail / (maxRight + 10));
  document.querySelectorAll(".lenObj").forEach(function(el,i){
    el.style.transformOrigin = "0 0";
    el.style.transform = "scale(" + lenScale + ")";
  });
}
window.addEventListener("resize", function(){ if(state.mode==="len") fitLen(); });
function enableLenDrag(el){
  let pid=null, sx=0, left0=0;
  el.addEventListener("pointerdown", function(e){ if(len.aligned) return; pid=e.pointerId; sx=e.clientX; left0=parseFloat(el.style.left); try{el.setPointerCapture(pid);}catch(err){} e.preventDefault(); });
  el.addEventListener("pointermove", function(e){
    if(pid===null || e.pointerId!==pid) return;
    let L = left0 + (e.clientX-sx)/lenScale;
    L = Math.max(LEN_BASE-4, Math.min(L, 900));
    el.style.left = L + "px";
    $("startLine").classList.add("show"); $("startLine").style.left = (LEN_BASE*lenScale + 10 - 0) + "px";
  });
  const up = function(e){ if(pid===null) return; pid=null; checkAligned(); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
}
function checkAligned(){
  const els = Array.prototype.slice.call(document.querySelectorAll(".lenObj"));
  const lefts = els.map(function(el){ return parseFloat(el.style.left); });
  if(lefts.every(function(l){ return Math.abs(l-lefts[0]) <= 10; })){
    len.aligned = true; sndOK();
    els.forEach(function(el){ el.style.left = lefts[0] + "px"; });
    $("lenNote").textContent = "左端已經對齊！現在可以比較了。";
    fb("對齊了！", "ok");
    actions([teacherRevealBtn(revealLen)]);
  }
}
function alignLen(){
  const els = document.querySelectorAll(".lenObj");
  els.forEach(function(el){ el.style.transition="left .5s"; el.style.left = LEN_BASE + "px"; });
  setTimeout(function(){ els.forEach(function(el){ el.style.transition=""; }); }, 600);
  len.aligned = true; sndOK();
  $("lenNote").textContent = "左端已經對齊！現在可以比較了。";
  fb("對齊了！", "ok");
  actions([teacherRevealBtn(revealLen)]);
}
function lenCorrectKey(R){
  if(R.ask.type==="same") return "same";
  return R.ask.target;
}
function answerLen(k, btn){
  if(state.locked) return;
  const R = len.rounds[state.idx];
  if(!len.aligned){ fb("先把左端對齊，再比較長短。", "bad"); sndBad(); return; }
  const ok = String(k) === String(lenCorrectKey(R));
  if(ok){
    state.locked = true; btn.classList.add("right"); sndOK();
    if(state.firstTry) state.score++;
    setProgress();
    const names=["甲","乙","丙"];
    fb(R.ask.type==="same" ? "正確！兩端都對齊，長度一樣長。" : "正確！" + names[R.ask.target] + R.ask.word + "。", "ok");
    actions([{text: state.idx+1>=state.total ? "看看成績 ▶" : "下一題 ▶", cls:"primary", id:"btnNext", on:function(){ nextOrEnd(renderLen); }}]);
  }else{
    state.firstTry=false; sndBad();
    btn.classList.add("wrong"); setTimeout(function(){ btn.classList.remove("wrong"); }, 600);
    fb("再看看對齊後的另一端：哪一端伸得較遠？", "bad");
  }
}
function revealLen(){
  const R = len.rounds[state.idx];
  if(!len.aligned) alignLen();
  const k = String(lenCorrectKey(R));
  document.querySelectorAll("#lenChoices .choice").forEach(function(b){ if(b.dataset.k===k) b.classList.add("show"); });
  state.firstTry = false;
  fb("答案已圈出。", "ok");
}

/* =========================================================
   MODE 1: 跳跳收集 (Mario-like)
   ========================================================= */
const jump = {rounds:[], items:[], plats:[], p:null, keys:{l:false,r:false}, running:false, raf:0, collected:0, need:0, wrongs:0, W:960, H:540, last:0, particles:[], msg:"", msgT:0};
function buildJumpRounds(){
  const D = ART.DIGIT_CLASS;
  const dg = function(d){ return {kind:"digit", d:d, ok:null, label:d}; };
  return [
    {type:"collect", target:"line", prompt:'控制青蛙跳起來，收集所有<span class="target">直線</span>。',
     items:[{kind:"line",t:"line"},{kind:"line",t:"curve"},{kind:"line",t:"line"},{kind:"line",t:"curve"},{kind:"line",t:"line"},{kind:"line",t:"curve"},{kind:"line",t:"line"}]},
    {type:"collect", target:"curve", prompt:'收集所有<span class="target">曲線</span>。',
     items:[{kind:"line",t:"curve"},{kind:"line",t:"line"},{kind:"line",t:"curve"},{kind:"line",t:"line"},{kind:"line",t:"curve"},{kind:"line",t:"curve"},{kind:"line",t:"line"}]},
    {type:"collect", target:"line", prompt:'收集<span class="target">只由直線組成</span>的數字卡。',
     items:["1","2","4","6","7","5","3"].map(function(d){ const x=dg(d); x.ok = D[d]==="line"; return x; })},
    {type:"collect", target:"curve", prompt:'收集<span class="target">只由曲線組成</span>的數字卡。',
     items:["3","1","8","2","6","9","0"].map(function(d){ const x=dg(d); x.ok = D[d]==="curve"; return x; })},
    {type:"collect", target:"mix", prompt:'收集<span class="target">由直線和曲線組成</span>的數字卡。',
     items:["2","4","5","8","9","7","6"].map(function(d){ const x=dg(d); x.ok = D[d]==="mix"; return x; })},
    {type:"len", prompt:'跳上平台，站到<span class="target">最長</span>的鉛筆上，然後按「我選好了！」。', lens:[150,250,190], word:"最長"},
    {type:"len", prompt:'跳上平台，站到<span class="target">最短</span>的彩帶上，然後按「我選好了！」。', lens:[240,140,200], word:"最短"}
  ];
}
function startJump(){ jump.rounds = buildJumpRounds(); state.total = jump.rounds.length; renderJump(); }
function renderJump(){
  setProgress(); fb(""); state.locked=false; state.firstTry=true;
  const R = jump.rounds[state.idx];
  $("prompt").innerHTML = R.prompt;
  $("stage").innerHTML = '<div class="jumpWrap"><canvas id="cv" width="960" height="540" aria-label="跳跳收集遊戲畫面"></canvas>' +
    '<div class="touchPad"><div class="grp"><button class="pad" id="padL" aria-label="向左">◀</button><button class="pad" id="padR" aria-label="向右">▶</button></div>' +
    '<div class="grp">' + (R.type==="len" ? '<button class="btn good" id="btnPick" style="font-size:26px">我選好了！</button>' : '<span class="pill" id="jumpCount" style="align-self:center;font-size:24px;font-weight:800;background:#fff;border:3px solid #d9e8fb;border-radius:999px;padding:6px 16px"></span>') +
    '<button class="pad jumpBtn" id="padJ">跳 ▲</button></div></div>' +
    '<p style="text-align:center;color:#5d6a8c;font-size:19px;margin:6px 0 0">鍵盤：← → 移動，空白鍵或 ↑ 跳。</p></div>';
  setupJumpRound(R);
  bindPad("padL","l"); bindPad("padR","r");
  $("padJ").addEventListener("pointerdown", function(e){ e.preventDefault(); doJump(); });
  if(R.type==="len") $("btnPick").onclick = pickLen;
  actions([teacherRevealBtn(revealJump), {text:"重新開始這一題", id:"btnRetry", on:function(){ renderJump(); }}]);
  jump.running = true; jump.last = performance.now();
  cancelAnimationFrame(jump.raf); jump.raf = requestAnimationFrame(loopJump);
}
function bindPad(id, key){
  const el = $(id);
  el.addEventListener("pointerdown", function(e){ e.preventDefault(); jump.keys[key]=true; el.classList.add("down"); try{el.setPointerCapture(e.pointerId);}catch(err){} });
  const up = function(){ jump.keys[key]=false; el.classList.remove("down"); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", up);
}
function stopJump(){ jump.running=false; cancelAnimationFrame(jump.raf); jump.keys.l=jump.keys.r=false; }
function setupJumpRound(R){
  const W=jump.W, H=jump.H;
  jump.p = {x:40, y:H-80-56, w:52, h:56, vx:0, vy:0, onGround:true, face:1, squash:0};
  jump.plats = [{x:0,y:H-80,w:W,h:80,ground:true}];
  jump.items = []; jump.particles=[]; jump.collected=0; jump.wrongs=0; jump.msg=""; jump.msgT=0; jump.stand=null;
  if(R.type==="collect"){
    // 三個平台，高低不同
    const plats = [{x:30,y:360,w:280},{x:340,y:310,w:280},{x:650,y:360,w:280}];
    plats.forEach(function(p){ jump.plats.push({x:p.x,y:p.y,w:p.w,h:18}); });
    const spots = [[48,0],[212,0],[352,1],[516,1],[668,2],[832,2],[440,-1]];
    R.items.forEach(function(it,i){
      const s = spots[i];
      let x, y;
      if(s[1]===-1){ x = s[0]; y = 128; }
      else { x = s[0]; y = plats[s[1]].y - 96 - (it.kind==="digit" ? 76 : 56); }
      const item = Object.assign({}, it, {x:x, y:y, w: it.kind==="digit"?56:72, h: it.kind==="digit"?76:56, got:false, shake:0});
      if(item.ok===null || item.ok===undefined) item.ok = (it.t===R.target);
      jump.items.push(item);
    });
    jump.need = jump.items.filter(function(i){ return i.ok; }).length;
    updateJumpCount();
  }else{
    const xs = [150, 420, 690];
    const order = shuffle([0,1,2]);
    R.lens.forEach(function(L,i){});
    jump.pedestals = order.map(function(oi,i){ return {x:xs[i], len:R.lens[oi], idx:oi}; });
    jump.pedestals.forEach(function(pd){ jump.plats.push({x:pd.x, y:380, w:220, h:18, ped:pd}); });
    const Ls = R.lens;
    const best = R.word==="最長" ? Math.max.apply(null,Ls) : Math.min.apply(null,Ls);
    jump.bestLen = best;
  }
}
function updateJumpCount(){ const el=$("jumpCount"); if(el) el.textContent = "收集了 " + jump.collected + " / " + jump.need; }
function doJump(){ const p=jump.p; if(!jump.running || state.locked) return; if(p && p.onGround){ p.vy = -17.5; p.onGround=false; sndJump(); } }
document.addEventListener("keydown", function(e){
  if(state.mode!=="jump" || !jump.running || !$("scrPlay").classList.contains("on")) return;
  if(e.key==="ArrowLeft"||e.key==="a"){ jump.keys.l=true; e.preventDefault(); }
  if(e.key==="ArrowRight"||e.key==="d"){ jump.keys.r=true; e.preventDefault(); }
  if(e.key===" "||e.key==="ArrowUp"||e.key==="w"){ doJump(); e.preventDefault(); }
  if(e.key==="Enter" && jump.rounds[state.idx] && jump.rounds[state.idx].type==="len"){ pickLen(); }
});
document.addEventListener("keyup", function(e){
  if(e.key==="ArrowLeft"||e.key==="a") jump.keys.l=false;
  if(e.key==="ArrowRight"||e.key==="d") jump.keys.r=false;
});
function loopJump(t){
  if(!jump.running) return;
  const dt = Math.min(2.2, (t - jump.last)/16.67); jump.last = t;
  stepJump(dt);
  drawJump();
  jump.raf = requestAnimationFrame(loopJump);
}
function stepJump(dt){
  const p = jump.p, W=jump.W;
  const acc = 0.9, maxV = 6.2;
  if(jump.keys.l){ p.vx -= acc*dt; p.face=-1; }
  if(jump.keys.r){ p.vx += acc*dt; p.face=1; }
  if(!jump.keys.l && !jump.keys.r){ p.vx *= Math.pow(0.8, dt); if(Math.abs(p.vx)<0.1) p.vx=0; }
  p.vx = Math.max(-maxV, Math.min(maxV, p.vx));
  p.vy += 0.8*dt;
  if(p.vy > 18) p.vy = 18;
  p.x += p.vx*dt;
  const prevBottom = p.y + p.h;
  p.y += p.vy*dt;
  p.x = Math.max(0, Math.min(W-p.w, p.x));
  p.onGround = false;
  jump.plats.forEach(function(pl){
    if(p.x + p.w > pl.x && p.x < pl.x + pl.w){
      if(p.vy >= 0 && prevBottom <= pl.y + 6 && p.y + p.h >= pl.y){
        p.y = pl.y - p.h; p.vy = 0; p.onGround = true;
        if(pl.ped) jump.stand = pl.ped;
      }
    }
  });
  if(!jump.plats.some(function(pl){ return pl.ped && p.onGround && p.x + p.w > pl.x && p.x < pl.x + pl.w && Math.abs(p.y+p.h-pl.y)<2; })) jump.stand = null;
  if(p.squash>0) p.squash -= 0.08*dt;
  // items
  const R = jump.rounds[state.idx];
  if(R.type==="collect" && !state.locked){
    jump.items.forEach(function(it){
      if(it.shake>0) it.shake -= dt;
      if(it.got) return;
      if(p.x < it.x + it.w && p.x + p.w > it.x && p.y < it.y + it.h && p.y + p.h > it.y){
        if(it.ok){
          it.got = true; jump.collected++; sndOK(); updateJumpCount();
          for(let k=0;k<10;k++) jump.particles.push({x:it.x+it.w/2, y:it.y+it.h/2, vx:(Math.random()-.5)*8, vy:-Math.random()*7, life:30});
          fb("收集到了！", "ok");
          if(jump.collected===jump.need){
            state.locked = true;
            if(jump.wrongs===0) state.score++;
            setProgress();
            fb(jump.wrongs===0 ? "全部收集好了！真棒！" : "全部收集好了！", "ok");
            actions([{text: state.idx+1>=state.total ? "看看成績 ▶" : "下一題 ▶", cls:"primary", id:"btnNext", on:function(){ nextOrEnd(renderJump); }}]);
          }
        }else if(it.shake<=0){
          it.shake = 30; jump.wrongs++; sndBad();
          const what = it.kind==="digit" ? "數字 " + it.d + ART.CLASS_NAME[ART.DIGIT_CLASS[it.d]] : (it.t==="line"?"這是直線":"這是曲線");
          fb("再看看：" + what + "，不是要收集的。", "bad");
          p.vy = -8; // 輕輕彈開
        }
      }
    });
  }
  jump.particles.forEach(function(q){ q.x+=q.vx*dt; q.y+=q.vy*dt; q.vy+=0.3*dt; q.life-=dt; });
  jump.particles = jump.particles.filter(function(q){ return q.life>0; });
}
function drawJump(){
  const cv = $("cv"); if(!cv) return;
  const c = cv.getContext("2d"), W=jump.W, H=jump.H;
  const R = jump.rounds[state.idx];
  // sky
  const g = c.createLinearGradient(0,0,0,H); g.addColorStop(0,"#bfe6ff"); g.addColorStop(1,"#eef9ff");
  c.fillStyle = g; c.fillRect(0,0,W,H);
  // sun & clouds (flat)
  c.fillStyle="#ffe27a"; c.beginPath(); c.arc(880,70,40,0,Math.PI*2); c.fill();
  c.fillStyle="#ffffff";
  [[120,80],[520,60]].forEach(function(p){ c.beginPath(); c.arc(p[0],p[1],26,0,Math.PI*2); c.arc(p[0]+30,p[1]-12,32,0,Math.PI*2); c.arc(p[0]+64,p[1],24,0,Math.PI*2); c.fill(); });
  // hills
  c.fillStyle="#c9ecb4"; c.beginPath(); c.arc(200,H-70,160,Math.PI,0); c.fill(); c.beginPath(); c.arc(760,H-70,200,Math.PI,0); c.fill();
  // platforms
  jump.plats.forEach(function(pl){
    if(pl.ground){ c.fillStyle="#8fce6e"; c.fillRect(pl.x,pl.y,pl.w,pl.h); c.fillStyle="#6fb353"; c.fillRect(pl.x,pl.y,pl.w,10); }
    else { c.fillStyle="#f2b35a"; roundRect(c,pl.x,pl.y,pl.w,pl.h,8); c.fill(); c.strokeStyle="#c98a36"; c.lineWidth=3; c.stroke(); }
  });
  if(R.type==="len"){
    jump.pedestals.forEach(function(pd){
      const x0 = pd.x + 110 - pd.len/2, y = 380 - 34;
      drawLenObj(c, x0, y, pd.len, pd.idx, R.word);
      // 左端對齊線
      c.strokeStyle="#e2556b"; c.setLineDash([8,6]); c.lineWidth=3; c.beginPath(); c.moveTo(pd.x+110-125, 380-70); c.lineTo(pd.x+110-125, 380); c.stroke(); c.setLineDash([]);
    });
    // labels 甲乙丙 by position
    const names=["甲","乙","丙"];
    jump.plats.filter(function(pl){return pl.ped;}).forEach(function(pl,i){ c.fillStyle="#2b4c8c"; c.font="bold 30px sans-serif"; c.textAlign="center"; c.fillText(names[i], pl.x+pl.w/2, 420); });
  } else {
    jump.items.forEach(function(it){
      if(it.got) return;
      const bob = Math.sin(performance.now()/300 + it.x)*4;
      const sx = it.shake>0 ? Math.sin(it.shake)*5 : 0;
      c.save(); c.translate(it.x+sx, it.y+bob);
      if(it.kind==="digit"){
        drawDigit(c, it.d, it.w, it.h);
      }else{
        c.fillStyle="#fffdf6"; roundRect(c,0,0,it.w,it.h,12); c.fill(); c.strokeStyle="#b9c3da"; c.lineWidth=3; c.stroke();
        c.lineWidth=8; c.lineCap="round"; c.strokeStyle = it.t==="line" ? "#2f6fd6" : "#f28c28";
        c.beginPath();
        if(it.t==="line"){ if((it.x|0)%2===0){ c.moveTo(12,it.h/2); c.lineTo(it.w-12,it.h/2);} else { c.moveTo(it.w/2,10); c.lineTo(it.w/2,it.h-10);} }
        else { c.moveTo(10,it.h*0.7); c.quadraticCurveTo(it.w/2,-6,it.w-10,it.h*0.7); }
        c.stroke();
      }
      c.restore();
    });
  }
  // particles
  c.fillStyle="#ffd23d"; jump.particles.forEach(function(q){ c.beginPath(); c.arc(q.x,q.y,5,0,Math.PI*2); c.fill(); });
  drawFrog(c, jump.p);
}
function roundRect(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
const digitImgs = {};
function drawDigit(c,d,w,h){
  if(!digitImgs[d]){ const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(ART.digitSVG(d)); digitImgs[d]=img; }
  const img = digitImgs[d];
  if(img.complete && img.naturalWidth) c.drawImage(img,0,0,w,h);
  else { c.fillStyle="#fff"; c.fillRect(0,0,w,h); c.fillStyle="#2f3a5c"; c.font="bold 40px sans-serif"; c.fillText(d, 14, 50); }
}
function drawLenObj(c,x,y,L,idx,word){
  const cols=[["#f6c453","#c99a2e"],["#7fb7f0","#3f7fc4"],["#f29bb5","#c96585"]];
  const col = cols[idx%3];
  c.fillStyle=col[0]; c.strokeStyle=col[1]; c.lineWidth=3;
  roundRect(c,x,y,L,26,12); c.fill(); c.stroke();
}
function drawFrog(c,p){
  if(!p) return;
  c.save(); c.translate(p.x, p.y);
  const sq = p.squash>0 ? 0.9 : 1;
  c.translate(p.w/2, p.h); c.scale(p.face*(p.onGround?1:1.05), sq); c.translate(-p.w/2, -p.h);
  // feet
  c.fillStyle="#5fb86f"; c.beginPath(); c.ellipse(10,p.h-4,12,6,0,0,Math.PI*2); c.ellipse(p.w-10,p.h-4,12,6,0,0,Math.PI*2); c.fill();
  // body
  c.fillStyle="#7fd18b"; c.strokeStyle="#3d9a55"; c.lineWidth=3;
  roundRect(c,2,12,p.w-4,p.h-16,20); c.fill(); c.stroke();
  // eyes
  [[16,12],[p.w-16,12]].forEach(function(e){ c.fillStyle="#7fd18b"; c.beginPath(); c.arc(e[0],e[1],11,0,Math.PI*2); c.fill(); c.stroke(); c.fillStyle="#fff"; c.beginPath(); c.arc(e[0],e[1],7,0,Math.PI*2); c.fill(); c.fillStyle="#2f3a5c"; c.beginPath(); c.arc(e[0]+2,e[1],4,0,Math.PI*2); c.fill(); });
  // belly
  c.fillStyle="#e9fbe4"; c.beginPath(); c.ellipse(p.w/2,p.h-20,15,11,0,0,Math.PI*2); c.fill();
  // smile
  c.strokeStyle="#2f3a5c"; c.lineWidth=2.5; c.beginPath(); c.arc(p.w/2,p.h-34,8,0.15*Math.PI,0.85*Math.PI); c.stroke();
  c.fillStyle="#ffb3c1"; c.beginPath(); c.arc(8,p.h-30,4,0,Math.PI*2); c.arc(p.w-8,p.h-30,4,0,Math.PI*2); c.fill();
  c.restore();
}
function pickLen(){
  if(state.locked) return;
  const R = jump.rounds[state.idx];
  if(!jump.stand){ fb("先跳上一個平台，站在物件上。", "bad"); return; }
  const names=["甲","乙","丙"];
  const pos = jump.plats.filter(function(pl){return pl.ped;}).indexOf(jump.plats.find(function(pl){ return pl.ped===jump.stand; }));
  if(jump.stand.len === jump.bestLen){
    state.locked = true; sndOK();
    if(state.firstTry) state.score++;
    setProgress();
    fb("正確！" + names[pos] + "是" + R.word + "的。", "ok");
    actions([{text: state.idx+1>=state.total ? "看看成績 ▶" : "下一題 ▶", cls:"primary", id:"btnNext", on:function(){ nextOrEnd(renderJump); }}]);
  }else{
    state.firstTry=false; sndBad();
    fb("再看看：比較左端對齊後，哪一條" + R.word + "？", "bad");
  }
}
function revealJump(){
  const R = jump.rounds[state.idx];
  if(R.type==="collect"){
    jump.items.forEach(function(it){ if(it.ok) it.got = true; });
    jump.collected = jump.need; updateJumpCount();
  }
  state.locked = true; jump.wrongs = 99; state.firstTry = false;
  if(R.type==="len"){
    const pls = jump.plats.filter(function(pl){return pl.ped;});
    const i = pls.findIndex(function(pl){ return pl.ped.len===jump.bestLen; });
    fb("答案：第 " + (i+1) + " 個平台（" + ["甲","乙","丙"][i] + "）是" + R.word + "的。", "ok");
  } else fb("答案已收集好。", "ok");
  actions([{text: state.idx+1>=state.total ? "看看成績 ▶" : "下一題 ▶", cls:"primary", id:"btnNext", on:function(){ nextOrEnd(renderJump); }}]);
}

const MODES = {jump:{start:startJump}, sort:{start:startSort}, find:{start:startFind}, len:{start:startLen}};

/* ---------- wiring ---------- */
document.querySelectorAll(".modeCard").forEach(function(b){ b.addEventListener("click", function(){ startMode(b.dataset.mode); }); });
document.querySelectorAll(".role").forEach(function(b){ b.addEventListener("click", function(){ state.role=b.dataset.role; document.querySelectorAll(".role").forEach(function(x){ x.classList.toggle("on", x===b); }); }); });
$("btnHome").addEventListener("click", goHome);
$("btnEndHome").addEventListener("click", goHome);
$("btnAgain").addEventListener("click", function(){ startMode(state.mode); });
$("btnSound").addEventListener("click", function(){ state.sound=!state.sound; $("btnSound").textContent = state.sound ? "🔊 聲效" : "🔇 聲效"; });

window.__game = {
  state: state, start: startMode, jump: jump, sort: sort, find: find, len: len,
  sortRounds: function(){ return sort.rounds; }, findCheck: checkFind, pickLen: pickLen,
  alignLen: alignLen, digitClass: ART.DIGIT_CLASS
};
})();
