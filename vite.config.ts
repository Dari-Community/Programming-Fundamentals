import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { loadEnv } from "vite";
import { legalPages, LEGAL_PAGES } from "./src/legal/plugin.ts";

// The app is served from the root (Vercel). BASE_PATH overrides it for hosting under a sub-path.
const base = process.env.BASE_PATH ?? "/";

export default defineConfig(({ mode }) => ({
  base,
  plugins: [
    react(),
    // Public /privacy and /terms pages (static HTML) and the Google Search Console verification tag (src/legal/plugin.ts).
    legalPages({ ...loadEnv(mode, process.cwd(), ["VITE_", "NEXT_PUBLIC_"]), ...process.env }),
    VitePWA({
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
            urlPattern: ({ url }) => url.pathname.startsWith(`${base}sfx/`) && url.pathname.endsWith(".mp3"),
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
        // The legal pages are their own static HTML: never answer them with the app shell.
        // Nor the sign-in bridge page the Barfi apps return through (public/auth/app/index.html).
        navigateFallbackDenylist: [...LEGAL_PAGES, "auth/app"].map((p) => new RegExp(`^${base}${p}(/|$)`)),
      },
    }),
  ],
  // Lessons load per course and language as separate chunks; the service worker precaches them all for offline use.
  build: { chunkSizeWarningLimit: 500 },
  test: { environment: "node", setupFiles: ["src/test/setup.ts"] },
}));
