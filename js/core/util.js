// Date, escaping, toast and small helpers
import {$,S} from "./state.js";

function today(){return isoDate(new Date())}
function isoDate(d){d=new Date(d);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)}
function dateObj(s){const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function fmtDate(d){return dateObj(d).toLocaleDateString("en-GB",{day:"numeric",month:"short"})}
function wtxt(w){return (!w||w==0)?"BW":(+w).toString()}
function toast(m,big){const t=$("toast");t.textContent=m;t.className="toast";t.hidden=false;void t.offsetWidth;t.className="toast ok"+(big?" big":"");clearTimeout(toast._t);toast._t=setTimeout(()=>t.hidden=true,big?2600:1700)}
function clone(o){return JSON.parse(JSON.stringify(o))}
function slug(d){return String(d).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}
function sid(date,day){return date+"-"+slug(day)}
function r25(x){return Math.round(x/2.5)*2.5}
function P(p){return "data/users/"+S.uid+"/"+p}

export {P,clone,dateObj,esc,fmtDate,isoDate,r25,sid,toast,today,wtxt};
