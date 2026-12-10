// Reads the working weight and per-set reps out of a free-text plan target, e.g. "62.5 kg, build to 8/8/8/8, then +2.5 kg"
function tpNum(x){return +String(x).replace(",",".")}
function tpStrip(t){let s=String(t||""),p;do{p=s;s=s.replace(/\([^()]*\)/g,m=>" ".repeat(m.length))}while(s!==p);return s}
/* the working weight: the first "N kg" outside brackets that is not a progression step ("+2.5 kg", "then 65 kg", "add 2.5 kg", "increase by 2.5 kg") */
function workWeightMatch(t){t=String(t||"");const s=tpStrip(t);const re=/(\d+(?:[.,]\d+)?)\s*kgs?\b/gi;let m;
  while((m=re.exec(s))){const pre=s.slice(Math.max(0,m.index-30),m.index).toLowerCase();
    if(/\+\s*$/.test(pre)||/(?:^|[^a-z])(?:then|add|adding|added|by|increase|increment|next|after|jump|bump|progress|move up)(?![a-z])[^,;:·\d]*$/.test(pre))continue;
    return {index:m.index,length:m[0].length,w:tpNum(m[1])}}
  return null}
function tpReps(a,b){const lo=+a,hi=b!=null?+b:null;return hi!=null&&hi>lo?{lo,hi}:{lo}}
/* opt.bw: a bodyweight exercise, so a target with no weight in it ("12/12/12/12 is the goal") means bodyweight */
function parseTarget(t,opt){t=String(t||"");if(!t.trim())return null;const s=tpStrip(t);const wm=workWeightMatch(s);let w=wm?wm.w:null,after=wm?s.slice(wm.index+wm.length):s,m;
  if(w==null&&(m=s.match(/\b(?:bw|bodyweight|body weight)\b\s*(?:[×x*]|for)\s*/i))){w=0;after=s.slice(m.index+m[0].length)}
  if(w==null&&(m=s.match(/(?:^|[\s@])(\d+[.,]\d+|\d{2,3})(?=\s*[×x*]\s*\d)/i))&&tpNum(m[1])>=15){w=tpNum(m[1]);after=s.slice(m.index+m[0].length)}
  if(w==null&&opt&&opt.bw){w=0;after=s}
  if(w==null)return null;
  const body=s.replace(/\bthen\b[^;]*$/i," ");const res={w,reps:null,lo:null,hi:null};
  const setScheme=x=>{const a=x.split("/").map(Number).filter(n=>n>0&&n<=100);if(a.length){res.reps=a;res.lo=Math.min(...a)}return res};
  const setRange=(a,b)=>{const r=tpReps(a,b);res.lo=r.lo;if(r.hi)res.hi=r.hi;return res};
  // "62.5 kg × 8/8/8/8", "62.5 kg x 8-10", "62.5 kg for 8"
  if((m=after.match(/^\s*(?:[×x*]|for)\s*(\d+(?:\s*\/\s*\d+)*)(?:\s*[-–—]\s*(\d+))?(?!\s*[.,]?\d*\s*kg)(?!\s*sets?\b)/i))){const x=m[1].replace(/\s/g,"");return x.includes("/")?setScheme(x):setRange(x,m[2])}
  // "build to 8/8/8/8", "10/10/12"
  if((m=body.match(/(\d+(?:\s*\/\s*\d+)+)(?!\s*[.,]?\d*\s*kg)/i)))return setScheme(m[1].replace(/\s/g,""));
  // "all 3 sets hit 12", "add 2.5 kg once all 3 hit 12"
  if((m=s.match(/all\s+(\d+)\s*(?:sets\s*)?hit\s+(\d+)/i))){res.reps=Array(Math.min(10,+m[1])).fill(+m[2]);res.lo=+m[2];return res}
  // "build all 3 sets to 16", "build every set toward 12", "all sets to 12+"
  if((m=body.match(/(?:all\s+(\d+)\s+sets|every\s+set|all\s+sets)\s+(?:to|toward)\s+(\d+)/i))){res.lo=+m[2];if(m[1])res.reps=Array(Math.min(10,+m[1])).fill(+m[2]);return res}
  // "12 reps on all 3", "10-12 on all 3 sets"
  if((m=body.match(/(\d+)(?:\s*[-–—]\s*(\d+))?\s*(?:reps\s*)?on all\s+(\d+)/i))){const r=setRange(m[1],m[2]);res.reps=Array(Math.min(10,+m[3])).fill(+m[1]);return r}
  // "3×10", "4 x 6-8", "3 sets of 10" (sets × reps, not weight × reps)
  if((m=body.match(/(?:^|[^\d.,])(\d{1,2})\s*(?:[×x*]|sets? of)\s*(\d+)(?:\s*[-–—]\s*(\d+))?(?!\s*[.,]?\d*\s*kg)/i))&&+m[1]<=10){const r=setRange(m[2],m[3]);res.reps=Array(+m[1]).fill(+m[2]);return r}
  // "8–12 reps", "8-12 per leg"
  if((m=body.match(/(\d+)\s*[-–—]\s*(\d+)(?!\s*[.,]?\d*\s*kg)(?=\s*(?:reps?|per|each|\/side|,|$|\s))/i)))return setRange(m[1],m[2]);
  // "8 reps"
  if((m=body.match(/(\d+)\s*reps?\b/i)))return setRange(m[1]);
  // "to 10+"
  if((m=body.match(/to\s+(\d+)\s*\+/i)))return setRange(m[1]);
  return res}
/* target for set n (0-based): reps from the scheme for that set, else the bottom of the range */
function targetAt(pt,n){if(!pt)return null;n=Math.max(0,n|0);const r=pt.reps?pt.reps[Math.min(n,pt.reps.length-1)]:pt.lo;
  const rTxt=pt.reps?String(r):pt.hi?`${pt.lo}–${pt.hi}`:r!=null?String(r):"";return {w:pt.w,r:r!=null?r:null,rTxt}}

export {parseTarget,targetAt,workWeightMatch};
