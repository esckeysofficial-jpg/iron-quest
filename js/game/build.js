// Hero build: how muscular the hero looks, from the heaviest squat, bench and deadlift logged.
// Pure module (no DOM, no app state) so it can be tested in Node.

/* Scored on absolute kg, not relative to bodyweight: the biggest look is for the biggest lifts.
   Score = best estimated 1-rep max (Epley, reps capped at 10 so high-rep sets don't inflate it) of
   squat + bench + deadlift. Reference points: Ronnie Coleman's 800 lb (363 kg) squat and deadlift
   doubles and ~500 lb bench come to roughly 1,000 kg; the top raw super-heavyweight totals are 1,050-1,100 kg.
   So the last tier starts at 1,000 kg. A typical gym regular totals 300-450 kg. */
const BUILD_TIERS=[
  {min:0,   name:"STICK"},
  {min:120, name:"ROOKIE"},
  {min:200, name:"FIT"},
  {min:280, name:"ATHLETIC"},
  {min:360, name:"STRONG"},
  {min:450, name:"POWERFUL"},
  {min:560, name:"BEAST"},
  {min:680, name:"HULK"},
  {min:820, name:"MASS MONSTER"},
  {min:1000,name:"LEGENDARY MASS"},
];
const LIFTS={
  squat:{label:"Squat",test:k=>/squat/i.test(k)&&!/split|goblet|bulgarian|hack|jump|pistol|sissy|machine|smith|kg each/i.test(k)},
  bench:{label:"Bench press",test:k=>/bench press/i.test(k)&&!/incline|decline|dumbbell|\bdb\b|machine|smith|close|kg each/i.test(k)},
  deadlift:{label:"Deadlift",test:k=>/deadlift/i.test(k)&&!/romanian|\brdl\b|stiff|single|kg each|trap|hex/i.test(k)},
};
const RDL=k=>/romanian|\brdl\b|stiff/i.test(k)&&/deadlift|\brdl\b/i.test(k)&&!/kg each|single/i.test(k);
function e1(s){const w=+s.w||0,r=Math.min(10,+s.r||0);return w>0&&r>0?w*(1+r/30):0}
/* best e1RM per lift across all workouts and gyms; warm-up sets don't count */
function bestLifts(workouts){const best={squat:0,bench:0,deadlift:0,rdl:0};
  for(const w of Object.values(workouts||{}))for(const ex of (w&&w.exercises)||[]){const k=String(ex.key||"");
    const which=Object.keys(LIFTS).find(n=>LIFTS[n].test(k))||(RDL(k)?"rdl":null);if(!which)continue;
    for(const s of ex.sets||[]){if(s.wu)continue;const v=e1(s);if(v>best[which])best[which]=v}}
  return best}
/* deadlift isn't in every plan: if none is logged, estimate it from Romanian deadlift (x1.25) or squat (x1.2) and say so */
function buildScore(workouts){const b=bestLifts(workouts);let dl=b.deadlift,est=null;
  if(!dl&&b.rdl){dl=b.rdl*1.25;est="from Romanian deadlift"}else if(!dl&&b.squat){dl=b.squat*1.2;est="from squat"}
  const lifts={squat:Math.round(b.squat),bench:Math.round(b.bench),deadlift:Math.round(dl)};
  const total=lifts.squat+lifts.bench+lifts.deadlift;
  let tier=0;for(let i=0;i<BUILD_TIERS.length;i++)if(total>=BUILD_TIERS[i].min)tier=i;
  const nx=BUILD_TIERS[tier+1];const frac=nx?(total-BUILD_TIERS[tier].min)/(nx.min-BUILD_TIERS[tier].min):1;
  return {total,lifts,deadliftEstimate:est,tier,name:BUILD_TIERS[tier].name,next:nx?nx.min:null,nextName:nx?nx.name:null,frac:Math.max(0,Math.min(1,frac)),max:BUILD_TIERS.length-1}}

export {BUILD_TIERS,LIFTS,bestLifts,buildScore};
