// Save queue to the window.claude db
import {$,S} from "./state.js";
import {P} from "./util.js";
import {render} from "../views/render.js";
import {SITE} from "./site.js";

/* ---------- db ---------- */
let queue=Promise.resolve();const PENDING={};
/* "/crew/<id>" is a shared document; any other path is in my private space */
const full=p=>p[0]==="/"?p.slice(1):P(p);
/* tells the crew card that my data changed */
const changed=()=>window.dispatchEvent(new Event("iq-data"));
function enqueue(job){changed();queue=queue.then(job).catch(()=>setSync(false))}
function save(path,data){if(!S.db||!S.uid)return;PENDING[path]=data;setSync(null);if(path[0]!=="/")changed();
  queue=queue.then(()=>writeNow(path)).catch(()=>{})}
async function writeNow(path){if(!(path in PENDING))return;const data=PENDING[path];
  for(let i=0;i<4;i++){try{await S.db.doc(full(path)).set(data);if(PENDING[path]===data)delete PENDING[path];setSync(Object.keys(PENDING).length?null:true);return}
    catch(e){if(e&&e.code==="invalid_argument"){delete PENDING[path];setSync(false,e.code);return}await new Promise(r=>setTimeout(r,1500*(i+1)))}}
  setSync(false);setTimeout(()=>{queue=queue.then(()=>writeNow(path)).catch(()=>{})},15000)}
window.addEventListener("beforeunload",e=>{if(Object.keys(PENDING).length){e.preventDefault();e.returnValue=""}});
window.addEventListener("online",()=>{for(const p of Object.keys(PENDING))queue=queue.then(()=>writeNow(p)).catch(()=>{})});
function setSync(ok,code){const el=$("sync");el.style.color=ok===false?"var(--bad)":"";el.textContent=ok===null?"Saving…":ok?"✔ Saved to your account":(code==="invalid_argument"?SITE?"Can't save":"Can't save: no edit access":"⚠ Not saved yet · retrying");if(code==="invalid_argument"&&!S.writeDenied){S.writeDenied=true;render()}}

export {enqueue,save};
