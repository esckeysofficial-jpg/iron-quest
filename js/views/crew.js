// CREW tab, the gym floor shown when a workout starts, player cards, feed, rankings, duels and the inbox
import {$,S} from "../core/state.js";
import {SITE} from "../core/site.js";
import {esc,fmtDate,toast,today} from "../core/util.js";
import {dayList} from "../game/plan.js";
import {addGym,gymList,gymName,mainGym,selGym} from "../game/stats.js";
import {item} from "../game/catalog.js";
import {drawBoss,drawHero} from "../game/sprites.js";
import {gymBackdrop} from "../game/hero-art.js";
import {session} from "../game/log.js";
import {nudge,startWorld,tap} from "./world.js";
import {render,renderSoft} from "./render.js";
import {BOARDS,BOSSES,BUDDY_XP,GROUP_MAX,METRICS,REACTS,ago,atGym,duelsFor,feed,fight,groupInvites,groups,gymDirectory,gymKey,isLive,metricName,monday,plansOpen,rankings,reactionsOn,shift,sum,talkOn,unlocked} from "../social/core.js";
import {TEST,addPlan,answerDuel,challenge,claimRaid,comment,crewActs,crewCards,crewInbox,demoOn,dropDuel,dropPlan,emote,fivedRecently,group,highFive,inviteTo,isMe,join,joinGroup,joinPlan,joined,kick,leave,leaveGroup,makeGroup,mute,myGyms,myLive,onRefresh,online,publishSoon,raidPrize,react,report,saveSocial,say,setOpen,share,skipInvite,startFight,toggleSpot,uncomment,unread} from "../social/crew.js";

const VIEWS=[["gym","World"],["raid","Raid"],["feed","Feed"],["ranks","Ranks"],["duels","Duels"],["inbox","Inbox"]];
const RANK_COL={ROOKIE:"#c9c3dd",LIFTER:"#6be38b",WARRIOR:"#5ad1ff",CHAMPION:"#c07bff",TITAN:"#ff9b3d",LEGEND:"#ffcf4a"};
const n=v=>Math.round(v).toLocaleString("en-US");
const btn=(a,label,data,cls)=>`<button type="button" class="btn small ${cls??"alt"}" data-crew="${a}"${Object.entries(data||{}).map(([k,v])=>` data-${k}="${esc(v)}"`).join("")}>${label}</button>`;
const lv=c=>`<span class="lv" style="border-color:${RANK_COL[c.rank]||"#c9c3dd"}">LV ${c.lvl}</span>`;
const demo=c=>c.demo?` <span class="demo">DEMO</span>`:"";
const nm=c=>`<b>${isMe(c.id)?"You":esc(c.name)}</b>${demo(c)}`;
const face=(c,cls)=>`<canvas class="face ${cls||""}" width="64" height="96" data-hero="${esc(c.id)}" aria-hidden="true"></canvas>`;
/* a player can hide their gym; then nothing is said about the place */
const atG=c=>c.live.gym?" at "+esc(c.live.gym):"";
const names=L=>L.map(c=>isMe(c.id)?"you":c.name).join(", ");
/* the tab opens on everyone, at every gym */
const ALL="*";
const gkNow=()=>S.crewGym||ALL;
/* gyms to choose from: mine first, then every other place the crew uses */
function gymChoices(cards){const m=new Map(gymList().map(g=>[gymKey(g),g]));for(const g of gymDirectory(cards))if(!m.has(g.key))m.set(g.key,g.name);return [...m]}

/* ---------- gym floor: the people around you ---------- */
function person(c,sub,cls){return `<button type="button" class="person ${cls||""}" data-crew="open" data-id="${esc(c.id)}">${face(c)}<span class="nm">${isMe(c.id)?"YOU":esc(c.name)}</span>${lv(c)}<span class="sub">${sub}</span>${demo(c)}</button>`}
function floor(gk,cards,acts,max){const now=Date.now(),t=today(),all=gk===ALL;const g=all?{live:cards.filter(c=>isLive(c,now)).sort((a,b)=>a.live.started-b.live.started),listed:[],regular:cards.filter(c=>!isLive(c,now)).map(c=>({c,last:Object.keys(c.days).sort().pop()||""})).sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:b.c.lvl-a.c.lvl)}:atGym(cards,gk,now,t);
  /* people training at another gym right now come after the ones here */
  const away=all?[]:cards.filter(c=>!isMe(c.id)&&isLive(c,now)&&gymKey(c.live.gym)!==gk);
  const live=[...g.live].sort((a,b)=>isMe(b.id)-isMe(a.id)).map(c=>person(c,(acts[c.id]&&acts[c.id].spot===c.live.id?`<em>needs a spot</em>`:esc(all?c.live.gym:c.live.day))+`<br>${c.live.sets} set${c.live.sets===1?"":"s"}`,"live"));
  const rest=g.regular.filter(r=>!isMe(r.c.id)).slice(0,max||12).map(r=>person(r.c,!r.last?"new":r.last===t?"earlier today":r.last===shift(t,-1)?"yesterday":fmtDate(r.last),"off"));
  for(const c of away)live.push(person(c,`${c.live.gym?"at "+esc(c.live.gym):"training"}<br>${c.live.sets} set${c.live.sets===1?"":"s"}`,"live away"));
  return {g,away,html:live.length+rest.length?`<div class="floor" tabindex="0" aria-label="People training">${live.join("")}${rest.join("")}</div>`:""}}
/* my group's boss in one line, shown where I train */
function raidBar(){const cards=crewCards(),g=group();if(!g||!g.fight)return "";const f=fight(g.fight,cards,today());if(f.st==="lost")return "";
  return `<button type="button" class="raid" data-crew="goto" data-v="raid"><canvas class="boss-pic" width="16" height="16" data-boss="${f.boss}" aria-hidden="true"></canvas><span><span class="row between"><b>${esc(f.name)}</b><span class="small muted">${f.st==="won"?"DEFEATED":`${n(f.left)} HP left`}</span></span><span class="meter boss"><i style="width:${Math.min(100,Math.round(f.left/f.hp*100))}%"></i></span><span class="small muted">${esc(g.name)} · your damage ${n(f.dmg[S.uid]||0)}</span></span></button>`}

/* ---------- raid group ---------- */
function vRaid(cards,acts){const g=group();if(!g)return noGroup(cards,acts);const t=today(),f=g.fight&&fight(g.fight,cards,t),lead=g.lead===S.uid,on=f&&f.st==="on",prize=raidPrize(g);let h="";
  if(f){const demoF=f.who.some(id=>id.startsWith("demo-"));const tag=f.st==="won"?"DEFEATED":f.st==="lost"?"IT GOT AWAY":`${f.daysLeft} DAY${f.daysLeft===1?"":"S"} LEFT`;
    h+=`<div class="pnl"><div class="row between"><span class="label">${esc(g.name)}${demoF?" · practice":""}</span><b class="${f.st==="won"?"xpt":""}">${tag}</b></div><h2>${esc(f.name)}</h2>
      <div class="arena"><div class="squad">${f.rows.filter(r=>r.c).slice(0,8).map(r=>face(r.c,r.n?"":"idle")).join("")}</div><canvas class="boss-pic big ${f.st==="won"?"dead":""}" width="16" height="16" data-boss="${f.boss}" aria-hidden="true"></canvas></div>
      <div class="meter boss" role="img" aria-label="${f.left} of ${f.hp} health left"><i style="width:${Math.min(100,Math.round(f.left/f.hp*100))}%"></i></div><div class="row between small"><b>${n(f.left)} / ${n(f.hp)} HP</b><span class="muted">${n(f.total)} damage done</span></div>
      <div class="week" aria-label="Damage bonus by day">${f.days.map(d=>`<span class="${d.future?"":d.m>1.25?"all":d.n>1?"two":d.n?"one":""}"><small>${["Su","Mo","Tu","We","Th","Fr","Sa"][new Date(d.d+"T12:00").getDay()]}</small><b>${d.future?"·":d.n?"×"+d.m:"–"}</b></span>`).join("")}</div>
      <span class="small muted">10 damage per set, 50 per record. Two or more training on the same day hit ×1.25, the whole group ×1.5.${on&&f.hitters<f.need?` At least ${f.need} fighters must land a hit to beat it.`:""}</span>
      ${prize?btn("claim",`CLAIM +${f.xp} XP`,{},"gold"):f.st==="won"?`<span class="small muted">${demoF?"Practice raids with demo players give no XP.":f.dmg[S.uid]?"Reward claimed.":"You didn't land a hit, so no reward this time."}</span>`:""}
      <ol class="ranks">${f.rows.map(r=>`<li class="${isMe(r.id)?"me":""}">${r.c?`${face(r.c,"mini")}<button type="button" class="who" data-crew="open" data-id="${esc(r.id)}">${nm(r.c)} ${lv(r.c)}<span class="meter gold"><i style="width:${f.rows[0].n?Math.round(r.n/f.rows[0].n*100):0}%"></i></span></button>`:`<span class="who muted">Left the crew</span>`}<span class="val">${n(r.n)}<small> dmg</small></span></li>`).join("")}</ol></div>`}
  if(!on){const best=unlocked(g,cards,t),many=g.members.length;h+=`<div class="pnl"><h2>${f?"NEXT BOSS":"PICK YOUR BOSS"}</h2>${!lead?`<p>${esc(g.leader.name)} leads this group and picks the boss.</p>`:many<2?`<p>Invite at least one person below, then start the raid.</p>`:`<p class="small muted">The fight starts today and lasts 7 days, with the ${many} people in the group now.</p>`}
    <div class="list">${BOSSES.map((B,i)=>`<div class="p-row ${i>best?"locked":""}"><canvas class="boss-pic" width="16" height="16" data-boss="${i}" aria-hidden="true"></canvas><div class="who"><b>${esc(B.name)}</b><span class="small muted">${n(B.hp*Math.max(2,many))} HP · +${B.xp} XP each</span></div>${i>best?`<span class="small muted">Beat ${esc(BOSSES[i-1].name)} first</span>`:lead&&many>1?btn("fight","⚔ FIGHT",{v:i},""):""}</div>`).join("")}</div></div>`}
  const inside=new Set(g.members.map(m=>m.id)),taken=new Set(groups(cards,acts).flatMap(x=>x.members.map(m=>m.id)));
  h+=`<div class="pnl flat"><h2>${esc(g.name)} (${g.members.length}/${GROUP_MAX})</h2><div class="list">${g.members.map(m=>row(m,m.id===g.lead?"Leader":f&&on&&!f.who.includes(m.id)?"Joins from the next boss":"Fighter",lead&&!isMe(m.id)?btn("kick",S.kickAsk===m.id?"SURE?":"REMOVE",{id:m.id}):"")).join("")}</div>
    ${lead?`<label class="opt"><input type="checkbox" id="grp-open" ${g.open?"checked":""}><span><b>Open group</b><br><span class="small muted">Anyone in the crew can join without an invite.</span></span></label>`:""}
    ${btn("leavegroup",S.groupAsk?(lead?"TAP AGAIN TO DISBAND":"TAP AGAIN TO LEAVE"):lead?"DISBAND GROUP":"LEAVE GROUP",{})}</div>`;
  if(lead&&g.members.length<GROUP_MAX){const L=cards.filter(c=>!inside.has(c.id));h+=`<div class="pnl flat"><h2>INVITE FIGHTERS</h2>${L.length?`<div class="list">${L.map(c=>row(c,esc(c.gyms.join(", ")),taken.has(c.id)?`<span class="small muted">In a group</span>`:g.invites[c.id]&&!g.out[c.id]?`<span class="small muted">Invited</span>`:btn("ginvite","INVITE",{id:c.id},""))).join("")}</div>`:`<p class="empty">Everyone in the crew is already here.</p>`}${btn("invite","+ INVITE SOMEONE NEW",{g:1})}</div>`}
  return h}
function noGroup(cards,acts){const skip=new Set((S.social||{}).skips||[]),all=groups(cards,acts),inv=groupInvites(S.uid,cards,acts).filter(g=>!skip.has(g.key)),ik=new Set(inv.map(g=>g.key)),open=all.filter(g=>g.open&&!ik.has(g.key)&&g.members.length<GROUP_MAX&&!g.out[S.uid]);
  const line=g=>`<div class="plan"><b>${esc(g.name)}</b><span class="small muted">Led by ${esc(g.leader.name)} · ${g.members.length} in: ${esc(names(g.members))}${g.fight?` · now fighting ${esc(BOSSES[g.fight.boss].name)}`:""}</span><div class="row">${btn("gjoin","JOIN",{key:g.key},"")}${ik.has(g.key)?btn("gskip","NOT NOW",{key:g.key}):""}</div></div>`;
  return `${inv.length?`<div class="pnl"><h2>YOU'RE INVITED</h2><div class="list">${inv.map(line).join("")}</div></div>`:""}
    <div class="pnl"><div class="lineup">${BOSSES.map((B,i)=>`<canvas class="boss-pic" width="16" height="16" data-boss="${i}" aria-hidden="true"></canvas>`).join("")}</div><h2>START A RAID GROUP</h2><p>Team up with 2 to ${GROUP_MAX} people and take down a boss in 7 days. Every set any of you logs is a hit, at any gym, and training on the same day hits harder.</p>
    <form class="add" data-crewform="group"><input id="grp-name" maxlength="24" placeholder="Group name" aria-label="Group name" autocomplete="off"><button class="btn small" type="submit">CREATE</button></form>${btn("invite","+ INVITE FRIENDS TO THE APP",{})}</div>
    ${open.length?`<div class="pnl flat"><h2>OPEN GROUPS</h2><div class="list">${open.map(line).join("")}</div></div>`:""}`}

/* on the Train screen before a workout: is anyone training right now? */
function crewNow(){return `<div id="crew-now">${crewNowIn()}</div>`}
function crewNowIn(){if(S.social===undefined)return "";
  if(!joined())return `<div class="pnl flat"><h2>TRAIN WITH OTHERS</h2><p class="small">See who is training at your gym right now, with their level and hero.</p><button type="button" class="btn small" data-crew="goto" data-v="gym">SEE HOW IT WORKS</button></div>`;
  const now=Date.now(),L=crewCards().filter(c=>!isMe(c.id)&&isLive(c,now));if(!L.length)return `<div class="pnl flat"><div class="row between"><span class="small muted">Nobody from your crew is training right now.</span>${btn("goto","CREW",{v:"gym"})}</div></div>`;
  return `<div class="pnl flat"><h2>TRAINING NOW</h2><div class="list">${L.slice(0,6).map(c=>row(c,`${esc(c.live.day)}${atG(c)} · ${ago(c.live.started,now).replace(" ago","")} in`)).join("")}</div></div>`}
/* under the workout title: the floor of the gym this workout is at */
function crewStrip(s){return joined()?`<div id="crew-strip">${crewStripIn(s)}</div>`:""}
function crewStripIn(s){s=s||session();if(!s)return "";const cards=crewCards(),acts=crewActs(),gk=gymKey(s.gym||mainGym()),f=floor(gk,cards,acts,8);const others=f.g.live.filter(c=>!isMe(c.id)).length;const l=myLive();const spot=l&&acts[S.uid].spot===l.id;
  return `<details class="strip" ${S.stripShut?"":"open"}><summary><b>${others?`${others} training here with you`:"People at your gym"}${f.away.length?` · ${f.away.length} elsewhere`:""}</b></summary>${f.html||`<p class="small muted" style="padding:10px">Nobody else has trained here in the last two weeks.</p>`}${raidBar()}
    <div class="row" style="padding:8px 10px">${btn("spot",spot?"✔ SPOT REQUESTED":"I NEED A SPOT",{},spot?"gold":"alt")}${others?btn("fiveall","✋ HIGH-FIVE ALL",{gk}):""}</div></details>`}
/* inside the "Which gym today?" question */
function gymLine(g){if(!joined())return "";const a=atGym(crewCards(),gymKey(g),Date.now(),today());const live=a.live.filter(c=>!isMe(c.id)),reg=a.regular.filter(r=>!isMe(r.c.id)).length;
  return `<span class="gym-line">${live.length?`<span class="faces">${live.slice(0,4).map(c=>face(c,"mini")).join("")}</span><span>● ${live.length} training now: ${esc(live.slice(0,3).map(c=>c.name+" LV "+c.lvl).join(", "))}${live.length>3?"…":""}</span>`:reg?`<span>${reg} trained here lately</span>`:`<span>Nobody here yet</span>`}</span>`}
/* right after a workout starts: meet the people around you */
function showLobby(){if(!joined())return;const s=session();if(!s)return;const g=s.gym||mainGym(),gk=gymKey(g),cards=crewCards(),acts=crewActs(),f=floor(gk,cards,acts);const others=f.g.live.filter(c=>!isMe(c.id));if(!others.length&&!f.away.length&&!f.g.regular.some(r=>!isMe(r.c.id)))return;
  sheet("lobby",`<span class="label">${esc(s.day)} · ${esc(g)}</span><h2 id="sheet-h">${others.length?`${others.length} ${others.length>1?"people are":"person is"} training here now`:"You're first in here today"}</h2>${f.away.length?`<span class="small muted">${f.away.length} more training at other gyms</span>`:""}${f.html}${others.length?`<span class="small muted">Train at the same time as someone here and you both earn +${BUDDY_XP} XP.</span>`:""}${raidBar()}
    <div class="row">${others.length?btn("fiveall","✋ HIGH-FIVE ALL",{gk}):""}<button type="button" class="btn gold" data-crew="close" style="flex:1">LET'S TRAIN</button></div>`)}

/* ---------- the tab ---------- */
function viewCrew(){if(S.social===undefined)return `<div class="pnl"><span class="label">Loading your crew…</span></div>`;if(!joined())return joinPanel();
  const v=VIEWS.some(x=>x[0]===S.crewView)?S.crewView:S.crewView==="settings"?"settings":"gym",cards=crewCards(),acts=crewActs(),box=crewInbox(),un=unread(box);
  let h=`<div class="tabs" role="group" aria-label="Crew section">${VIEWS.map(([k,l])=>`<button type="button" data-crew="view" data-v="${k}" aria-pressed="${k===v}">${l}${k==="inbox"&&un?` <i>${un}</i>`:""}</button>`).join("")}</div>`;
  if(S.crewErr)h+=`<div class="banner">The crew couldn't be loaded. Your own training still saves. Close and reopen the app to try again.</div>`;
  else if(!S.got.crew&&S.db)h+=`<p class="small muted">Loading the others…</p>`;
  h+={gym:vGym,raid:vRaid,feed:vFeed,ranks:vRanks,duels:vDuels,inbox:vInbox,settings:vSettings}[v](cards,acts,box);
  return h+(v==="settings"?"":`<div class="row between"><span class="small muted">${demoOn()?"Players marked DEMO are examples.":""}</span>${btn("view","⚙ CREW SETTINGS",{v:"settings"})}</div>`)}
function row(c,sub,right){return `<div class="p-row">${face(c,"mini")}<button type="button" class="who" data-crew="open" data-id="${esc(c.id)}">${nm(c)} ${lv(c)}<span class="small muted">${sub}</span></button>${right||""}</div>`}
function gymSelect(cards){const k=gkNow();return `<select id="crew-gym" aria-label="Gym"><option value="*">Everyone, all gyms</option>${gymChoices(cards).map(([key,name])=>`<option value="${esc(key)}" ${key===k?"selected":""}>${esc(name)}</option>`).join("")}</select>`}
function vGym(cards,acts){const now=Date.now(),t=today(),gk=gkNow(),name=(gymChoices(cards).find(x=>x[0]===gk)||[])[1]||"";const f=floor(gk,cards,acts);const nlive=f.g.live.length;
  const all=cards.filter(c=>!isMe(c.id)),places=gk===ALL?gymDirectory(cards).map(g=>({...g,live:cards.filter(c=>isLive(c,now)&&gymKey(c.live.gym)===g.key).length})).sort((a,b)=>b.live-a.live||b.n-a.n):[];const plans=plansOpen(cards,acts,t);
  let h=gk===ALL?worldHTML(cards,acts):`<div class="pnl"><div class="row between">${btn("place","← WORLD",{v:ALL})}${gymSelect(cards)}<span class="now ${nlive?"on":""}">${nlive?`● ${nlive} TRAINING NOW`:"QUIET RIGHT NOW"}</span></div>
    ${f.html||`<p class="empty">Nobody has trained here in the last two weeks.</p>`}
    ${f.g.listed.filter(c=>!isMe(c.id)).length?`<span class="small muted">Also members: ${esc(names(f.g.listed.filter(c=>!isMe(c.id)).slice(0,8)))}</span>`:""}${raidBar()}</div>`;
  h+=btn("invite","+ INVITE FRIENDS",{},"");
  if(places.length)h+=`<div class="pnl flat"><h2>GYMS</h2><div class="list">${places.map(g=>`<button type="button" class="place" data-crew="place" data-v="${esc(g.key)}"><b>${esc(g.name)}</b><span class="small ${g.live?"on":"muted"}">${g.live?`● ${g.live} training now`:`${g.n} member${g.n===1?"":"s"}`}</span></button>`).join("")}</div></div>`;
  const pf=S.crewPlan;
  h+=`<div class="pnl flat"><div class="row between"><h2>TRAIN TOGETHER</h2>${pf?"":btn("planform","+ PLAN A SESSION",{},"")}</div>
    ${pf?`<form class="form" data-crewform="plan"><label class="field"><span class="label">Day</span><input type="date" id="pl-d" value="${esc(pf.d)}" min="${t}" max="${shift(t,14)}"></label><label class="field"><span class="label">Time</span><input type="time" id="pl-t" value="${esc(pf.time)}"></label>
      <label class="field"><span class="label">Gym</span><select id="pl-g">${gymChoices(cards).map(([k,g])=>`<option ${k===(gk===ALL?gymKey(selGym()):gk)?"selected":""}>${esc(g)}</option>`).join("")}</select></label><label class="field"><span class="label">Workout</span><select id="pl-w">${dayList().map(d=>`<option>${esc(d)}</option>`).join("")}<option>Anything</option></select></label>
      ${share().gym?"":`<p class="small full">Your gym is hidden, but a posted session shows its gym to everyone.</p>`}<label class="field full"><span class="label">Note (optional)</span><input id="pl-n" maxlength="100" value="${esc(pf.note)}" placeholder="Need a bench partner"></label><button class="btn small" type="submit">POST IT</button>${btn("planform","CANCEL",{v:"x"})}</form>`:""}
    ${plans.length?`<div class="list">${plans.map(p=>`<div class="plan"><div class="row between" style="flex-wrap:nowrap"><span><b>${p.d===t?"Today":p.d===shift(t,1)?"Tomorrow":fmtDate(p.d)} ${esc(p.time)}</b> · ${esc(p.day)}<br><span class="small muted">${esc(p.gym)}</span></span>${isMe(p.by)?btn("dropplan","CANCEL",{id:p.id}):btn("joinplan",acts[S.uid].joins[p.key]?"✔ I'M IN":"I'M IN",{key:p.key},acts[S.uid].joins[p.key]?"gold":"")}</div>
      ${p.note?`<span class="small">“${esc(p.note)}”</span>`:""}<span class="small muted">${isMe(p.by)?"Your plan":"By "+esc(p.c.name)}${demo(p.c)}${p.ins.length?` · in: ${esc(names(p.ins))}`:""}</span></div>`).join("")}</div>`:pf?"":`<p class="empty">No sessions planned. Post when you'll train and others can join.</p>`}</div>`;
  all.sort((a,b)=>isLive(b,now)-isLive(a,now)||b.lvl-a.lvl);
  return h+`<div class="pnl flat"><h2>EVERYONE (${all.length})</h2>${all.length?`<div class="list">${all.map(c=>row(c,isLive(c,now)?`<span class="on">● Training now</span>${atG(c)}`:esc(c.gyms.join(", ")||"No gym yet"),fiveBtn(c,acts))).join("")}</div>`:`<p class="empty">Nobody else has joined yet.</p>`}</div>`}
function worldHTML(cards,acts){const by=Object.fromEntries(cards.map(c=>[c.id,c])),L=talkOn("world",acts).filter(m=>by[m.by]&&Date.now()-m.t<3*864e5).slice(-30),on=online().length;
  return `<div class="world"><canvas id="world-cv" tabindex="0" role="application" aria-label="World map. Arrow keys walk. Everyone is also listed below."></canvas><div class="world-top"><span class="on">● ${on+1} HERE NOW</span><span>${cards.length} heroes</span></div>
    <div class="emotes">${[["wave","👋"],["flex","💪"],["dance","🕺"],["fire","🔥"]].map(([k,e])=>`<button type="button" data-crew="emote" data-v="${k}" aria-label="${k}">${e}</button>`).join("")}</div></div>
    <div class="chatbox"><div class="log" id="world-log" aria-live="polite">${L.length?L.map(m=>`<div><b style="color:${RANK_COL[by[m.by].rank]||"inherit"}">${isMe(m.by)?"You":esc(by[m.by].name)}</b> ${esc(m.x)}</div>`).join(""):`<span class="muted">Say hi. Everyone in the world can read this.</span>`}</div><form class="add" data-crewform="say"><input id="say-in" maxlength="140" value="${esc(S.sayDraft||"")}" placeholder="Talk to everyone" aria-label="World chat" autocomplete="off"><button class="btn small" type="submit">SAY</button></form></div>
    <span class="small muted">Tap the ground to walk. Tap a hero, a gym or the boss to open it.</span>`}
/* a row of everyone who is around right now, on every screen */
function crowd(){const el=$("crowd");if(!el)return;const show=joined()&&S.profile&&!S.editing&&S.game&&S.tab!=="crew";el.hidden=!show;if(!show)return;const L=online();
  el.innerHTML=`<button type="button" data-crew="goto" data-v="gym"><span class="faces">${L.slice(0,6).map(c=>face(c,"mini")).join("")}</span><span>${L.length?`<b class="on">● ${L.length}</b> here now`:"Open the world"}</span></button>`}
function fiveBtn(c,acts){return fivedRecently(c.id,acts)?`<span class="small muted" aria-label="High five sent">✋ sent</span>`:`<button type="button" class="five" data-crew="five" data-id="${esc(c.id)}" aria-label="High-five ${esc(c.name)}">✋</button>`}

function vFeed(cards,acts){const by=Object.fromEntries(cards.map(c=>[c.id,c])),L=feed(cards,today());if(!L.length)return `<div class="pnl flat"><p class="empty">Nothing yet. Finished workouts, records, level-ups and boss wins show up here.</p></div>`;
  return L.slice(0,S.crewMore||15).map(p=>{const R=reactionsOn(p.key,acts),mine=(acts[S.uid].react[p.key]||{}).e,talk=talkOn(p.key,acts).filter(m=>by[m.by]),open=S.crewOpen===p.key;
    const what=p.k==="workout"?`finished <b>${esc(p.day)}</b>`:p.k==="boss"?`defeated <b>${esc(p.name)}</b>`:`reached <b>LEVEL ${p.lvl}</b>`;
    return `<article class="post ${p.k}"><div class="p-row">${face(p.c,"mini")}<button type="button" class="who" data-crew="open" data-id="${esc(p.c.id)}">${nm(p.c)} ${lv(p.c)}<span class="small muted">${p.d===today()?(p.at?ago(p.at,Date.now()):"today"):p.d===shift(today(),-1)?"yesterday":fmtDate(p.d)}${p.gym?" · "+esc(p.gym):""}</span></button></div>
      <p>${p.k==="workout"?"":p.k==="boss"?"💀 ":"⬆ "}${isMe(p.c.id)?"You":esc(p.c.name)} ${what}</p>
      ${p.k==="workout"?`<div class="facts">${p.mins?`<span><b>${p.mins}</b> min</span>`:""}<span><b>${p.sets}</b> sets</span>${p.vol?`<span><b>${n(p.vol)}</b> kg lifted</span>`:""}<span class="xpt">+${p.x} XP</span></div>${p.prs.length?`<div class="prs">${p.prs.map(x=>`<span class="badge b-pr">PR</span> ${esc(x)}`).join("<br>")}</div>`:""}`:""}
      <div class="row reacts">${Object.entries(REACTS).map(([k,e])=>`<button type="button" data-crew="react" data-key="${esc(p.key)}" data-v="${k}" aria-pressed="${mine===k}" aria-label="${k}${R[k]?", "+R[k].length:""}">${e}${R[k]?` ${R[k].filter(u=>by[u]).length||""}`:""}</button>`).join("")}<button type="button" data-crew="talk" data-key="${esc(p.key)}" aria-expanded="${open}">💬${talk.length?" "+talk.length:""}</button></div>
      ${open?`<div class="talk">${talk.map(m=>`<div><span><b>${isMe(m.by)?"You":esc(by[m.by].name)}</b> ${esc(m.x)}</span>${isMe(m.by)?`<button type="button" data-crew="untalk" data-key="${esc(p.key)}" data-id="${esc(m.id)}" aria-label="Delete comment">×</button>`:`<span class="small muted">${ago(m.t,Date.now())}</span>`}</div>`).join("")}
        <form class="add" data-crewform="talk" data-key="${esc(p.key)}"><input id="talk-in" maxlength="200" value="${esc(S.crewDraft||"")}" placeholder="Say something nice" aria-label="Comment" autocomplete="off"><button class="btn small" type="submit">SEND</button></form></div>`:""}</article>`}).join("")+(L.length>(S.crewMore||15)?btn("more","SHOW MORE",{}):"")}

function vRanks(cards){const b=BOARDS[S.crewBoard]?S.crewBoard:"x",ch=gymChoices(cards),sc=ch.some(x=>x[0]===S.crewScope)?S.crewScope:"";const L=rankings(sc?cards.filter(c=>c.gyms.some(g=>gymKey(g)===sc)):cards,b,today());
  const unit={x:"XP",w:"",level:"",streak:"wk",big3:"kg"}[b];const max=L.length?L[0].v:1;
  return `<div class="pnl"><div class="seg" role="group" aria-label="Ranking">${Object.entries(BOARDS).map(([k,l])=>`<button type="button" data-crew="board" data-v="${k}" aria-pressed="${k===b}">${l}</button>`).join("")}</div>
    <select id="crew-scope" aria-label="Show"><option value="">All gyms</option>${ch.map(([k,g])=>`<option value="${esc(k)}" ${k===sc?"selected":""}>${esc(g)}</option>`).join("")}</select>
    ${L.length?`<ol class="ranks">${L.map(r=>`<li class="${isMe(r.c.id)?"me":""}"><span class="pos p${r.pos}">${r.pos}</span>${face(r.c,"mini")}<button type="button" class="who" data-crew="open" data-id="${esc(r.c.id)}">${nm(r.c)} ${lv(r.c)}<span class="meter gold"><i style="width:${Math.max(4,Math.round(r.v/max*100))}%"></i></span></button><span class="val">${n(r.v)}<small> ${unit}</small></span></li>`).join("")}</ol>`:`<p class="empty">Nobody has scored here yet.</p>`}
    <span class="small muted">${{x:"XP from sets and records since Monday. Food and weigh-ins don't count here.",w:"Workouts since Monday.",level:"Lifetime level.",streak:"Weeks in a row on target.",big3:"Best estimated squat + bench + deadlift. People who hide their lifts aren't listed."}[b]}</span></div>`}

function vDuels(cards,acts){const L=duelsFor(S.uid,cards,acts,today(),Date.now());const free=cards.filter(c=>!isMe(c.id)&&!L.some(d=>d.st!=="over"&&(d.from===c.id||d.to===c.id)));
  let h=L.map(d=>{const mineA=d.from===S.uid,me=mineA?d.a:d.b,op=mineA?d.b:d.a,mv=mineA?d.pa:d.pb,ov=mineA?d.pb:d.pa,tot=Math.max(1,mv+ov);
    if(d.st==="wait")return `<div class="pnl flat"><div class="p-row">${face(op,"mini")}<div class="who">${nm(op)} ${lv(op)}<span class="small muted">${METRICS[d.m]}, 7 days</span></div></div>${mineA?`<div class="row between"><span class="small muted">Waiting for an answer</span>${btn("dropduel","TAKE BACK",{id:d.id,to:d.to})}</div>`:`<div class="row">${btn("answer","⚔ ACCEPT",{key:d.key,v:"yes"},"")}${btn("answer","NOT NOW",{key:d.key,v:"no"})}</div>`}</div>`;
    const res=d.st==="over"?(d.win?(d.win===S.uid?"YOU WON":`${esc(op.name)} WON`):"DRAW"):`${d.left} DAY${d.left===1?"":"S"} LEFT`;
    return `<div class="pnl ${d.st==="over"?"flat":""}"><div class="row between"><span class="label">${METRICS[d.m]}</span><b class="${d.win===S.uid&&d.st==="over"?"xpt":""}">${res}</b></div><div class="vs">${face(me)}<div><div class="score"><b>${n(mv)}</b><span>VS</span><b>${n(ov)}</b></div><div class="tug"><i style="width:${mv+ov?Math.round(mv/tot*100):50}%"></i></div><div class="row between small"><span>You</span><span>${esc(op.name)}${demo(op)}</span></div></div>${face(op,"flip")}</div></div>`}).join("");
  h+=`<div class="pnl flat"><h2>START A DUEL</h2><p class="small muted">Seven days, one number. It starts the day they accept.</p><div class="seg" role="group" aria-label="What counts">${Object.entries(METRICS).map(([k,l])=>`<button type="button" data-crew="metric" data-v="${k}" aria-pressed="${k===(S.duelM||"x")}">${l}</button>`).join("")}</div>
    ${free.length?`<div class="list">${free.map(c=>row(c,`${sum(c,monday(today()),today(),S.duelM||"x")} ${metricName(S.duelM||"x")} this week`,btn("duel","⚔ DUEL",{id:c.id},""))).join("")}</div>`:`<p class="empty">${L.length?"You're already up against everyone.":"Nobody to challenge yet. Invite a friend."}</p>`}</div>`;return h}

function vInbox(cards,acts,box){const s=S.inboxSeen??((S.social||{}).seen||0);return `<div class="pnl flat"><h2>INBOX</h2>${box.length?`<div class="list">${box.map(i=>`<div class="p-row ${i.t>s?"new":""}">${face(i.c,"mini")}<button type="button" class="who" data-crew="${i.tab?"goto":"open"}" data-v="${i.tab}" data-id="${esc(i.c.id)}"><span><b>${esc(i.c.name)}</b>${demo(i.c)} ${esc(i.x)}</span><span class="small muted">${ago(i.t,Date.now())}</span></button></div>`).join("")}</div>`:`<p class="empty">High fives, reactions, comments and duel invites land here.</p>`}</div>`}

/* ---------- join, invite, settings ---------- */
const OPTS=[["live","Show when I'm training","Others see your workout, set count and current exercise until you finish."],["feed","Post my workouts and wins","Finished workouts, records, level-ups and boss wins appear in the feed."],["lifts","Show my lifts","Best squat, bench and deadlift, record weights and total kg lifted."]];
/* asked with no answer filled in on the public site, because strangers can see it */
const GYM_OPT=[[true,"Show my gym","People see which gym you train at and, during a workout, that you're there. Your hero stands at that gym on the map."],[false,"Hide my gym","You're in the world with your hero and level, but nobody sees where you train."]];
function gymShare(sh){return `<div class="field" role="radiogroup" aria-label="Your gym"><span class="label">Can players you don't know see your gym?</span>${GYM_OPT.map(([v,l,d])=>`<label class="opt"><input type="radio" name="cs-gym" data-crewgym="${v}" ${sh.gym===v?"checked":""}><span><b>${l}</b><br><span class="small muted">${d}</span></span></label>`).join("")}</div>`}
function optsHTML(sh){return gymShare(sh)+`<div class="list">${OPTS.map(([k,l,d])=>`<label class="opt"><input type="checkbox" id="cs-${k}" data-crewopt="${k}" ${sh[k]?"checked":""}><span><b>${l}</b><br><span class="small muted">${d}</span></span></label>`).join("")}</div>`}
function gymPicks(sel){return `<div class="field"><span class="label">Where do you train?</span><div class="seg">${gymList().map((g,i)=>`<button type="button" data-crew="mygym" data-v="${i}" aria-pressed="${sel.includes(g)}">${esc(g)}</button>`).join("")}</div><form class="add" data-crewform="gym"><input id="cg-new" list="crew-gyms" maxlength="40" placeholder="Another gym" aria-label="Add a gym"><button class="btn small alt" type="submit">ADD</button></form></div>`}
const NEVER=`<p class="small muted">Never shared: bodyweight, waist, food, photos, workout notes and coach chat. Your hero, place on the map, level, streak, number of sets per day and whether you have the app open are always visible to people in the crew.</p>`;
function joinPanel(){const j=S.crewJoin=S.crewJoin||{share:{...share()},gyms:myGyms().length||!SITE?myGyms():gymList().slice(0,1)};
  return `<div class="pnl join"><canvas class="scene" id="join-cv" width="160" height="112" aria-label="Your hero in the gym"></canvas><h2>${SITE?"ENTER THE WORLD":"TRAIN WITH YOUR CREW"}</h2><p>One world where every hero is always there. Walk around, chat, and see who is training right now and at which gym. High-five them, race them for the week, and beat raid bosses with your group.</p>
    ${gymPicks(j.gyms)}${optsHTML(j.share)}${NEVER}<button type="button" class="btn" data-crew="join">${SITE?"JOIN THE WORLD":"JOIN THE CREW"}</button><span class="small muted">Nobody sees anything until you tap this. You can leave any time.</span></div>`}
/* The app can't let anyone in by itself: the owner has to add each person under Share. So the owner sees that step first, and everyone else is told to ask. */
function inviteText(g){if(SITE)return `Train with me in Iron Quest! You log your workouts, level up a pixel hero and share one world with everyone else.${g?` Then join my raid group "${g.name}": open CREW, then Raid.`:""}\n\n${location.origin}`;const u=(document.querySelector('meta[name="iq:url"]')||{}).content||"";return `Train with me in Iron Quest! You log your workouts, level up a pixel hero and see who's at the gym with you.${g?` Then join my raid group "${g.name}": open CREW, then Raid.`:""}\n\n1. Open ${u} and sign in to Claude (a free account works).\n2. Create your hero.\n3. Tap CREW, then JOIN THE CREW.`}
function openInvite(withGroup){const g=withGroup?group():null,mine=g&&g.lead===S.uid;const own=S.owner!==false;
  sheet("invite"+(g?":g":""),`<h2 id="sheet-h">${g?`Invite to ${esc(g.name)}`:"Invite friends"}</h2>
    <ol class="steps">${SITE?"":`<li><b>${own?"Let them in":"Ask the app owner to let them in"}</b><span class="small">${own?"Close this and open <b>Share</b> at the top of the page. Add your friend's email and choose <b>Editor</b>. Without this step the link won't work for them.":"Only the owner can do this: Share, add your friend's email, choose Editor. Send the owner that email first."}</span>${own?`<span class="small muted">Editors can also change the app itself, so invite people you trust.</span>`:""}</li>`}
    <li><b>Send them this</b><textarea id="inv-txt" readonly rows="8">${esc(inviteText(g))}</textarea>${btn("copyinv","COPY MESSAGE",{},"")}</li>
    ${mine?`<li><b>Bring them into the group</b><span class="small">${g.open?"Your group is open, so they can join as soon as they're in the crew.":"When they join the crew, tap INVITE next to their name. Or open the group so they can walk in."}</span>${g.open?"":btn("openup","OPEN THE GROUP",{})}</li>`:""}</ol>
    <button type="button" class="btn alt" data-crew="close">CLOSE</button>`)}
function vSettings(cards){const mutes=(S.social.mutes||[]);
  return `<div class="pnl flat"><h2>WHAT OTHERS SEE</h2>${optsHTML(share())}${gymPicks(myGyms())}${NEVER}${btn("open","SEE MY CARD",{id:S.uid})}</div>
    ${mutes.length?`<div class="pnl flat"><h2>HIDDEN PLAYERS</h2><div class="list">${mutes.map(id=>`<div class="item"><span>${esc((S.crew&&S.crew[id]&&S.crew[id].name)||id.replace("demo-",""))}</span>${btn("unmute","SHOW AGAIN",{id})}</div>`).join("")}</div></div>`:""}
    ${TEST?`<div class="pnl flat"><h2>DEMO PLAYERS</h2><p class="small muted">Seven made-up people so you can try the crew before friends join. Only you see them, and they never change your XP.</p>${btn("demo",demoOn()?"TURN OFF":"TURN ON",{})}</div>`:""}
    <div class="pnl flat">${btn("invite","+ INVITE FRIENDS",{},"")}${S.leaveAsk?`<div class="banner"><p>Leave the crew? Your card, comments and duels are deleted. Your training log stays.</p><div class="row" style="margin-top:10px">${btn("leave","YES, LEAVE",{v:"yes"},"")}${btn("leave","STAY",{v:"no"})}</div></div>`:btn("leave","LEAVE THE CREW",{})}</div>`}

/* ---------- player card ---------- */
let sheetFocus=null;
function sheet(id,html){closeSheet();sheetFocus=document.activeElement;const el=document.createElement("div");el.id="sheet";el.className="celebrate";el.dataset.k=id;el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-labelledby","sheet-h");el.innerHTML=`<div class="cbox" tabindex="-1">${html}</div>`;
  el.onclick=e=>{if(e.target===el)closeSheet()};
  el.onkeydown=e=>{if(e.key==="Escape"){closeSheet();return}if(e.key!=="Tab")return;const bs=[...el.querySelectorAll("button,select,textarea,.floor")];const a=document.activeElement;if(e.shiftKey?(a===bs[0]||!bs.includes(a)):a===bs[bs.length-1]){e.preventDefault();bs[e.shiftKey?bs.length-1:0].focus()}};
  document.body.appendChild(el);drawCrew(el);el.querySelector(".cbox").focus()}
function closeSheet(){const el=$("sheet");if(!el)return;el.remove();if(sheetFocus&&sheetFocus.isConnected)sheetFocus.focus();sheetFocus=null}
function playerHTML(id){const cards=crewCards(),c=cards.find(x=>x.id===id);if(!c)return "";const me=cards.find(x=>isMe(x.id)),self=isMe(id),acts=crewActs(),now=Date.now(),t=today(),mon=monday(t);
  const shared=me?c.gyms.filter(g=>me.gyms.some(x=>gymKey(x)===gymKey(g))):[];const duel=duelsFor(S.uid,cards,acts,t,now).find(d=>d.st!=="over"&&(d.from===id||d.to===id));
  const lift=(l,k)=>{const a=c.lifts[k],b=me&&me.lifts?me.lifts[k]:0,m=Math.max(a,b,1);return `<div class="cmp"><span>${l}</span><div><div class="meter gold"><i style="width:${a/m*100}%"></i></div>${self||!b?"":`<div class="meter"><i style="width:${b/m*100}%"></i></div>`}</div><span><b>${a||"–"}</b>${self||!b?"":`<br><small>you ${b}</small>`}</span></div>`};
  return `<canvas class="scene" width="160" height="112" data-hero="${esc(id)}" aria-hidden="true"></canvas><div class="row between"><h2 id="sheet-h">${esc(c.name)}${demo(c)}</h2>${lv(c)}</div><span class="rank" style="color:${RANK_COL[c.rank]||""}">${esc(c.rank)} · ${esc(c.build)}</span>
    ${isLive(c,now)?`<div class="note">Training now: <b>${esc(c.live.day)}</b>${atG(c)}. ${c.live.sets} sets${c.live.ex?`, on ${esc(c.live.ex)}`:""}. Last seen ${ago(c.live.at,now)}.</div>`:""}
    <div class="sumrow three"><div><b>${sum(c,mon,t,"w")}</b><span>this week</span></div><div><b>${sum(c,mon,t,"s")}</b><span>sets</span></div><div><b>${c.streak}</b><span>week streak</span></div></div>
    ${c.gyms.length?`<span class="small">${esc(c.gyms.join(", "))}${!self&&shared.length?`<br><b style="color:var(--hp)">You share ${shared.length===1?"a gym":shared.length+" gyms"}</b>`:""}</span>`:""}
    ${c.lifts?`<div class="lifts"><span class="label">Best lifts, est. 1-rep max kg</span>${lift("Squat","squat")}${lift("Bench","bench")}${lift("Deadlift","deadlift")}</div>`:`<span class="small muted">Lifts are hidden.</span>`}
    ${c.gear.length?`<span class="small muted">Wearing: ${esc(c.gear.map(g=>item(g).name).join(", "))}</span>`:""}
    ${self?`<span class="small muted">This is what others see.</span>`:`<div class="row">${fivedRecently(id,acts)?btn("","✋ SENT",{},"alt").replace("<button","<button disabled"):btn("five","✋ HIGH FIVE",{id},"")}${duel?btn("goto","⚔ SEE DUEL",{v:"duels"}):btn("duel","⚔ DUEL",{id})}${btn("mute",S.muteAsk===id?"TAP TO HIDE":"HIDE",{id})}${SITE?btn("report",S.reportAsk===id?"TAP TO REPORT":"REPORT",{id}):""}</div>`}
    <button type="button" class="btn alt" data-crew="close">CLOSE</button>`}
function openPlayer(id){const h=playerHTML(id);if(h)sheet("p:"+id,h)}

/* ---------- drawing and refresh ---------- */
let bg=false;
function drawCrew(root){if(!root){crowd();startWorld();const l=$("world-log");if(l)l.scrollTop=l.scrollHeight}(root||document).querySelectorAll("canvas[data-boss]").forEach(cv=>drawBoss(cv,+cv.dataset.boss));const cvs=(root||document).querySelectorAll("canvas[data-hero]");if($("join-cv"))drawHero($("join-cv"),S.game.lvl,0,0);
  if(cvs.length){const by=Object.fromEntries(crewCards().map(c=>[c.id,c]));cvs.forEach(cv=>{const c=by[cv.dataset.hero];if(!c)return;const gear={};for(const g of c.gear){const it=item(g);if(it)gear[it.slot]=it}drawHero(cv,c.lvl,0,0,c.look,{build:c.tier,gear})});
    if(!bg){bg=true;gymBackdrop().then(c=>document.documentElement.style.setProperty("--gym",`url(${c.toDataURL()})`)).catch(()=>{bg=false})}}
  document.querySelectorAll(".floor").forEach(f=>{if(S.floorX)f.scrollLeft=S.floorX});badge();
  if(!root){let dl=$("crew-gyms");if(joined()&&!dl){dl=document.createElement("datalist");dl.id="crew-gyms";document.body.appendChild(dl)}if(dl){const mine=new Set(gymList().map(gymKey));dl.innerHTML=gymDirectory(crewCards()).filter(g=>!mine.has(g.key)).map(g=>`<option value="${esc(g.name)}">`).join("")}
    if(S.tab==="crew"&&S.crewView==="inbox"&&joined()&&unread()){S.inboxSeen=S.inboxSeen??S.social.seen;setTimeout(()=>{if(unread()){saveSocial({seen:Date.now()});badge()}},0)}}}
function badge(){const b=$("crew-badge");if(!b)return;const u=joined()?unread():0;b.hidden=!u;b.textContent=u>9?"9+":u||""}
/* other people's changes update only the crew parts of the Train screen, so a weight being typed is never lost */
onRefresh(()=>{badge();crowd();if($("crowd"))drawCrew($("crowd"));if(S.tab==="crew"){renderSoft();return}if(S.tab!=="train")return;const a=$("crew-strip"),b=$("crew-now");if(a){a.innerHTML=crewStripIn();drawCrew(a)}if(b){b.innerHTML=crewNowIn();drawCrew(b)}});
document.addEventListener("click",e=>{if(e.target.id==="world-cv")tap(e,(k,v)=>k==="player"?openPlayer(v):k==="raid"?goCrew("raid"):DO.place({dataset:{v}}))});
document.addEventListener("keydown",e=>{if(e.target.id!=="world-cv")return;const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();nudge(...d)}});
document.addEventListener("scroll",e=>{if(e.target.classList&&e.target.classList.contains("floor"))S.floorX=e.target.scrollLeft},true);
document.addEventListener("toggle",e=>{if(e.target.classList&&e.target.classList.contains("strip"))S.stripShut=!e.target.open;},true);

/* ---------- events: one listener for every crew button, in the tab, the workout and the dialogs ---------- */
function goCrew(v){closeSheet();S.tab="crew";S.crewView=v;S.inboxSeen=null;S.leaveAsk=S.groupAsk=false;S.muteAsk=S.kickAsk=null;try{localStorage.setItem("iq_tab","crew")}catch(_){}window.scrollTo(0,0);render()}
const reopen=()=>{const el=$("sheet");if(!el)return;const k=el.dataset.k;if(k.startsWith("p:"))openPlayer(k.slice(2))};
const DO={view:b=>goCrew(b.dataset.v),goto:b=>goCrew(b.dataset.v),open:b=>openPlayer(b.dataset.id),close:closeSheet,
  five:b=>{highFive([b.dataset.id]);reopen()},
  fiveall:b=>{highFive(atGym(crewCards(),b.dataset.gk,Date.now(),today()).live.map(c=>c.id));b.disabled=true},
  react:b=>{b.blur();react(b.dataset.key,b.dataset.v)},talk:b=>{S.crewOpen=S.crewOpen===b.dataset.key?null:b.dataset.key;S.crewDraft="";render();const i=$("talk-in");if(i)i.focus({preventScroll:true})},untalk:b=>uncomment(b.dataset.key,b.dataset.id),more:()=>{S.crewMore=(S.crewMore||15)+15;render()},
  board:b=>{S.crewBoard=b.dataset.v;render()},metric:b=>{S.duelM=b.dataset.v;render()},
  planform:b=>{S.crewPlan=b.dataset.v?null:{d:today(),time:"18:00",note:""};render()},dropplan:b=>dropPlan(b.dataset.id),joinplan:b=>joinPlan(b.dataset.key),
  duel:b=>{if(challenge(b.dataset.id,S.duelM||"x")){toast("⚔ CHALLENGE SENT");goCrew("duels")}},answer:b=>answerDuel(b.dataset.key,b.dataset.v==="yes"),dropduel:b=>dropDuel(b.dataset.id,b.dataset.to),
  claim:()=>{claimRaid();render()},ginvite:b=>{inviteTo(b.dataset.id)},gjoin:b=>{if(joinGroup(b.dataset.key))toast("YOU'RE IN THE GROUP",true)},gskip:b=>skipInvite(b.dataset.key),fight:b=>{startFight(+b.dataset.v);window.scrollTo(0,0)},
  kick:b=>{const id=b.dataset.id;if(S.kickAsk!==id){S.kickAsk=id;render();return}S.kickAsk=null;kick(id)},leavegroup:()=>{if(!S.groupAsk){S.groupAsk=true;render();return}S.groupAsk=false;leaveGroup()},spot:()=>toggleSpot(),
  mute:b=>{const id=b.dataset.id;if(S.muteAsk!==id){S.muteAsk=id;reopen();return}S.muteAsk=null;closeSheet();mute(id,true);toast("HIDDEN. UNDO IN CREW SETTINGS")},unmute:b=>mute(b.dataset.id,false),
  report:b=>{const id=b.dataset.id;if(S.reportAsk!==id){S.reportAsk=id;reopen();return}S.reportAsk=null;report(id);mute(id,true);closeSheet()},
  demo:()=>{const on=demoOn();saveSocial({demo:!on});S.demoActs=S.demoParty=S.demoFight=null;render()},
  mygym:b=>{const g=gymList()[+b.dataset.v];if(!g)return;const cur=joined()?myGyms():S.crewJoin.gyms;const next=cur.includes(g)?cur.filter(x=>x!==g):[...cur,g];if(joined()){saveSocial({gyms:next});if(myGyms().includes(g)&&!next.includes(g))toast("YOU TRAINED THERE RECENTLY, SO IT STAYS")}else S.crewJoin.gyms=next;render()},
  join:()=>{const j=S.crewJoin;if(!j.gyms.length){toast("PICK AT LEAST ONE GYM");return}if(j.share.gym===undefined){toast("CHOOSE IF OTHERS SEE YOUR GYM");return}join(j.share,j.gyms);S.crewJoin=null;S.crewView="gym";S.crewGym=null;window.scrollTo(0,0);toast("WELCOME TO THE CREW!",true);render()},
  leave:b=>{if(b.dataset.v==="yes"){S.leaveAsk=false;S.crewView="gym";leave();toast("YOU LEFT THE CREW")}else S.leaveAsk=b.dataset.v!=="no";render()},
  emote:b=>emote(b.dataset.v),place:b=>{S.crewGym=b.dataset.v;S.floorX=0;window.scrollTo(0,0);render()},invite:b=>openInvite(!!b.dataset.g),openup:()=>{setOpen(true);openInvite(true)},
  copyinv:()=>{const t=$("inv-txt");navigator.clipboard.writeText(t.value).then(()=>toast("COPIED. PASTE IT IN ANY CHAT")).catch(()=>{t.focus();t.select();toast("SELECTED. PRESS COPY")})}};
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-crew]");if(b&&DO[b.dataset.crew])DO[b.dataset.crew](b)});
document.addEventListener("change",e=>{const t=e.target;if(t.id==="crew-gym"){S.crewGym=t.value;S.floorX=0;t.blur();render()}else if(t.id==="crew-scope"){S.crewScope=t.value;t.blur();render()}
  else if(t.id==="grp-open"){t.blur();setOpen(t.checked)}
  else if(t.dataset&&t.dataset.crewgym){const gym=t.dataset.crewgym==="true";if(joined()){saveSocial({share:{...share(),gym}});publishSoon(100)}else S.crewJoin.share.gym=gym}
  else if(t.dataset&&t.dataset.crewopt){const k=t.dataset.crewopt;if(joined()){saveSocial({share:{...share(),[k]:t.checked}});publishSoon(100)}else S.crewJoin.share[k]=t.checked}});
document.addEventListener("input",e=>{const id=e.target.id;if(id==="say-in")S.sayDraft=e.target.value;else if(id==="talk-in")S.crewDraft=e.target.value;else if(S.crewPlan&&id==="pl-d")S.crewPlan.d=e.target.value;else if(S.crewPlan&&id==="pl-t")S.crewPlan.time=e.target.value;else if(S.crewPlan&&id==="pl-n")S.crewPlan.note=e.target.value});
document.addEventListener("submit",e=>{const f=e.target.dataset&&e.target.dataset.crewform;if(!f)return;e.preventDefault();if(document.activeElement)document.activeElement.blur();
  if(f==="say"){const x=$("say-in").value.trim();if(!x)return;S.sayDraft="";$("say-in").value="";say(x)}
  else if(f==="talk"){const x=$("talk-in").value.trim();if(!x)return;S.crewDraft="";comment(e.target.dataset.key,x)}
  else if(f==="group"){if(makeGroup($("grp-name").value,false))toast("GROUP CREATED",true)}
  else if(f==="gym"){const v=$("cg-new").value;const have=gymList().find(g=>gymKey(g)===gymKey(v));const err=have?"":addGym(v);if(err){toast(err.toUpperCase());return}const g=have||gymName(v);if(joined())saveSocial({gyms:[...new Set([...myGyms(),g])]});else S.crewJoin.gyms=[...new Set([...S.crewJoin.gyms,g])];render()}
  else if(f==="plan"){const p={d:$("pl-d").value,time:$("pl-t").value,gym:$("pl-g").value,day:$("pl-w").value,note:$("pl-n").value.trim()};if(!p.d||p.d<today()||p.d>shift(today(),14)){toast("PICK A DAY IN THE NEXT 2 WEEKS");return}if(!p.time){toast("PICK A TIME");return}if(addPlan(p)){S.crewPlan=null;toast("SESSION POSTED");render()}}});

export {crewNow,crewStrip,drawCrew,gymLine,showLobby,viewCrew};
