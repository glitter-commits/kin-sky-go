/**
 * App-shell update policy. Does not read or write the family book.
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createUpdater } from '../src/pwa-client.js';
import {
  CACHE_VERSION_TOKEN,
  cachesToDelete,
  planFetch,
  shellCacheName,
  shouldOfferUpdate,
  shouldReloadAfterUpdate,
} from '../src/sw-core.js';

let failed = 0;
function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', message);
  } else {
    console.log('PASS', message);
  }
}

assert(shellCacheName('abc123') === 'kin-and-sky-shell-abc123', 'cache name uses the shell prefix');
let threw = false;
try { shellCacheName(CACHE_VERSION_TOKEN); } catch { threw = true; }
assert(threw, 'unreplaced build token is rejected');
threw = false;
try { shellCacheName('../other'); } catch { threw = true; }
assert(threw, 'unsafe cache version is rejected');

const current = shellCacheName('bbb');
const drop = cachesToDelete([
  'kin-and-sky-shell-aaa',
  current,
  'other-app-cache',
  'kin-and-sky:v2',
], current);
assert(drop.length === 1 && drop[0] === 'kin-and-sky-shell-aaa', 'only previous shell caches are deleted');
assert(!drop.some((name) => name.includes('v2') || name === 'other-app-cache'), 'family storage names are not cache keys');

assert(shouldOfferUpdate({ hasController: true, hasWaiting: true }) === true, 'offer an update only when one is waiting');
assert(shouldOfferUpdate({ hasController: false, hasWaiting: true }) === false, 'first install does not prompt');
assert(shouldOfferUpdate({ hasController: true, hasWaiting: false }) === false, 'no prompt without a waiting worker');
assert(shouldReloadAfterUpdate({ userAccepted: true, hadController: true }) === true, 'reload after an accepted update');
assert(shouldReloadAfterUpdate({ userAccepted: false, hadController: true }) === false, 'do not reload until the user accepts');
assert(shouldReloadAfterUpdate({ userAccepted: true, hadController: false }) === false, 'first claim does not reload');

assert(planFetch({ method: 'POST', sameOrigin: true, path: '/' }) === 'passthrough', 'non-GET is left alone');
assert(planFetch({ method: 'GET', sameOrigin: false, path: '/index.html' }) === 'passthrough', 'other origins are left alone');
assert(planFetch({ method: 'GET', sameOrigin: true, path: '/sw.js' }) === 'network-only', 'worker script is not cached by itself');
assert(planFetch({ method: 'GET', sameOrigin: true, path: '/asset-manifest.json' }) === 'network-only', 'shell manifest is not frozen in the shell');
assert(planFetch({ method: 'GET', sameOrigin: true, path: '/index.html' }) === 'cache-first', 'app shell documents are cache-first');
assert(planFetch({ method: 'GET', sameOrigin: true, path: '/assets/app.js' }) === 'cache-first', 'app assets are cache-first');

let ready = 0;
let reloads = 0;
const messages = [];
const updater = createUpdater({
  hasController: true,
  onReady: () => { ready += 1; },
  onReload: () => { reloads += 1; },
});
updater.onInstalled({ hasControllerNow: true, hasWaiting: true });
assert(ready === 1, 'waiting worker notifies the page');
updater.onControllerChange();
assert(reloads === 0, 'controller change without acceptance does not reload');
updater.accept({ postMessage: (message) => messages.push(message) });
assert(messages[0]?.type === 'SKIP_WAITING', 'acceptance asks the waiting worker to take over');
updater.onControllerChange();
assert(reloads === 1, 'one reload after the accepted worker takes control');
updater.onControllerChange();
assert(reloads === 1, 'a later controller change does not reload again');

let firstReloads = 0;
const first = createUpdater({
  hasController: false,
  onReady: () => {},
  onReload: () => { firstReloads += 1; },
});
first.onInstalled({ hasControllerNow: false, hasWaiting: false });
first.onControllerChange();
assert(firstReloads === 0, 'the first install does not reload the page');

const entry = readFileSync(new URL('../src/sw-entry.js', import.meta.url), 'utf8');
const client = readFileSync(new URL('../src/pwa-client.js', import.meta.url), 'utf8');
const core = readFileSync(new URL('../src/sw-core.js', import.meta.url), 'utf8');
for (const [name, source] of [['sw-entry', entry], ['pwa-client', client], ['sw-core', core]]) {
  assert(!source.includes('localStorage'), `${name} does not touch localStorage`);
  assert(!source.includes('sessionStorage'), `${name} does not touch sessionStorage`);
  assert(!source.includes('indexedDB'), `${name} does not touch indexedDB`);
  assert(!source.includes('kin-and-sky:v2'), `${name} does not name the saved tree`);
  assert(!source.includes('imported-family'), `${name} does not import the bundled family`);
  assert(!source.includes('seedFamily'), `${name} does not reseed the tree`);
}
assert(entry.includes("type === 'SKIP_WAITING'") && entry.includes('self.skipWaiting()'), 'skipWaiting is tied to the acceptance message');
assert(!/self\.skipWaiting\(\)/.test(entry.replace("if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();", '')), 'skipWaiting is not called anywhere else');

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert(html.includes('rel="manifest"'), 'index links the web manifest');
assert(html.includes('theme-color'), 'index sets a theme color');
assert(html.includes('apple-touch-icon'), 'index links an apple touch icon');
assert(html.includes('viewport-fit=cover'), 'viewport uses the safe area');
const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
assert(manifest.display === 'standalone' && manifest.start_url === '/' && manifest.scope === '/', 'manifest is a standalone app at the site root');
assert(manifest.background_color === '#07090f' && manifest.theme_color === '#0c1220', 'manifest keeps the night-sky colors');
for (const icon of manifest.icons) {
  const file = new URL('../public' + icon.src, import.meta.url);
  assert(existsSync(file), `icon exists ${icon.src}`);
  if (existsSync(file)) assert(statSync(file).size > 500, `icon is not empty ${icon.src}`);
}
assert(existsSync(new URL('../public/icons/apple-touch-icon.png', import.meta.url)), 'apple touch icon file exists');

if (process.env.REQUIRE_DIST === '1') {
  const distSw = new URL('../dist/sw.js', import.meta.url);
  const distManifest = new URL('../dist/asset-manifest.json', import.meta.url);
  assert(existsSync(distSw) && existsSync(distManifest), 'build emits sw.js and asset-manifest.json');
  if (existsSync(distSw) && existsSync(distManifest)) {
    const sw = readFileSync(distSw, 'utf8');
    const shell = JSON.parse(readFileSync(distManifest, 'utf8'));
    assert(!sw.includes(CACHE_VERSION_TOKEN), 'built worker has a real version');
    assert(sw.includes(shell.version), 'built worker version matches the manifest');
    assert(sw.length < 40000, 'built worker stays a small app shell');
    assert(!sw.includes('localStorage') && !sw.includes('indexedDB') && !sw.includes('birthDate'), 'built worker has no storage or family fields');
    assert(shell.files.includes('/index.html'), 'shell lists index.html');
    assert(shell.files.some((file) => file.includes('icon-512')), 'shell lists an install icon');
    assert(!shell.files.includes('/sw.js'), 'shell does not cache the worker script');
  }
}

if (failed) {
  console.error(`PWA tests FAILED (${failed})`);
  process.exit(1);
}
console.log('PWA tests passed.');
