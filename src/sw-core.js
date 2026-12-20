/** Pure helpers for the app-shell service worker. No storage access. */

export const SHELL_CACHE_PREFIX = 'kin-and-sky-shell-';
// Split so the build can replace the version constant without rewriting this check.
export const CACHE_VERSION_TOKEN = ['__KIN_', 'BUILD_VERSION__'].join('');

export function shellCacheName(version) {
  const value = String(version || '').trim();
  if (!value || value === CACHE_VERSION_TOKEN) {
    throw new Error('Missing app-shell build version');
  }
  if (!/^[\w.-]+$/.test(value)) {
    throw new Error('Unsafe app-shell cache version');
  }
  return SHELL_CACHE_PREFIX + value;
}

/** Drop previous app shells only. Never returns names outside this prefix. */
export function cachesToDelete(existing, current) {
  return (existing || []).filter(
    (name) => typeof name === 'string' && name.startsWith(SHELL_CACHE_PREFIX) && name !== current,
  );
}

export function shouldOfferUpdate({ hasController, hasWaiting }) {
  return Boolean(hasController && hasWaiting);
}

export function shouldReloadAfterUpdate({ userAccepted, hadController }) {
  return Boolean(userAccepted && hadController);
}

/**
 * How a request is handled.
 * network-only is not intercepted, so the worker script itself can still update.
 * Everything else in the shell is cache-first until the user accepts an update.
 */
export function planFetch({ method, sameOrigin, path }) {
  if (method !== 'GET' || !sameOrigin) return 'passthrough';
  if (path === '/sw.js' || path === '/asset-manifest.json') return 'network-only';
  return 'cache-first';
}
