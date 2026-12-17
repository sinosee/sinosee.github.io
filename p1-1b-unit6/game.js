/* game.js — 線條跳跳樂（小一 1上B 單元六 線和長度）
   兩種玩法：jump 跳跳長短 / len 對齊比長短
   沒有龍虎榜，不收集班別或學號。
*/
(function(){
"use strict";
const $ = function(id){ return document.getElementById(id); };

const MODE_NAME = {jump:"跳跳長短", len:"對齊比長短"};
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
  $("endText").textContent = "第一次就答對 " + state.score + " / " + state.total + " 題";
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
// 各物件的筆畫／圓頭會畫出 SVG 方框左面：這裡是伸出方框左面的距離（SVG 單位）
const LEFT_OVERHANG = {pencil:2, crayon:2, ribbon:9, stick:0};
function objScale(el){
  const svg = el.querySelector("svg");
  return svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
}
// 物件可以放的最左位置：可見左端剛好在對齊線上
function minLeftFor(el){
  const kind = len.rounds[state.idx].objs[+el.dataset.i].kind;
  return LEN_BASE + (LEFT_OVERHANG[kind]||0) * objScale(el);
}
// 物件可見左端的位置（以 style.left 單位計）
function visibleLeftOf(el){
  const kind = len.rounds[state.idx].objs[+el.dataset.i].kind;
  return parseFloat(el.style.left) - (LEFT_OVERHANG[kind]||0) * objScale(el);
}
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
  document.querySelectorAll(".lenObj").forEach(function(el){ const m = minLeftFor(el); if(parseFloat(el.style.left) < m) el.style.left = m + "px"; });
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
    L = Math.max(minLeftFor(el), Math.min(L, 900)); // 可見左端最左停在對齊線，不能超過
    el.style.left = L + "px";
    $("startLine").classList.add("show"); $("startLine").style.left = (LEN_BASE + 10) + "px"; // 物件左端不隨縮放移動，對齊線也不乘 lenScale
  });
  const up = function(e){ if(pid===null) return; pid=null; checkAligned(); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
}
function checkAligned(){
  const els = Array.prototype.slice.call(document.querySelectorAll(".lenObj"));
  const lefts = els.map(visibleLeftOf);
  if(lefts.every(function(l){ return Math.abs(l-lefts[0]) <= 10; })){
    len.aligned = true; sndOK();
    els.forEach(function(el){ el.style.left = (lefts[0] + (minLeftFor(el) - LEN_BASE)) + "px"; });
    $("lenNote").textContent = "左端已經對齊！現在可以比較了。";
    fb("對齊了！", "ok");
    actions([teacherRevealBtn(revealLen)]);
  }
}
function alignLen(){
  const els = document.querySelectorAll(".lenObj");
  els.forEach(function(el){ el.style.transition="left .5s"; el.style.left = minLeftFor(el) + "px"; });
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
   MODE 1: 跳跳長短 (Mario-like)
   ========================================================= */
const jump = {rounds:[], items:[], plats:[], p:null, keys:{l:false,r:false}, running:false, raf:0, collected:0, need:0, wrongs:0, W:960, H:540, last:0, particles:[], msg:"", msgT:0};
function buildJumpRounds(){
  return [
    {type:"len", prompt:'跳上平台，站到<span class="target">最長</span>的鉛筆上，然後按「我選好了！」。', lens:[150,250,190], word:"最長"},
    {type:"len", prompt:'跳上平台，站到<span class="target">最短</span>的彩帶上，然後按「我選好了！」。', lens:[240,140,200], word:"最短"}
  ];
}
function startJump(){ jump.rounds = buildJumpRounds(); state.total = jump.rounds.length; renderJump(); }
function renderJump(){
  setProgress(); fb(""); state.locked=false; state.firstTry=true;
  const R = jump.rounds[state.idx];
  $("prompt").innerHTML = R.prompt;
  $("stage").innerHTML = '<div class="jumpWrap"><canvas id="cv" width="960" height="540" aria-label="跳跳長短遊戲畫面"></canvas>' +
    '<div class="touchPad"><div class="grp"><button class="pad" id="padL" aria-label="向左">◀</button><button class="pad" id="padR" aria-label="向右">▶</button></div>' +
    '<div class="grp">' + '<button class="btn good" id="btnPick" style="font-size:26px">我選好了！</button>' +
    '<button class="pad jumpBtn" id="padJ">跳 ▲</button></div></div>' +
    '<p style="text-align:center;color:#5d6a8c;font-size:19px;margin:6px 0 0">鍵盤：← → 移動，空白鍵或 ↑ 跳。</p></div>';
  setupJumpRound(R);
  bindPad("padL","l"); bindPad("padR","r");
  $("padJ").addEventListener("pointerdown", function(e){ e.preventDefault(); doJump(); });
  $("btnPick").onclick = pickLen;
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
  const xs = [150, 420, 690];
  const order = shuffle([0,1,2]);
  R.lens.forEach(function(L,i){});
  jump.pedestals = order.map(function(oi,i){ return {x:xs[i], len:R.lens[oi], idx:oi}; });
  jump.pedestals.forEach(function(pd){ jump.plats.push({x:pd.x, y:380, w:220, h:18, ped:pd}); });
  const Ls = R.lens;
  const best = R.word==="最長" ? Math.max.apply(null,Ls) : Math.min.apply(null,Ls);
    jump.bestLen = best;
}
function doJump(){ const p=jump.p; if(!jump.running || state.locked) return; if(p && p.onGround){ p.vy = -17.5; p.onGround=false; sndJump(); } }
document.addEventListener("keydown", function(e){
  if(state.mode!=="jump" || !jump.running || !$("scrPlay").classList.contains("on")) return;
  if(e.key==="ArrowLeft"||e.key==="a"){ jump.keys.l=true; e.preventDefault(); }
  if(e.key==="ArrowRight"||e.key==="d"){ jump.keys.r=true; e.preventDefault(); }
  if(e.key===" "||e.key==="ArrowUp"||e.key==="w"){ doJump(); e.preventDefault(); }
  if(e.key==="Enter" && jump.rounds[state.idx]){ pickLen(); }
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
  {
    jump.pedestals.forEach(function(pd){
      const x0 = pd.x + 110 - pd.len/2, y = 380 - 34;
      drawLenObj(c, x0, y, pd.len, pd.idx, R.word);
      // 左端對齊線
      c.strokeStyle="#e2556b"; c.setLineDash([8,6]); c.lineWidth=3; c.beginPath(); c.moveTo(pd.x+110-125, 380-70); c.lineTo(pd.x+110-125, 380); c.stroke(); c.setLineDash([]);
    });
    // labels 甲乙丙 by position
    const names=["甲","乙","丙"];
    jump.plats.filter(function(pl){return pl.ped;}).forEach(function(pl,i){ c.fillStyle="#2b4c8c"; c.font="bold 30px sans-serif"; c.textAlign="center"; c.fillText(names[i], pl.x+pl.w/2, 420); });
  }
  // particles
  c.fillStyle="#ffd23d"; jump.particles.forEach(function(q){ c.beginPath(); c.arc(q.x,q.y,5,0,Math.PI*2); c.fill(); });
  drawFrog(c, jump.p);
}
function roundRect(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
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
  state.locked = true; jump.wrongs = 99; state.firstTry = false;
  {
    const pls = jump.plats.filter(function(pl){return pl.ped;});
    const i = pls.findIndex(function(pl){ return pl.ped.len===jump.bestLen; });
    fb("答案：第 " + (i+1) + " 個平台（" + ["甲","乙","丙"][i] + "）是" + R.word + "的。", "ok");
  }
  actions([{text: state.idx+1>=state.total ? "看看成績 ▶" : "下一題 ▶", cls:"primary", id:"btnNext", on:function(){ nextOrEnd(renderJump); }}]);
}

const MODES = {jump:{start:startJump}, len:{start:startLen}};

/* ---------- wiring ---------- */
document.querySelectorAll(".modeCard").forEach(function(b){ b.addEventListener("click", function(){ startMode(b.dataset.mode); }); });
document.querySelectorAll(".role").forEach(function(b){ b.addEventListener("click", function(){ state.role=b.dataset.role; document.querySelectorAll(".role").forEach(function(x){ x.classList.toggle("on", x===b); }); }); });
$("btnHome").addEventListener("click", goHome);
$("btnEndHome").addEventListener("click", goHome);
$("btnAgain").addEventListener("click", function(){ startMode(state.mode); });
$("btnSound").addEventListener("click", function(){ state.sound=!state.sound; $("btnSound").textContent = state.sound ? "🔊 聲效" : "🔇 聲效"; });

window.__game = {
  state: state, start: startMode, jump: jump, len: len,
  pickLen: pickLen, alignLen: alignLen
};
})();
