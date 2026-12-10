// Global app state (S), AI status, DOM helper $
import {today} from "./util.js";

const S={got:{},today0:today(),memory:"",templates:[],tplForm:null,tplDel:null,briefings:{},tab:"train",uid:null,profile:undefined,plan:null,workouts:{},meals:{},body:{},chat:[],date:today(),day:null,active:null,progKey:null,foodDate:today(),db:null,loaded:false,draft:{},game:null,photo:null,editing:false,reg:null,writeDenied:false,shop:null,shopSlot:"top",shopPick:null,shopAsk:null};
const AI={fn:null,state:"loading",tools:0,images:false,busy:false,ctl:null};
try{const t=localStorage.getItem("iq_tab");if(t)S.tab=t;const g=localStorage.getItem("iq_gym");if(g)S.gym=g;}catch(e){}
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const $=id=>document.getElementById(id);

export {$,AI,S,reduce};
