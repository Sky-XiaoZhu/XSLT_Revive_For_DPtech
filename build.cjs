const fs = require('node:fs');
const dir = 'node_modules/xslt-polyfill/';
let engine = fs.readFileSync(dir + 'xslt-polyfill.min.js', 'utf8');
// Hook the pinned polyfill after it has inserted the transformed HTML.
// Leave its ordered script executor intact.
const loop = 'for(const{oldScript:A,marker:r}of e){';
if (engine.split(loop).length !== 2) throw new Error('Review XSLT script hook before upgrading');
engine = engine.replace(loop, `if(path===device.main)protectMenuLoads(e);provideLegacyGlobals(e);prepareScripts(e);${loop}`);
// Scope fetch sharing to the engine, never change the device's window.fetch.
for (const [original, replacement] of [
  ['fetch(A,{mode:"same-origin",cache:r})', 'fetchStyle(A,{mode:"same-origin",cache:r})'],
  ['fetch(A.href,{mode:"same-origin"})', '(r?fetchStyle(A.href,{mode:"same-origin"}):fetch(A.href,{mode:"same-origin"}))'],
  ['await S(f,F.href,n);', 'warmIncludes(f,F.href);await S(f,F.href,n);']
]) {
  if (engine.split(original).length !== 2) throw new Error('Review XSLT fetch hooks');
  engine = engine.replace(original, replacement);
}
const src = fs.readFileSync('adapter.js', 'utf8');
const useExample = !fs.existsSync('devices.local.json');
const profiles = require(useExample ? './devices.example.json' : './devices.local.json');
const manifest = require('./manifest.json');
const matches = new Set();
const globs = new Set();
for (const profile of profiles) {
  const url = new URL(profile.origin);
  const glob = `${url.origin}/*`;
  if (url.protocol !== 'https:' || url.origin !== profile.origin || globs.has(glob) ||
      !profile.stylesheetRoots?.length ||
      !profile.stylesheetRoots.every(root => /^\/(?:[\w.-]+\/)+$/.test(root))) {
    throw new Error(`Check device profile: ${profile.origin}`);
  }
  matches.add(`https://${url.hostname}/*`);
  globs.add(glob);
}
if (!matches.size) throw new Error('No device profiles');
Object.assign(manifest.content_scripts[0], {matches: [...matches], include_globs: [...globs]});
// The public ZIP uses only the manifest's host and port for its single profile.
const config = useExample ? `[{...${JSON.stringify(profiles[0])}, origin: location.origin}]` : JSON.stringify(profiles);
const bundle = src.replace('/* PROFILES */ []', () => config)
  .replace('/* ENGINE */', () => engine);
fs.mkdirSync('extension', {recursive: true});
fs.writeFileSync('extension/dptech.js', bundle);
fs.writeFileSync('extension/manifest.json', JSON.stringify(manifest, null, 2) + '\n');
fs.copyFileSync('LICENSE', 'extension/LICENSE.txt');
fs.copyFileSync(dir + 'LICENSE', 'extension/LICENSE-xslt-polyfill.txt');
