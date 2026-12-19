// "Get the latest version" on the website: drop the offline copy (service worker and its caches) and load the site
// fresh, so every new change shows at once. Progress lives in localStorage and the account, so nothing is lost.
// Not used in the Android app, which carries its own copy of the code and updates through a new APK.

export async function clearOfflineCopy(): Promise<void> {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
    await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
  } catch { /* no service worker support */ }
  try {
    if (typeof caches !== "undefined") { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); }
  } catch { /* caches blocked */ }
}

export async function hardRefresh(reload: () => void = () => window.location.reload()): Promise<void> {
  await clearOfflineCopy();
  reload();
}
