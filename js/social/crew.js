// Crew state: what I share, what others share, and every action (high five, react, comment, plan, duel, raid claim).
// Shared documents: crew/<me> is my card, rebuilt from my own log, so it can always be recreated.
//                   crewacts/<me> is what I did towards others. Everyone reads both; only I can write mine.
// Private document: data/users/<me>/social holds my settings, hidden players and crew XP.
import {$,S} from "../core/state.js";
import {SITE} from "../core/site.js";
import {clone,sid,toast,today} from "../core/util.js";
import {enqueue,save} from "../core/sync.js";
import {gymList,mainGym,work} from "../game/stats.js";
import {worn} from "../game/wallet.js";
import {celebrate} from "../game/celebrate.js";
import {demoActs,demoCards,isDemo} from "./demo.js";
import {BOSSES,BUDDY_XP,GROUP_MAX,KEEP_DAYS,blankActs,cleanActs,cleanCard,fight,groups,gymKey,inbox,isLive,myGroup,pruneActs,shift,str,unlocked} from "./core.js";

const TEST=!!document.querySelector('meta[name="iq:test"]');
/* gym:false hides where I train. On the public site it starts undefined, so joining asks and never assumes. */
const SHARE={live:true,lifts:true,feed:true,gym:SITE?undefined:true};
const hideGym=c=>({...c,gyms:[],days:Object.fromEntries(Object.entries(c.days).map(([d,v])=>[d,{...v,g:{}}])),live:c.live?{...c.live,gym:""}:null,feed:c.feed.map(p=>p.gym?{...p,gym:""}:p)});
const isMe=id=>id===S.uid;
const joined=()=>!!(S.social&&S.social.joined&&S.uid);
const share=()=>({...SHARE,...((S.social||{}).share||{})});
const demoOn=()=>TEST&&joined()&&(S.social.demo??true);
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* ---------- my card, built from my own log ---------- */
/* Never on the card: bodyweight, waist, food, photos, notes, coach chat, warm-ups. */
function myGyms(){const L=gymList();const from=shift(today(),-KEEP_DAYS);const used=Object.values(S.workouts).filter(w=>w.date>=from&&(w.exercises||[]).some(e=>(e.sets||[]).length)).map(w=>w.gym||mainGym());
  const pick=(S.social&&S.social.gyms)||[];return [...new Set([...pick.filter(g=>L.includes(g)),...used])]}
function myLive(){const t=today();const open=Object.values(S.workouts).filter(w=>!w.finished&&w.started&&(w.date===t||Date.now()-Date.parse(w.started)<6*36e5)).sort((a,b)=>(b.lt||0)-(a.lt||0))[0];if(!open)return null;
  const ex=(open.exercises||[]).filter(e=>work(e.sets).length);
  return {id:sid(open.date,open.day),gym:open.gym||mainGym(),day:open.day,started:Date.parse(open.started),at:open.lt||Date.parse(open.started),sets:ex.reduce((a,e)=>a+work(e.sets).length,0),ex:ex.length?ex[ex.length-1].key:""}}
const WEIGHT_BOSS=/^(Scale Slime|Mass Titan)$/;
function myFeed(sh,from){const g=S.game,out=[];const ev=g.events||[];
  for(const w of Object.values(S.workouts)){if(w.date<from||(!w.finished&&w.date>=today()))continue;const ex=(w.exercises||[]).filter(e=>work(e.sets).length);if(!ex.length)continue;const id=sid(w.date,w.day);
    const prs=ev.filter(e=>e.pr&&e.w===id);const sets=ex.reduce((a,e)=>a+work(e.sets).length,0);
    out.push({id,k:"workout",d:w.date,at:Date.parse(w.ended)||w.lt||0,day:w.day,gym:w.gym||mainGym(),mins:w.started&&w.ended?Math.min(600,Math.round((Date.parse(w.ended)-Date.parse(w.started))/60000)):0,sets,x:ev.filter(e=>e.w===id).reduce((a,e)=>a+e.x,0),
      vol:sh.lifts?Math.round(ex.reduce((a,e)=>a+work(e.sets).reduce((b,s)=>b+(+s.w||0)*(+s.r||0),0),0)):0,prs:prs.slice(0,8).map(e=>sh.lifts?`${e.pr}: ${e.kind==="reps"?e.v+" reps":Math.round(e.v*10)/10+" kg est. max"}`:e.pr)})}
  for(const e of ev)if(e.boss&&e.d>=from&&!WEIGHT_BOSS.test(e.boss))out.push({id:"boss-"+e.d+"-"+e.boss.toLowerCase().replace(/[^a-z0-9]+/g,"-"),k:"boss",d:e.d,at:0,name:e.boss});
  for(const [k,v] of Object.entries((S.social||{}).raids||{}))if(v.d>=from&&BOSSES[v.b])out.push({id:"raid-"+k.split("|").pop(),k:"boss",d:v.d,at:0,name:`${BOSSES[v.b].name} with ${v.g}`});
  /* level-ups: replay all XP by date and note the day each level was reached */
  const asc=[...ev].sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);let xp=g.xp-ev.reduce((a,e)=>a+e.x,0),lvl=1,rest=xp;const up=d=>{while(rest>=100+50*(lvl-1)){rest-=100+50*(lvl-1);lvl++;if(d&&d>=from)out.push({id:"lvl-"+lvl,k:"level",d,at:0,lvl})}};up("");
  for(const e of asc){rest+=e.x;up(e.d)}
  return out.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.at-a.at).slice(0,15)}
function buildCard(){const g=S.game,p=S.profile,sh=share(),from=shift(today(),-KEEP_DAYS),days={};
  for(const w of Object.values(S.workouts)){if(w.date<from)continue;const n=(w.exercises||[]).reduce((a,e)=>a+work(e.sets).length,0);if(!n)continue;const k=gymKey(w.gym||mainGym()),id=sid(w.date,w.day);
    const d=days[w.date]=days[w.date]||{s:0,x:0,w:0,g:{}};d.s+=n;d.w++;d.x+=(g.events||[]).filter(e=>e.w===id).reduce((a,e)=>a+e.x,0);d.g[k]=(d.g[k]||0)+n}
  const lk=p.look||{};
  const card={v:1,name:String(p.name||"Hero"),lvl:g.lvl,rank:g.rank,tier:g.build.tier,build:g.build.name,streak:g.st.weeks,look:{skin:lk.skin??1,hair:lk.hair??1,outfit:lk.outfit??0,style:lk.style||"short",top:!!lk.top},gear:Object.values(worn(S.shop)).map(i=>i.id),
    gyms:myGyms(),days,lifts:sh.lifts?{...g.build.lifts}:null,live:sh.live?myLive():null,feed:sh.feed?myFeed(sh,shift(today(),-21)):[]};
  return sh.gym?card:hideGym(card)}
const loadedAll=()=>["workouts","meals","body","plan","shop","crew"].every(k=>S.got[k]);
let pubT=null,lastPub=null;
/* key order differs between a fresh object and one read back from the store, so compare with sorted keys */
const stable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort((a,b)=>a[0]<b[0]?-1:1)):x);
function publishSoon(ms){if(!joined())return;clearTimeout(pubT);pubT=setTimeout(publish,ms||1200)}
function publish(){if(!joined()||!S.db||!S.profile||!S.game||S.writeDenied||!loadedAll())return;
  const card=JSON.parse(JSON.stringify(buildCard()));const key=stable(card);if(key===lastPub)return;lastPub=key;save("/crew/"+S.uid,card);buddyCheck()}

/* ---------- everyone ---------- */
function crewCards(){const now=Date.now(),mute=new Set((S.social&&S.social.mutes)||[]),out=[];if(!joined())return out;
  if(S.profile&&S.game){const me=cleanCard(S.uid,buildCard(),now);if(me)out.push(me)}
  for(const [id,raw] of Object.entries(S.crew||{})){if(isMe(id)||mute.has(id))continue;const c=cleanCard(id,raw,now);if(c)out.push(c)}
  if(demoOn())out.push(...demoCards(gymList(),today(),now).filter(c=>!mute.has(c.id)));return out}
const myActs=()=>cleanActs((S.acts||{})[S.uid],Date.now());
function crewActs(){const now=Date.now(),o={};for(const [id,raw] of Object.entries(S.acts||{}))o[id]=cleanActs(raw,now);const me=o[S.uid]||blankActs();
  if(demoOn()){const d=S.demoActs||blankActs();o[S.uid]={...me,fives:[...me.fives,...d.fives],react:{...me.react,...d.react},talk:[...me.talk,...d.talk],joins:{...me.joins,...d.joins},duels:[...me.duels,...d.duels]};
    if(me.group){const inv=Object.fromEntries((S.demoParty||[]).map(id=>[id,me.group.t+1]));o[S.uid].group={...me.group,invites:{...me.group.invites,...inv},fight:S.demoFight||me.group.fight}}
    Object.assign(o,demoActs(d,S.uid,gymList(),today(),blankActs));if(me.group)for(const id of S.demoParty||[])if(o[id])o[id].raid={k:S.uid+"|"+me.group.id,t:me.group.t+1}}else o[S.uid]=me;return o}
/* one place for every action. Anything aimed at a demo player stays in memory. */
function act(target,fn){if(isDemo(target)){const a=S.demoActs||blankActs();fn(a);S.demoActs=a;refresh();return true}
  if(S.writeDenied){toast("YOUR ACCOUNT CAN'T SAVE HERE YET");return false}
  if(!S.got.acts){toast("STILL LOADING, TRY AGAIN IN A MOMENT");return false}
  const a=myActs();fn(a);const next={...pruneActs(a,today()),lt:Date.now()};S.acts={...S.acts,[S.uid]:next};save("/crewacts/"+S.uid,clone(next));refresh();return true}

function fivedRecently(id,acts){const f=acts[S.uid].fives.filter(x=>x.to===id).pop();return !!f&&Date.now()-f.t<6*36e5}
function highFive(ids){ids=ids.filter(id=>!isMe(id)&&!fivedRecently(id,crewActs()));if(!ids.length)return;const t=Date.now();
  const d=ids.filter(isDemo),r=ids.filter(x=>!isDemo(x));let ok=true;if(d.length)act(d[0],a=>d.forEach(to=>a.fives.push({to,t})));if(r.length)ok=act(r[0],a=>r.forEach(to=>a.fives.push({to,t})));
  if(ok){toast(ids.length>1?`✋ HIGH-FIVED ${ids.length} PEOPLE`:"✋ HIGH FIVE SENT");try{navigator.vibrate&&navigator.vibrate(30)}catch(_){}if(d.length)setTimeout(refresh,1600)}}
function react(key,e){act(key,a=>{if(a.react[key]&&a.react[key].e===e)delete a.react[key];else a.react[key]={e,t:Date.now()}})}
function comment(key,x){return act(key,a=>a.talk.push({id:newId(),on:key,x:String(x).slice(0,200),t:Date.now()}))}
function uncomment(key,id){act(key,a=>{a.talk=a.talk.filter(m=>m.id!==id)})}
function addPlan(p){return act("",a=>a.plans.push({...p,id:newId(),t:Date.now()}))}
function dropPlan(id){act("",a=>{a.plans=a.plans.filter(p=>p.id!==id)})}
function joinPlan(key){act(key,a=>{if(a.joins[key])delete a.joins[key];else a.joins[key]=Date.now()})}
function challenge(id,m){return act(id,a=>a.duels.push({id:newId(),to:id,m,t:Date.now()}))}
function answerDuel(key,yes){act(key,a=>{a.answers[key]={a:yes?"yes":"no",d:today(),t:Date.now()}})}
function dropDuel(id,to){act(to,a=>{a.duels=a.duels.filter(d=>d.id!==id)})}
function toggleSpot(){const l=myLive();if(!l)return;const on=myActs().spot===l.id;if(act("",a=>{a.spot=on?"":l.id}))toast(on?"SPOT REQUEST OFF":"PEOPLE AT YOUR GYM CAN SEE YOU NEED A SPOT")}

/* ---------- the shared world: who has the app open right now ---------- */
/* The room is live only: my place is also saved with my other actions, so I am still on the map after I close the app. */
let room=null,peers={},posT=null,here=null;
function useRoom(r){if(!r)return;room=r;r.onPeers(({peers:L})=>{const o={};for(const p of L){const q=p.presence||{};if(p.kind!=="viewer"||!p.by||p.isMe||!q.on)continue;const e=q.e&&typeof q.e==="object"?q.e:null,old=peers[p.by];
      if(!o[p.by]||p.updatedAt>o[p.by].u)o[p.by]={p:Array.isArray(q.p)?q.p:null,e:e?{k:String(e.k),n:e.t,t:!old?0:old.e&&old.e.n===e.t?old.e.t:Date.now()}:null,u:p.updatedAt}}
    const before=Object.keys(peers).sort().join();peers=o;if(before!==Object.keys(o).sort().join())refresh()},()=>{peers={};room=null;refresh()});enter()}
function enter(){if(!room||!joined())return;room.presence({on:1,p:here}).catch(()=>{})}
const peerOf=id=>isMe(id)?{e:mine}:peers[id]||null;
const online=()=>crewCards().filter(c=>!isMe(c.id)&&(peers[c.id]||c.demo||isLive(c,Date.now())));
function moveTo(p){here=p;if(room)room.presence({on:1,p}).catch(()=>{});clearTimeout(posT);posT=setTimeout(()=>{if(S.got.acts&&!S.writeDenied)act("",a=>{a.pos=p})},4000)}
let mine=null;function emote(k){mine={k,t:Date.now()};if(room)room.presence({e:{k,t:Date.now()}}).catch(()=>{})}
const say=x=>comment("world",x);

/* ---------- private settings and crew XP ---------- */
function saveSocial(patch){S.social={...(S.social||{}),...patch};save("social",clone(S.social))}
function mute(id,on){const L=((S.social||{}).mutes||[]).filter(x=>x!==id);saveSocial({mutes:on?[...L,id]:L});refresh()}
/* ---------- raid group ---------- */
const group=()=>{const c=crewCards();return joined()?myGroup(S.uid,c,crewActs()):null};
const busy=g=>!!(g&&g.fight&&fight(g.fight,crewCards(),today()).st==="on");
function makeGroup(name,open){name=str(name,24);if(!name){toast("NAME YOUR GROUP");return false}if(group()){toast("LEAVE YOUR GROUP FIRST");return false}return act("",a=>{a.group={id:newId(),name,open,t:Date.now(),best:0,invites:{},out:{},fight:null};a.raid={k:"",t:0}})}
function inviteTo(id){if(isDemo(id)){S.demoParty=[...(S.demoParty||[]),id];refresh();return true}return act("",a=>{if(a.group){a.group.invites[id]=Date.now();delete a.group.out[id]}})}
function kick(id){if(isDemo(id)){S.demoParty=(S.demoParty||[]).filter(x=>x!==id);refresh();return}act("",a=>{if(a.group){delete a.group.invites[id];a.group.out[id]=Date.now()}})}
function setOpen(on){act("",a=>{if(a.group)a.group.open=on})}
function joinGroup(key){const g=groups(crewCards(),crewActs()).find(x=>x.key===key);if(!g||g.members.length>=GROUP_MAX){toast("THAT GROUP IS FULL OR GONE");return false}if(group()){toast("LEAVE YOUR GROUP FIRST");return false}return act("",a=>{a.raid={k:key,t:Date.now()}})}
function skipInvite(key){saveSocial({skips:[...((S.social||{}).skips||[]).slice(-30),key]});refresh()}
/* the leader leaving ends the group; anyone else just steps out */
function leaveGroup(){S.demoParty=S.demoFight=null;act("",a=>{a.group=null;a.raid={k:"",t:0}})}
/* With demo players in the group the fight stays in memory, is marked as practice and gives no XP. It starts a day back so there is something to see. */
function startFight(boss){const g=group();if(!g||g.lead!==S.uid||busy(g))return;const cards=crewCards(),who=g.members.map(m=>m.id);if(who.length<2){toast("A RAID NEEDS AT LEAST 2 PEOPLE");return}const best=unlocked(g,cards,today());if(boss>best)return;
  const f={id:newId(),boss,d:today(),who,t:Date.now()};if(who.some(isDemo)){S.demoFight={...f,d:shift(today(),-1)};refresh()}else{S.demoFight=null;if(!act("",a=>{a.group.best=best;a.group.fight=f}))return}toast(`RAID STARTED: ${BOSSES[boss].name.toUpperCase()}`,true)}
/* my unclaimed win, if any; whoever landed at least one hit gets the reward */
function raidPrize(g){if(!g||!g.fight||g.fight.who.some(isDemo)||!g.fight.who.includes(S.uid))return null;const f=fight(g.fight,crewCards(),today()),key=g.key+"|"+g.fight.id;return f.won&&f.dmg[S.uid]>0&&!((S.social||{}).raids||{})[key]?{key,f}:null}
function claimRaid(){const g=group(),p=raidPrize(g);if(!p)return;saveSocial({raids:{...(S.social.raids||{}),[p.key]:{b:p.f.boss,d:today(),g:g.name}}});celebrate({type:"boss",what:p.f.name,set:`by ${g.name}`,detail:`${p.f.hitters} fighters, ${p.f.total.toLocaleString("en-US")} damage`,xp:p.f.xp,art:p.f.boss})}
/* trained at the same gym at the same time as someone else: a small bonus, once per workout */
function buddyCheck(){if(!joined()||!S.got.social)return;const l=myLive();if(!l||!l.sets||!share().live)return;const b=S.social.buddy||{};if(b[l.id])return;const now=Date.now(),gk=gymKey(l.gym);
  const who=crewCards().find(c=>!c.demo&&!isMe(c.id)&&isLive(c,now)&&c.live.sets>0&&gymKey(c.live.gym)===gk);if(!who)return;
  saveSocial({buddy:{...Object.fromEntries(Object.entries(b).slice(-400)),[l.id]:{d:today(),n:who.name}}});toast(`TRAINING WITH ${who.name.toUpperCase()} · +${BUDDY_XP} XP`,true)}

/* public site only: a report the site owner can read */
async function report(id){try{await window.iqSite.report(id,"Reported from the player card");toast("REPORTED. THANK YOU")}catch(e){toast("COULDN'T SEND THE REPORT, TRY AGAIN")}}

/* ---------- join, leave, subscribe ---------- */
let unsub=[];
function join(sh,gyms){saveSocial({joined:true,since:(S.social&&S.social.since)||today(),share:sh,gyms,seen:Date.now()});subscribe();enter();refresh()}
function leave(){unsub.forEach(f=>f());unsub=[];clearTimeout(pubT);clearTimeout(posT);if(room)room.presence({on:null,p:null,e:null}).catch(()=>{});lastPub=null;saveSocial({joined:false});for(const c of ["crew","crewacts"]){const p=c+"/"+S.uid;enqueue(()=>S.db.doc(p).delete())}S.crew={};S.acts={};S.got.crew=S.got.acts=false;seen=null}
function subscribe(){if(!S.db||unsub.length||!joined())return;enter();const sub=(name,key)=>{unsub.push(S.db.collection(name).onSnapshot(snap=>{const o={};snap.docs.forEach(d=>o[d.id]=clone(d.data()));
      /* my own newer copy wins while its write is still on the way */
      const L=(S[key]||{})[S.uid];if(key==="acts"&&L&&L.lt&&L.lt>((o[S.uid]||{}).lt||0)&&Date.now()-L.lt<120000)o[S.uid]=L;
      S[key]=o;if(!(snap.metadata&&snap.metadata.fromCache)){S.got[key]=true;if(key==="crew"){lastPub=o[S.uid]?stable(o[S.uid]):null;publishSoon(400)}}
      notice();buddyCheck();refresh()},()=>{S.crewErr=true;refresh()}))};sub("crew","crew");sub("crewacts","acts")}
/* short pop-ups for things that matter right now; the first load is silent */
let seen=null;
function notice(){if(!S.got.crew||!S.got.acts||!S.uid)return;const now=Date.now(),cards=crewCards().filter(c=>!c.demo&&!isMe(c.id)),acts=crewActs(),l=myLive(),gk=l&&gymKey(l.gym);const cur=new Map();
  for(const c of cards){if(gk&&isLive(c,now)&&gymKey(c.live.gym)===gk){cur.set("in|"+c.id+c.live.id,`${c.name} (LV ${c.lvl}) IS TRAINING HERE NOW`);if(acts[c.id]&&acts[c.id].spot===c.live.id)cur.set("spot|"+c.id+c.live.id,`${c.name} NEEDS A SPOT`)}
    for(const f of (acts[c.id]||blankActs()).fives)if(f.to===S.uid)cur.set("five|"+c.id+f.t,`✋ ${c.name} HIGH-FIVED YOU`);
    for(const d of (acts[c.id]||blankActs()).duels)if(d.to===S.uid)cur.set("duel|"+c.id+d.id,`⚔ ${c.name} CHALLENGED YOU`)}
  for(const c of cards){const G=(acts[c.id]||blankActs()).group;if(!G)continue;if(G.invites[S.uid]&&!G.out[S.uid])cur.set("grp|"+c.id+G.id,`${c.name} INVITED YOU TO A RAID GROUP`);if(G.fight&&G.fight.who.includes(S.uid))cur.set("raid|"+c.id+G.fight.id,`RAID STARTED: ${BOSSES[G.fight.boss].name}`)}
  {const g=group();if(g&&raidPrize(g))cur.set("won|"+g.key+g.fight.id,`YOUR GROUP BEAT ${BOSSES[g.fight.boss].name}! CLAIM IT IN CREW`)}
  if(seen){const fresh=[...cur].filter(([k])=>!seen.has(k));if(fresh.length)toast(fresh[fresh.length-1][1].toUpperCase())}
  seen=new Set([...(seen||[]),...cur.keys()])}
function crewInbox(){return joined()?inbox(S.uid,crewCards(),crewActs()):[]}
function unread(list){const s=(S.social&&S.social.seen)||0;return (list||crewInbox()).filter(i=>i.t>s).length}
/* the views register their redraw here, so this file never imports them */
let redraw=()=>{};function onRefresh(f){redraw=f}
function refresh(){redraw()}
window.addEventListener("iq-data",()=>publishSoon());
setInterval(()=>{if(joined()&&!document.hidden)refresh()},60000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&joined()){publishSoon();refresh()}});

export {TEST,act,addPlan,answerDuel,buildCard,challenge,claimRaid,comment,crewActs,crewCards,crewInbox,demoOn,dropDuel,dropPlan,emote,fivedRecently,group,highFive,inviteTo,isMe,join,joinGroup,joinPlan,joined,kick,leave,leaveGroup,makeGroup,moveTo,mute,myGyms,myLive,onRefresh,online,peerOf,publishSoon,raidPrize,react,report,saveSocial,say,setOpen,share,skipInvite,startFight,subscribe,toggleSpot,uncomment,unread,useRoom};
