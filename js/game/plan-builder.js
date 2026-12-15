// Exercise library, splits, starter plans
/* ---------- plan templates & registration ---------- */
const EX={
  bench:["Barbell bench press",4,"6–10 reps, 2 in reserve","chest"],incline:["Incline DB press (kg each)",3,"8–12 reps","chest"],fly:["Cable chest fly (kg/side)",3,"12–15 reps","chest"],
  ohp:["Seated DB shoulder press (kg each)",3,"8–12 reps","shoulders"],lat:["Seated DB lateral raise (kg each)",3,"12–16 reps, strict","shoulders"],rear:["Reverse pec deck",3,"12–15 reps","shoulders"],
  push:["Rope triceps pushdown",3,"10–15 reps","triceps"],ohe:["Overhead cable triceps extension",3,"10–12 reps","triceps"],
  pullup:["Pull-ups (bodyweight)",4,"Max clean reps, 2 in reserve","back"],pulldown:["Lat pulldown",3,"8–12 reps","back"],row:["Seated cable row",3,"8–12 reps","back"],
  preacher:["Preacher curl",3,"10–12 reps","biceps"],hammer:["Hammer curl (kg each)",3,"10–12 reps","biceps"],
  squat:["Back squat",4,"6–10 reps, 2 in reserve","quads"],rdl:["Romanian deadlift",3,"8–10 reps","hamstrings"],press:["Leg press",3,"10–12 reps","quads"],
  curl:["Lying leg curl",3,"10–15 reps","hamstrings"],calf:["Seated calf raise",3,"12–15 reps","calves"],split:["Bulgarian split squat (kg each)",3,"8–12 per leg","quads"],
  ext:["Leg extension",3,"12–15 reps","quads"],scalf:["Standing calf raise",3,"10–15 reps","calves"]};
function exs(list,beginner){return list.map(k=>{let x=EX[k];if(k==="pullup"&&beginner)x=EX.pulldown;return {key:x[0],sets:x[1],target:x[2],muscle:x[3]}}).filter((x,i,a)=>a.findIndex(y=>y.key===x.key)===i)}
const SPLITS={
  ppl:{name:"Push / Pull / Legs",days:{"Push":["bench","incline","ohp","fly","lat","push"],"Pull":["pullup","row","pulldown","rear","preacher","hammer"],"Legs":["squat","rdl","press","curl","calf"]}},
  ul:{name:"Upper / Lower",days:{"Upper A":["bench","row","ohp","pulldown","preacher","push"],"Lower A":["squat","rdl","press","curl","calf"],"Upper B":["incline","pullup","lat","fly","hammer","ohe"],"Lower B":["press","rdl","split","ext","scalf"]}},
  fb:{name:"Full body A / B",days:{"Full A":["squat","bench","row","lat","preacher"],"Full B":["rdl","incline","pulldown","ohp","push"]}}};
function suggestSplit(n){return n<=3?"fb":n===4?"ul":"ppl"}
function calcTargets(pr){
  const w=+pr.weight||75,h=+pr.height||175,a=+pr.age||30;const bmr=10*w+6.25*h-5*a+(pr.sex==="f"?-161:5);
  const act=[1.35,1.4,1.45,1.5,1.55,1.6,1.65][Math.min(6,Math.max(0,(+pr.daysPerWeek||3)-1))];
  let kcal=bmr*act;if(pr.goal==="cut")kcal*=0.8;else if(pr.goal==="bulk")kcal*=1.1;else kcal*=0.95;
  return {kcal:Math.round(kcal/50)*50,proteinMin:Math.round(w*1.8),proteinMax:Math.round(w*2.2)}}
function templatePlan(pr){
  const sp=SPLITS[pr.split]||SPLITS[suggestSplit(+pr.daysPerWeek)];const beg=pr.experience==="beginner";const days={};
  for(const [d,list] of Object.entries(sp.days))days[d]=exs(list,beg);
  const t=calcTargets(pr);const w=+pr.weight||75;
  return {dayOrder:Object.keys(days),days,dayNotes:{},...t,
    coachNote:pr.goal==="cut"?"Cut phase: keep the weights heavy, lose 0.4–0.6 kg a week.":pr.goal==="bulk"?"Build phase: add reps every week, gain 0.2–0.3 kg a week.":"Recomp: train hard, hit protein every day.",
    bossKey:"Back squat",bossGoal:Math.max(60,Math.round(w*(beg?1.25:1.75)/5)*5),startWeight:w,goalWeight:+pr.goalWeight||w,
    quickFoods:[{name:"3 eggs",kcal:215,protein:19},{name:"Chicken breast 200 g cooked",kcal:330,protein:62},{name:"Greek yogurt 200 g (2%)",kcal:146,protein:20}]}}
function sanitizePlan(ai,fallback){
  try{if(!ai||typeof ai!=="object"||!ai.days)return fallback;const days={};
    for(const [d,list] of Object.entries(ai.days)){if(!Array.isArray(list)||!list.length)continue;
      days[String(d).slice(0,30)]=list.slice(0,8).filter(x=>x&&x.key).map(x=>({key:String(x.key).slice(0,80),sets:Math.min(6,Math.max(1,parseInt(x.sets,10)||3)),target:String(x.target||"").slice(0,80),muscle:String(x.muscle||"other")}))}
    if(!Object.keys(days).length)return fallback;
    const order=Array.isArray(ai.dayOrder)?ai.dayOrder.filter(d=>days[d]):Object.keys(days);
    return {...fallback,days,dayOrder:order.length?order:Object.keys(days),dayNotes:typeof ai.dayNotes==="object"&&ai.dayNotes?ai.dayNotes:{},
      coachNote:ai.coachNote?String(ai.coachNote).slice(0,300):fallback.coachNote,
      kcal:+ai.kcal>1000&&+ai.kcal<6000?Math.round(+ai.kcal):fallback.kcal,
      proteinMin:+ai.proteinMin>40?Math.round(+ai.proteinMin):fallback.proteinMin,proteinMax:+ai.proteinMax>40?Math.round(+ai.proteinMax):fallback.proteinMax}}
  catch(e){return fallback}}

export {SPLITS,sanitizePlan,suggestSplit,templatePlan};
