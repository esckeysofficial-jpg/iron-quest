// The shared world: one map where every hero is always visible. Online players walk live, people in a workout stand at
// their gym, everyone else rests where they left. Tap the ground to walk, a hero for their card, a gym or the boss to open it.
import {$,S,reduce} from "../core/state.js";
import {today} from "../core/util.js";
import {item} from "../game/catalog.js";
import {drawBoss,drawHero} from "../game/sprites.js";
import {fight,gymDirectory,gymKey,isLive,talkOn} from "../social/core.js";
import {crewActs,crewCards,group,isMe,moveTo,peerOf} from "../social/crew.js";
import {GYM_W,H,PLACES,TOP,clamp,gymSpot,gymX,hash,homeSpot,spot,step,width} from "../social/map.js";

const Z=.72,MAX_GYMS=12;                 // zoom: how much of the map fits on a phone; more gyms than this stay in the list only
const pos={},sprites={};let people=[],gyms=[],boss=null,cam={x:0,y:0},timer=0,last=0,readAt=0,ground=null,groundKey="";
const EMOTE={wave:"👋",flex:"💪",dance:"🕺",fire:"🔥"};
function sprite(c){const k=JSON.stringify([c.look,c.gear,c.tier,c.lvl>=10]);const s=sprites[c.id];if(s&&s.k===k)return s.cv;const cv=document.createElement("canvas");cv.width=64;cv.height=96;const gear={};for(const g of c.gear){const it=item(g);if(it)gear[it.slot]=it}
  drawHero(cv,c.lvl,0,0,c.look,{build:c.tier,gear});sprites[c.id]={k,cv};return cv}
/* re-read who is where; cheap enough twice a second, and at once when something changes */
function read(now){readAt=now;const t=Date.now(),cards=crewCards(),acts=crewActs();gyms=gymDirectory(cards).slice(0,MAX_GYMS).sort((a,b)=>a.key<b.key?-1:1);const n=gyms.length,at={};
  const said={};for(const m of talkOn("world",acts))if(t-m.t<12000)said[m.by]=m.x;
  people=cards.map(c=>{const p=peerOf(c.id),live=isLive(c,t),gi=live?gyms.findIndex(g=>g.key===gymKey(c.live.gym)):-1;let to;
    if(p&&p.p)to=spot(p.p,n);else if(gi>=0)to=gymSpot(gi,at[gi]=(at[gi]??-1)+1);else to=spot(acts[c.id]&&acts[c.id].pos,n)||homeSpot(c.id,n);
    if(c.demo&&!live){const k=Math.floor(t/9000+hash(c.id)%7),h=hash(c.id+k),b=homeSpot(c.id,n);to=spot([b[0]+h%160-80,b[1]+(h>>>9)%110-55],n)}
    const o=pos[c.id]=pos[c.id]||{x:to[0],y:to[1]};if(!isMe(c.id)||o.tx===undefined){o.tx=to[0];o.ty=to[1]}
    return {c,o,on:isMe(c.id)||!!p||!!c.demo,live,say:said[c.id]||"",emote:p&&p.e&&t-p.e.t<3000?EMOTE[p.e.k]:""}});
  const g=group();boss=g&&g.fight?{f:fight(g.fight,cards,today()),name:g.name}:null}
function drawGround(W){const key=gyms.map(g=>g.name).join("|")+W;if(ground&&groundKey===key)return ground;groundKey=key;ground=ground||document.createElement("canvas");ground.width=W;ground.height=H;const c=ground.getContext("2d"),R=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)};
  R(0,0,W,H,"#2f5a3c");for(let i=0;i<W*H/900;i++){const h=hash("g"+i);R((h%W)&~3,((h>>>11)%H)&~3,4,4+(h>>>28)%2*4,h&64?"#38694a":"#284d34")}
  R(0,0,W,96,"#1b1838");for(let i=0;i<70;i++){const h=hash("s"+i);R(h%W,(h>>>12)%80,2,2,"#f6eed8")}
  R(0,TOP-14,W,54,"#8a6f52");R(0,TOP-14,W,4,"#6b5340");R(PLACES.fountain.x-26,TOP+30,52,PLACES.fountain.y-TOP,"#8a6f52");R(PLACES.fire.x,PLACES.fountain.y+30,PLACES.arena.x-PLACES.fire.x,44,"#8a6f52");R(PLACES.fire.x-22,PLACES.fountain.y+30,44,190,"#8a6f52");R(PLACES.arena.x-22,PLACES.fountain.y+30,44,130,"#8a6f52");
  for(let i=0;i<W/9;i++){const h=hash("p"+i);R((h%W)&~3,TOP-8+((h>>>9)%40),6,3,"#a18463")}
  const cols=["#6e3a33","#34508f","#3c6b52","#6a4a86","#8a5634"];
  gyms.forEach((g,i)=>{const x=40+i*GYM_W-5,w=GYM_W-20,y=70;R(x,y,w,TOP-14-y,cols[i%5]);for(let r=0;r<10;r++)R(x,y+18+r*16,w,2,"rgba(0,0,0,.22)");R(x-6,y-10,w+12,14,"#0b0817");R(x+8,y+12,w-16,32,"#0b0817");R(x+8,y+12,w-16,3,"#ffcf4a");
    c.fillStyle="#ffcf4a";c.font="800 20px Rubik,sans-serif";c.textAlign="center";c.fillText(g.name,x+w/2,y+34,w-24);for(const wx of[x+16,x+w-62]){R(wx,y+62,46,44,"#2b1a26");R(wx+4,y+66,38,36,"#ffd98a");R(wx+21,y+66,4,36,"#2b1a26")}R(x+w/2-22,y+60,44,TOP-14-y-60,"#1a1330");R(x+w/2-18,y+64,17,TOP-18-y-60,"#5e3820");R(x+w/2+1,y+64,17,TOP-18-y-60,"#5e3820")});
  const f=PLACES.fountain;R(f.x-70,f.y-22,140,56,"#6b6880");R(f.x-62,f.y-14,124,40,"#3f8fc0");R(f.x-10,f.y-52,20,60,"#8b889f");R(f.x-26,f.y-58,52,10,"#a9a6bd");
  const a=PLACES.arena;R(a.x-130,a.y-60,260,170,"#4a3a4a");for(let i=0;i<9;i++){R(a.x-130+i*31,a.y-72,16,22,"#6b5e7a");R(a.x-130+i*31,a.y+104,16,12,"#6b5e7a")}R(a.x-118,a.y-48,236,146,"#5c4656");
  for(let i=0;i<22;i++){const h=hash("t"+i),x=h%W,y=300+(h>>>10)%470;if(Math.abs(x-f.x)<150||Math.abs(x-a.x)<190||Math.abs(x-PLACES.fire.x)<110||Math.abs(y-480)<50)continue;R(x-5,y-10,10,18,"#5e3820");R(x-24,y-50,48,40,"#234a30");R(x-16,y-66,32,24,"#2d5f3d");R(x-12,y-60,12,8,"#478a58")}
  return ground}
function label(c,txt,x,y,col,bg,font){c.font=font||"700 17px Rubik,sans-serif";c.textAlign="center";const w=Math.ceil(c.measureText(txt).width)+8;c.fillStyle=bg;c.fillRect(Math.round(x-w/2),y-16,w,21);c.fillStyle=col;c.fillText(txt,Math.round(x),y)}
function bubble(c,txt,x,y){c.font="600 18px Rubik,sans-serif";const L=[];let line="";for(const w of txt.split(" ")){const t=line?line+" "+w:w;if(c.measureText(t).width>190&&line){L.push(line);line=w}else line=t}L.push(line);const l=L.slice(0,4);if(L.length>4)l[3]+="…";
  const w=Math.min(230,Math.max(...l.map(s=>c.measureText(s).width))+16),h=l.length*21+12;c.fillStyle="#0b0817";c.fillRect(x-w/2-3,y-h-3,w+6,h+6);c.fillStyle="#f6eed8";c.fillRect(x-w/2,y-h,w,h);c.fillRect(x-5,y,10,6);c.fillStyle="#1a1330";c.textAlign="center";l.forEach((s,i)=>c.fillText(s,x,y-h+21+i*21,w-10))}
function paint(cv,now){const w0=cv.clientWidth,h0=cv.clientHeight;if(!w0)return;const d=Math.min(3,window.devicePixelRatio||1),q=d*Z,vw=w0/Z,vh=h0/Z;if(cv.width!==Math.round(w0*d)||cv.height!==Math.round(h0*d)){cv.width=Math.round(w0*d);cv.height=Math.round(h0*d)}
  const c=cv.getContext("2d"),W=width(gyms.length),me=people.find(p=>isMe(p.c.id));const mx=me?me.o.x:W/2,my=me?me.o.y-120:H/2;cam.x=Math.round(clamp(mx-vw/2,0,Math.max(0,W-vw)));cam.y=Math.round(clamp(my-vh/2,0,Math.max(0,H-vh)));
  c.setTransform(q,0,0,q,0,0);c.imageSmoothingEnabled=false;c.fillStyle="#1a1330";c.fillRect(0,0,vw,vh);c.translate(-cam.x,-cam.y);c.drawImage(drawGround(W),0,0);
  const fr=reduce?0:Math.floor(now/160),f=PLACES.fire,A=PLACES.arena,q2=(x,y,w,h,s)=>{c.fillStyle=s;c.fillRect(x,y,w,h)};
  q2(f.x-24,f.y-4,48,8,"#5e3820");for(const [w,h,s,o] of[[30,30,"#ff5e57",0],[20,24,"#ff9b3d",1],[10,16,"#ffcf4a",2]]){const j=(fr+o)%3*3;q2(f.x-w/2,f.y-h-j,w,h+j,s)}
  const F=PLACES.fountain;for(let i=0;i<6;i++){const k=(fr+i*3)%8;q2(F.x-24+i*9,F.y-56+k*5,3,5,"#bfefff")}
  const things=people.map(p=>({y:p.o.y,p}));things.push({y:A.y+10,boss:1});things.sort((a,b)=>a.y-b.y);
  for(const t of things){if(t.boss){const b=sprites["#boss"]=sprites["#boss"]||document.createElement("canvas");const art=boss?boss.f.boss:0;if(b._a!==art){b.width=b.height=16;drawBoss(b,art);b._a=art}const dead=!boss||boss.f.st!=="on";c.globalAlpha=dead?.35:1;c.drawImage(b,A.x-56,A.y-92+(dead?0:(fr>>1)%2*3),112,112);c.globalAlpha=1;
      label(c,boss?`${boss.f.name}${boss.f.st==="on"?"":" · "+(boss.f.st==="won"?"defeated":"escaped")}`:"Raid arena",A.x,A.y-100,"#ff7a6b","#0b0817");if(!dead){q2(A.x-60,A.y-94,120,8,"#0b0817");q2(A.x-58,A.y-92,Math.round(116*boss.f.left/boss.f.hp),4,"#ff5e57")}continue}
    const {c:u,o,on,live}=t.p,walk=o.walk&&!reduce,bob=walk?-(fr%2)*3:0,x=Math.round(o.x),y=Math.round(o.y);c.fillStyle="rgba(0,0,0,.35)";c.fillRect(x-18,y-4,36,7);if(isMe(u.id)){c.strokeStyle="#ffcf4a";c.lineWidth=2;c.strokeRect(x-21,y-6,42,11)}
    c.globalAlpha=on||live?1:.6;c.drawImage(sprite(u),x-32,y-92+bob);c.globalAlpha=1;
    label(c,(isMe(u.id)?"You":u.name)+" "+u.lvl,x,y-88,isMe(u.id)?"#ffcf4a":on?"#6be38b":live?"#5ad1ff":"#b2a7d4","rgba(11,8,23,.8)");
    if(live)label(c,"training",x,y+20,"#5ad1ff","rgba(11,8,23,.8)","700 16px Rubik,sans-serif");else if(!on){c.fillStyle="#f6eed8";c.font="700 13px Rubik,sans-serif";c.fillText("z z",x+20,y-72-(fr>>2)%2*3)}
    if(t.p.emote){c.font="28px sans-serif";c.textAlign="center";c.fillText(t.p.emote,x,y-104-(fr%3)*2)}}
  for(const p of people)if(p.say&&p.o.x>cam.x-20&&p.o.x<cam.x+vw+20&&p.o.y>cam.y&&p.o.y<cam.y+vh+90)bubble(c,p.say,clamp(Math.round(p.o.x),cam.x+120,cam.x+vw-120),Math.max(cam.y+130,Math.round(p.o.y)-108))}
function frame(now){timer=0;const cv=$("world-cv");if(!cv||document.hidden||!S.game)return;const dt=Math.min(.1,(now-last)/1000||0);
  if(now-last>=30){last=now;if(now-readAt>500)read(now);for(const p of people)p.o.walk=step(p.o,dt);paint(cv,now)}timer=requestAnimationFrame(frame)}
/* called after every redraw of the tab; keeps the walk going on the new canvas */
function startWorld(){const cv=$("world-cv");if(!cv||!S.game)return;const now=performance.now();read(now);paint(cv,now);if(!timer)timer=requestAnimationFrame(frame)}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)startWorld()});
function walk(x,y){const o=pos[S.uid];if(!o)return;const p=spot([x,y],gyms.length);o.tx=p[0];o.ty=p[1];moveTo(p)}
/* what a tap on the map hits: a hero first, then the boss, a gym, or the ground */
function tap(ev,open){const cv=$("world-cv"),r=cv.getBoundingClientRect(),x=(ev.clientX-r.left)/Z+cam.x,y=(ev.clientY-r.top)/Z+cam.y;
  const hit=people.filter(p=>!isMe(p.c.id)&&Math.abs(p.o.x-x)<24&&y<p.o.y+6&&y>p.o.y-96).sort((a,b)=>b.o.y-a.o.y)[0];if(hit){open("player",hit.c.id);return}
  const A=PLACES.arena;if(Math.abs(x-A.x)<60&&y<A.y+15&&y>A.y-112){open("raid");return}
  if(y<TOP-14){const i=gyms.findIndex((g,k)=>Math.abs(x-gymX(k))<GYM_W/2-8);if(i>=0&&y>60){open("gym",gyms[i].key);return}}walk(x,y)}
function nudge(dx,dy){const o=pos[S.uid];if(o)walk(o.x+dx*50,o.y+dy*50)}
export {nudge,startWorld,tap};
