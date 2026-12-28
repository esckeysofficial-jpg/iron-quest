// The database rules, checked against the Firebase emulators
import test,{after,before,beforeEach} from "node:test";import {readFileSync} from "node:fs";
import {assertFails,assertSucceeds,initializeTestEnvironment} from "@firebase/rules-unit-testing";
import {collection,deleteDoc,doc,getDoc,getDocs,limit,orderBy,query,serverTimestamp,setDoc} from "firebase/firestore";
import {ref,get,set,serverTimestamp as rtNow} from "firebase/database";
let env;const rd=f=>readFileSync(new URL("../../"+f,import.meta.url),"utf8");
before(async()=>{env=await initializeTestEnvironment({projectId:"demo-rules",firestore:{host:"127.0.0.1",port:8080,rules:rd("firestore.rules")},database:{host:"127.0.0.1",port:9000,rules:rd("database.rules.json")}})});
after(()=>env.cleanup());beforeEach(()=>env.clearFirestore());
const as=(id,ok=true)=>env.authenticatedContext(id,{email_verified:ok});
const card=(o={})=>({j:"{}",g:["lemon"],at:serverTimestamp(),...o});const acts=(o={})=>({j:"{}",to:[],at:serverTimestamp(),...o});

test("private data: only its owner",async()=>{const a=as("a").firestore(),b=as("b").firestore(),p="data/users/a/log/workouts/x";
  await assertSucceeds(setDoc(doc(a,p),{j:"{}",at:serverTimestamp()}));await assertSucceeds(getDoc(doc(a,p)));await assertFails(getDoc(doc(b,p)));await assertFails(setDoc(doc(b,p),{j:"{}",at:serverTimestamp()}));
  await assertFails(getDocs(collection(b,"data/users/a/log/workouts")));await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),p)));
  await assertFails(setDoc(doc(a,p),{j:"x".repeat(600001),at:serverTimestamp()}))});
test("cards: everyone signed in reads, only the owner writes",async()=>{const a=as("a").firestore(),b=as("b").firestore();
  await assertSucceeds(setDoc(doc(a,"crew/a"),card()));await assertSucceeds(getDoc(doc(b,"crew/a")));
  await assertFails(setDoc(doc(b,"crew/a"),card()));await assertFails(deleteDoc(doc(b,"crew/a")));await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),"crew/a")));
  await assertSucceeds(setDoc(doc(a,"crewacts/a"),acts()));await assertFails(setDoc(doc(b,"crewacts/a"),acts()));
  await assertFails(setDoc(doc(a,"crew/a"),card({j:"x".repeat(30001)})));await assertFails(setDoc(doc(a,"crew/a"),card({admin:true})));await assertFails(setDoc(doc(a,"crew/a"),card({at:new Date(2099,0,1)})));
  await assertSucceeds(deleteDoc(doc(a,"crew/a")))});
test("nobody can download the whole world at once",async()=>{const a=as("a").firestore(),c=collection(a,"crew");await assertFails(getDocs(c));await assertFails(getDocs(query(c,limit(5000))));await assertSucceeds(getDocs(query(c,orderBy("at","desc"),limit(100))))});
test("unconfirmed emails stay out",async()=>{const x=as("x",false);await assertFails(setDoc(doc(x.firestore(),"crew/x"),card()));await assertFails(getDocs(query(collection(x.firestore(),"crew"),limit(5))));await assertFails(get(ref(x.database(),"online")))});
test("a blocked player can't post, and can't unblock themselves",async()=>{await env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),"blocked/a"),{why:"spam"}));const a=as("a").firestore();
  await assertFails(setDoc(doc(a,"crew/a"),card()));await assertFails(setDoc(doc(a,"crewacts/a"),acts()));await assertFails(deleteDoc(doc(a,"blocked/a")));await assertSucceeds(deleteDoc(doc(a,"crew/a")))});
test("reports: sent under your own name, read by no player",async()=>{const a=as("a").firestore(),r=(by,about)=>({by,about,why:"spam",at:serverTimestamp()});
  await assertSucceeds(setDoc(doc(a,"reports/a_b"),r("a","b")));await assertFails(setDoc(doc(a,"reports/c_b"),r("c","b")));await assertFails(getDoc(doc(a,"reports/a_b")))});
test("online: only your own light, only the current time",async()=>{const a=as("a").database(),b=as("b").database();
  const on=o=>({t:rtNow(),p:[500,430],e:{k:"wave",t:1},...o});await assertSucceeds(set(ref(a,"online/a/tab"),on()));await assertFails(set(ref(b,"online/a/tab"),on()));for(const bad of [on({t:5}),on({x:"y"}),on({p:["here",1]}),on({e:{k:"x".repeat(50),t:1}}),"hello"])await assertFails(set(ref(a,"online/a/tab"),bad));await assertSucceeds(get(ref(b,"online")));await assertSucceeds(set(ref(a,"online/a"),null))});
