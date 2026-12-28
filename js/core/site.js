// True on the public website (built by web/build.mjs), false inside the claude.ai artifact
const SITE=!!document.querySelector('meta[name="iq:site"]');
export {SITE};
