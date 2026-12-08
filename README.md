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
  game/   plan, stats, xp, sprites, log, plan-builder, celebrate, bosses, targets
  views/  render, hero, train, progress, food, register, checkin, backup, rest-timer, bind
  coach/  prompt.js (rules, state text, tools), chat.js (messages, send, reports, askAI)
```

Shared state lives in the exported `S` and `AI` objects; mutate their properties, never rebind them. Module-level `let` variables are only reassigned inside their own module (for example the save queue: other modules call `enqueue()`).

## Run locally

ES modules don't load from `file://`, so serve the folder:

```
python3 -m http.server 8000
```

then open http://localhost:8000. Outside claude.ai there is no `window.claude`, so the app shows "Offline".

## Publish

Publish as a multi-file artifact (all of `index.html`, `css/` and `js/`, keeping their paths), for example with the claude-artifacts `publish_files` tool against the artifact above.
