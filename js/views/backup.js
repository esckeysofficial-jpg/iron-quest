// Backup import and export
import {S} from "../core/state.js";
import {clone,toast,today} from "../core/util.js";
import {save} from "../core/sync.js";
import {render} from "./render.js";

function importBackup(file){if(!file)return;const rd=new FileReader();rd.onload=async()=>{let d;try{d=JSON.parse(rd.result)}catch(e){toast("THAT FILE ISN'T A BACKUP");return}
    if(!d||!(d.profile||d.workouts)){toast("THAT FILE ISN'T A BACKUP");return}
    if(S.profile&&!S.importAsk){S.importAsk=file;toast("TAP IMPORT AGAIN TO REPLACE YOUR DATA");render();return}S.importAsk=null;
    let n=0;const put=(path,v)=>{if(v&&typeof v==="object"){save(path,v);n++}};
    if(d.plan)put("plan",d.plan);for(const c of ["workouts","meals","body","briefings"])for(const [id,v] of Object.entries(d[c]||{}))put("log/"+c+"/"+id,v);
    if(Array.isArray(d.templates)&&d.templates.length){S.templates=clone(d.templates);put("templates",{list:d.templates})}
    if(d.shop&&typeof d.shop==="object"){S.shop=clone(d.shop);put("shop",d.shop)}
    /* crew XP comes back; whether I share anything is never changed by a file */
    if(d.crew&&typeof d.crew==="object"&&S.got.social){S.social={...(S.social||{}),claims:clone(d.crew.claims||{}),buddy:clone(d.crew.buddy||{}),raids:clone(d.crew.raids||{})};put("social",S.social)}
    if(d.profile){S.profile=clone(d.profile);put("profile",d.profile)}
    for(const c of ["workouts","meals","body","briefings"])S[c]={...S[c],...(d[c]||{})};if(d.plan)S.plan=clone(d.plan);
    S.reg=null;S.editing=false;S.tab="hero";toast(`IMPORTED ${n} RECORDS`,true);render()};rd.readAsText(file)}
async function downloadBackup(){const data={app:"Iron Quest",exported:new Date().toISOString(),profile:S.profile,plan:S.plan,workouts:S.workouts,meals:S.meals,body:S.body,briefings:S.briefings,templates:S.templates,supps:S.supps,memory:S.memory,shop:S.shop,crew:S.social?{claims:S.social.claims,buddy:S.social.buddy,raids:S.social.raids}:undefined};
  const name=`iron-quest-backup-${today()}.json`;const txt=JSON.stringify(data,null,1);
  try{const dl=await window.claude.use("downloads");if(!dl)throw 0;await dl.save({filename:name,data:new Blob([txt],{type:"application/json"})});toast("BACKUP SAVED")}
  catch(e){toast("DOWNLOAD NOT AVAILABLE HERE")}}

export {downloadBackup,importBackup};
