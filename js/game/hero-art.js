// Hero art: the hero is drawn as shapes (SVG, 200x300 units), then turned into shaded pixel art
// (64x96 pixels, majority colour per block, outline tinted from the colour next to it).
// heroSVG is pure so it can be tested; the raster helpers need a browser.

const INK="#1a1330";
function shade(c,f){if(!/^#[0-9a-f]{6}$/i.test(c||""))return c;const n=parseInt(c.slice(1),16);
  return "#"+[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f)))).map(v=>v.toString(16).padStart(2,"0")).join("")}
/* patterned colours from the catalog */
const PATS={
  camo:`<pattern id="p-camo" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#5b6b3a"/><circle cx="8" cy="10" r="9" fill="#3f4a2a"/><circle cx="30" cy="26" r="10" fill="#7c8a4e"/><circle cx="12" cy="34" r="6" fill="#2e3320"/><circle cx="34" cy="4" r="6" fill="#2e3320"/></pattern>`,
  rainbow:`<linearGradient id="p-rainbow" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff5e57"/><stop offset=".2" stop-color="#ff5e57"/><stop offset=".2" stop-color="#ff9b3d"/><stop offset=".4" stop-color="#ff9b3d"/><stop offset=".4" stop-color="#ffcf4a"/><stop offset=".6" stop-color="#ffcf4a"/><stop offset=".6" stop-color="#6be38b"/><stop offset=".8" stop-color="#6be38b"/><stop offset=".8" stop-color="#5ad1ff"/><stop offset="1" stop-color="#a66bff"/></linearGradient>`,
  fire:`<linearGradient id="p-fire" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="#e8432e"/><stop offset=".35" stop-color="#ff7a2e"/><stop offset=".65" stop-color="#ffb43d"/><stop offset="1" stop-color="#ffe66b"/></linearGradient>`,
};
/* solid colours get three tones (light from the upper left, base, shadow); patterns are used as they are */
function painter(){const defs={};
  const F=c=>{if(PATS[c]){defs["p-"+c]=PATS[c];return `url(#p-${c})`}if(!/^#[0-9a-f]{6}$/i.test(c||""))return c;const id="g"+c.slice(1);
    if(!defs[id])defs[id]=`<linearGradient id="${id}" x1="0" x2="1" y1="0" y2=".35"><stop offset="0" stop-color="${shade(c,1.2)}"/><stop offset=".3" stop-color="${shade(c,1.2)}"/><stop offset=".3" stop-color="${c}"/><stop offset=".68" stop-color="${c}"/><stop offset=".68" stop-color="${shade(c,.72)}"/><stop offset="1" stop-color="${shade(c,.72)}"/></linearGradient>`;
    return `url(#${id})`};
  return {F,defs:()=>Object.values(defs).join("")}}
const base=c=>PATS[c]?({camo:"#5b6b3a",rainbow:"#ffcf4a",fire:"#ff7a2e"})[c]:c;

/* o: {skin,hair,outfit,style,top} sign-up look colours already resolved, m: muscle 0-1, cut: 0-1 leanness, lvl, gear: worn items by slot */
function heroSVG(o){const {F,defs}=painter();const g=o.gear||{};const m=Math.max(0,Math.min(1,o.m||0)),cut=o.cut||0;
  const SKIN=(g.skin&&g.skin.c)||o.skin,SKS=shade(base(SKIN),.78),HR=(g.dye&&g.dye.c)||o.hair,HRb=base(HR),SO=o.outfit;
  const cx=100,S=44+40*m,W=26+10*m,ua=10+12*m,fa=8+7*m,th=15+11*m,ca=10+6*m,lx=15+7*m;
  const E=(x,y,rx,ry,f,extra="")=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${F(f)}" ${extra}/>`;
  const P=(d,f,extra="")=>`<path d="${d}" fill="${F(f)}" ${extra}/>`;
  const L=(d,col,w=2,extra="")=>`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
  const R=(x,y,w,h,f,extra="")=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${F(f)}" ${extra}/>`;
  const st=s=>g[s]?g[s].d:null,col=(s,d)=>(g[s]&&g[s].c)||d;
  let b="";
  /* back: aura glow, cape, wings */
  const bk=g.back;
  /* the aura glow is painted behind the sprite on the canvas (sprites.js), since the pixel pass drops see-through parts */
  if(bk&&bk.d==="wings"){const wc=bk.c;for(const s of[-1,1]){const x0=cx+s*(S-10);
    b+=P(`M${x0} 110 Q${x0+s*70} 30 ${x0+s*95} 60 Q${x0+s*80} 90 ${x0+s*92} 120 Q${x0+s*70} 140 ${x0+s*80} 170 Q${x0+s*40} 170 ${x0} 150 Z`,wc);
    b+=L(`M${x0+s*20} 120 Q${x0+s*55} 100 ${x0+s*75} 80 M${x0+s*20} 140 Q${x0+s*50} 140 ${x0+s*70} 130`,shade(base(wc),.7),3)}}
  if(bk&&bk.d==="cape")b+=P(`M${cx-S+6} 104 L${cx-S-14} 292 L${cx+S+14} 292 L${cx+S-6} 104 Z`,bk.c);
  /* hair behind the head */
  const hs=st("hair")||(o.style==="long"?"long":"short"),hx=100,hy=56;
  if(hs==="long")b+=P(`M${hx-28} ${hy-10} Q${hx-34} ${hy+40} ${hx-26} ${hy+58} L${hx+26} ${hy+58} Q${hx+34} ${hy+40} ${hx+28} ${hy-10} Z`,HR);
  if(hs==="flow")b+=P(`M${hx-30} ${hy-20} Q${hx-50} ${hy+40} ${hx-44} ${hy+80} L${hx+44} ${hy+80} Q${hx+50} ${hy+40} ${hx+30} ${hy-20} Z`,HR);
  if(hs==="afro")b+=E(hx,hy-12,42,38,HR);
  if(hs==="mullet")b+=P(`M${hx-26} ${hy} L${hx-28} ${hy+44} L${hx+28} ${hy+44} L${hx+26} ${hy} Z`,HR);
  if(hs==="ponytail")b+=P(`M${hx+20} ${hy-16} Q${hx+44} ${hy} ${hx+34} ${hy+50} Q${hx+26} ${hy+20} ${hx+14} ${hy-6} Z`,HR);
  if(hs==="braids")for(const s of[-1,1])for(let i=0;i<6;i++)b+=E(hx+s*24,hy+6+i*12,6,7,i%2?HR:shade(HRb,.8));
  /* legs and feet */
  for(const s of[-1,1]){b+=E(cx+s*lx,270,ca,24,SKIN)+E(cx+s*lx,226,th,36,SKIN);if(m>.4)b+=L(`M${cx+s*(lx-th*.3)} 205 q${s*th*.5} 25 0 45`,SKS)}
  const shs=st("shoes"),shc=col("shoes","#2d2440");
  for(const s of[-1,1]){const fx=cx+s*(lx+2);
    if(shs==="bare")b+=E(fx,293,ca+3,6,SKIN);
    else if(shs==="hitop")b+=R(fx-ca-3,270,2*ca+6,20,shc)+E(fx,292,ca+6,7,shc)+R(fx-ca-4,295,2*ca+8,4,"#eeeeee");
    else if(shs==="boots")b+=R(fx-ca-3,262,2*ca+6,28,shc)+E(fx,292,ca+6,7,shade(base(shc),.8));
    else if(shs==="lifters")b+=E(fx,292,ca+6,7,shc)+R(fx-ca-4,295,2*ca+8,4,"#b4884a")+R(fx-ca,286,2*ca,3,"#eeeeee");
    else b+=E(fx,292,ca+6,7,shc)+(shs==="sneaker"?R(fx-ca-5,295,2*ca+10,3,shc==="#ecebf2"?"#9b98aa":"#eeeeee"):"")}
  /* bottoms */
  const bs=st("bottom")||"shorts",bc=col("bottom",SO),bd=shade(base(bc),.7);
  if(bs==="pants"||bs==="joggers"){for(const s of[-1,1])b+=E(cx+s*lx,268,ca+2,26,bc)+E(cx+s*lx,226,th+2,38,bc);if(bs==="joggers")for(const s of[-1,1])b+=R(cx+s*lx-ca-2,284,2*ca+4,6,bd)}
  if(bs==="shorts"||bs==="pants"||bs==="joggers"||bs==="board"){const lo=bs==="board"?252:236;
    b+=P(`M${cx-W-6} 182 L${cx+W+6} 182 L${cx+W+10+m*8} ${lo} L${cx+3} ${lo} L${cx} 214 L${cx-3} ${lo} L${cx-W-10-m*8} ${lo} Z`,bc);
    if(bs==="board")b+=R(cx-W-8,232,2*W+16,5,shade(base(bc),1.35))}
  if(bs==="singlet")b+=P(`M${cx-W-4} 180 L${cx+W+4} 180 L${cx+W+6} 214 L${cx} 222 L${cx-W-6} 214 Z`,bc);
  /* arms */
  const arm=s=>{const x=cx+s*(S+2);return E(x+s*2,186,fa,25,SKIN)+E(cx+s*(S+4),214,8+2*m,9,SKIN)+E(x,142,ua,28,SKIN)+(m>.3?L(`M${x-s*ua*.6} 140 q${s*ua*.6} 12 ${s*ua*1.1} -4`,SKS):"")+E(cx+s*(S-6),112,13+11*m,13+8*m,SKIN)};
  b+=arm(-1)+arm(1);
  /* neck, traps, torso */
  b+=R(cx-10-8*m,80,20+16*m,26,SKIN);if(m>.4)b+=P(`M${cx-10-8*m} 92 L${cx-S+4} 104 L${cx+S-4} 104 L${cx+10+8*m} 92 Z`,SKIN);
  const torso=`M${cx-S+4} 102 Q${cx} 92 ${cx+S-4} 102 Q${cx+S+2} 140 ${cx+W} 186 L${cx-W} 186 Q${cx-S-2} 140 ${cx-S+4} 102 Z`;
  b+=P(torso,SKIN);
  if(bs==="singlet")for(const s of[-1,1])b+=R(cx+s*(W-4)-4,100,8,84,bc);
  /* tattoos */
  const tt=g.tattoo;if(tt){const k=tt.c||"#2b2838",lx0=cx-(S+2),rx0=cx+(S+2);
    if(tt.d==="armband")b+=R(lx0-ua,150,2*ua,6,k);
    if(tt.d==="sleeve")for(let y=120;y<=200;y+=12)b+=L(`M${lx0-ua+3} ${y} q${ua} 6 ${2*ua-6} 0`,k,3);
    if(tt.d==="tribal")for(const s of[-1,1])b+=L(`M${cx+s*8} 110 q${s*S*.4} 0 ${s*S*.6} 14 q${-s*8} 4 ${-s*14} 14`,k,4);
    if(tt.d==="dragon")b+=L(`M${rx0-6} 110 q12 18 0 34 q-10 16 4 32 q8 10 0 20`,k,5)+E(rx0-2,108,6,5,k);
    if(tt.d==="runes")for(const [x,y] of [[lx0,130],[lx0,170],[rx0,130],[rx0,170],[cx,160]])b+=L(`M${x-4} ${y-5} l4 10 l4 -10 M${x-4} ${y} h8`,k,2.5);
    if(tt.d==="veins")for(const x of[lx0,rx0])b+=L(`M${x} 125 q-4 15 2 30 q4 15 -2 30 M${x} 160 l6 10`,"#5a7fb0",2.5)}
  /* tops */
  const ts=st("top")||(o.top?"crop":null),tc=col("top",SO),td=shade(base(tc),1.5);
  const muscles=()=>{const pw=S*.62;let s=L(`M${cx-pw} 140 Q${cx-pw/2} 150 ${cx-2} 140 M${cx+2} 140 Q${cx+pw/2} 150 ${cx+pw} 140`,SKS,3)+L(`M${cx} 112 L${cx} ${cut>=.25?182:150}`,SKS,2);
    const rows=cut>=1?4:cut>=.75?3:cut>=.5?2:cut>=.25?1:0;for(let i=0;i<rows;i++){const y=152+i*10;s+=L(`M${cx-W+8} ${y} L${cx-3} ${y} M${cx+3} ${y} L${cx+W-8} ${y}`,SKS,2)}return s};
  const sleeves=(long)=>{let s="";for(const sd of[-1,1]){s+=E(cx+sd*(S-6),114,15+11*m,16+8*m,tc);if(long)s+=E(cx+sd*(S+2),142,ua+2,29,tc)+E(cx+sd*(S+4),186,fa+2,26,tc)}return s};
  if(!ts)b+=muscles();
  else if(ts==="crop"){b+=muscles()+P(`M${cx-S+4} 102 Q${cx} 92 ${cx+S-4} 102 Q${cx+S} 122 ${cx+S-6} 138 L${cx-S+6} 138 Q${cx-S} 122 ${cx-S+4} 102 Z`,tc)}
  else if(ts==="tank"||ts==="stringer"){const n=ts==="stringer"?.3:.55,top=ts==="stringer"?150:112;
    b+=P(`M${cx-S*n} 100 L${cx-8} ${top} L${cx+8} ${top} L${cx+S*n} 100 Q${cx+S-4} 150 ${cx+W} 186 L${cx-W} 186 Q${cx-S+4} 150 ${cx-S*n} 100 Z`,tc);
    if(ts==="tank")b+=L(`M${cx-S*.5} 142 Q${cx-S*.25} 150 ${cx-2} 142 M${cx+2} 142 Q${cx+S*.25} 150 ${cx+S*.5} 142`,td,2)}
  else{const long=ts==="hoodie"||ts==="comp"||ts==="robe";
    if(ts==="hoodie")b+=P(`M${cx-26} 104 Q${cx} 70 ${cx+26} 104 Z`,shade(base(tc),.8));
    b+=P(torso,tc)+sleeves(long);
    if(ts==="robe")b+=P(`M${cx-W-8} 170 L${cx+W+8} 170 L${cx+W+22} 268 L${cx-W-22} 268 Z`,tc)+R(cx-3,100,6,168,shade(base(tc),.7))+R(cx-W-22,262,2*W+44,6,"#ffd23f")+L(`M${cx-12} 98 L${cx} 130 L${cx+12} 98`,"#ffd23f",5);
    if(ts==="tee"||ts==="comp")b+=P(`M${cx-10} 98 Q${cx} 110 ${cx+10} 98 Z`,SKIN);
    if(ts==="tee"&&m>.4||ts==="comp")b+=L(`M${cx-S*.5} 142 Q${cx-S*.25} 150 ${cx-2} 142 M${cx+2} 142 Q${cx+S*.25} 150 ${cx+S*.5} 142`,td,2);
    if(ts==="comp")b+=L(`M${cx-S+8} 120 L${cx-W} 180 M${cx+S-8} 120 L${cx+W} 180`,shade(base(tc),1.6),3);
    if(ts==="hoodie")b+=P(`M${cx-18} 150 L${cx+18} 150 L${cx+22} 172 L${cx-22} 172 Z`,shade(base(tc),.8))+L(`M${cx-6} 104 l-2 26 M${cx+6} 104 l2 26`,"#eeeeee",3);
    if(ts==="gi")b+=P(`M${cx-14} 96 L${cx} 140 L${cx+14} 96 Z`,SKIN)+L(`M${cx-16} 96 L${cx} 142 L${cx+16} 96`,shade(base(tc),.7),4)+R(cx-W-2,172,2*W+4,9,"#1b1724");
    if(ts==="armor"){const hl=shade(base(tc),1.35);for(const sd of[-1,1])b+=E(cx+sd*(S-4),108,18+11*m,13+6*m,tc)+L(`M${cx+sd*(S-18)} 100 q${sd*12} -6 ${sd*24} 2`,hl,3);
      b+=L(`M${cx-S+10} 120 Q${cx} 112 ${cx+S-10} 120 M${cx-W-4} 156 L${cx+W+4} 156 M${cx} 120 L${cx} 184`,shade(base(tc),.6),3)}}
  /* lifting gear */
  const gr=g.gear;if(gr){const k=gr.c;
    if(gr.d==="belt")b+=R(cx-W-4,174,2*W+8,14,k)+R(cx-7,174,14,14,"#d9d9d9");
    if(gr.d==="wraps")for(const s of[-1,1])b+=R(cx+s*(S+4)-fa-1,196,2*fa+2,9,k);
    if(gr.d==="sleeves")for(const s of[-1,1])b+=R(cx+s*lx-ca-3,240,2*ca+6,14,k);
    if(gr.d==="chalk")for(const s of[-1,1])b+=E(cx+s*(S+4),214,9+2*m,10,"#f4f4f4");
    if(gr.d==="chain"||gr.d==="medal"){b+=L(`M${cx-16} 98 Q${cx} 132 ${cx+16} 98`,gr.d==="medal"?"#c0142e":k,4);if(gr.d==="medal")b+=`<circle cx="${cx}" cy="128" r="9" fill="${F(k)}"/>`}}
  /* head */
  let h=E(hx,hy,25,29,SKIN)+E(hx-25,hy+4,5,8,SKIN)+E(hx+25,hy+4,5,8,SKIN);
  const cap=`M${hx-25} ${hy-6} Q${hx-26} ${hy-34} ${hx} ${hy-32} Q${hx+26} ${hy-34} ${hx+25} ${hy-6} Q${hx+12} ${hy-20} ${hx} ${hy-18} Q${hx-14} ${hy-22} ${hx-25} ${hy-6} Z`;
  if(["short","long","ponytail","braids","mullet","afro","flow","spiky","topknot","slick"].includes(hs))h+=P(cap,HR);
  if(hs==="buzz")h+=P(`M${hx-24} ${hy-12} Q${hx} ${hy-36} ${hx+24} ${hy-12} Q${hx} ${hy-22} ${hx-24} ${hy-12} Z`,shade(HRb,1.15));
  if(hs==="slick")h+=L(`M${hx-12} ${hy-26} Q${hx+4} ${hy-30} ${hx+16} ${hy-22}`,shade(HRb,1.6),3);
  if(hs==="spiky")for(const dx of[-18,-6,6,18])h+=P(`M${hx+dx-7} ${hy-24} L${hx+dx} ${hy-44} L${hx+dx+7} ${hy-24} Z`,HR);
  if(hs==="topknot")h+=E(hx,hy-38,11,9,HR);
  if(hs==="mohawk")h+=P(`M${hx-7} ${hy-18} L${hx-9} ${hy-48} L${hx} ${hy-56} L${hx+9} ${hy-48} L${hx+7} ${hy-18} Z`,HR)+E(hx-18,hy-14,6,8,SKS,'opacity=".5"')+E(hx+18,hy-14,6,8,SKS,'opacity=".5"');
  if(hs==="bald")h+=E(hx-8,hy-20,7,4,shade(base(SKIN),1.25));
  /* face */
  const fs=st("face"),fc=col("face",INK);
  const eye=fs==="glow"?fc:INK;h+=R(hx-13,hy+1,6,6,eye)+R(hx+7,hy+1,6,6,eye);
  if(fs==="glow")h+=`<circle cx="${hx-10}" cy="${hy+4}" r="8" fill="${fc}" opacity=".35"/><circle cx="${hx+10}" cy="${hy+4}" r="8" fill="${fc}" opacity=".35"/>`;
  h+=L(`M${hx-15} ${hy-4} L${hx-6} ${hy-2} M${hx+15} ${hy-4} L${hx+6} ${hy-2}`,HRb,3)+L(`M${hx-7} ${hy+16} Q${hx} ${hy+20} ${hx+7} ${hy+16}`,SKS,4);
  if(fs==="stubble")h+=P(`M${hx-22} ${hy+8} Q${hx} ${hy+40} ${hx+22} ${hy+8} Q${hx} ${hy+26} ${hx-22} ${hy+8} Z`,HRb,'opacity=".45"');
  if(fs==="mustache"||fs==="goatee")h+=P(`M${hx-12} ${hy+14} Q${hx} ${hy+8} ${hx+12} ${hy+14} Q${hx} ${hy+12} ${hx-12} ${hy+14} Z`,HR);
  if(fs==="goatee")h+=E(hx,hy+25,6,5,HR);
  if(fs==="beard"||fs==="bigbeard"){h+=P(`M${hx-25} ${hy} Q${hx-24} ${hy+(fs==="bigbeard"?56:36)} ${hx} ${hy+(fs==="bigbeard"?62:38)} Q${hx+24} ${hy+(fs==="bigbeard"?56:36)} ${hx+25} ${hy} L${hx+18} ${hy+12} Q${hx} ${hy+8} ${hx-18} ${hy+12} Z`,HR)+R(hx-6,hy+16,12,3,SKS)}
  if(fs==="shades")h+=R(hx-18,hy-1,15,9,"#16131f")+R(hx+3,hy-1,15,9,"#16131f")+R(hx-4,hy+1,8,3,"#16131f")+R(hx-16,hy,4,2,"#ffffff");
  if(fs==="shutter"){h+=R(hx-19,hy-2,38,11,fc);for(const y of[1,5])h+=R(hx-17,hy+y,34,2,"#16131f")}
  if(fs==="visor")h+=P(`M${hx-26} ${hy-3} L${hx+26} ${hy-3} L${hx+24} ${hy+10} L${hx-24} ${hy+10} Z`,fc)+R(hx-20,hy-1,14,3,"#ffffff");
  if(fs==="patch")h+=L(`M${hx-25} ${hy-12} L${hx+25} ${hy+2}`,"#16131f",3)+E(hx+10,hy+4,8,7,"#16131f");
  if(fs==="scar")h+=L(`M${hx-16} ${hy-8} L${hx-8} ${hy+14}`,"#b25a5a",3);
  if(fs==="paint")h+=R(hx-20,hy+9,12,4,fc)+R(hx+8,hy+9,12,4,fc)+R(hx-3,hy-14,6,10,fc);
  /* headwear; nothing worn shows the classic headband (gold from LV 10) */
  const hd=g.head,hds=hd?hd.d:"band",hc=hd?hd.c:((o.lvl||1)>=10?"#ffcf4a":"#5ad1ff");
  if(hds==="band")h+=R(hx-25,hy-14,50,7,hc);
  if(hds==="cap")h+=P(`M${hx-26} ${hy-10} Q${hx} ${hy-48} ${hx+26} ${hy-10} Z`,hc)+P(`M${hx-30} ${hy-10} L${hx+34} ${hy-10} L${hx+30} ${hy-4} L${hx-30} ${hy-4} Z`,shade(base(hc),.7));
  if(hds==="beanie")h+=P(`M${hx-27} ${hy-6} Q${hx} ${hy-56} ${hx+27} ${hy-6} Z`,hc)+R(hx-27,hy-12,54,8,shade(base(hc),.75))+`<circle cx="${hx}" cy="${hy-44}" r="7" fill="${F("#eeeeee")}"/>`;
  if(hds==="bandana")h+=P(`M${hx-26} ${hy-8} Q${hx} ${hy-46} ${hx+26} ${hy-8} Z`,hc)+P(`M${hx+22} ${hy-12} L${hx+38} ${hy-2} L${hx+34} ${hy+8} Z`,hc);
  if(hds==="viking")h+=P(`M${hx-27} ${hy-6} Q${hx} ${hy-52} ${hx+27} ${hy-6} Z`,"#9aa3ad")+R(hx-28,hy-10,56,7,"#6b7280")+P(`M${hx-26} ${hy-18} Q${hx-46} ${hy-24} ${hx-44} ${hy-50} Q${hx-36} ${hy-30} ${hx-22} ${hy-28} Z`,"#efe6d0")+P(`M${hx+26} ${hy-18} Q${hx+46} ${hy-24} ${hx+44} ${hy-50} Q${hx+36} ${hy-30} ${hx+22} ${hy-28} Z`,"#efe6d0");
  if(hds==="spartan")h+=P(`M${hx-28} ${hy+20} L${hx-28} ${hy-8} Q${hx} ${hy-52} ${hx+28} ${hy-8} L${hx+28} ${hy+20} L${hx+16} ${hy+20} L${hx+16} ${hy-2} L${hx+4} ${hy-2} L${hx+4} ${hy+12} L${hx-4} ${hy+12} L${hx-4} ${hy-2} L${hx-16} ${hy-2} L${hx-16} ${hy+20} Z`,"#c8923a")+P(`M${hx-26} ${hy-36} Q${hx} ${hy-70} ${hx+26} ${hy-36} Q${hx} ${hy-50} ${hx-26} ${hy-36} Z`,"#c0142e");
  if(hds==="horns")for(const s of[-1,1])h+=P(`M${hx+s*14} ${hy-22} Q${hx+s*30} ${hy-30} ${hx+s*30} ${hy-52} Q${hx+s*22} ${hy-36} ${hx+s*8} ${hy-28} Z`,"#2b2838");
  if(hds==="halo")h+=`<ellipse cx="${hx}" cy="${hy-44}" rx="24" ry="7" fill="none" stroke="#fff3a0" stroke-width="5"/>`;
  if(hds==="crown")h+=P(`M${hx-22} ${hy-16} L${hx-24} ${hy-40} L${hx-12} ${hy-28} L${hx} ${hy-44} L${hx+12} ${hy-28} L${hx+24} ${hy-40} L${hx+22} ${hy-16} Z`,hc)+`<circle cx="${hx}" cy="${hy-24}" r="4" fill="#c0142e"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><defs>${defs()}</defs>${b}${h}</svg>`}

/* ---------- raster (browser only) ---------- */
async function rasterize(svg,W,H,K=4,outline=true){const img=new Image();img.src="data:image/svg+xml,"+encodeURIComponent(svg);await img.decode();
  const big=document.createElement("canvas");big.width=W*K;big.height=H*K;const bx=big.getContext("2d");bx.drawImage(img,0,0,W*K,H*K);const bd=bx.getImageData(0,0,W*K,H*K).data;
  const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");const d=x.createImageData(W,H),p=d.data;const op=new Uint8Array(W*H);
  for(let y=0;y<H;y++)for(let X=0;X<W;X++){const cnt=new Map();let tr=0;for(let j=0;j<K;j++)for(let i=0;i<K;i++){const q=((y*K+j)*W*K+X*K+i)*4;if(bd[q+3]<128){tr++;continue}
      const key=(bd[q]>>3)<<10|(bd[q+1]>>3)<<5|(bd[q+2]>>3);const v=cnt.get(key);if(v)v[0]++;else cnt.set(key,[1,q])}
    if(tr>K*K/2)continue;let best=null;for(const v of cnt.values())if(!best||v[0]>best[0])best=v;const o=(y*W+X)*4;p[o]=bd[best[1]];p[o+1]=bd[best[1]+1];p[o+2]=bd[best[1]+2];p[o+3]=255;op[y*W+X]=1}
  if(outline)for(let y=0;y<H;y++)for(let X=0;X<W;X++){const i=y*W+X;if(op[i])continue;const n=[X>0&&op[i-1]?i-1:-1,X<W-1&&op[i+1]?i+1:-1,y>0&&op[i-W]?i-W:-1,y<H-1&&op[i+W]?i+W:-1].find(v=>v>=0);
    if(n===undefined)continue;p[i*4]=p[n*4]*.38;p[i*4+1]=p[n*4+1]*.34;p[i*4+2]=p[n*4+2]*.42+12;p[i*4+3]=255}
  x.putImageData(d,0,0);return c}
const CACHE=new Map();
/* hero sprite, 64x96, cached by everything that changes how it looks */
function heroSprite(o){const key=JSON.stringify([o.skin,o.hair,o.outfit,o.style,o.top,Math.round((o.m||0)*9),Math.round((o.cut||0)*4),(o.lvl||1)>=10,Object.entries(o.gear||{}).map(([k,v])=>k+":"+v.id).sort()]);
  if(!CACHE.has(key)){if(CACHE.size>300)CACHE.clear();CACHE.set(key,rasterize(heroSVG(o),64,96))}return CACHE.get(key)}

/* gym backdrop, 160x112, drawn once */
function gymSVG(){let s=`<rect x="0" y="0" width="640" height="190" fill="#6e3a33"/>`;
  for(let r=0;r<10;r++){const y=r*19;s+=`<rect x="0" y="${y+16}" width="640" height="3" fill="#4a2426"/>`;for(let k=0;k<15;k++){const x=k*48+(r%2?24:0);s+=`<rect x="${x}" y="${y}" width="3" height="16" fill="#4a2426"/><rect x="${x+4}" y="${y+1}" width="40" height="4" fill="#8a4c3e"/>`}}
  s+=`<rect x="0" y="0" width="640" height="22" fill="#3d2330"/><rect x="0" y="186" width="640" height="14" fill="#3a2128"/><rect x="0" y="186" width="640" height="4" fill="#9a6a4a"/>`;
  const win=x=>`<rect x="${x}" y="40" width="110" height="104" fill="#2b1a26"/><rect x="${x+8}" y="48" width="94" height="88" fill="#ffd98a"/><rect x="${x+8}" y="48" width="94" height="36" fill="#fff1c4"/><rect x="${x+51}" y="48" width="8" height="88" fill="#2b1a26"/><rect x="${x+8}" y="88" width="94" height="8" fill="#2b1a26"/><rect x="${x-6}" y="140" width="122" height="10" fill="#9a6a4a"/>`;
  s+=win(40)+win(490);
  s+=`<rect x="0" y="200" width="640" height="248" fill="#8a5634"/>`;
  for(let r=0;r<7;r++){const y=200+r*36;s+=`<rect x="0" y="${y}" width="640" height="4" fill="#5e3820"/>`;for(let k=0;k<6;k++){const x=k*128+(r%2?64:0)-20;s+=`<rect x="${x}" y="${y}" width="4" height="36" fill="#5e3820"/><rect x="${x+8}" y="${y+8}" width="${60+(k*13+r*7)%40}" height="3" fill="#9c6640"/>`}}
  s+=`<polygon points="40,200 150,200 300,448 120,448" fill="#ffd98a" opacity=".25"/><polygon points="490,200 600,200 640,330 640,448 560,448" fill="#ffd98a" opacity=".2"/>`;
  /* dumbbell rack, left */
  s+=`<polygon points="10,236 160,236 168,262 2,262" fill="#4a3a2c"/><rect x="2" y="262" width="166" height="34" fill="#33271f"/><rect x="2" y="262" width="166" height="4" fill="#6b5340"/>`;
  for(let i=0;i<4;i++){const dx=16+i*36;s+=`<rect x="${dx}" y="226" width="10" height="18" rx="3" fill="#24222e"/><rect x="${dx+20}" y="226" width="10" height="18" rx="3" fill="#24222e"/><rect x="${dx+8}" y="233" width="14" height="4" fill="#a0a4b8"/>`}
  /* squat rack, right */
  const rx=470,ry=150;s+=`<polygon points="${rx-20},${ry+150} ${rx+150},${ry+150} ${rx+176},${ry+230} ${rx-40},${ry+230}" fill="#2f2a3d"/><rect x="${rx}" y="${ry}" width="12" height="190" fill="#3b3d52"/><rect x="${rx+122}" y="${ry}" width="12" height="190" fill="#3b3d52"/><rect x="${rx-6}" y="${ry-6}" width="146" height="10" fill="#3b3d52"/>
    <rect x="${rx-40}" y="${ry+60}" width="214" height="7" fill="#c9ccd8"/>${[-36,-24,148,160].map((o,i)=>`<rect x="${rx+o}" y="${ry+32}" width="12" height="62" rx="3" fill="${i===1||i===2?"#2f6fd6":"#c0142e"}"/>`).join("")}`;
  /* plant */
  s+=`<rect x="596" y="300" width="40" height="36" fill="#b5653a"/><rect x="592" y="300" width="48" height="8" fill="#d98a52"/>`+[[-18,-26,24],[14,-32,22],[0,-54,26],[18,-60,16]].map(([dx,dy,r],i)=>`<circle cx="${616+dx}" cy="${300+dy}" r="${r}" fill="${["#2f6b3a","#3f8a45","#56a84f"][i%3]}"/><circle cx="${616+dx-r*.3}" cy="${300+dy-r*.3}" r="${r*.45}" fill="#7cc463"/>`).join("");
  s+=`<ellipse cx="320" cy="430" rx="80" ry="14" fill="#3a2014" opacity=".55"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 448">${s}</svg>`}
let gymP=null;
function gymBackdrop(){if(!gymP)gymP=rasterize(gymSVG(),160,112,4,false).then(c=>{const g=c.getContext("2d");
  g.globalCompositeOperation="soft-light";g.fillStyle="rgba(255,190,110,.35)";g.fillRect(0,0,160,112);g.globalCompositeOperation="source-over";
  const vg=g.createRadialGradient(80,56,40,80,56,106);vg.addColorStop(0,"rgba(20,10,30,0)");vg.addColorStop(1,"rgba(20,10,30,.5)");g.fillStyle=vg;g.fillRect(0,0,160,112);return c});return gymP}

export {gymBackdrop,heroSVG,heroSprite,rasterize,shade};
