/**
 * Registers the offline worker and calls `onReady` when a newer build has been saved and waits.
 * The function passed to it switches to that build and reloads.
 */
export async function watchForUpdate(onReady: (apply: () => void) => void): Promise<void> {
  const container = navigator.serviceWorker;
  const registration = await container.register('./sw.js');

  let asked = false;
  container.addEventListener('controllerchange', () => {
    // Also fires when the first worker takes over, which needs no reload.
    if (asked) location.reload();
  });

  const offer = (worker: ServiceWorker) =>
    onReady(() => {
      asked = true;
      worker.postMessage('activate');
    });
  const follow = (worker: ServiceWorker | null) => {
    // Without a controller this is the first install, not an update.
    if (!worker || !container.controller) return;
    if (worker.state === 'installed') return offer(worker);
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') offer(worker);
    });
  };
  follow(registration.waiting ?? registration.installing);
  registration.addEventListener('updatefound', () => follow(registration.installing));

  // The browser checks on page load. A home screen app is mostly resumed instead, so check then too.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) registration.update().catch(() => {});
  });
}
