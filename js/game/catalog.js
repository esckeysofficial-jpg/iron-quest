// Shop catalog: every item the hero can buy with XP. Pure data, no DOM.

/* Slots, in the order the shop shows them. One item per slot can be worn at a time. */
const SLOTS=[
  ["hair","Hair"],["dye","Hair colour"],["head","Headwear"],["face","Face"],["top","Tops"],["bottom","Bottoms"],
  ["shoes","Shoes"],["gear","Lifting gear"],["back","Back & aura"],["skin","Skin"],["tattoo","Tattoos"],
];
/* Rarity sets the base price; each item varies a little around it.
   Earning pace for reference: ~20 working sets a session = ~200 XP; 4 sessions, a week of on-target food and
   weigh-ins come to roughly 1,000-1,300 XP a week (50-65k a year). A common item is a few days of training,
   a legendary is 1-3 months, and the whole catalog (~311k XP) is about five years of steady training. */
const RARITY={
  common:{label:"Common",base:400,col:"#c9c3dd"},
  uncommon:{label:"Uncommon",base:900,col:"#6be38b"},
  rare:{label:"Rare",base:2000,col:"#5ad1ff"},
  epic:{label:"Epic",base:3800,col:"#c07bff",lvl:10},
  legendary:{label:"Legendary",base:7000,col:"#ffcf4a",lvl:20},
};
const C={red:"#ff5e57",sky:"#5ad1ff",lime:"#6be38b",yellow:"#ffcf4a",black:"#2b2838",white:"#ecebf2",purple:"#a66bff",pink:"#ff7ac8",
  orange:"#ff9b3d",navy:"#34508f",olive:"#6f7d3b",grey:"#8b8b9b",teal:"#2fbfa8",maroon:"#8a2b3c",camo:"camo",neon:"#3dff6a",
  chrome:"#c8d4e0",gold:"#ffd23f",obsidian:"#3a2f5c",crimson:"#c0142e",ice:"#bfefff",rainbow:"rainbow",fire:"fire"};
const CN={red:"Red",sky:"Sky",lime:"Lime",yellow:"Sun",black:"Black",white:"White",purple:"Purple",pink:"Pink",orange:"Orange",navy:"Navy",
  olive:"Olive",grey:"Grey",teal:"Teal",maroon:"Maroon",camo:"Camo",neon:"Neon",chrome:"Chrome",gold:"Golden",obsidian:"Obsidian",
  crimson:"Crimson",ice:"Ice",rainbow:"Rainbow",fire:"Inferno"};

/* stable small price variation per id so prices look hand-set and stay the same between versions */
function hash(s){let h=2166136261;for(const ch of s){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function price(id,r,mult){const v=0.85+(hash(id)%31)/100;return Math.round(RARITY[r].base*(mult||1)*v/50)*50}

const ITEMS=[];
function add(slot,id,name,r,d,c,o){o=o||{};const it={id,slot,name,r,d,c:c||null,price:price(id,r,o.mult)};
  const lvl=o.lvl!==undefined?o.lvl:RARITY[r].lvl;if(lvl)it.lvl=lvl;if(o.tier)it.tier=o.tier;if(o.desc)it.desc=o.desc;ITEMS.push(it)}
function colours(slot,style,label,r,list,o){for(const k of list){const rr=typeof r==="function"?r(k):r;add(slot,`${slot}-${style}-${k}`,`${CN[k]} ${label}`,rr,style,C[k],o)}}
const special=k=>["gold","chrome","obsidian","rainbow","fire","crimson","ice"].includes(k);

/* hair styles: colour comes from the dye slot or the colour picked at sign-up */
[["buzz","Buzz cut","common"],["slick","Slick back","common"],["spiky","Spiky","common"],["ponytail","Ponytail","uncommon"],["mullet","Mullet","uncommon"],
 ["topknot","Top knot","uncommon"],["mohawk","Mohawk","rare"],["braids","Braids","rare"],["afro","Afro","rare"],["bald","Shaved head","common"],["flow","Warrior mane","epic"]]
  .forEach(([d,n,r])=>add("hair","hair-"+d,n,r,d));
[["white","Platinum","common"],["grey","Silver fox","common"],["red","Fire red","uncommon"],["orange","Ginger","common"],["sky","Electric blue","uncommon"],
 ["pink","Bubblegum","uncommon"],["lime","Toxic green","uncommon"],["purple","Violet","uncommon"],["teal","Mermaid teal","rare"],["gold","Solid gold","epic"],
 ["rainbow","Rainbow","legendary"],["fire","Living flame","legendary"]].forEach(([k,n,r])=>add("dye","dye-"+k,n,r,"dye",C[k]));

/* headwear */
colours("head","band","headband","common",["red","sky","lime","yellow","white","black","pink"]);
colours("head","cap","cap","common",["black","red","navy","olive","white"]);
colours("head","beanie","beanie","uncommon",["grey","orange","purple"]);
colours("head","bandana","bandana","uncommon",["red","navy","camo"]);
add("head","head-viking","Viking helm","rare","viking");add("head","head-spartan","Spartan helm","epic","spartan");
add("head","head-horns","Demon horns","epic","horns");add("head","head-halo","Halo","epic","halo");
add("head","head-crown","Iron crown","legendary","crown",C.chrome);add("head","head-crown-gold","Champion's crown","legendary","crown",C.gold,{mult:1.4,tier:7,desc:"Unlocks at HULK build"});

/* face */
add("face","face-stubble","Stubble","common","stubble");add("face","face-mustache","Moustache","common","mustache");add("face","face-goatee","Goatee","common","goatee");
add("face","face-beard","Full beard","uncommon","beard");add("face","face-viking-beard","Viking beard","rare","bigbeard");
add("face","face-shades","Sunglasses","common","shades",C.black);add("face","face-shutter","Shutter shades","uncommon","shutter",C.pink);
add("face","face-visor","Cyber visor","rare","visor",C.sky);add("face","face-patch","Eye patch","uncommon","patch");add("face","face-scar","Battle scar","uncommon","scar");
add("face","face-paint","War paint","rare","paint",C.red);add("face","face-eyes","Glowing eyes","epic","glow",C.neon);add("face","face-eyes-red","Rage eyes","epic","glow",C.red);

/* tops */
const base8=["red","sky","lime","yellow","black","white","navy","grey"];
colours("top","tee","T-shirt","common",base8);
colours("top","tank","tank top","common",base8);
colours("top","stringer","stringer","uncommon",["black","white","pink","orange","teal","camo"]);
colours("top","hoodie","hoodie","uncommon",["grey","black","maroon","navy","olive","purple"]);
colours("top","comp","compression shirt","rare",["black","red","sky","neon"]);
colours("top","gi","fighter's gi","rare",["white","black","crimson"]);
colours("top","armor","plate armour",k=>k==="gold"?"legendary":"epic",["chrome","obsidian","gold"],{});
add("top","top-robe","Champion's robe","legendary","robe",C.crimson,{tier:6,desc:"Unlocks at BEAST build"});

/* bottoms */
colours("bottom","shorts","shorts","common",["black","red","sky","navy","grey","camo"]);
colours("bottom","pants","track pants","common",["black","navy","grey","olive"]);
colours("bottom","joggers","joggers","uncommon",["grey","black","purple","maroon"]);
colours("bottom","board","board shorts","uncommon",["orange","teal","pink"]);
colours("bottom","singlet","lifting singlet","rare",["red","navy","black"]);
colours("bottom","trunks","posing trunks",k=>special(k)?"legendary":"rare",["black","sky","crimson","gold"],{tier:5,desc:"Unlocks at POWERFUL build"});

/* shoes */
colours("shoes","sneaker","sneakers","common",["white","black","red","sky"]);
colours("shoes","hitop","high-tops","uncommon",["red","purple","lime"]);
colours("shoes","boots","combat boots","uncommon",["black","olive"]);
add("shoes","shoes-lifters","Lifting shoes","rare","lifters",C.navy);add("shoes","shoes-gold","Golden kicks","epic","sneaker",C.gold);
add("shoes","shoes-bare","Barefoot","common","bare");

/* lifting gear */
colours("gear","belt","lifting belt",k=>special(k)?"epic":"uncommon",["black","maroon","red","gold"]);
colours("gear","wraps","wrist wraps","common",["red","black","sky","pink"]);
colours("gear","sleeves","knee sleeves","uncommon",["black","navy"]);
add("gear","gear-chain","Gold chain","rare","chain",C.gold);add("gear","gear-medal","Champion medal","epic","medal",C.gold);
add("gear","gear-chalk","Chalked hands","common","chalk",C.white);

/* back and aura: drawn behind the hero */
colours("back","cape","cape",k=>special(k)?"epic":"rare",["red","navy","purple","gold"]);
add("back","back-wings","Angel wings","legendary","wings",C.white);add("back","back-wings-dark","Dark wings","legendary","wings",C.obsidian);
colours("back","aura","aura",k=>k==="rainbow"?"legendary":"epic",["sky","lime","fire","rainbow"]);
add("back","back-aura-mass","Mass monster aura","legendary","aura",C.gold,{tier:9,desc:"Unlocks only at LEGENDARY MASS build"});

/* skin: replaces the sign-up skin tone */
add("skin","skin-tan","Stage tan","uncommon","skin","#9a5a2c");add("skin","skin-pale","Moonlight","uncommon","skin","#f8e6dc");
add("skin","skin-green","Green giant","epic","skin","#5fae4a");add("skin","skin-blue","Frost giant","epic","skin","#7fb4e8");
add("skin","skin-red","Demon red","epic","skin","#c8463c");add("skin","skin-stone","Living stone","epic","skin","#8d8a86");
add("skin","skin-bronze","Bronze statue","legendary","skin","#c48a3a");add("skin","skin-gold","Golden statue","legendary","skin",C.gold,{mult:1.3,tier:8,desc:"Unlocks at MASS MONSTER build"});

/* tattoos */
add("tattoo","tat-band","Arm band","common","armband",C.black);add("tattoo","tat-sleeve","Tattoo sleeve","uncommon","sleeve",C.black);
add("tattoo","tat-tribal","Tribal chest","rare","tribal",C.black);add("tattoo","tat-dragon","Dragon back-piece","rare","dragon",C.red);
add("tattoo","tat-runes","Glowing runes","epic","runes",C.sky);add("tattoo","tat-veins","Vascular","uncommon","veins",null,{tier:4,desc:"Unlocks at STRONG build"});

const BY_ID=Object.fromEntries(ITEMS.map(i=>[i.id,i]));
function item(id){return BY_ID[id]||null}
function catalogTotal(){return ITEMS.reduce((a,i)=>a+i.price,0)}

export {C,ITEMS,RARITY,SLOTS,catalogTotal,item};
