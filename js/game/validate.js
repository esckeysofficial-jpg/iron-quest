// Input checks for numbers typed by hand. Pure module (no DOM, no app state) so it can be tested in Node.
const MAX_W=500,MAX_R=100;
/* "62,5" and " 62.5 " both read as 62.5; empty reads as null; anything else that isn't a number reads as NaN */
function num(x){const s=String(x??"").trim().replace(",",".");if(!s)return null;return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)?+s:NaN}
/* why a set can't be logged, or "" if it can; empty weight means bodyweight */
function setProblem(w,r){const W=num(w),R=num(r);
  if(Number.isNaN(W))return "Weight must be a number";if(W!=null&&W<0)return "Weight can't be negative";if(W!=null&&W>MAX_W)return `Check the weight: over ${MAX_W} kg`;
  if(R==null||Number.isNaN(R)||!(R>=1))return "Enter reps";if(R>MAX_R)return `Check the reps: over ${MAX_R}`;return ""}
/* food numbers: kcal, protein and sat fat must be empty or 0 and up */
function foodProblem(kcal,prot,sf){for(const [v,n,max] of [[kcal,"Calories",10000],[prot,"Protein",500],[sf,"Saturated fat",500]]){const x=num(v);
  if(Number.isNaN(x))return n+" must be a number";if(x!=null&&x<0)return n+" can't be negative";if(x!=null&&x>max)return `Check ${n.toLowerCase()}: over ${max}`}return ""}
/* body weight and waist: empty, or a plausible value */
function bodyProblem(w,waist){const W=num(w),A=num(waist);if(Number.isNaN(W)||Number.isNaN(A))return "Enter numbers only";if(W==null&&A==null)return "Enter weight or waist";
  if(W!=null&&!(W>=25&&W<=350))return "Check the weight: 25–350 kg";if(A!=null&&!(A>=40&&A<=250))return "Check the waist: 40–250 cm";return ""}

export {bodyProblem,foodProblem,num,setProblem};
