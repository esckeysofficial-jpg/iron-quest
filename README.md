# Iron Quest

Browser game: a pixel-art RPG gym tracker that runs as a claude.ai Artifact and uses `window.claude` for storage, sign-in and the AI coach.

Artifact: https://claude.ai/artifact/GBf6g2oVaCcrsM9eUJWdpF

## Layout

No build step. `index.html` holds the markup and loads plain CSS files and one ES module, `js/main.js`, which imports the rest.

```
index.html            markup only
css/
  base.css            colours, type, layout, panels, buttons
  coach.css           coach chat box
  screens.css         hero and train screens
  components.css      rest timer, tables, charts, forms, nav, report, celebrations, toast
js/
  main.js             boot: connect window.claude, subscribe to data, hot reload
  core/   state.js (S, AI, $), util.js, sync.js (save queue to the db)
  game/   plan, stats, xp, sprites, log, plan-builder, celebrate, bosses, targets,
          build (body size from lifts), catalog (shop items), wallet (spendable XP),
          hero-art (hero drawn as shapes, turned into shaded 64x96 pixel art; gym backdrop)
  views/  render, hero, train, progress, food, shop, register, checkin, backup, rest-timer, bind
test/     node --test test/*.test.js (pure modules: build, catalog, wallet)
  coach/  prompt.js (rules, state text, tools), chat.js (messages, send, reports, askAI)
```

Shared state lives in the exported `S` and `AI` objects; mutate their properties, never rebind them. Module-level `let` variables are only reassigned inside their own module (for example the save queue: other modules call `enqueue()`).

## Shop and hero build

- **XP wallet.** Level and rank come from lifetime XP, which `xp.js` recomputes from your logs, so spending can never lower them. The shop is its own db doc (`shop`: `owned` with the price paid per item, and `equipped` per slot); XP to spend = lifetime XP − sum of prices paid.
- **Catalog.** ~170 items in 11 slots (hair, hair colour, headwear, face, tops, bottoms, shoes, lifting gear, back & aura, skin, tattoos). Rarity sets price (common ~400 XP up to legendary 6-11k). The whole catalog is ~311k XP, about five years at ~1,200 XP a week. Epic needs LV 10, legendary LV 20, and a few items need a big enough build.
- **Build.** Body size (10 tiers) comes from best estimated 1RM of squat + bench + deadlift in kg (reps capped at 10; deadlift estimated from Romanian deadlift or squat until one is logged). The top tier starts at 1,000 kg, about Ronnie Coleman's numbers.

## Run locally

ES modules don't load from `file://`, so serve the folder:

```
python3 -m http.server 8000
```

then open http://localhost:8000. Outside claude.ai there is no `window.claude`, so the app shows "Offline".

## Publish

Publish as a multi-file artifact (all of `index.html`, `css/` and `js/`, keeping their paths), for example with the claude-artifacts `publish_files` tool against the artifact above.
