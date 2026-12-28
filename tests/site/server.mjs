// Serves web/dist like Firebase Hosting would, with the emulator settings at /__/firebase/init.json and the real headers from firebase.json
import http from "node:http";import {existsSync,readFileSync} from "node:fs";import {extname,join} from "node:path";import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../../",import.meta.url)),dist=join(root,"web/dist"),conf=JSON.parse(readFileSync(join(root,"firebase.json"),"utf8"));
const TYPES={".html":"text/html",".js":"text/javascript",".css":"text/css"};
export const PROJECT="demo-iron-quest";
const init={apiKey:"demo",projectId:PROJECT,authDomain:PROJECT+".firebaseapp.com",databaseURL:`http://127.0.0.1:9000?ns=${PROJECT}-default-rtdb`,emulators:{auth:9099,firestore:8080,database:9000}};
export function serve(){return new Promise(ok=>{const s=http.createServer((q,r)=>{const p=new URL(q.url,"http://x").pathname;
  for(const h of conf.hosting.headers[0].headers)r.setHeader(h.key,h.key==="Content-Security-Policy"?h.value.replace("connect-src 'self'","connect-src 'self' http://127.0.0.1:* ws://127.0.0.1:*").replace("script-src 'self'","script-src 'self' http://127.0.0.1:*").replace("frame-src","frame-src http://127.0.0.1:*"):h.value);
  if(p==="/__/firebase/init.json"){r.setHeader("content-type","application/json");return r.end(JSON.stringify(init))}
  const f=join(dist,p.endsWith("/")?p+"index.html":p);if(!f.startsWith(dist)||!existsSync(f)){r.statusCode=404;return r.end()}r.setHeader("content-type",TYPES[extname(f)]||"text/plain");r.end(readFileSync(f))}).listen(0,"127.0.0.1",()=>ok({url:`http://127.0.0.1:${s.address().port}/`,close:()=>s.close()}))})}
