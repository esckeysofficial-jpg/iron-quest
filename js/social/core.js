// Crew rules: what a shared card may hold, who is live, rankings, raids, duels, feed and inbox.
// Pure module (no DOM, no app state) so it can be tested in Node.
import {item} from "../game/catalog.js";

const LIVE_MS=60*60000;            // no set for an hour = they forgot to press finish
const KEEP_DAYS=35;                // days of training counts kept on a card (covers a 7-day duel and its result)
const RAID=[100,250,450,700,1000]; // total sets a gym must log in one week for each raid stage
const RAID_NAMES=["Rust Rat","Chalk Wraith","Plate Ogre","Iron Hydra","Gravity Itself"];
const RAID_MIN=10,RAID_XP=50,BUDDY_XP=25;
const REACTS={fire:"🔥",strong:"💪",clap:"👏",crown:"👑"};
/* mid-sentence form */
const metricName=m=>METRICS[m].toLowerCase().replace("xp","XP");
const METRICS={x:"Training XP",w:"Workouts",s:"Sets"};

/* ---------- small helpers ---------- */
const int=(v,lo,hi,d=0)=>{const n=Math.round(+v);return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):d};
/* control and direction-changing characters could garble the text around them */
const str=(v,n)=>(typeof v==="string"||typeof v==="number"?String(v):"").replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069]/g," ").replace(/\s+/g," ").trim().slice(0,n);
const obj=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const isDay=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v));
const utc=d=>{const [y,m,x]=d.split("-").map(Number);return Date.UTC(y,m-1,x)};
function shift(d,n){return new Date(utc(d)+n*864e5).toISOString().slice(0,10)}
function monday(d){return shift(d,-((new Date(utc(d)).getUTCDay()+6)%7))}
/* People type the same gym differently: "Lemon Gym Skanstes", "lemon skanstes ". Case, accents, punctuation and filler words don't count. */
function gymKey(name){const w=str(name,60).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim().split(" ").filter(Boolean);
  const keep=w.filter(x=>!/^(gym|gyms|fitness|club|klubs|sporta|the)$/.test(x));return (keep.length?keep:w).join("-")}
function ago(ts,now){const m=Math.max(0,Math.round((now-ts)/60000));return m<1?"just now":m<60?m+" min ago":m<1440?Math.floor(m/60)+" h ago":m<2880?"yesterday":Math.floor(m/1440)+" days ago"}

/* ---------- cleaning: everything another player saved is untrusted ---------- */
function cleanDays(raw){const days={};for(const [d,v] of Object.entries(obj(raw)).slice(-60)){if(!isDay(d))continue;const q=obj(v),g={};
    for(const [k,n] of Object.entries(obj(q.g)).slice(0,6))if(gymKey(k)===k)g[k]=int(n,0,200);
    days[d]={s:int(q.s,0,200),x:int(q.x,0,5000),w:int(q.w,0,4),g}}return days}
function cleanPost(raw,now){const q=obj(raw),id=str(q.id,90);if(!id||!isDay(q.d)||!["workout","boss","level"].includes(q.k))return null;
  return {id,k:q.k,d:q.d,at:Math.min(now,+q.at||0),day:str(q.day,30),gym:str(q.gym,40),mins:int(q.mins,0,600),sets:int(q.sets,0,200),x:int(q.x,0,5000),vol:int(q.vol,0,500000),
    name:str(q.name,50),lvl:int(q.lvl,0,500),prs:arr(q.prs).slice(0,8).map(x=>str(x,90)).filter(Boolean)}}
function cleanCard(id,raw,now){const r=obj(raw),name=str(r.name,20);if(!name)return null;
  const lk=obj(r.look),L=obj(r.lifts),lv=obj(r.live);
  return {id,name,lvl:int(r.lvl,1,500,1),rank:str(r.rank,14)||"ROOKIE",tier:int(r.tier,0,9),build:str(r.build,20),streak:int(r.streak,0,2000),
    look:{skin:int(lk.skin,0,3,1),hair:int(lk.hair,0,3,1),outfit:int(lk.outfit,0,3),style:lk.style==="long"?"long":"short",top:!!lk.top},
    gear:arr(r.gear).slice(0,11).map(x=>str(x,60)).filter(x=>item(x)),
    gyms:[...new Map(arr(r.gyms).slice(0,12).map(x=>str(x,40)).filter(x=>gymKey(x)).map(x=>[gymKey(x),x])).values()],
    days:cleanDays(r.days),lifts:r.lifts?{squat:int(L.squat,0,700),bench:int(L.bench,0,600),deadlift:int(L.deadlift,0,700)}:null,
    live:str(lv.gym,40)&&+lv.at>0?{id:str(lv.id,80),gym:str(lv.gym,40),day:str(lv.day,30),started:Math.min(now,+lv.started||+lv.at),at:Math.min(now,+lv.at),sets:int(lv.sets,0,200),ex:str(lv.ex,70)}:null,
    feed:arr(r.feed).slice(0,20).map(p=>cleanPost(p,now)).filter(Boolean)}}
function blankActs(){return {fives:[],react:{},talk:[],plans:[],joins:{},duels:[],answers:{},spot:""}}
function cleanActs(raw,now){const r=obj(raw),t=v=>Math.min(now,+v||0),a=blankActs();
  a.fives=arr(r.fives).slice(-60).map(obj).map(f=>({to:str(f.to,80),t:t(f.t)})).filter(f=>f.to&&f.t);
  for(const [k,v] of Object.entries(obj(r.react)).slice(-300))if(Object.hasOwn(REACTS,obj(v).e))a.react[k]={e:v.e,t:t(v.t)};
  a.talk=arr(r.talk).slice(-120).map(obj).map(m=>({id:str(m.id,40),on:str(m.on,180),x:str(m.x,200),t:t(m.t)})).filter(m=>m.id&&m.on&&m.x);
  a.plans=arr(r.plans).slice(-10).map(obj).map(p=>({id:str(p.id,40),d:p.d,time:/^\d{2}:\d{2}$/.test(p.time)?p.time:"",gym:str(p.gym,40),day:str(p.day,30),note:str(p.note,100),t:t(p.t)})).filter(p=>p.id&&isDay(p.d)&&p.time&&gymKey(p.gym));
  for(const [k,v] of Object.entries(obj(r.joins)).slice(-60))a.joins[k]=t(v);
  a.duels=arr(r.duels).slice(-20).map(obj).map(d=>({id:str(d.id,40),to:str(d.to,80),m:Object.hasOwn(METRICS,d.m)?d.m:"x",t:t(d.t)})).filter(d=>d.id&&d.to);
  for(const [k,v] of Object.entries(obj(r.answers)).slice(-60))a.answers[k]={a:obj(v).a==="yes"?"yes":"no",d:isDay(obj(v).d)?v.d:"",t:t(obj(v).t)};
  a.spot=str(r.spot,80);return a}
/* keep my own document small: old things drop off by themselves */
function pruneActs(a,today){const at=v=>typeof v==="number"?v:v.t;const newest=(o,n)=>Object.fromEntries(Object.entries(o).sort((x,y)=>at(y[1])-at(x[1])).slice(0,n));
  return {...a,fives:a.fives.slice(-40),react:newest(a.react,200),talk:a.talk.slice(-80),plans:a.plans.filter(p=>p.d>=today).slice(-8),joins:newest(a.joins,40),duels:a.duels.slice(-15),answers:newest(a.answers,40)}}

/* ---------- who is here ---------- */
function isLive(c,now){return !!(c&&c.live&&now-c.live.at<LIVE_MS)}
function lastAtGym(c,gk){return Object.keys(c.days).filter(d=>c.days[d].g[gk]).sort().pop()||""}
/* people for one gym: training now first, then whoever trained there in the last 14 days, then people who only list it */
function atGym(cards,gk,now,today){const from=shift(today,-14),live=[],regular=[],listed=[];
  for(const c of cards){if(isLive(c,now)&&gymKey(c.live.gym)===gk){live.push(c);continue}
    const last=lastAtGym(c,gk);if(last>=from)regular.push({c,last});else if(c.gyms.some(g=>gymKey(g)===gk))listed.push(c)}
  live.sort((a,b)=>a.live.started-b.live.started);regular.sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:b.c.lvl-a.c.lvl);listed.sort((a,b)=>b.lvl-a.lvl);return {live,regular,listed}}
/* every gym anyone uses, one entry per place, with the most common spelling */
function gymDirectory(cards){const m=new Map();for(const c of cards)for(const g of c.gyms){const k=gymKey(g);const e=m.get(k)||{key:k,n:0,names:{}};e.n++;e.names[g]=(e.names[g]||0)+1;m.set(k,e)}
  return [...m.values()].map(e=>({key:e.key,n:e.n,name:Object.entries(e.names).sort((a,b)=>b[1]-a[1])[0][0]})).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name))}

/* ---------- counts, rankings, raids, duels ---------- */
function sum(c,from,to,m,gk){let n=0;for(const [d,v] of Object.entries(c.days)){if(d<from||d>to)continue;if(!gk)n+=v[m];else if(v.g[gk])n+=m==="s"?v.g[gk]:v[m]}return n}
const BOARDS={x:"Week XP",w:"Workouts",level:"Level",streak:"Streak",big3:"Big 3"};
function rankings(cards,board,today){const mon=monday(today);
  const val=c=>board==="level"?c.lvl:board==="streak"?c.streak:board==="big3"?(c.lifts?c.lifts.squat+c.lifts.bench+c.lifts.deadlift:0):sum(c,mon,today,board);
  const rows=cards.map(c=>({c,v:val(c)})).filter(r=>r.v>0).sort((a,b)=>b.v-a.v||b.c.lvl-a.c.lvl||a.c.name.localeCompare(b.c.name));
  let p=0;rows.forEach((r,i)=>{if(!i||r.v!==rows[i-1].v)p=i+1;r.pos=p});return rows}
/* The gym's weekly raid: every working set logged there this week is one hit. The targets are fixed, so a win is never taken back when someone new joins. */
function raid(cards,gk,today){const mon=monday(today);const rows=cards.map(c=>({c,n:sum(c,mon,today,"s",gk)})).filter(r=>r.n>0).sort((a,b)=>b.n-a.n);
  const total=rows.reduce((a,r)=>a+r.n,0),beaten=RAID.filter(x=>total>=x).length,i=Math.min(beaten,RAID.length-1),lo=i?RAID[i-1]:0;
  return {key:mon+"|"+gk,total,beaten,all:beaten===RAID.length,stage:i+1,name:RAID_NAMES[i],hp:RAID[i]-lo,hit:Math.min(RAID[i]-lo,total-lo),rows}}
function duelState(d,ans,a,b,today){if(!ans)return {st:"wait"};if(ans.a!=="yes"||!ans.d)return {st:"no"};const end=shift(ans.d,6);
  const pa=sum(a,ans.d,end,d.m),pb=sum(b,ans.d,end,d.m),over=today>end;
  return {st:over?"over":"on",start:ans.d,end,pa,pb,left:over?0:Math.round((utc(end)-utc(today))/864e5)+1,win:pa===pb?"":pa>pb?a.id:b.id}}
/* duels that involve me, newest first; one nobody answered in 7 days, or that ended over a week ago, drops off */
function duelsFor(me,cards,acts,today,now){const by=Object.fromEntries(cards.map(c=>[c.id,c])),out=[];
  for(const [from,A] of Object.entries(acts))for(const d of A.duels){if(from!==me&&d.to!==me)continue;const a=by[from],b=by[d.to];if(!a||!b||a===b)continue;
    const s=duelState(d,(acts[d.to]||blankActs()).answers[from+"|"+d.id],a,b,today);
    if(s.st==="no"||(s.st==="wait"&&now-d.t>7*864e5)||(s.st==="over"&&today>shift(s.end,7)))continue;out.push({...d,from,key:from+"|"+d.id,a,b,...s})}
  return out.sort((x,y)=>y.t-x.t)}

/* ---------- feed and inbox ---------- */
function feed(cards,today){const from=shift(today,-21),to=shift(today,1);
  return cards.flatMap(c=>c.feed.filter(p=>p.d>=from&&p.d<=to).map(p=>({...p,c,key:c.id+"|"+p.id}))).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.at-a.at).slice(0,60)}
function reactionsOn(key,acts){const o={};for(const [u,a] of Object.entries(acts)){const r=a.react[key];if(r)(o[r.e]=o[r.e]||[]).push(u)}return o}
function talkOn(key,acts){return Object.entries(acts).flatMap(([u,a])=>a.talk.filter(m=>m.on===key).map(m=>({...m,by:u}))).sort((a,b)=>a.t-b.t)}
function plansOpen(cards,acts,today){const by=Object.fromEntries(cards.map(c=>[c.id,c])),to=shift(today,14);
  return Object.entries(acts).flatMap(([u,a])=>by[u]?a.plans.filter(p=>p.d>=today&&p.d<=to).map(p=>({...p,by:u,c:by[u],key:u+"|"+p.id,ins:Object.keys(acts).filter(x=>x!==u&&by[x]&&acts[x].joins[u+"|"+p.id]).map(x=>by[x])})):[]).sort((a,b)=>a.d+a.time<b.d+b.time?-1:1)}
/* what others did towards me, newest first; built from their own documents, so nobody can write into my inbox */
function inbox(me,cards,acts){const by=Object.fromEntries(cards.map(c=>[c.id,c])),out=[],mine=k=>k.startsWith(me+"|");
  const post=k=>{const p=(by[me]?by[me].feed:[]).find(x=>me+"|"+x.id===k);return !p?"":p.k==="workout"?p.day+" workout":p.k==="boss"?"win over "+p.name:"level "+p.lvl};
  const plan=k=>{const p=(acts[me]?acts[me].plans:[]).find(x=>me+"|"+x.id===k);return p?p.day+" at "+p.gym:""};
  for(const [u,a] of Object.entries(acts)){const c=by[u];if(u===me||!c)continue;const add=(k,t,x,tab)=>out.push({c,k,t,x,tab});
    for(const f of a.fives)if(f.to===me)add("five",f.t,"high-fived you","");
    for(const [k,r] of Object.entries(a.react))if(mine(k)&&post(k))add("react",r.t,`reacted ${REACTS[r.e]} to your ${post(k)}`,"feed");
    for(const m of a.talk)if(mine(m.on)&&post(m.on))add("talk",m.t,`on your ${post(m.on)}: “${m.x}”`,"feed");
    for(const [k,t] of Object.entries(a.joins))if(mine(k)&&plan(k))add("join",t,`is in for ${plan(k)}`,"gym");
    for(const d of a.duels)if(d.to===me)add("duel",d.t,`challenged you: ${metricName(d.m)}, 7 days`,"duels");
    for(const [k,v] of Object.entries(a.answers))if(mine(k))add("duel",v.t,v.a==="yes"?"accepted your duel":"declined your duel","duels")}
  return out.sort((a,b)=>b.t-a.t).slice(0,40)}

/* ---------- bonus XP, kept in my private document ---------- */
function crewXP(soc){const s=obj(soc),out=[];
  for(const v of Object.values(obj(s.claims)))if(isDay(obj(v).d)&&+v.n>0)out.push({d:v.d,x:RAID_XP*int(v.n,0,RAID.length),t:"Gym raid"+(str(v.g,40)?" · "+str(v.g,40):"")});
  for(const v of Object.values(obj(s.buddy)))if(isDay(obj(v).d))out.push({d:v.d,x:BUDDY_XP,t:"Trained with "+(str(v.n,20)||"a buddy")});return out}

export {BOARDS,BUDDY_XP,KEEP_DAYS,LIVE_MS,METRICS,RAID,RAID_MIN,RAID_XP,REACTS,ago,atGym,blankActs,cleanActs,cleanCard,crewXP,duelsFor,feed,gymDirectory,gymKey,inbox,isLive,metricName,monday,plansOpen,pruneActs,raid,rankings,reactionsOn,shift,str,sum,talkOn};
