// @vitest-environment jsdom
// The website's install popup waits a few seconds, shows the right popup for the phone, and stays away after "Not now".
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { InstallPrompt, InstallPromptView } from "./InstallPrompt";
import { DISMISSED_KEY, INSTALLED_KEY, SHOW_DELAY_MS, APK_URL } from "../lib/installPrompt";
import { useStore } from "../store";
import { EXTRA_TEXT } from "../i18n/extra";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function setDevice(ua: string, platform: string, touch: number) {
  Object.defineProperty(navigator, "userAgent", { value: ua, configurable: true });
  Object.defineProperty(navigator, "platform", { value: platform, configurable: true });
  Object.defineProperty(navigator, "maxTouchPoints", { value: touch, configurable: true });
}

describe("InstallPrompt", () => {
  let el: HTMLDivElement, root: Root;
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear(); sessionStorage.clear();
    useStore.setState({ language: "fa" });
    el = document.createElement("div"); document.body.append(el); root = createRoot(el);
  });
  afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });

  it("shows the Add to Home Screen steps on an iPhone, only after the delay", () => {
    setDevice(IPHONE, "iPhone", 5);
    act(() => root.render(<InstallPrompt />));
    expect(el.querySelector(".install-prompt")).toBeNull();
    act(() => { vi.advanceTimersByTime(SHOW_DELAY_MS); });
    expect(el.textContent).toContain(EXTRA_TEXT.fa.installPrompt.iosTitle);
    expect(el.querySelectorAll(".install-prompt-steps li")).toHaveLength(3);
  });

  it("offers MyAppKhana and the APK on Android, and remembers Not now", () => {
    setDevice(ANDROID, "Linux armv81", 5);
    act(() => root.render(<InstallPrompt />));
    act(() => { vi.advanceTimersByTime(SHOW_DELAY_MS); });
    const links = [...el.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(links).toContain("https://myappkhana.com/fa/app/barfi");
    expect(links).toContain(APK_URL);
    const later = [...el.querySelectorAll("button")].find((b) => b.textContent === EXTRA_TEXT.fa.installPrompt.later)!;
    act(() => later.click());
    expect(el.querySelector(".install-prompt")).toBeNull();
    expect(Number(localStorage.getItem(DISMISSED_KEY))).toBeGreaterThan(0);
    // Not again on the next visit.
    act(() => root.render(<></>));
    act(() => root.render(<InstallPrompt />));
    act(() => { vi.advanceTimersByTime(SHOW_DELAY_MS); });
    expect(el.querySelector(".install-prompt")).toBeNull();
  });

  it("opens the MyAppKhana page in Pashto for Pashto learners", () => {
    useStore.setState({ language: "ps" });
    act(() => root.render(<InstallPromptView prompt={{ kind: "android" }} onClose={() => {}} />));
    expect(el.querySelector("a.btn")?.getAttribute("href")).toBe("https://myappkhana.com/ps/app/barfi");
    expect(el.textContent).toContain(EXTRA_TEXT.ps.installPrompt.androidStore);
  });

  it("stays away on a computer and once the web app is installed", () => {
    setDevice(WINDOWS, "Win32", 0);
    act(() => root.render(<InstallPrompt />));
    act(() => { vi.advanceTimersByTime(SHOW_DELAY_MS * 2); });
    expect(el.querySelector(".install-prompt")).toBeNull();
    act(() => root.render(<></>));
    setDevice(IPHONE, "iPhone", 5);
    localStorage.setItem(INSTALLED_KEY, "1");
    act(() => root.render(<InstallPrompt />));
    act(() => { vi.advanceTimersByTime(SHOW_DELAY_MS); });
    expect(el.querySelector(".install-prompt")).toBeNull();
  });

  it("tells in-app browsers on iOS to open Safari first, naming the app", () => {
    act(() => root.render(<InstallPromptView prompt={{ kind: "ios", guide: "in-app" }} onClose={() => {}} inAppName="Instagram" />));
    expect(el.textContent).toContain(EXTRA_TEXT.fa.installPrompt.inApp("Instagram"));
  });
});

describe("install popup texts", () => {
  it("exist in Dari, Pashto and English", () => {
    for (const l of ["fa", "ps", "en"] as const) {
      const x = EXTRA_TEXT[l].installPrompt;
      for (const v of Object.values(x)) expect(typeof v === "function" ? v("X") : v).toBeTruthy();
    }
  });
});
