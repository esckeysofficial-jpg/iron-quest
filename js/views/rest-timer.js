// Rest timer between sets
import {$} from "../core/state.js";

/* ---------- rest timer (auto-starts after each set) ---------- */
const T={end:0,int:null,beeped:false};let actx=null;
function startRest(sec){T.end=Date.now()+sec*1000;T.beeped=false;$("rest").hidden=false;$("rest").classList.remove("go");
  try{if(!actx)actx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}
  clearInterval(T.int);tick();T.int=setInterval(tick,250)}
function tick(){const left=Math.round((T.end-Date.now())/1000);const el=$("rest-t");
  if(left>0){el.innerHTML=`${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}<small>REST</small>`}
  else{el.innerHTML=`GO!<small>NEXT SET</small>`;$("rest").classList.add("go");if(!T.beeped){T.beeped=true;beep();try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}
    if(left<-20)stopRest()}}
function stopRest(){clearInterval(T.int);$("rest").hidden=true}
function beep(){try{if(!actx)return;const o=actx.createOscillator(),g=actx.createGain();o.type="square";o.frequency.value=880;g.gain.value=.08;o.connect(g);g.connect(actx.destination);o.start();o.frequency.setValueAtTime(1320,actx.currentTime+.12);o.stop(actx.currentTime+.3)}catch(e){}}
$("rest-m").onclick=()=>{T.end-=15000;tick()};$("rest-p").onclick=()=>{T.end+=15000;$("rest").classList.remove("go");T.beeped=false;tick()};$("rest-x").onclick=stopRest;

export {actx,startRest,stopRest};
