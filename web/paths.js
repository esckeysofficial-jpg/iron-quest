// How app documents map to Firestore. Pure module, unit-tested in Node.
// Every document is stored as one JSON string (j), so nested arrays are fine and the rules can cap its size.
// Shared documents also carry the few fields that queries need.
import {gymKey} from "../js/social/core.js";

const SHARED=["crew","crewacts"];
const MAX_LOADED=60;    // players loaded per query, so a full world never means downloading everyone
const ID_BATCH=30;      // Firestore's limit for one "in" query
const isShared=path=>SHARED.includes(path.split("/")[0]);
const uniq=a=>[...new Set(a)];
/* gyms on a card, as keys, so people at the same gym can be found */
function gymsOf(card){return uniq([...(card.gyms||[]),(card.live||{}).gym].map(g=>gymKey(g||"")).filter(Boolean)).slice(0,14)}
/* people my actions are aimed at. Post, plan and duel keys all start with the owner's id. */
function targetsOf(a){const owner=k=>String(k).split("|")[0];
  return uniq([...(a.fives||[]).map(f=>f.to),...(a.duels||[]).map(d=>d.to),...(a.talk||[]).map(m=>owner(m.on)),...Object.keys(a.react||{}).map(owner),...Object.keys(a.joins||{}).map(owner),...Object.keys(a.answers||{}).map(owner),...(a.raid&&a.raid.k?[owner(a.raid.k)]:[]),...Object.keys((a.group||{}).invites||{}),...Object.keys((a.group||{}).out||{}),...(((a.group||{}).fight||{}).who||[])].filter(x=>x&&x!=="world")).slice(-200)}
function encode(path,data){const kind=path.split("/")[0],o={j:JSON.stringify(data)};
  if(kind==="crew")o.g=gymsOf(data);if(kind==="crewacts")o.to=targetsOf(data);return o}
function decode(raw){try{return JSON.parse(raw.j)}catch(e){return {}}}
const batches=(ids,n=ID_BATCH)=>Array.from({length:Math.ceil(ids.length/n)},(_,i)=>ids.slice(i*n,i*n+n));

export {MAX_LOADED,batches,decode,encode,gymsOf,isShared,targetsOf};
