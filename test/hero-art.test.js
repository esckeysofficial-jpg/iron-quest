// Hero art builds valid SVG for every shop item at every body size. Run: node --test test/*.test.js
const test=require("node:test");const assert=require("node:assert/strict");
test("every item draws at small and max build",async()=>{const {heroSVG}=await import("../js/game/hero-art.js");const {ITEMS}=await import("../js/game/catalog.js");
  const base={skin:"#e9b48b",hair:"#4a2b1b",outfit:"#ff5e57",style:"short",top:false,cut:1,lvl:20};
  for(const m of[0,1])for(const it of ITEMS){const s=heroSVG({...base,m,gear:{[it.slot]:it}});
    assert.match(s,/^<svg [^>]*viewBox="0 0 200 300">/,it.id);assert.doesNotMatch(s,/NaN|undefined/,it.id);
    for(const ref of s.matchAll(/url\(#([^)]+)\)/g))assert.ok(s.includes(`id="${ref[1]}"`),`${it.id}: missing ${ref[1]}`)}});
test("bigger build makes a wider body",async()=>{const {heroSVG}=await import("../js/game/hero-art.js");
  const w=m=>{const s=heroSVG({skin:"#e9b48b",hair:"#4a2b1b",outfit:"#ff5e57",m});return +s.match(/<path d="M([\d.]+) 102 Q100 92/)[1]};assert.ok(w(1)<w(0)-30)});
