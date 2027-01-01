# Iron Quest

Gym and food tracker with a pixel-art hero, boss goals, an AI coach and a social crew. Plain HTML, CSS and ES modules, no build step. It runs as an artifact on claude.ai; to open it locally, serve the folder with any static server.

## Crew (v2)

- `js/social/core.js`: the rules (gym matching, who is live, rankings, raid groups, duels, inbox). Pure and unit-tested.
- `js/social/crew.js`: state and actions. `crew/<id>` is a player's public card, rebuilt from their own log; `crewacts/<id>` is what they did towards others; `data/users/<id>/social` holds private settings.
- `js/social/demo.js`: made-up players, only in the test app (`<meta name="iq:test">`).
- `js/social/map.js` and `js/views/world.js`: the shared world, one map where every hero is always visible. Who is online, where they walk and emotes go over the `room` capability (`{on:1,p:[x,y],e:{k,t}}`, one update per tap, nothing on a timer). The last place is saved in `crewacts/<id>.pos` four seconds after walking; world chat is stored as comments on the key `world`.
- Raid groups need no collection of their own: the leader's `crewacts` document holds the group and the fight (`group`), each member says which group they are in (`raid`), and damage is worked out from everyone's public card.
- Crew needs these `db` rules on the artifact, so players can read each other but only write their own documents:

```json
{"db":{"rules":[
  {"path":"crew","read":"interact","write":"owner"},{"path":"crew/{self}","read":"interact","write":"interact"},
  {"path":"crewacts","read":"interact","write":"owner"},{"path":"crewacts/{self}","read":"interact","write":"interact"}]},"room":{}}
```

Nothing is shared until a player joins. Bodyweight, food, photos, notes and coach chat are never put on the card.

## Tests

`node --test tests/*.mjs test/*.js` and, with Playwright, `node --test tests/e2e/app.e2e.cjs tests/e2e/crew.e2e.cjs`.

Artifact: https://claude.ai/artifact/GBf6g2oVaCcrsM9eUJWdpF
