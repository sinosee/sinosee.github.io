/* game.js — 線條跳跳樂（小一 1上B 單元六 線和長度）
   兩種玩法：tool 使用適當的量度工具 / len 對齊比長短
   沒有龍虎榜，不收集班別或學號。
*/
(function(){
"use strict";
const $ = function(id){ return document.getElementById(id); };

const MODE_NAME = {tool:"使用適當的量度工具", len:"對齊比長短"};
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
function goHome(){ show("scrHome"); }

function finishMode(){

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
   MODE: 使用適當的量度工具（自訂單位）
   ========================================================= */
const TOOLS = {
  clip:   {name:"萬字夾", size:"small"},
  eraser: {name:"擦膠",   size:"small"},
  palm:   {name:"手掌",   size:"big"},
  arm:    {name:"手臂",   size:"big"},
  step:   {name:"腳步",   size:"big"}
};
/* 圖畫：物件（畫在 x=0..w，底部 y=base） */
function face(cx, cy, s){
  s = s||1;
  return '<circle cx="'+(cx-7*s)+'" cy="'+cy+'" r="'+(3.2*s)+'" fill="#2f3a5c"/><circle cx="'+(cx+7*s)+'" cy="'+cy+'" r="'+(3.2*s)+'" fill="#2f3a5c"/>' +
    '<circle cx="'+(cx-6*s)+'" cy="'+(cy-1.2*s)+'" r="'+(1.1*s)+'" fill="#fff"/><circle cx="'+(cx+8*s)+'" cy="'+(cy-1.2*s)+'" r="'+(1.1*s)+'" fill="#fff"/>' +
    '<path d="M'+(cx-4*s)+' '+(cy+5*s)+' Q'+cx+' '+(cy+9*s)+' '+(cx+4*s)+' '+(cy+5*s)+'" fill="none" stroke="#2f3a5c" stroke-width="'+(2.2*s)+'" stroke-linecap="round"/>' +
    '<circle cx="'+(cx-13*s)+'" cy="'+(cy+4*s)+'" r="'+(2.8*s)+'" fill="#ff9fb2"/><circle cx="'+(cx+13*s)+'" cy="'+(cy+4*s)+'" r="'+(2.8*s)+'" fill="#ff9fb2"/>';
}
const OBJ_ART = {
  pencil: function(w,b){ const t=b-78, m=b-39;
    return '<rect x="0" y="'+t+'" width="52" height="78" rx="14" fill="#f7a8b8" stroke="#c96585" stroke-width="5"/>' +
      '<rect x="44" y="'+t+'" width="18" height="78" fill="#c9d3e8" stroke="#8d9ab8" stroke-width="4"/>' +
      '<rect x="62" y="'+t+'" width="'+(w-62-70)+'" height="78" fill="#f6c453" stroke="#c99a2e" stroke-width="5"/>' +
      '<path d="M62 '+(t+18)+' H'+(w-70)+'" stroke="#ffe49a" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M'+(w-70)+' '+t+' L'+w+' '+m+' L'+(w-70)+' '+b+' Z" fill="#ffe2b8" stroke="#c99a2e" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M'+(w-22)+' '+(m-9)+' L'+w+' '+m+' L'+(w-22)+' '+(m+9)+' Z" fill="#3b4a78"/>' +
      face((w-8)/2+20, m-2, 1.6); },
  crayon: function(w,b){ const t=b-84, m=b-42;
    return '<rect x="0" y="'+t+'" width="'+(w-80)+'" height="84" rx="12" fill="#f29bb5" stroke="#c96585" stroke-width="5"/>' +
      '<rect x="40" y="'+t+'" width="34" height="84" fill="#fff6e6" stroke="#c96585" stroke-width="3"/>' +
      '<path d="M'+(w-80)+' '+t+' L'+w+' '+m+' L'+(w-80)+' '+b+' Z" fill="#f29bb5" stroke="#c96585" stroke-width="5" stroke-linejoin="round"/>' +
      face((w-80)/2+40, m-2, 1.6); },
  eraser: function(w,b){ const t=b-130;
    return '<rect x="0" y="'+t+'" width="'+w+'" height="130" rx="22" fill="#ffd6e0" stroke="#d2557a" stroke-width="5"/>' +
      '<path d="M'+(w*0.30)+' '+t+' V'+b+'" stroke="#d2557a" stroke-width="4"/>' +
      '<rect x="0" y="'+t+'" width="'+(w*0.30)+'" height="130" rx="22" fill="#9fd3f5" stroke="#4d8fc4" stroke-width="5"/>' +
      face(w*0.65, b-66, 2); },
  book: function(w,b){ const t=b-190;
    return '<rect x="0" y="'+t+'" width="'+w+'" height="190" rx="16" fill="#7fb7f0" stroke="#3f7fc4" stroke-width="5"/>' +
      '<rect x="26" y="'+(t+12)+'" width="'+(w-38)+'" height="166" rx="8" fill="#fffdf5" stroke="#c9d3e8" stroke-width="3"/>' +
      '<path d="M'+(w*0.42)+' '+(t+12)+' V'+(t+70)+' L'+(w*0.5)+' '+(t+56)+' L'+(w*0.58)+' '+(t+70)+' V'+(t+12)+' Z" fill="#ffb43d" stroke="#d98d1f" stroke-width="3"/>' +
      face(w*0.5, b-80, 2) +
      '<path d="M14 '+(b-16)+' H'+(w-14)+'" stroke="#ff5f7a" stroke-width="8" stroke-linecap="round" stroke-dasharray="18 12"/>'; },
  desk: function(w,b){
    return '<rect x="'+(w*0.06)+'" y="'+(b-120)+'" width="26" height="120" rx="6" fill="#c98a36" stroke="#9c6520" stroke-width="4"/>' +
      '<rect x="'+(w*0.94-26)+'" y="'+(b-120)+'" width="26" height="120" rx="6" fill="#c98a36" stroke="#9c6520" stroke-width="4"/>' +
      '<rect x="'+(w*0.12)+'" y="'+(b-104)+'" width="'+(w*0.76)+'" height="70" rx="8" fill="#f2c98a" stroke="#c98a36" stroke-width="4"/>' +
      '<circle cx="'+(w*0.5)+'" cy="'+(b-70)+'" r="6" fill="#9c6520"/>' +
      '<rect x="0" y="'+(b-160)+'" width="'+w+'" height="42" rx="14" fill="#f6b86a" stroke="#c98a36" stroke-width="5"/>' +
      '<rect x="'+(w*0.62)+'" y="'+(b-196)+'" width="'+(w*0.16)+'" height="26" rx="5" fill="#7fb7f0" stroke="#3f7fc4" stroke-width="4"/>' +
      '<rect x="'+(w*0.80)+'" y="'+(b-190)+'" width="'+(w*0.12)+'" height="20" rx="5" fill="#f29bb5" stroke="#c96585" stroke-width="4"/>'; },
  board: function(w,b){
    return '<rect x="0" y="0" width="'+w+'" height="'+(b-22)+'" rx="14" fill="#c98a36" stroke="#9c6520" stroke-width="5"/>' +
      '<rect x="16" y="16" width="'+(w-32)+'" height="'+(b-54)+'" rx="6" fill="#3f8f6b" stroke="#2c6b4f" stroke-width="4"/>' +
      '<path d="M'+(w*0.08)+' '+(b*0.35)+' H'+(w*0.34)+' M'+(w*0.08)+' '+(b*0.55)+' H'+(w*0.26)+'" stroke="#eafbe4" stroke-width="7" stroke-linecap="round"/>' +
      '<circle cx="'+(w*0.72)+'" cy="'+(b*0.42)+'" r="'+(b*0.16)+'" fill="none" stroke="#ffe27a" stroke-width="7"/>' +
      '<rect x="'+(w*0.1)+'" y="'+(b-22)+'" width="'+(w*0.8)+'" height="22" rx="6" fill="#e0a85a" stroke="#9c6520" stroke-width="4"/>' +
      '<rect x="'+(w*0.2)+'" y="'+(b-17)+'" width="40" height="12" rx="4" fill="#ffffff"/><rect x="'+(w*0.32)+'" y="'+(b-17)+'" width="30" height="12" rx="4" fill="#f29bb5"/>'; },
  corridor: function(w,b){
    const t=b-230; let s='';
    s += '<rect x="0" y="'+t+'" width="'+w+'" height="150" fill="#fff1cf" stroke="#e0c28a" stroke-width="4"/>';
    [0.04,0.27,0.50,0.73].forEach(function(f){ const x=w*f;
      s += '<rect x="'+x+'" y="'+(t+22)+'" width="'+(w*0.16)+'" height="128" rx="6" fill="#f2b35a" stroke="#c98a36" stroke-width="4"/>' +
        '<rect x="'+(x+w*0.03)+'" y="'+(t+36)+'" width="'+(w*0.10)+'" height="40" rx="4" fill="#bfe6ff" stroke="#6aa9d8" stroke-width="3"/>' +
        '<circle cx="'+(x+w*0.135)+'" cy="'+(t+92)+'" r="5" fill="#7a4b12"/>'; });
    s += '<path d="M0 '+(t+150)+' H'+w+' L'+w+' '+b+' H0 Z" fill="#f7d9a8" stroke="#d8b27a" stroke-width="4"/>';
    for(let i=1;i<8;i++){ const x=w*i/8; s += '<path d="M'+x+' '+(t+150)+' L'+(x+(i-4)*w*0.012)+' '+b+'" stroke="#e0bd85" stroke-width="3"/>'; }
    s += '<path d="M0 '+(t+196)+' H'+w+'" stroke="#e0bd85" stroke-width="3"/>';
    return s; }
};
/* 圖畫：量度工具（水平，長 w，高 h） */
const TOOL_ART = {
  clip: function(w,h){ const cy=h/2, sw=Math.max(5,h*0.11);
    return '<path d="M'+(w*0.12)+' '+(cy-h*0.22)+' H'+(w*0.80)+' Q'+(w*0.97)+' '+(cy-h*0.22)+' '+(w*0.97)+' '+cy+' Q'+(w*0.97)+' '+(cy+h*0.22)+' '+(w*0.80)+' '+(cy+h*0.22)+' H'+(w*0.16)+
      ' Q'+(w*0.03)+' '+(cy+h*0.22)+' '+(w*0.03)+' '+cy+' Q'+(w*0.03)+' '+(cy-h*0.40)+' '+(w*0.20)+' '+(cy-h*0.40)+' H'+(w*0.78)+
      '" fill="none" stroke="#6f7fa8" stroke-width="'+(sw+4)+'" stroke-linecap="round"/>' +
      '<path d="M'+(w*0.12)+' '+(cy-h*0.22)+' H'+(w*0.80)+' Q'+(w*0.97)+' '+(cy-h*0.22)+' '+(w*0.97)+' '+cy+' Q'+(w*0.97)+' '+(cy+h*0.22)+' '+(w*0.80)+' '+(cy+h*0.22)+' H'+(w*0.16)+
      ' Q'+(w*0.03)+' '+(cy+h*0.22)+' '+(w*0.03)+' '+cy+' Q'+(w*0.03)+' '+(cy-h*0.40)+' '+(w*0.20)+' '+(cy-h*0.40)+' H'+(w*0.78)+
      '" fill="none" stroke="#d6def0" stroke-width="'+sw+'" stroke-linecap="round"/>'; },
  eraser: function(w,h){
    return '<rect x="2" y="'+(h*0.14)+'" width="'+(w-4)+'" height="'+(h*0.72)+'" rx="'+(h*0.16)+'" fill="#ffd6e0" stroke="#d2557a" stroke-width="4"/>' +
      '<path d="M'+(w*0.34)+' '+(h*0.14)+' V'+(h*0.86)+'" stroke="#d2557a" stroke-width="3"/>' +
      '<rect x="2" y="'+(h*0.14)+'" width="'+(w*0.34)+'" height="'+(h*0.72)+'" rx="'+(h*0.16)+'" fill="#9fd3f5" stroke="#4d8fc4" stroke-width="4"/>'; },
  palm: function(w,h){
    // 打開的手掌：四隻手指向上、拇指在左，掌心在下。手指和掌心用同一個輪廓畫，手指之間留空隙
    const ink="#d99a6c", sw=Math.max(2.5, Math.min(w,h)*0.04);
    const X=function(v){ return (w*v).toFixed(2); }, Y=function(v){ return (h*v).toFixed(2); };
    const d = 'M'+X(.36)+' '+Y(.95)+
      ' Q'+X(.30)+' '+Y(.93)+' '+X(.27)+' '+Y(.82)+
      ' L'+X(.13)+' '+Y(.60)+
      ' Q'+X(.09)+' '+Y(.52)+' '+X(.15)+' '+Y(.47)+
      ' Q'+X(.20)+' '+Y(.43)+' '+X(.25)+' '+Y(.51)+
      ' L'+X(.33)+' '+Y(.62)+
      ' L'+X(.31)+' '+Y(.22)+
      ' Q'+X(.305)+' '+Y(.12)+' '+X(.365)+' '+Y(.12)+
      ' Q'+X(.42)+' '+Y(.12)+' '+X(.42)+' '+Y(.22)+
      ' L'+X(.43)+' '+Y(.40)+
      ' L'+X(.435)+' '+Y(.11)+
      ' Q'+X(.44)+' '+Y(.02)+' '+X(.495)+' '+Y(.02)+
      ' Q'+X(.55)+' '+Y(.02)+' '+X(.55)+' '+Y(.11)+
      ' L'+X(.55)+' '+Y(.39)+
      ' L'+X(.565)+' '+Y(.15)+
      ' Q'+X(.57)+' '+Y(.06)+' '+X(.625)+' '+Y(.06)+
      ' Q'+X(.68)+' '+Y(.06)+' '+X(.675)+' '+Y(.15)+
      ' L'+X(.665)+' '+Y(.41)+
      ' L'+X(.69)+' '+Y(.26)+
      ' Q'+X(.70)+' '+Y(.18)+' '+X(.745)+' '+Y(.19)+
      ' Q'+X(.79)+' '+Y(.20)+' '+X(.785)+' '+Y(.28)+
      ' L'+X(.75)+' '+Y(.62)+
      ' Q'+X(.74)+' '+Y(.82)+' '+X(.66)+' '+Y(.95)+
      ' Z';
    return '<path d="'+d+'" fill="#ffd9b8" stroke="'+ink+'" stroke-width="'+sw+'" stroke-linejoin="round"/>' +
      '<path d="M'+X(.37)+' '+Y(.66)+' Q'+X(.45)+' '+Y(.60)+' '+X(.56)+' '+Y(.64)+'" fill="none" stroke="'+ink+'" stroke-width="'+(sw*0.6).toFixed(2)+'" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M'+X(.40)+' '+Y(.78)+' Q'+X(.50)+' '+Y(.73)+' '+X(.62)+' '+Y(.77)+'" fill="none" stroke="'+ink+'" stroke-width="'+(sw*0.6).toFixed(2)+'" stroke-linecap="round" opacity=".55"/>'; },
  arm: function(w,h){
    const ink="#d99a6c", sw=Math.max(3,h*0.05);
    return '<path d="M'+(w*0.02)+' '+(h*0.14)+' Q'+(w*0.13)+' '+(h*0.5)+' '+(w*0.02)+' '+(h*0.86)+' L'+(w*0.30)+' '+(h*0.80)+' Q'+(w*0.36)+' '+(h*0.5)+' '+(w*0.30)+' '+(h*0.20)+' Z" fill="#7fb7f0" stroke="#3f7fc4" stroke-width="'+sw+'" stroke-linejoin="round"/>' +
      '<path d="M'+(w*0.26)+' '+(h*0.30)+' Q'+(w*0.55)+' '+(h*0.27)+' '+(w*0.80)+' '+(h*0.32)+' L'+(w*0.80)+' '+(h*0.68)+' Q'+(w*0.55)+' '+(h*0.73)+' '+(w*0.26)+' '+(h*0.70)+' Z" fill="#ffd9b8" stroke="'+ink+'" stroke-width="'+sw+'" stroke-linejoin="round"/>' +
      '<path d="M'+(w*0.80)+' '+(h*0.30)+' Q'+(w*0.97)+' '+(h*0.26)+' '+(w*0.98)+' '+(h*0.44)+' L'+(w*0.98)+' '+(h*0.60)+' Q'+(w*0.96)+' '+(h*0.74)+' '+(w*0.80)+' '+(h*0.70)+' Z" fill="#ffd9b8" stroke="'+ink+'" stroke-width="'+sw+'" stroke-linejoin="round"/>' +
      '<path d="M'+(w*0.86)+' '+(h*0.31)+' Q'+(w*0.80)+' '+(h*0.14)+' '+(w*0.86)+' '+(h*0.08)+' Q'+(w*0.91)+' '+(h*0.14)+' '+(w*0.90)+' '+(h*0.30)+'" fill="#ffd9b8" stroke="'+ink+'" stroke-width="'+sw+'" stroke-linejoin="round"/>' +
      '<path d="M'+(w*0.90)+' '+(h*0.42)+' H'+(w*0.95)+' M'+(w*0.90)+' '+(h*0.53)+' H'+(w*0.95)+' M'+(w*0.90)+' '+(h*0.63)+' H'+(w*0.94)+'" stroke="'+ink+'" stroke-width="'+(sw*0.7)+'" stroke-linecap="round"/>'; },
  step: function(w,h){
    // 側面波鞋，鞋頭向右：鞋踭在左、鞋頭在右，長度由左至右
    const ink="#b8433f", sw=Math.max(2.5, Math.min(w,h)*0.045);
    return '<path d="M'+(w*0.05)+' '+(h*0.36)+' Q'+(w*0.05)+' '+(h*0.16)+' '+(w*0.17)+' '+(h*0.14)+' Q'+(w*0.30)+' '+(h*0.12)+' '+(w*0.34)+' '+(h*0.30)+
      ' L'+(w*0.40)+' '+(h*0.44)+' Q'+(w*0.58)+' '+(h*0.46)+' '+(w*0.72)+' '+(h*0.54)+' Q'+(w*0.95)+' '+(h*0.58)+' '+(w*0.96)+' '+(h*0.74)+
      ' L'+(w*0.05)+' '+(h*0.74)+' Z" fill="#f26b6b" stroke="'+ink+'" stroke-width="'+sw+'" stroke-linejoin="round"/>' +
      '<path d="M'+(w*0.17)+' '+(h*0.15)+' Q'+(w*0.27)+' '+(h*0.16)+' '+(w*0.31)+' '+(h*0.28)+'" fill="none" stroke="#ffd1d1" stroke-width="'+(sw*1.2)+'" stroke-linecap="round"/>' +
      '<path d="M'+(w*0.04)+' '+(h*0.72)+' H'+(w*0.965)+' Q'+(w*0.975)+' '+(h*0.72)+' '+(w*0.975)+' '+(h*0.80)+' Q'+(w*0.975)+' '+(h*0.90)+' '+(w*0.90)+' '+(h*0.90)+
      ' H'+(w*0.10)+' Q'+(w*0.025)+' '+(h*0.90)+' '+(w*0.025)+' '+(h*0.80)+' Q'+(w*0.025)+' '+(h*0.72)+' '+(w*0.04)+' '+(h*0.72)+' Z" fill="#ffffff" stroke="'+ink+'" stroke-width="'+sw+'" stroke-linejoin="round"/>' +
      '<path d="M'+(w*0.70)+' '+(h*0.55)+' Q'+(w*0.66)+' '+(h*0.66)+' '+(w*0.70)+' '+(h*0.72)+'" fill="none" stroke="'+ink+'" stroke-width="'+(sw*0.8)+'" stroke-linecap="round"/>' +
      '<path d="M'+(w*0.40)+' '+(h*0.40)+' L'+(w*0.52)+' '+(h*0.36)+' M'+(w*0.44)+' '+(h*0.47)+' L'+(w*0.56)+' '+(h*0.43)+' M'+(w*0.48)+' '+(h*0.54)+' L'+(w*0.60)+' '+(h*0.50)+'" stroke="#ffffff" stroke-width="'+(sw*1.1)+'" stroke-linecap="round"/>'; }

};
function toolIconSVG(k){
  return '<svg viewBox="0 0 160 100" aria-hidden="true">' + TOOL_ART[k](160,100) + '</svg>';
}
function buildToolRounds(){
  return [
    {obj:"pencil",   name:"鉛筆",       size:"short", answer:"clip",   cards:["clip","palm","step"],   units:6},
    {obj:"crayon",   name:"蠟筆",       size:"short", answer:"eraser", cards:["eraser","step","arm"],  units:5},
    {obj:"eraser",   name:"擦膠",       size:"short", answer:"clip",   cards:["palm","clip","step"],   units:5},
    {obj:"book",     name:"書本一邊", size:"short", answer:"eraser", cards:["step","eraser","palm"], units:6},
    {obj:"desk",     name:"書桌",       size:"long",  answer:"arm",    cards:["clip","arm","eraser"],  units:4},
    {obj:"board",    name:"黑板",       size:"long",  answer:"step",   cards:["eraser","clip","step"], units:4},
    {obj:"corridor", name:"走廊",       size:"long",  answer:"step",   cards:["clip","palm","step"],   units:7}
  ];
}
const tool = {rounds:[], order:[], answered:false};
function startTool(){ tool.rounds = buildToolRounds(); state.total = tool.rounds.length; renderTool(); }
function renderTool(){
  setProgress(); fb(""); state.locked=false; state.firstTry=true; tool.answered=false;
  const R = tool.rounds[state.idx];
  $("prompt").innerHTML = '量度<span class="target">' + R.name + '</span>的長度，哪一個工具較適當？';
  const W = 760, H = R.obj==="corridor" ? 250 : (R.size==="short" ? 230 : 250);
  const pic = '<div class="toolPic"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+R.name+'">' +
    '<ellipse cx="'+(W/2)+'" cy="'+(H-8)+'" rx="'+(W*0.46)+'" ry="8" fill="#e9eef7"/>' +
    '<g transform="translate(30,0)">' + OBJ_ART[R.obj](W-60, H-16) + '</g></svg></div>';
  const cards = '<div class="toolCards" id="toolCards">' + R.cards.map(function(k){
      return '<button class="toolCard" data-k="'+k+'"><span class="pic">'+toolIconSVG(k)+'</span><span class="nm">'+TOOLS[k].name+'</span></button>'; }).join("") + '</div>';
  $("stage").innerHTML = '<div class="toolWrap" id="toolWrap">' + pic + cards + '</div>';
  document.querySelectorAll("#toolCards .toolCard").forEach(function(b){ b.onclick = function(){ answerTool(b.dataset.k, b); }; });
  actions([teacherRevealBtn(revealTool)]);
}
function wrongReason(R, k){
  const t = TOOLS[k].name;
  if(R.size==="short") return t + "太長，不適合量度" + R.name + "。";
  if(k==="palm") return "手掌不夠長，要量很多次，不方便量度" + R.name + "。";
  return t + "太短，要量很多次，不適合量度" + R.name + "。";
}
function demoSVG(R){
  const W = 900, short = R.size==="short";
  const objH = R.obj==="corridor" ? 230 : (short ? 200 : 230);
  const base = objH - 6;
  const x0 = 40, L = W - 80;
  const uh = short ? 54 : 84;
  const uy = base + 14;
  const H = uy + uh + 10;
  let s = '<svg class="demoSvg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+TOOLS[R.answer].name+'沿着'+R.name+'排列">';
  s += '<g transform="translate('+x0+',0)">' + OBJ_ART[R.obj](L, base) + '</g>';
  const u = L / R.units;
  for(let i=0;i<R.units;i++){
    s += '<g transform="translate('+(x0 + i*u + 2)+','+uy+')">' + TOOL_ART[R.answer](u-4, uh) + '</g>';
  }
  // 兩端的對齊虛線
  s += '<path d="M'+x0+' '+(base-2)+' V'+(uy+uh)+' M'+(x0+L)+' '+(base-2)+' V'+(uy+uh)+'" stroke="#e2556b" stroke-width="3" stroke-dasharray="8 6"/>';
  s += '</svg>';
  return s;
}
function showToolDemo(R, lead){
  const wrap = $("toolWrap");
  wrap.innerHTML = '<div class="toolDemo">' + demoSVG(R) + '</div>';
  wrap.classList.add("done");
  fb(lead + TOOLS[R.answer].name + "的長短和" + R.name + "比較配合，一個接一個排列，大約 " + R.units + " 個" + TOOLS[R.answer].name + "。", "ok");
  actions([{text: state.idx+1>=state.total ? "看看成績 ▶" : "下一題 ▶", cls:"primary", id:"btnNext", on:function(){ nextOrEnd(renderTool); }}]);
}
function answerTool(k, btn){
  if(state.locked) return;
  const R = tool.rounds[state.idx];
  if(k === R.answer){
    state.locked = true; sndOK();
    if(state.firstTry) state.score++;
    setProgress();
    showToolDemo(R, "正確！");
  }else{
    state.firstTry=false; sndBad();
    btn.classList.add("wrong"); setTimeout(function(){ btn.classList.remove("wrong"); }, 600);
    fb(wrongReason(R, k) + "再選一次。", "bad");
  }
}
function revealTool(){
  if(state.locked) return;
  const R = tool.rounds[state.idx];
  state.locked = true; state.firstTry = false;
  document.querySelectorAll("#toolCards .toolCard").forEach(function(b){ if(b.dataset.k===R.answer) b.classList.add("show"); });
  sndOK();
  showToolDemo(R, "答案：" + TOOLS[R.answer].name + "。");
}

const MODES = {tool:{start:startTool}, len:{start:startLen}};

/* ---------- wiring ---------- */
document.querySelectorAll(".modeCard").forEach(function(b){ b.addEventListener("click", function(){ startMode(b.dataset.mode); }); });
document.querySelectorAll(".role").forEach(function(b){ b.addEventListener("click", function(){ state.role=b.dataset.role; document.querySelectorAll(".role").forEach(function(x){ x.classList.toggle("on", x===b); }); }); });
$("btnHome").addEventListener("click", goHome);
$("btnEndHome").addEventListener("click", goHome);
$("btnAgain").addEventListener("click", function(){ startMode(state.mode); });
$("btnSound").addEventListener("click", function(){ state.sound=!state.sound; $("btnSound").textContent = state.sound ? "🔊 聲效" : "🔇 聲效"; });

window.__game = {
  state: state, start: startMode, tool: tool, len: len,
  alignLen: alignLen
};
})();
