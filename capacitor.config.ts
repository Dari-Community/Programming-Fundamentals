import type { CapacitorConfig } from "@capacitor/cli";

// The Android and iOS apps wrap the same web build (dist/) and ship it inside the app, so the whole app opens with no network.
// appId is the Android package name and the iOS bundle id: change it here (and in android/app/build.gradle and the Xcode
// project, ios/App/App.xcodeproj) before the first store upload.
const config: CapacitorConfig = {
  appId: "af.barfi.app",
  appName: "Barfi",
  webDir: "dist",
  android: {
    // The app is served from https://localhost inside the APK; no remote server.
    allowMixedContent: false,
    backgroundColor: "#f7f9fc",
  },
  ios: {
    // The page draws edge to edge (viewport-fit=cover) and pads itself with env(safe-area-inset-*).
    contentInset: "never",
    backgroundColor: "#f7f9fc",
    // The project uses Swift Package Manager (ios/App/CapApp-SPM), so no CocoaPods is needed.
  },
  plugins: {
    SplashScreen: {
      // Hidden by the app as soon as the first screen has drawn (src/lib/native.ts); this is only the safety net.
      launchAutoHide: false,
      launchShowDuration: 3000,
      backgroundColor: "#f7f9fc",
      androidScaleType: "CENTER_INSIDE",
      showSpinner: false,
    },
    // Dark icons on the light app background; the app switches them for the dark theme (src/lib/native.ts).
    StatusBar: { backgroundColor: "#ffffff", style: "LIGHT" },
    // The page draws edge to edge (viewport-fit=cover) and pads itself with env(safe-area-inset-*).
    SystemBars: { insetsHandling: "css", initialViewportFitValueHint: "cover" },
    // Streak reminders (src/lib/localReminders.ts): Barfi's white flame in the status bar, tinted Barfi blue.
    LocalNotifications: { smallIcon: "ic_stat_barfi", iconColor: "#3B78C2" },
  },
};

export default config;
