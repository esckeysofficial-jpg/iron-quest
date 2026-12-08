// Pixel-art hero and boss drawing
import {$,S,reduce} from "../core/state.js";
import {gymBackdrop,heroSprite} from "./hero-art.js";
import {worn} from "./wallet.js";

/* ---------- pixel art ---------- */
const LOOK={skin:["#f3cfb0","#e9b48b","#c68a62","#8d5a3b"],hair:["#1f1410","#4a2b1b","#a8692e","#e8cf7a"],outfit:["#ff5e57","#5ad1ff","#6be38b","#ffcf4a"]};
function shade(hex,f){if(!/^#[0-9a-f]{6}$/i.test(hex||""))return f<1?"rgba(0,0,0,.28)":"rgba(255,255,255,.35)";const n=parseInt(hex.slice(1),16);const c=[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f))));return "#"+c.map(v=>v.toString(16).padStart(2,"0")).join("")}
/* look: sign-up look (skin, hair, outfit, style, top); opts.build: build tier 0-9; opts.gear: worn shop items by slot.
   A 64x96 canvas gets the hero alone; a 160x112 canvas gets the hero standing in the gym. Drawing is async (the art is
   rasterised once per look and cached), so a token makes sure only the latest call paints. */
function drawHero(cv,lvl,cut,frame,look,opts){
  look=look||(S.profile&&S.profile.look)||{};opts=opts||{};
  const t=Math.max(0,Math.min(9,opts.build!=null?opts.build:(S.game&&S.game.build?S.game.build.tier:0)));
  const gear=opts.gear||worn(S.shop);const f=frame||0;const tok=(cv._tok||0)+1;cv._tok=tok;
  const o={skin:LOOK.skin[look.skin??1],hair:LOOK.hair[look.hair??1],outfit:LOOK.outfit[look.outfit??0],style:look.style,top:!!look.top,m:t/9,cut:cut||0,lvl,gear};
  const scene=cv.width>=150;
  Promise.all([heroSprite(o),scene?gymBackdrop():null]).then(([spr,bg])=>{if(cv._tok!==tok)return;const c=cv.getContext("2d");c.imageSmoothingEnabled=false;
    c.clearRect(0,0,cv.width,cv.height);const dy=f%2;let x=0,y=dy;if(scene){c.drawImage(bg,0,0);x=48;y=13+dy}
    const bk=gear.back,aura=bk&&bk.d==="aura",ac=aura?(/^#/.test(bk.c)?bk.c:({fire:"#ffb43d",rainbow:"#ff7ac8"})[bk.c]||"#fff"):null;
    if(aura){const n=parseInt(ac.slice(1),16),rgb=`${n>>16},${(n>>8)&255},${n&255}`;const gr=c.createRadialGradient(x+32,y+50,6,x+32,y+50,52);
      gr.addColorStop(0,`rgba(${rgb},.75)`);gr.addColorStop(.6,`rgba(${rgb},.35)`);gr.addColorStop(1,`rgba(${rgb},0)`);c.fillStyle=gr;c.fillRect(x-20,y-4,104,100)}
    c.drawImage(spr,x,y);
    if(aura){c.fillStyle=ac;
      for(let i=0;i<12;i++){const px=x+((i*23+7)%64),py=y+94-((f*5+i*13)%92);c.globalAlpha=.85;c.fillRect(px,py,1,1+(i%2))}c.globalAlpha=1}
  }).catch(()=>{});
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
