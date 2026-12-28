// Sign-up, sign-in, email confirmation, the age and privacy step, and deleting an account
import {EmailAuthProvider,GoogleAuthProvider,createUserWithEmailAndPassword,deleteUser,reauthenticateWithCredential,reauthenticateWithPopup,sendEmailVerification,sendPasswordResetEmail,signInWithEmailAndPassword,signInWithPopup,signOut} from "firebase/auth";

const ERR={"auth/invalid-email":"That email address doesn't look right.","auth/missing-password":"Enter a password.","auth/weak-password":"Use a password of at least 8 characters.","auth/password-does-not-meet-requirements":"Use a longer password, with at least 8 characters.",
  "auth/email-already-in-use":"That email already has an account. Sign in instead.","auth/invalid-credential":"Wrong email or password.","auth/wrong-password":"Wrong email or password.","auth/user-not-found":"Wrong email or password.","auth/user-disabled":"This account has been blocked.","auth/too-many-requests":"Too many tries. Wait a few minutes.",
  "auth/network-request-failed":"No connection. Try again.","auth/popup-blocked":"Your browser blocked the Google window. Allow pop-ups, or use your email.","auth/popup-closed-by-user":"","auth/cancelled-popup-request":"","auth/operation-not-allowed":"This way of signing in isn't switched on yet."};
const why=e=>e&&e.code in ERR?ERR[e.code]:"Something went wrong. Try again.";

function accountScreens({auth,account,wipe,done}){
  const el=document.createElement("div");el.className="gate";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-labelledby","gate-h");
  const $=s=>el.querySelector(s);let mode="up";
  const show=html=>{el.innerHTML=`<div class="gate-in"><p class="gate-logo">IRON QUEST</p>${html}<p class="gate-err" role="alert"></p></div>`;if(!el.isConnected)document.body.appendChild(el);document.querySelector(".wrap").inert=true;const f=$("input:not([type=checkbox]),h2");if(f&&f.tagName==="INPUT"&&matchMedia("(pointer:fine)").matches)f.focus()};
  const say=t=>{const e=$(".gate-err");if(e)e.textContent=t};
  const busy=async f=>{const bs=[...el.querySelectorAll("button")];bs.forEach(b=>b.disabled=true);say("");try{await f()}catch(e){say(why(e))}finally{bs.forEach(b=>b.disabled=false)}};

  function entry(){const up=mode==="up";show(`<h2 id="gate-h">${up?"Create your hero":"Welcome back"}</h2><p>${up?"Log your training, level up, and train alongside everyone else in the world.":"Sign in to carry on."}</p>
    <button type="button" class="btn gold" data-a="google">CONTINUE WITH GOOGLE</button><p class="gate-or">or with email</p>
    <form><label class="field"><span class="label">Email</span><input type="email" name="email" autocomplete="email" required></label><label class="field"><span class="label">Password</span><input type="password" name="pw" autocomplete="${up?"new-password":"current-password"}" minlength="${up?8:1}" required></label><button class="btn" type="submit">${up?"SIGN UP":"SIGN IN"}</button></form>
    <div class="row between"><button type="button" class="link" data-a="swap">${up?"I already have an account":"Create a new account"}</button>${up?"":`<button type="button" class="link" data-a="forgot">Forgot password?</button>`}</div>`);
    $("[data-a=swap]").onclick=()=>{mode=up?"in":"up";entry()};
    $("[data-a=google]").onclick=()=>busy(async()=>next((await signInWithPopup(auth,new GoogleAuthProvider())).user));
    $("form").onsubmit=e=>{e.preventDefault();const f=e.target,m=f.email.value.trim(),p=f.pw.value;busy(async()=>{const r=up?await createUserWithEmailAndPassword(auth,m,p):await signInWithEmailAndPassword(auth,m,p);if(up)await sendEmailVerification(r.user).catch(()=>{});await next(r.user)})};
    if(!up)$("[data-a=forgot]").onclick=()=>{const m=$("[name=email]").value.trim();if(!m){say("Type your email first.");return}busy(async()=>{await sendPasswordResetEmail(auth,m).catch(e=>{if(e.code!=="auth/user-not-found")throw e});say("If that email has an account, a reset link is on its way.")})}}

  /* an unconfirmed address can't enter: it keeps throwaway accounts out of a world full of strangers */
  function confirm(u){show(`<h2 id="gate-h">Check your email</h2><p>We sent a link to <b></b>. Open it, then come back here.</p><button type="button" class="btn" data-a="ok">I'VE CONFIRMED IT</button>
    <div class="row between"><button type="button" class="link" data-a="again">Send it again</button><button type="button" class="link" data-a="out">Use another account</button></div>`);
    $("p b").textContent=u.email;
    $("[data-a=ok]").onclick=()=>busy(async()=>{await u.reload();if(!auth.currentUser.emailVerified){say("Not confirmed yet. Look in your spam folder too.");return}await next(auth.currentUser)});
    $("[data-a=again]").onclick=()=>busy(async()=>{await sendEmailVerification(u);say("Sent.")});
    $("[data-a=out]").onclick=()=>signOut(auth)}

  function terms(u){show(`<h2 id="gate-h">Before you play</h2><p>Iron Quest is a shared world. When you join it, other players you don't know can see your hero, name, level, streak, training counts and whether you have the app open. You choose whether they also see your gym, your lifts and when you're training.</p>
    <p>Bodyweight, food, notes and your training plan are never shown to anyone.</p><label class="opt"><input type="checkbox" id="g-age"><span>I'm 16 or older</span></label><label class="opt"><input type="checkbox" id="g-terms"><span>I accept the <a href="/privacy.html" target="_blank" rel="noopener">rules and privacy policy</a></span></label>
    <button type="button" class="btn" data-a="go">CONTINUE</button><button type="button" class="link" data-a="out">Sign out</button>`);
    $("[data-a=go]").onclick=()=>{if(!$("#g-age").checked||!$("#g-terms").checked){say("Tick both boxes to continue.");return}busy(async()=>{await account.accept(u.uid);enter(u)})};
    $("[data-a=out]").onclick=()=>signOut(auth)}

  function enter(u){el.remove();document.querySelector(".wrap").inert=false;done(u)}
  async function next(u){if(!u.emailVerified){confirm(u);return}await u.getIdToken(true).catch(()=>{});let ok=false;try{ok=await account.get(u.uid)}catch(e){if(!navigator.onLine){enter(u);return}throw e}if(ok)enter(u);else terms(u)}
  async function start(u){if(!u){entry();return}try{await next(u)}catch(e){show(`<h2 id="gate-h">Can't connect</h2><p>Check your connection and try again.</p><button type="button" class="btn">TRY AGAIN</button>`);$("button").onclick=()=>location.reload()}}

  function deleteAccount(){const u=auth.currentUser,google=u.providerData.some(p=>p.providerId==="google.com");
    show(`<h2 id="gate-h">Delete your account?</h2><p>Your hero, workouts, food log, comments and settings are deleted for good. This can't be undone. Download a backup first if you want to keep a copy.</p>
      <form>${google?"":`<label class="field"><span class="label">Your password</span><input type="password" name="pw" autocomplete="current-password" required></label>`}<button class="btn" type="submit">DELETE EVERYTHING</button></form><button type="button" class="btn alt" data-a="no">KEEP MY ACCOUNT</button>`);
    $("[data-a=no]").onclick=()=>{el.remove();document.querySelector(".wrap").inert=false};
    $("form").onsubmit=e=>{e.preventDefault();const pw=e.target.pw&&e.target.pw.value;busy(async()=>{
      if(google)await reauthenticateWithPopup(u,new GoogleAuthProvider());else await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,pw));
      await wipe(u.uid);await deleteUser(u)})}}
  return {start,deleteAccount}}

export {accountScreens};
