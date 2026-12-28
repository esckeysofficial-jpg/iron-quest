// "Which gym today?" question shown before a new workout starts
import {$,S} from "../core/state.js";
import {esc,sid} from "../core/util.js";
import {drawCrew,gymLine} from "./crew.js";
import {gymList} from "../game/stats.js";

function setGym(g){S.gym=g;try{localStorage.setItem("iq_gym",g)}catch(_){}}
/* a workout that already exists keeps its own gym, and with one gym there is nothing to choose */
function needsGym(day,date){return gymList().length>1&&!S.workouts[sid(date,day)]}
function closeGymAsk(){const el=$("gym-ask");if(el)el.remove()}
/* No gym is preselected on purpose: a remembered gym is how workouts ended up saved at the wrong one. */
function askGym(day,onPick){
  closeGymAsk();const list=[...gymList()];const el=document.createElement("div");el.id="gym-ask";el.className="celebrate";
  el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-labelledby","gym-ask-h");
  el.innerHTML=`<div class="cbox" tabindex="-1"><span class="label">${esc(day)}</span><h2 id="gym-ask-h">Which gym are you at?</h2>
    ${list.map((g,i)=>`<button class="btn gold" data-gym-pick="${i}">${esc(g)}${gymLine(g)}</button>`).join("")}
    <button class="btn small alt" data-gym-cancel="1">Cancel</button></div>`;
  el.onclick=e=>{const b=e.target.closest("[data-gym-pick]");if(b){closeGymAsk();setGym(list[+b.dataset.gymPick]);onPick();return}
    if(e.target===el||e.target.closest("[data-gym-cancel]"))closeGymAsk()};
  el.onkeydown=e=>{if(e.key==="Escape"){closeGymAsk();return}if(e.key!=="Tab")return;
    const bs=[...el.querySelectorAll("button")];const first=bs[0],last=bs[bs.length-1],a=document.activeElement;
    if(e.shiftKey?(a===first||!bs.includes(a)):a===last){e.preventDefault();(e.shiftKey?last:first).focus()}};
  document.body.appendChild(el);drawCrew(el);el.querySelector(".cbox").focus()}

export {askGym,needsGym,setGym};
