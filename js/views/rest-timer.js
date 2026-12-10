// Rest timer between sets
import {$} from "../core/state.js";

/* ---------- rest timer (auto-starts after each set) ---------- */
const T={end:0,int:null,beeped:false};let actx=null;
/* the end time is saved, so closing or backgrounding the app does not lose the countdown */
function saveRest(){try{T.end?localStorage.setItem("iq_rest_end",String(T.end)):localStorage.removeItem("iq_rest_end")}catch(e){}}
function startRest(sec){T.end=Date.now()+sec*1000;saveRest();T.beeped=false;$("rest").hidden=false;$("rest").classList.remove("go");
  try{if(!actx)actx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}
  clearInterval(T.int);tick();T.int=setInterval(tick,250)}
function tick(){const left=Math.round((T.end-Date.now())/1000);const el=$("rest-t");
  if(left>0){el.innerHTML=`${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}<small>REST</small>`}
  else{el.innerHTML=`GO!<small>NEXT SET</small>`;$("rest").classList.add("go");if(!T.beeped){T.beeped=true;beep();try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}
    if(left<-20)stopRest()}}
function stopRest(){clearInterval(T.int);T.end=0;saveRest();$("rest").hidden=true}
function beep(){try{if(!actx)return;const o=actx.createOscillator(),g=actx.createGain();o.type="square";o.frequency.value=880;g.gain.value=.08;o.connect(g);g.connect(actx.destination);o.start();o.frequency.setValueAtTime(1320,actx.currentTime+.12);o.stop(actx.currentTime+.3)}catch(e){}}
$("rest-m").onclick=()=>{T.end-=15000;saveRest();tick()};$("rest-p").onclick=()=>{T.end+=15000;saveRest();$("rest").classList.remove("go");T.beeped=false;tick()};$("rest-x").onclick=stopRest;
/* resume a rest timer that was running when the app was closed */
(function(){let e=0;try{e=+localStorage.getItem("iq_rest_end")||0}catch(_){}if(!e)return;if(Date.now()-e>20000){T.end=0;saveRest();return}
  T.end=e;T.beeped=Date.now()>=e;$("rest").hidden=false;$("rest").classList.toggle("go",T.beeped);clearInterval(T.int);tick();T.int=setInterval(tick,250)})();
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&T.end&&!$("rest").hidden)tick()});

export {actx,startRest,stopRest};
