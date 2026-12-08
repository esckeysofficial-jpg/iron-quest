// PR and boss-defeat celebrations
import {$,S,reduce} from "../core/state.js";
import {esc,fmtDate} from "../core/util.js";
import {drawBoss,drawHero} from "./sprites.js";
import {savePlan} from "./log.js";
import {actx} from "../views/rest-timer.js";
import {bossGoalText,bossState,finalGoalText} from "./bosses.js";

/* ---------- views ---------- */
/* ---------- celebrations: PRs and defeated bosses ---------- */
const CQ=[];let cOpen=false,fxT=null;
function celebrate(o){CQ.push(o);if(!cOpen)nextCelebration()}
function nextCelebration(){const o=CQ.shift();const el=$("celebrate");if(!o){cOpen=false;el.hidden=true;clearInterval(fxT);return}cOpen=true;
  const title=o.type==="pr"?"NEW PR!":o.long?"LEGENDARY VICTORY!":"BOSS DEFEATED!";
  el.innerHTML=`<canvas class="fx" width="120" height="200"></canvas><div class="cbox"><div class="big">${title}</div><canvas class="art" width="${o.type==="pr"?30:16}" height="${o.type==="pr"?40:16}" aria-hidden="true"></canvas>
    <div class="what">${esc(o.what)}</div>${o.set?`<div class="what" style="color:var(--gold)">${esc(o.set)}</div>`:""}<div class="detail">${esc(o.detail||"")}</div><div class="xp">+${o.xp} XP</div>
    <button class="btn gold" id="c-ok">${o.type==="pr"?"LET'S GO!":"CLAIM VICTORY"}</button></div>`;
  el.hidden=false;const art=el.querySelector("canvas.art");if(o.type==="pr")drawHero(art,(S.game&&S.game.lvl)||1,(S.game&&S.game.cut)||0,0);else drawBoss(art,o.art||0);
  try{navigator.vibrate&&navigator.vibrate([80,60,80,60,200])}catch(e){}
  try{if(actx){[660,880,1320].forEach((f,i)=>{const o2=actx.createOscillator(),g=actx.createGain();o2.type="square";o2.frequency.value=f;g.gain.value=.06;o2.connect(g);g.connect(actx.destination);o2.start(actx.currentTime+i*.12);o2.stop(actx.currentTime+i*.12+.11)})}}catch(e){}
  confetti(el.querySelector("canvas.fx"));$("c-ok").onclick=nextCelebration;$("c-ok").focus()}
function confetti(cv){clearInterval(fxT);if(reduce)return;const c=cv.getContext("2d");const cols=["#ffcf4a","#ff5e57","#5ad1ff","#6be38b","#f6eed8"];
  const P=Array.from({length:70},()=>({x:Math.random()*120,y:-Math.random()*200,v:.6+Math.random()*1.4,d:Math.random()*2-1,c:cols[Math.random()*5|0]}));let t=0;
  fxT=setInterval(()=>{c.clearRect(0,0,120,200);for(const p of P){p.y+=p.v;p.x+=Math.sin((t+p.y)/12)*.4+p.d*.2;if(p.y>200&&t<150){p.y=-4;p.x=Math.random()*120}c.fillStyle=p.c;c.fillRect(p.x|0,p.y|0,2,2)}if(++t>260)clearInterval(fxT)},33)}
function checkBossWins(){const p=S.plan;if(!p||!S.profile||!S.uid)return;const seen=new Set(p.seenWins||[]);let add=[];
  for(const [b,long] of [[p.boss,false],[p.finalBoss,true]]){if(!b)continue;let st;try{st=bossState(b)}catch(e){continue}if(!st.done)continue;
    const id=`${b.name}|${b.created}|${JSON.stringify(b.goal)}`;if(seen.has(id))continue;add.push(id);
    celebrate({type:"boss",long,what:b.name,set:long?finalGoalText(b):bossGoalText(b),detail:`Defeated ${fmtDate(st.done)}. Pick your next ${long?"long-term ":""}boss on the Hero screen.`,xp:long?500:100,art:b.art})}
  if(add.length){S.plan={...p,seenWins:[...(p.seenWins||[]),...add].slice(-50)};savePlan()}}

export {celebrate,checkBossWins};
