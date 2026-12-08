// Pixel-art hero and boss drawing
import {$,S,reduce} from "../core/state.js";
import {C} from "./catalog.js";
import {worn} from "./wallet.js";

/* ---------- pixel art ---------- */
const LOOK={skin:["#f3cfb0","#e9b48b","#c68a62","#8d5a3b"],hair:["#1f1410","#4a2b1b","#a8692e","#e8cf7a"],outfit:["#ff5e57","#5ad1ff","#6be38b","#ffcf4a"]};
function shade(hex,f){if(!/^#[0-9a-f]{6}$/i.test(hex||""))return f<1?"rgba(0,0,0,.28)":"rgba(255,255,255,.35)";const n=parseInt(hex.slice(1),16);const c=[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f))));return "#"+c.map(v=>v.toString(16).padStart(2,"0")).join("")}
/* patterned colours are painted pixel by pixel */
const PAT={
  camo:(x,y)=>["#5b6b3a","#3f4a2a","#7c8a4e","#2e3320"][(Math.floor(x/2)*7+Math.floor(y/2)*5+Math.floor(x/3)*3)%4],
  rainbow:(x,y)=>["#ff5e57","#ff9b3d","#ffcf4a","#6be38b","#5ad1ff","#a66bff"][((y%6)+6)%6],
  fire:(x,y,f)=>["#ffe66b","#ffb43d","#ff7a2e","#e8432e"][(((y+x*2+f)%4)+4)%4],
};
/* body size per build tier (0-9): torso, arm and leg widths; widths stay even so the hero stays centred */
const TW=[8,10,10,12,12,14,14,16,18,20],AW=[2,2,3,3,3,4,4,4,5,5],LW=[3,3,4,4,4,5,5,5,6,6];
/* look: sign-up look (skin, hair, outfit, style, top); opts.build: build tier 0-9; opts.gear: worn shop items by slot */
function drawHero(cv,lvl,cut,frame,look,opts){
  look=look||(S.profile&&S.profile.look)||{};opts=opts||{};
  const t=Math.max(0,Math.min(9,opts.build!=null?opts.build:(S.game&&S.game.build?S.game.build.tier:0)));
  const G=opts.gear||worn(S.shop);const c=cv.getContext("2d");c.imageSmoothingEnabled=false;c.clearRect(0,0,cv.width,cv.height);
  const f=frame||0,dy=f%2,oy=2;
  const SK=(G.skin&&G.skin.c)||LOOK.skin[look.skin??1],SH=shade(SK,.78),HR=(G.dye&&G.dye.c)||LOOK.hair[look.hair??1],SO=LOOK.outfit[look.outfit??0],SD=shade(SO,.75),BT="#2d2440",EY="#1a1330";
  const R=(x,y,w,h,col)=>{if(w<=0||h<=0)return;const p=PAT[col];if(!p){c.fillStyle=col;c.fillRect(x,y+dy+oy,w,h);return}
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){c.fillStyle=p(x+i,y+j,f);c.fillRect(x+i,y+j+dy+oy,1,1)}};
  const cx=15,tw=TW[t],tl=cx-tw/2,tr=tl+tw,aw=AW[t],lw=LW[t],nip=(t>=4?1:0)+(t>=7?1:0),wl=tl+nip,ww=tw-2*nip;
  const LA=tl-aw,RA=tr,LL=cx-lw-1,RL=cx+1;
  /* rows 18-21 are the waist: narrower than the chest once the hero has lats */
  const body=(col,y0)=>{for(let y=y0;y<=21;y++)y>=18?R(wl,y,ww,1,col):R(tl,y,tw,1,col)};
  const arms=(col,y0,y1)=>{R(LA,y0,aw,y1-y0+1,col);R(RA,y0,aw,y1-y0+1,col);if(t>=4&&y0<=15&&y1>=13){R(LA-1,13,1,3,col);R(RA+aw,13,1,3,col)}};
  const muscleLines=col=>{R(tl+1,14,cx-tl-2,1,col);R(cx+1,14,tr-cx-2,1,col);R(cx-1,11,1,4,col);if(t>=6){R(tl+1,15,cx-tl-2,1,col);R(cx+1,15,tr-cx-2,1,col)}
    if(t>=4){R(tl,12,1,6,col);R(tr-1,12,1,6,col)}};
  const gear=(slot)=>G[slot]||null;const st=s=>{const g=gear(s);return g?g.d:null};const col=(s,d)=>{const g=gear(s);return (g&&g.c)||d};

  /* ground shadow (doesn't bob) */
  c.fillStyle="#33285c";c.fillRect(cx-9-Math.floor(t/2),36+oy,18+2*Math.floor(t/2),2);
  /* back: aura, cape, wings */
  const bk=gear("back");
  if(bk&&bk.d==="aura"){const ac=bk.c;c.globalAlpha=.13;R(LA-2,-1,(RA+aw+2)-(LA-2),36,ac);c.globalAlpha=1;
    for(let i=0;i<9;i++){const x=(i*11+3)%30,y=34-((f*3+i*7)%34);c.fillStyle=PAT[ac]?PAT[ac](x,y,f):ac;c.fillRect(x,y+oy,1,1+(i%2))}}
  if(bk&&bk.d==="cape"){R(tl-1,10,tw+2,23,bk.c);R(tl-1,10,1,23,shade(bk.c,.75));R(tr,10,1,23,shade(bk.c,.75))}
  if(bk&&bk.d==="wings"){const wc=bk.c,ws=shade(wc,.8);for(const s of [-1,1]){const x0=s<0?LA-1:RA+aw+1;
    for(let i=0;i<6;i++){const w=6-i;R(s<0?x0-w-i:x0+i,1+i*3,w+i,2,i%2?ws:wc)}}}
  /* long hair sits behind the head */
  const hs=st("hair")||(look.style==="long"?"long":"short");
  if(hs==="long")R(cx-5,1,10,10,HR);if(hs==="flow"){R(cx-6,0,12,12,HR);R(cx-7,3,1,8,HR);R(cx+6,3,1,8,HR)}
  if(hs==="afro"){R(cx-6,-1,12,7,HR);R(cx-7,1,1,4,HR);R(cx+6,1,1,4,HR);R(cx-5,-2,10,1,HR)}
  if(hs==="mullet"){R(cx-5,3,1,7,HR);R(cx+4,3,1,7,HR);R(cx-4,8,8,2,HR)}
  if(hs==="braids"){for(let y=2;y<12;y++){const b=y%2?HR:shade(HR,.7);R(cx-5,y,1,1,b);R(cx+4,y,1,1,b)}}
  if(hs==="ponytail")R(cx+4,2,2,6,HR);
  /* legs */
  R(LL,26,lw,8,SK);R(RL,26,lw,8,SK);R(LL,26,1,8,SH);R(RL+lw-1,26,1,8,SH);
  if(t>=6){R(LL-1,27,1,4,SK);R(RL+lw,27,1,4,SK)}if(t>=5){R(cx-3,30,1,2,SH);R(cx+2,30,1,2,SH)}
  /* shoes */
  const sh=gear("shoes"),shs=sh?sh.d:null,shc=(sh&&sh.c)||BT;
  const foot=(y,h,cl)=>{R(LL-1,y,lw+1,h,cl);R(RL,y,lw+1,h,cl)};
  if(shs==="bare"){foot(34,2,SK);R(LL-1,35,lw+1,1,SH);R(RL,35,lw+1,1,SH)}
  else if(shs==="hitop"){foot(32,4,shc);foot(35,1,"#eeeeee");R(LL,33,lw-1,1,"#eeeeee");R(RL+1,33,lw-1,1,"#eeeeee")}
  else if(shs==="boots"){foot(31,5,shc);foot(31,1,shade(shc,.7))}
  else if(shs==="lifters"){foot(34,2,shc);foot(35,1,"#b4884a");R(LL-1,34,lw+1,1,"#eeeeee")}
  else if(shs==="sneaker"){foot(34,2,shc);foot(35,1,shc===C.white?"#9b98aa":"#eeeeee")}
  else foot(34,2,BT);
  /* bottoms */
  const bt=gear("bottom"),bs=bt?bt.d:"shorts",bc=(bt&&bt.c)||SO,bd=shade(bc,.75);
  if(bs==="trunks"){R(wl,22,ww,4,SK);R(wl,22,ww,2,bc);R(cx-2,24,4,1,bc)}
  else if(bs==="singlet"){R(wl,22,ww,3,bc);R(cx-1,23,1,2,bd);R(tl+2,10,1,12,bc);R(tr-3,10,1,12,bc)}
  else{R(wl,22,ww,5,bc);R(wl,26,ww,1,bd);R(cx-1,24,1,3,bd);
    if(bs==="pants"||bs==="joggers"){R(LL,26,lw,8,bc);R(RL,26,lw,8,bc);R(LL+lw-1,26,1,8,bd);R(RL,26,1,8,bd);if(bs==="joggers"){R(LL,32,lw,2,bd);R(RL,32,lw,2,bd)}}
    if(bs==="board"){R(LL,26,lw,3,bc);R(RL,26,lw,3,bc);R(wl,24,ww,1,shade(bc,1.3))}}
  /* arms, shoulders, traps, neck, torso */
  arms(SK,11,22);R(LA,11,1,10,SH);R(RA+aw-1,11,1,10,SH);
  if(t>=1){R(LA,13,aw,2,SH);R(RA,13,aw,2,SH);R(LA+1,12,aw-1,1,SK);R(RA,12,aw-1,1,SK)}
  R(LA,10,aw+1,2,SK);R(RA-1,10,aw+1,2,SK);if(t>=6){R(LA-1,11,1,2,SK);R(RA+aw,11,1,2,SK)}
  if(t>=7){R(LA+1,17,1,3,shade(SK,.86));R(RA+aw-2,17,1,3,shade(SK,.86))}
  const nw=4+(t>=5?2:0)+(t>=8?2:0);R(cx-nw/2,8,nw,2,SK);R(cx-1,8,1,2,SH);
  if(t>=5){R(cx-6,9,3,1,SK);R(cx+3,9,3,1,SK)}if(t>=8){R(cx-7,10,2,1,SK);R(cx+5,10,2,1,SK)}
  body(SK,10);
  /* tattoos sit on the skin, under clothes */
  const tt=gear("tattoo");if(tt){const k=tt.c||"#2b2838";
    if(tt.d==="armband")R(LA,13,aw,1,k);
    if(tt.d==="sleeve")for(let y=11;y<=19;y++)R(LA+(y%2),y,Math.max(1,aw-1),1,(y%3)?k:shade(SK,.7));
    if(tt.d==="tribal"){R(tl+1,11,3,1,k);R(tl+1,12,1,2,k);R(tr-4,11,3,1,k);R(tr-2,12,1,2,k)}
    if(tt.d==="dragon"){R(RA,11,aw,1,k);R(RA+1,12,aw-1,2,k);R(tr-2,10,2,2,k)}
    if(tt.d==="runes"){c.globalAlpha=.6+.4*(f%2);R(LA+1,12,1,1,k);R(LA+1,15,1,2,k);R(RA+aw-2,12,1,1,k);R(RA+aw-2,15,1,2,k);R(cx-1,16,2,1,k);c.globalAlpha=1}
    if(tt.d==="veins"){const v="#5a7fb0";R(LA+1,14,1,6,v);R(RA+aw-2,14,1,6,v);R(LA,17,1,1,v);R(RA+aw-1,17,1,1,v)}}
  /* tops */
  const tp=gear("top"),ts=tp?tp.d:(look.top?"crop":null),tc=(tp&&tp.c)||SO,td=shade(tc,.75);
  if(!ts){muscleLines(SH)}
  else if(ts==="crop"){R(tl,10,tw,6,SO);R(tl,15,tw,1,SD)}
  else if(ts==="tank"){body(tc,14);R(tl+1,10,tw-2,4,tc);R(cx-2,10,4,1,SK);if(t>=4)muscleLines(td)}
  else if(ts==="stringer"){R(tl+2,10,1,6,tc);R(tr-3,10,1,6,tc);body(tc,16);R(tl,16,tw,1,td)}
  else{body(tc,10);const long=ts==="hoodie"||ts==="comp"||ts==="robe";const sl=long?11:ts==="gi"?5:3;
    R(LA,10,aw+1,2,tc);R(RA-1,10,aw+1,2,tc);arms(tc,11,10+sl);if(long){R(LA,20,aw,1,td);R(RA,20,aw,1,td)}
    if(ts==="tee"||ts==="comp"||t>=4)muscleLines(td);
    if(ts==="hoodie"){R(cx-4,8,8,2,td);R(cx-3,18,6,2,td);R(cx-2,11,1,3,"#eeeeee");R(cx+1,11,1,3,"#eeeeee")}
    if(ts==="gi"){R(cx-1,10,2,4,SK);R(cx-2,10,1,3,td);R(cx+1,10,1,3,td);R(wl,20,ww,1,"#1b1724")}
    if(ts==="armor"){const hl=shade(tc,1.25);R(LA-1,9,aw+2,3,tc);R(RA-1,9,aw+2,3,tc);R(LA-1,9,aw+2,1,hl);R(RA-1,9,aw+2,1,hl);R(tl+1,11,tw-2,1,hl);R(cx-1,12,2,7,td);R(wl,19,ww,1,td)}
    if(ts==="robe"){R(wl-1,22,ww+2,9,tc);R(cx-1,12,2,19,shade(tc,.7));R(wl-1,30,ww+2,1,C.gold);R(tl,10,1,12,C.gold);R(tr-1,10,1,12,C.gold)}}
  /* abs show when shirtless or in a crop top */
  if(!ts||ts==="crop"){if(cut>=0.25)R(cx-1,16,1,6,SH);if(cut>=0.5){R(cx-4,17,3,1,SH);R(cx+1,17,3,1,SH)}if(cut>=0.75){R(cx-4,19,3,1,SH);R(cx+1,19,3,1,SH)}if(cut>=1){R(cx-5,21,10,1,SH)}}
  /* lifting gear */
  const gr=gear("gear");if(gr){const k=gr.c;
    if(gr.d==="belt"){R(wl,20,ww,2,k);R(cx-1,20,2,2,"#d9d9d9")}
    if(gr.d==="wraps"){R(LA,19,aw,2,k);R(RA,19,aw,2,k)}
    if(gr.d==="sleeves"){R(LL,29,lw,3,k);R(RL,29,lw,3,k)}
    if(gr.d==="chalk"){R(LA,21,aw,2,"#f4f4f4");R(RA,21,aw,2,"#f4f4f4")}
    if(gr.d==="chain"||gr.d==="medal"){const g2=gr.d==="medal"?"#c0142e":k;R(cx-3,10,1,1,g2);R(cx-2,11,1,1,g2);R(cx-1,12,2,1,g2);R(cx+1,11,1,1,g2);R(cx+2,10,1,1,g2);if(gr.d==="medal"){R(cx-1,13,2,2,k);R(cx-1,13,1,1,"#fff6c0")}}}
  /* head */
  R(cx-4,1,8,8,SK);
  if(hs==="short"||hs==="long"||hs==="ponytail"||hs==="braids"||hs==="mullet"){R(cx-4,0,8,2,HR);R(cx-4,1,1,3,HR);R(cx+3,1,1,3,HR)}
  if(hs==="buzz")R(cx-4,0,8,1,shade(HR,1.1));
  if(hs==="slick"){R(cx-4,0,8,2,HR);R(cx-5,1,1,2,HR);R(cx-2,0,2,1,shade(HR,1.4))}
  if(hs==="spiky"){R(cx-4,0,8,2,HR);R(cx-4,-1,1,1,HR);R(cx-2,-2,1,2,HR);R(cx,-2,1,2,HR);R(cx+2,-1,1,1,HR)}
  if(hs==="mohawk"){R(cx-1,-2,2,3,HR);R(cx-4,1,1,2,shade(SK,.85));R(cx+3,1,1,2,shade(SK,.85))}
  if(hs==="topknot"){R(cx-4,0,8,2,HR);R(cx-1,-2,3,2,HR)}
  if(hs==="afro"||hs==="flow"){R(cx-4,0,8,2,HR);R(cx-4,1,1,4,HR);R(cx+3,1,1,4,HR)}
  if(hs==="bald")R(cx-2,1,2,1,shade(SK,1.15));
  /* face */
  const fc=gear("face"),fs=fc?fc.d:null;
  const eye=fs==="glow"?fc.c:EY;R(cx-3,4,1,1,eye);R(cx+2,4,1,1,eye);if(fs==="glow"){c.globalAlpha=.45;R(cx-3,3,1,1,fc.c);R(cx+2,3,1,1,fc.c);c.globalAlpha=1}
  R(cx-2,7,4,1,SH);
  if(fs==="stubble"){c.globalAlpha=.35;R(cx-3,6,6,3,HR);c.globalAlpha=1}
  if(fs==="mustache"||fs==="goatee")R(cx-2,6,4,1,HR);if(fs==="goatee")R(cx-1,8,2,1,HR);
  if(fs==="beard"||fs==="bigbeard"){R(cx-4,5,1,3,HR);R(cx+3,5,1,3,HR);R(cx-3,6,6,3,HR);R(cx-1,7,2,1,SH)}
  if(fs==="bigbeard"){R(cx-3,9,6,2,HR);R(cx-1,11,2,2,shade(HR,.8))}
  if(fs==="shades"){R(cx-4,3,8,2,"#16131f");R(cx-3,3,1,1,"#ffffff")}
  if(fs==="shutter"){R(cx-4,3,8,2,fc.c);R(cx-3,4,2,1,"#16131f");R(cx+1,4,2,1,"#16131f")}
  if(fs==="visor"){R(cx-4,3,8,2,fc.c);R(cx-3,3,3,1,"#ffffff")}
  if(fs==="patch"){R(cx-4,2,8,1,"#16131f");R(cx+1,3,3,2,"#16131f")}
  if(fs==="scar"){R(cx-3,2,1,1,"#b25a5a");R(cx-4,5,1,2,"#b25a5a")}
  if(fs==="paint"){R(cx-4,5,2,1,fc.c);R(cx+2,5,2,1,fc.c);R(cx-1,2,2,1,fc.c)}
  /* headwear: no item means the classic headband (gold from LV 10) */
  const hd=gear("head"),hds=hd?hd.d:"band",hc=hd?hd.c:(lvl>=10?"#ffcf4a":"#5ad1ff");
  if(hds==="band")R(cx-4,2,8,1,hc);
  if(hds==="cap"){R(cx-4,-1,8,3,hc);R(cx-5,2,10,1,shade(hc,.7))}
  if(hds==="beanie"){R(cx-4,-1,8,3,hc);R(cx-4,2,8,1,shade(hc,.75));R(cx-1,-2,2,1,"#eeeeee")}
  if(hds==="bandana"){R(cx-4,0,8,3,hc);R(cx+4,1,2,2,hc)}
  if(hds==="viking"){R(cx-4,-1,8,3,"#9aa3ad");R(cx-4,2,8,1,"#6b7280");R(cx-6,-2,1,2,"#efe6d0");R(cx-5,0,1,1,"#efe6d0");R(cx+5,-2,1,2,"#efe6d0");R(cx+4,0,1,1,"#efe6d0")}
  if(hds==="spartan"){R(cx-4,-1,8,4,"#c8923a");R(cx-4,3,1,4,"#c8923a");R(cx+3,3,1,4,"#c8923a");R(cx-1,3,2,2,"#c8923a");R(cx-3,-2,6,1,"#c0142e")}
  if(hds==="horns"){R(cx-5,0,1,2,"#2b2838");R(cx-6,-2,1,2,"#2b2838");R(cx+4,0,1,2,"#2b2838");R(cx+5,-2,1,2,"#2b2838")}
  if(hds==="halo"){c.globalAlpha=.7+.3*(f%2);R(cx-3,-2,6,1,"#fff3a0");c.globalAlpha=1}
  if(hds==="crown"){R(cx-4,-1,8,2,hc);R(cx-4,-2,1,1,hc);R(cx-1,-2,2,1,hc);R(cx+3,-2,1,1,hc);R(cx-1,0,2,1,"#c0142e")}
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
