// Top-level render
import {$,S} from "../core/state.js";
import {SITE} from "../core/site.js";
import {toast} from "../core/util.js";
import {computeGame} from "../game/xp.js";
import {animate,drawBoss,drawHero} from "../game/sprites.js";
import {checkBossWins} from "../game/celebrate.js";
import {viewCheckin} from "./checkin.js";
import {readReg,viewRegister} from "./register.js";
import {viewHero} from "./hero.js";
import {viewTrain} from "./train.js";
import {viewProgress} from "./progress.js";
import {viewFood} from "./food.js";
import {drawShop,viewShop} from "./shop.js";
import {drawCrew,viewCrew} from "./crew.js";
import {bind} from "./bind.js";
import {coachChrome,renderReport} from "../coach/chat.js";

function render(){
  const prev=S.game;S.game=computeGame();
  /* only a level gained while using the app gets a toast, not the jump from 1 to the real level while the save file loads */
  const ready=["workouts","meals","body","plan","social"].every(k=>S.got[k]);const wasReady=S.lvlReady;S.lvlReady=ready;
  if(wasReady&&prev&&S.game.lvl>prev.lvl&&S.profile)setTimeout(()=>toast(`LEVEL UP! LV ${S.game.lvl}`,true),50);
  const onboarding=S.profile===null||S.editing||!!S.checkin;
  $("nav").hidden=!S.uid||S.profile===undefined||onboarding;
  document.querySelectorAll("nav button").forEach(b=>b.setAttribute("aria-current",b.dataset.tab===S.tab?"page":"false"));
  let html="";
  if(S.writeDenied)html+=SITE?`<div class="banner"><b>Your changes can't be saved.</b><p style="margin-top:6px">Sign out and sign in again. If that doesn't help, your account may be blocked.</p></div>`:`<div class="banner"><b>Your account can't save in this app yet.</b><p style="margin-top:6px">Ask the app owner to open <b>Share</b> and invite your email as <b>Editor</b> (not Viewer or Commenter). If the app is also shared by public link, that link needs to be turned off, otherwise invited people can only view. Then open the app again.</p></div>`;
  if(!S.loaded)html+=`<div class="pnl"><span class="label">Loading save file…</span></div>`;
  else if(!S.uid)html+=`<div class="pnl"><h2>SIGN IN TO PLAY</h2><p>Open this app from its claude.ai link while signed in. Your progress is saved to your Claude account, not to the browser or phone, so it follows you to every device. Every player's progress is saved to their own claude.ai account. Open this page while signed in to claude.ai to create your player.</p></div>`;
  else if(S.profile===undefined)html+=`<div class="pnl"><span class="label">Loading your player…</span></div>`;
  else if(S.checkin)html+=viewCheckin();
  else if(onboarding)html+=viewRegister();
  else html+=({hero:viewHero,train:viewTrain,progress:viewProgress,food:viewFood,shop:viewShop,crew:viewCrew}[S.tab]||viewTrain)();
  $("view").innerHTML=html;bind();
  if(onboarding){const cv=$("prev-cv");if(cv)drawHero(cv,1,0,0,S.reg&&S.reg.look)}
  renderReport();
  if(S.tab==="hero"&&!onboarding)animate();if(S.tab==="shop"&&!onboarding)drawShop();document.querySelectorAll("canvas.boss-art").forEach(cv=>drawBoss(cv,+cv.dataset.art||0));
  drawCrew();
  coachChrome();
  try{checkBossWins()}catch(e){}
}
function renderSoft(){const a=document.activeElement;if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)&&$("view").contains(a)){S.game=computeGame();return}
  /* data arriving in the background must not wipe a half-filled sign-up form */
  if(S.reg&&$("r-name"))readReg();render()}

export {render,renderSoft};
