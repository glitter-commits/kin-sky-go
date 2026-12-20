import { shouldOfferUpdate, shouldReloadAfterUpdate } from './sw-core.js';

/**
 * Update prompts for the app shell.
 * Accepting an update reloads the page. It does not clear the saved family book.
 */
export function createUpdater({ hasController, onReady, onReload }) {
  let userAccepted = false;
  let hadController = Boolean(hasController);
  return {
    onControllerChange() {
      const reload = shouldReloadAfterUpdate({ userAccepted, hadController });
      hadController = true;
      userAccepted = false;
      if (reload) onReload();
    },
    onInstalled({ hasControllerNow, hasWaiting }) {
      if (shouldOfferUpdate({ hasController: hasControllerNow, hasWaiting })) onReady();
    },
    accept(worker) {
      userAccepted = true;
      if (worker && typeof worker.postMessage === 'function') {
        worker.postMessage({ type: 'SKIP_WAITING' });
      }
    },
  };
}
