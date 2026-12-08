// Pixel-art hero and boss drawing
import {$,S,reduce} from "../core/state.js";

/* ---------- pixel art ---------- */
const LOOK={skin:["#f3cfb0","#e9b48b","#c68a62","#8d5a3b"],hair:["#1f1410","#4a2b1b","#a8692e","#e8cf7a"],outfit:["#ff5e57","#5ad1ff","#6be38b","#ffcf4a"]};
function shade(hex,f){const n=parseInt(hex.slice(1),16);const c=[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.round(v*f)));return "#"+c.map(v=>v.toString(16).padStart(2,"0")).join("")}
function drawHero(cv,lvl,cut,frame,look){
  look=look||(S.profile&&S.profile.look)||{};const c=cv.getContext("2d");c.imageSmoothingEnabled=false;c.clearRect(0,0,30,40);
  const tier=Math.min(3,Math.floor((lvl-1)/5));
  const SK=LOOK.skin[look.skin??1],SH=shade(SK,.78),HR=LOOK.hair[look.hair??1],SO=LOOK.outfit[look.outfit??0],SD=shade(SO,.75),BT="#2d2440",EY="#1a1330";
  c.fillStyle="#33285c";c.fillRect(6,36,18,2);
  const dy=frame%2;const R=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y+dy,w,h)};
  const cx=15,tw=10+2*tier,tl=cx-tw/2,aw=3+(tier>=2?1:0),lw=4+(tier>=2?1:0);
  if(look.style==="long")R(cx-5,1,10,10,HR);
  R(cx-lw-1,26,lw,8,SK);R(cx+1,26,lw,8,SK);R(cx-lw-1,26,1,8,SH);R(cx+lw,26,1,8,SH);
  c.fillStyle=BT;c.fillRect(cx-lw-2,34,lw+1,2);c.fillRect(cx+1,34,lw+1,2);
  R(tl,22,tw,5,SO);R(tl,26,tw,1,SD);R(cx-1,24,1,3,SD);
  R(tl-aw,11,aw,10,SK);R(tl+tw,11,aw,10,SK);R(tl-aw,11,1,10,SH);R(tl+tw+aw-1,11,1,10,SH);
  if(tier>=1){R(tl-aw,13,aw,2,SH);R(tl+tw,13,aw,2,SH);R(tl-aw+1,12,aw-1,1,SK)}
  R(tl-aw,21,aw,2,SK);R(tl+tw,21,aw,2,SK);R(tl-aw,10,aw+1,2,SK);R(tl+tw-1,10,aw+1,2,SK);
  R(tl,10,tw,12,SK);
  if(look.top){R(tl,10,tw,6,SO);R(tl,15,tw,1,SD)}else{R(tl+1,14,cx-tl-2,1,SH);R(cx+1,14,tl+tw-cx-2,1,SH);R(cx-1,11,1,4,SH)}
  if(cut>=0.25)R(cx-1,16,1,6,SH);if(cut>=0.5){R(cx-4,17,3,1,SH);R(cx+1,17,3,1,SH)}if(cut>=0.75){R(cx-4,19,3,1,SH);R(cx+1,19,3,1,SH)}if(cut>=1){R(cx-5,21,10,1,SH)}
  R(cx-2,8,4,2,SK);R(cx-1,8,1,2,SH);R(cx-4,1,8,8,SK);R(cx-4,0,8,2,HR);R(cx-4,1,1,3,HR);R(cx+3,1,1,3,HR);
  R(cx-3,4,1,1,EY);R(cx+2,4,1,1,EY);R(cx-2,7,4,1,SH);R(cx-4,2,8,1,lvl>=10?"#ffcf4a":"#5ad1ff");
}
const BOSS_PAL=[["#ff5e57","#c9433e","#6b5e99"],["#5ad1ff","#2f8fb8","#4b6b55"],["#6be38b","#3c9a58","#7a4b6b"],["#ffcf4a","#c99a1e","#5e5e99"]];
function drawBoss(cv,art){const pal=BOSS_PAL[(art||0)%BOSS_PAL.length];const c=cv.getContext("2d");c.imageSmoothingEnabled=false;c.clearRect(0,0,16,16);const P=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const v=(art||0)%4;
  if(v===3){P(3,5,10,9,pal[0]);P(2,8,12,5,pal[0]);P(4,4,8,2,pal[1]);P(5,8,2,2,"#1a1330");P(9,8,2,2,"#1a1330");P(6,11,4,1,pal[1]);P(3,13,10,1,pal[1]);return}
  P(0,4,3,8,pal[0]);P(13,4,3,8,pal[0]);P(3,6,2,4,pal[1]);P(11,6,2,4,pal[1]);P(5,7,6,2,"#a99ccc");P(5,3,6,4,pal[2]);P(6,4,1,1,"#ffcf4a");P(9,4,1,1,"#ffcf4a");P(6,9,4,5,pal[2]);P(6,14,1,2,"#4b3d80");P(9,14,1,2,"#4b3d80");
  if(v===1){P(5,1,1,2,pal[1]);P(10,1,1,2,pal[1])}if(v===2){P(4,2,8,1,pal[0])}}
let animT=null;
function animate(){clearInterval(animT);const cv=$("hero-cv");if(!cv||!S.game)return;let f=0;drawHero(cv,S.game.lvl,S.game.cut,0);if(reduce)return;
  animT=setInterval(()=>{const c=$("hero-cv");if(!c){clearInterval(animT);return}drawHero(c,S.game.lvl,S.game.cut,++f)},600)}

export {LOOK,animate,drawBoss,drawHero};
