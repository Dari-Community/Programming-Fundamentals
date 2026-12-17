// Pages the website's service worker must never answer with the app shell (index.html): the static legal pages, the
// Google sign-in bridge page the Barfi apps return through (public/auth/app/index.html) and /.well-known (Android App
// Links). Workbox tests these against the path AND the query ("/auth/app?code=…"), so a page name may be followed by
// "/", "?" or nothing. Before 0.11.2 the pattern ended in "(/|$)", which let "/auth/app?code=…" through to the app
// shell: the app's Google sign-in landed on the website instead of going back to the app.
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function swNavigateDenylist(base: string, pages: readonly string[]): RegExp[] {
  return pages.map((p) => new RegExp(`^${escape(base + p)}(?:[/?]|$)`));
}
