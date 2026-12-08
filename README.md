# Iron Quest

Browser game: a single-file HTML page. Open `index.html` in a browser to play.

Artifact: https://claude.ai/artifact/GBf6g2oVaCcrsM9eUJWdpF

## Tests

The game has no build step; the tests are only for development. They need Node 20 or newer.

```sh
npm install
npm test
```

`test/load-app.js` opens `index.html` in jsdom with a mocked `window.claude` (no network, so the app boots in its offline mode) and reads the app's internal functions from inside its closure. `index.html` is not changed for the tests. When you add a function you want to test, add its name to `EXPOSE` in that file.
