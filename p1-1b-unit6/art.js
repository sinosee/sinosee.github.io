/* art.js — 線條跳跳樂 圖形資料
   數字的線條分類（按常見寫法）：
   只由直線組成：1、4、7
   只由曲線組成：0、3、6、8
   由直線和曲線組成：2、5、9
*/
(function(){
const INK = "#2f3a5c";
const DIGITS = {
  "0": [["c","M50 12 C18 12 18 128 50 128 C82 128 82 12 50 12 Z"]],
  "1": [["s","M32 36 L52 14 V128"],["s","M32 128 H72"]],
  "2": [["c","M24 42 C24 8 78 8 78 42 C78 64 52 80 24 126"],["s","M22 126 H80"]],
  "3": [["c","M24 32 C34 8 78 10 76 38 C74 60 52 66 40 66 C56 66 82 70 80 98 C78 130 32 108"]],
  "4": [["s","M64 128 V14 L20 92 H84"]],
  "5": [["s","M74 14 H30 V62"],["c","M30 62 C52 50 80 62 80 94 C80 128 38 136 24 110"]],
  "6": [["c","M72 16 C38 22 24 62 24 92 C24 126 76 132 76 94 C76 64 30 62 25 90"]],
  "7": [["s","M20 16 H80 L42 128"]],
  "8": [["c","M50 12 C22 12 22 64 50 66 C78 68 78 128 50 128 C22 128 22 68 50 66 C78 64 78 12 50 12 Z"]],
  "9": [["c","M74 62 C74 92 26 94 26 60 C26 12 76 12 76 52 C76 86 64 116 32 128"]]
};
// fix digit 3 tail (kept simple above) — redrawn cleanly:
DIGITS["3"] = [["c","M24 32 C34 8 78 10 76 38 C74 60 52 66 40 66 C56 66 82 70 80 98 C78 130 32 134 22 108"]];
const DIGIT_CLASS = {"1":"line","4":"line","7":"line","0":"curve","3":"curve","6":"curve","8":"curve","2":"mix","5":"mix","9":"mix"};
const CLASS_NAME = {line:"只由直線組成", curve:"只由曲線組成", mix:"由直線和曲線組成"};
const CLASS_COLOR = {line:"#2f6fd6", curve:"#f28c28", mix:"#8a63d2"};
const CARD_BG = ["#ffd6d6","#cfe3ff","#d4f3d0","#ffe7b3","#e6d9fb","#fff2a8","#c9efe6","#ffd9ec","#e3ecff","#f7e1c6"];

function digitSVG(d, opt){
  opt = opt || {};
  const strokes = DIGITS[d].map(function(s){ return '<path d="'+s[1]+'" fill="none" stroke="'+(opt.ink||INK)+'" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" data-stroke="'+s[0]+'"/>'; }).join("");
  const bg = opt.nobg ? "" : '<rect x="4" y="4" width="92" height="132" rx="14" fill="'+CARD_BG[+d]+'" stroke="#b9c3da" stroke-width="3"/>';
  return '<svg viewBox="0 0 100 140" aria-label="數字 '+d+'">'+bg+strokes+'</svg>';
}

function shapeCard(kind){
  const S = function(d,col){ return '<path d="'+d+'" fill="none" stroke="'+(col||INK)+'" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'; };
  const wrap = function(inner){ return '<svg viewBox="0 0 120 140" aria-label="'+kind+'">'+inner+'</svg>'; };
  switch(kind){
    case "triangle": return {cls:"line", name:"三角形", svg:wrap(S("M60 18 L104 112 H16 Z","#2f6fd6"))};
    case "square": return {cls:"line", name:"正方形", svg:wrap(S("M22 30 H98 V106 H22 Z","#2f6fd6"))};
    case "zigzag": return {cls:"line", name:"閃電", svg:wrap(S("M70 10 L34 74 H60 L46 130 L92 58 H64 Z","#e0a800"))};
    case "circle": return {cls:"curve", name:"圓形", svg:wrap('<circle cx="60" cy="70" r="44" fill="none" stroke="#f28c28" stroke-width="8"/>')};
    case "wave": return {cls:"curve", name:"波浪線", svg:wrap(S("M12 70 Q30 30 48 70 T84 70 T120 70","#f28c28"))};
    case "snail": return {cls:"curve", name:"螺旋", svg:wrap(S("M60 72 a8 8 0 1 1 -8 8 a18 18 0 1 1 18 -18 a30 30 0 1 1 -30 30","#f28c28"))};
    case "icecream": return {cls:"mix", name:"雪糕筒", svg:wrap(S("M30 62 L60 130 L90 62 Z","#c98a36") + '<path d="M28 62 A32 32 0 0 1 92 62 Z" fill="#ffd1e0" stroke="#e27a9c" stroke-width="7" stroke-linejoin="round"/>')};
    case "balloon": return {cls:"mix", name:"氣球", svg:wrap('<ellipse cx="60" cy="50" rx="34" ry="40" fill="#ffd1e0" stroke="#e27a9c" stroke-width="7"/>' + S("M60 92 V130","#8a63d2"))};
    case "lollipop": return {cls:"mix", name:"棒棒糖", svg:wrap('<circle cx="60" cy="48" r="34" fill="#d9f5d0" stroke="#3d9a55" stroke-width="7"/>' + S("M60 82 V132","#8a63d2"))};
  }
}

window.ART = {DIGITS:DIGITS, DIGIT_CLASS:DIGIT_CLASS, CLASS_NAME:CLASS_NAME, CLASS_COLOR:CLASS_COLOR, digitSVG:digitSVG, shapeCard:shapeCard, INK:INK};
})();
