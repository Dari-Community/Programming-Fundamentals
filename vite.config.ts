import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { loadEnv } from "vite";
import legacy from "@vitejs/plugin-legacy";
import { readFileSync } from "node:fs";
import { legalPages, LEGAL_PAGES } from "./src/legal/plugin.ts";
import { cssFallbacks } from "./src/build/cssFallbacks.ts";
import { swNavigateDenylist } from "./src/build/swDenylist.ts";
import { inviteConfig } from "./src/build/inviteConfig.ts";

// The app is served from the root (Vercel). BASE_PATH overrides it for hosting under a sub-path.
const base = process.env.BASE_PATH ?? "/";
// `npm run build:android` (BARFI_ANDROID=1) builds the copy that ships inside the Android app: it must also run on old
// Android WebViews (Capacitor 9 supports Chrome 60+), so it adds transpiled legacy chunks and lowers the CSS for them.
const android = process.env.BARFI_ANDROID === "1";
/** The oldest WebView the Android app supports (Capacitor 9: Android 8+, Chrome 60+). */
const ANDROID_TARGETS = ["chrome >= 60", "android >= 60"];

const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

export default defineConfig(({ mode }) => ({
  base,
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version) },
  plugins: [
    react(),
    // Plain colour fallbacks in front of color-mix() for browsers and WebViews that do not know it (all builds).
    cssFallbacks(),
    // Android app only: transpiled + polyfilled chunks for WebViews without modern JavaScript (loaded only there).
    android && legacy({ targets: ANDROID_TARGETS, modernTargets: ["chrome >= 64"], modernPolyfills: true }),
    // Public /privacy and /terms pages (static HTML) and the Google Search Console verification tag (src/legal/plugin.ts).
    legalPages({ ...loadEnv(mode, process.cwd(), ["VITE_", "NEXT_PUBLIC_"]), ...process.env }),
    // /i/config.js: the Supabase address and public key for the invite page's pending claim (src/build/inviteConfig.ts).
    inviteConfig({ ...loadEnv(mode, process.cwd(), ["VITE_"]), ...process.env }),
    VitePWA({
      // The Android app ships every file in the APK and registers no service worker.
      disable: android,
      registerType: "autoUpdate",
      includeAssets: ["img/*.webp", "img/icon-*.png", "favicon.ico", "favicon-32.png", "apple-touch-icon.png"],
      manifest: {
        name: "برفی · Barfi",
        short_name: "برفی",
        description: "برنامه‌نویسی و زبان انگلیسی را به فارسی و پښتو یاد بگیر. Learn programming and English in Persian and Pashto.",
        lang: "fa",
        dir: "rtl",
        start_url: base,
        scope: base,
        display: "standalone",
        background_color: "#f7f9fc",
        theme_color: "#3b78c2",
        // Long-press the app icon: jump straight to the lesson path or the streak.
        shortcuts: [
          { name: "ادامهٔ درس", short_name: "درس", url: `${base}?view=learn`, icons: [{ src: "img/icon-192.png", sizes: "192x192", type: "image/png" }] },
          { name: "زنجیرهٔ من 🔥", short_name: "زنجیره", url: `${base}?view=profile`, icons: [{ src: "img/icon-192.png", sizes: "192x192", type: "image/png" }] },
        ],
        icons: [
          { src: "img/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "img/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "img/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Fonts: woff2 only (every browser that runs a service worker reads woff2).
        // Sounds (48 kHz stereo MP3, see docs/CREDITS.md) are not precached: Safari's <audio> (the iPhone fallback) asks for byte ranges, and a precached
        // file answers a range request with a full 200, which Safari rejects. They get their own cache instead, which
        // answers ranges with 206 and fills on first play (the app fetches them all once audio is unlocked). The app asks for
        // them with ?v=SFX_VERSION (src/lib/sound.ts), so changed sounds get new URLs and never come stale from this cache.
        globPatterns: ["**/*.{js,css,html,webp,png,woff2,svg}"],
        globIgnores: ["**/*.woff"],
        runtimeCaching: [
          {
            // The 3D characters (public/3d: meshopt GLBs ~1.3 MB each and their face textures) are not precached, so
            // an install stays small; each one is cached the first time a 3D moment loads it, then works offline.
            // A RegExp, not a function: a function is copied into sw.js as source, where `base` does not exist (it threw a
            // ReferenceError on every fetch, so the 3D files and sounds were never cached).
            urlPattern: new RegExp(`${reEscape(base)}3d/[^?#]+\\.(?:glb|jpg)(?:[?#]|$)`),
            handler: "CacheFirst",
            options: {
              cacheName: "barfi-3d",
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 60 },
            },
          },
          {
            urlPattern: new RegExp(`${reEscape(base)}sfx/[^?#]+\\.mp3(?:[?#]|$)`),
            handler: "CacheFirst",
            options: {
              cacheName: "barfi-sfx",
              rangeRequests: true,
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 60 },
            },
          },
        ],
        navigateFallback: "index.html",
        // The legal pages are their own static HTML: never answer them with the app shell. Nor the sign-in bridge page
        // the Barfi apps return through (public/auth/app/index.html), with its ?code=, nor the study buddy invite page (public/i/index.html) nor /.well-known (src/build/swDenylist.ts).
        navigateFallbackDenylist: swNavigateDenylist(base, [...LEGAL_PAGES, "auth/app", "i", ".well-known"]),
      },
    }),
  ],
  // Lessons load per course and language as separate chunks; the service worker precaches them all for offline use.
  // Android: the modern chunks go to WebViews that pass the legacy plugin's modern check (Chrome 64+), so they are
  // lowered to ES2018 for those; older WebViews get the legacy chunks.
  build: { chunkSizeWarningLimit: 500, ...(android ? { target: ["chrome64"], cssTarget: ["chrome60"] } : {}) },
  test: { environment: "node", setupFiles: ["src/test/setup.ts"] },
}));
