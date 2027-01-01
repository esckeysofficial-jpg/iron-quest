// The shared world's map: where things are and where each hero stands. Pure module, tested in Node.
// Positions are shared between players, so the layout must not depend on who is looking.
const TOP=250,H=800,GYM_W=230;           // heroes walk between TOP and H; gyms stand in a row above
const SPEED=130;                         // pixels a second
const PLACES={fountain:{x:500,y:430},fire:{x:190,y:660},arena:{x:830,y:640}};
const width=n=>Math.max(1000,n*GYM_W+40);
const gymX=i=>40+i*GYM_W+GYM_W/2-10;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const spot=(p,n)=>Array.isArray(p)&&Number.isFinite(+p[0])&&Number.isFinite(+p[1])?[Math.round(clamp(+p[0],30,width(n)-30)),Math.round(clamp(+p[1],TOP,H-10))]:null;
function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
/* a steady place around the fountain for someone who never walked */
function homeSpot(id,n){const h=hash(id),c=PLACES.fountain,a=(h>>>4)%360*Math.PI/180,r=95+(h>>>13)%75;return spot([c.x+Math.cos(a)*r*1.4,c.y+45+Math.sin(a)*r],n)}
/* in front of the gym they train at, side by side */
function gymSpot(i,k){return [gymX(i)-78+(k%4)*52,TOP+14+Math.floor(k/4)*46]}
function step(o,dt){const dx=o.tx-o.x,dy=o.ty-o.y,d=Math.hypot(dx,dy),m=SPEED*dt;if(d<=m){o.x=o.tx;o.y=o.ty;return false}o.x+=dx/d*m;o.y+=dy/d*m;return true}
export {GYM_W,H,PLACES,SPEED,TOP,clamp,gymSpot,gymX,hash,homeSpot,spot,step,width};
