// Demo players for the test app only, so the crew screens can be tried before friends join.
// They live in memory, are marked DEMO everywhere, and never touch saved data, XP or rankings other people see.
import {gymKey,monday,shift} from "./core.js";

const T0=Date.now();
const P=[ // name, level, rank, build tier, build name, gear, look, streak, sets a day, weekdays trained (0=Mon), gym index, live minutes (0 = not training), lifts
  ["Marta",14,"WARRIOR",3,"ATHLETIC",["hair-ponytail","dye-red","head-band-sky"],{skin:0,hair:2,outfit:1,style:"long",top:true},9,17,[0,2,4,5],0,38,[95,60,120],"Legs A","Back squat"],
  ["Rihards",23,"TITAN",6,"BEAST",["hair-buzz","tat-sleeve"],{skin:1,hair:0,outfit:0,style:"short",top:false},21,22,[0,1,3,4,5],0,12,[210,145,240],"Push A","Barbell bench press"],
  ["Kristaps",6,"LIFTER",2,"FIT",["hair-slick"],{skin:0,hair:3,outfit:2,style:"short",top:true},2,14,[1,3,5],1,25,[90,70,110],"Pull","Lat pulldown"],
  ["Elza",18,"CHAMPION",4,"STRONG",["hair-braids","dye-pink"],{skin:0,hair:1,outfit:3,style:"long",top:true},14,20,[0,1,2,4],2,51,[130,72,150],"Upper","Seated cable row"],
  ["Toms",9,"LIFTER",4,"STRONG",["hair-topknot","head-band-black"],{skin:2,hair:0,outfit:1,style:"short",top:true},4,16,[0,3,5],0,0,[140,100,170],"Full body",""],
  ["Anna",3,"ROOKIE",1,"ROOKIE",[],{skin:1,hair:2,outfit:2,style:"long",top:true},1,11,[2,5],1,0,[50,30,60],"Full body",""],
  ["Viktors",31,"LEGEND",7,"HULK",["skin-bronze","hair-bald"],{skin:3,hair:0,outfit:0,style:"short",top:false},44,25,[0,1,2,3,4],2,0,[250,180,290],"Legs","" ],
];
const isDemo=id=>String(id).startsWith("demo-");
const DAYS=["Push","Pull","Legs"];
function demoCards(gyms,today,now){const G=gyms.length?gyms:["Iron Temple"];
  return P.map(([name,lvl,rank,tier,build,gear,look,streak,perDay,wd,gi,live,l,day,ex],n)=>{const gym=G[gi%G.length],gk=gymKey(gym),days={},feed=[],start=T0-live*60000;
    for(let i=0;i<28;i++){const d=shift(today,-i),w=Math.round((Date.parse(d)-Date.parse(monday(d)))/864e5);
      if(i===0?!live:!wd.includes(w))continue;const sets=i===0?Math.max(2,Math.round(live/4)):perDay+((i*7+n)%5)-2;days[d]={s:sets,x:sets*10+(i%4===1?50:0),w:1,g:{[gk]:sets}};
      if(i>0&&i<9&&feed.length<2)feed.push({id:d+"-demo",k:"workout",d,at:Date.parse(d)+(16+n%4)*36e5,day:DAYS[(i+n)%3],gym,mins:55+n*4,sets,x:days[d].x,vol:sets*(300+n*60),name:"",lvl:0,prs:i%4===1?[["Back squat: "+l[0],"Barbell bench press: "+l[1],"Deadlift: "+l[2]][(i+n)%3]+" kg est. max"]:[]})}
    if(n===3)feed.push({id:"lvl",k:"level",d:shift(today,-1),at:now-26*36e5,day:"",gym:"",mins:0,sets:0,x:0,vol:0,name:"",lvl,prs:[]});
    if(n===1)feed.push({id:"boss",k:"boss",d:shift(today,-2),at:now-49*36e5,day:"",gym:"",mins:0,sets:0,x:0,vol:0,name:"Bench Baron",lvl:0,prs:[]});
    return {id:"demo-"+name.toLowerCase(),demo:true,name,lvl,rank,tier,build,streak,look,gear,gyms:[gym],days,feed,lifts:{squat:l[0],bench:l[1],deadlift:l[2]},
      live:live?{id:"demo",gym,day,started:start,at:now-(n+1)*60000,sets:days[today].s,ex}:null}})}
/* demo players answer: they high-five back, accept duels, and one of them is planning a session */
function demoActs(mine,uid,gyms,today,blank){const o={};for(const [name] of P)o["demo-"+name.toLowerCase()]=blank();const G=gyms.length?gyms:["Iron Temple"];
  const now=Date.now();for(const f of mine.fives)if(o[f.to]&&f.t+1500<=now)o[f.to].fives.push({to:uid,t:f.t+1500});
  for(const d of mine.duels)if(o[d.to])o[d.to].answers[uid+"|"+d.id]={a:"yes",d:today,t:d.t};
  o["demo-toms"].plans.push({id:"p1",d:shift(today,1),time:"18:30",gym:G[0],day:"Push",note:"Bench day, happy to spot",t:T0-36e5});o["demo-marta"].joins["demo-toms|p1"]=T0-30*60000;
  o["demo-rihards"].spot="demo";o["demo-anna"].react["demo-rihards|boss"]={e:"crown",t:T0};return o}

export {demoActs,demoCards,isDemo};
