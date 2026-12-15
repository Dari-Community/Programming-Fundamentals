import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// The app is served from the root (Vercel). BASE_PATH overrides it for hosting under a sub-path.
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  plugins: [
    react(),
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
        globPatterns: ["**/*.{js,css,html,webp,png,woff2,svg,mp3}"],
        globIgnores: ["**/*.woff"],
        navigateFallback: "index.html",
      },
    }),
  ],
  // Lessons load per course and language as separate chunks; the service worker precaches them all for offline use.
  build: { chunkSizeWarningLimit: 500 },
  test: { environment: "node", setupFiles: ["src/test/setup.ts"] },
});
