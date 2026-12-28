// Builds the public website into web/dist: the same app files, plus sign-up and the Firebase layer.
// Run: npm run build        SITE_OWNER and SITE_CONTACT fill in the privacy page.
import {build} from "esbuild";
import {cpSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";

const web=dirname(fileURLToPath(import.meta.url)),root=join(web,".."),out=join(web,"dist");
rmSync(out,{recursive:true,force:true});mkdirSync(out);
for(const d of ["css","js"])cpSync(join(root,d),join(out,d),{recursive:true});
cpSync(join(web,"site.css"),join(out,"site.css"));

const swap=(s,from,to)=>{if(typeof from==="string"?!s.includes(from):!from.test(s))throw new Error("index.html changed, update web/build.mjs: "+from);return s.replace(from,to)};
let html=readFileSync(join(root,"index.html"),"utf8");
html=swap(html,/<title>[^<]*<\/title>/,"<title>Iron Quest</title>");
html=html.replace(/<meta name="iq:test"[^>]*>\n?/,"");
html=swap(html,/<meta name="iq:url"[^>]*>/,'<meta name="iq:site" content="1">');
html=swap(html,/<meta name="claude:search"[^>]*>/,'<meta name="description" content="A pixel-art RPG for the gym. Log your workouts, level up a hero, and train in one world with everyone else.">').replace(/<meta name="claude:[^>]*>\n?/g,"");
html=html.replace(/IRON QUEST <span[^>]*>[^<]*<\/span>/,"IRON QUEST");
html=swap(html,"</head>",'<link rel="stylesheet" href="site.css">\n</head>');
html=swap(html,'<script type="module" src="js/main.js">','<script type="module" src="platform.js"></script>\n<script type="module" src="js/main.js">');
writeFileSync(join(out,"index.html"),html);

const esc=s=>s.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
const fill={OWNER:process.env.SITE_OWNER||"the Iron Quest site owner",CONTACT:process.env.SITE_CONTACT||"(not set yet)"};
writeFileSync(join(out,"privacy.html"),readFileSync(join(web,"privacy.html"),"utf8").replace(/\{\{(\w+)\}\}/g,(_,k)=>esc(fill[k])));
await build({entryPoints:[join(web,"platform.js")],bundle:true,format:"esm",minify:true,target:"es2022",outfile:join(out,"platform.js"),logLevel:"warning"});
console.log("Built web/dist");
