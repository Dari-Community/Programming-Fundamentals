// Google sign-in in the Android app opens in a Custom Tab of a browser that has them (BarfiAuthTabPlugin.java):
// the phone's default browser when it supports Custom Tabs, otherwise Chrome or another one that does. A default
// browser without Custom Tabs (Mi Browser on Xiaomi phones) would otherwise open the sign-in as a full browser,
// away from the app. Loaded only inside the app.
import { registerPlugin } from "@capacitor/core";

interface BarfiAuthTabPlugin { open(o: { url: string; toolbarColor?: string }): Promise<{ opened: boolean; browser?: string }> }
const BarfiAuthTab = registerPlugin<BarfiAuthTabPlugin>("BarfiAuthTab");

/** Open the sign-in page in a Custom Tab. False when no browser on the phone has Custom Tabs (or on an older app shell). */
export async function openAuthTab(url: string, toolbarColor?: string): Promise<boolean> {
  try { return (await BarfiAuthTab.open({ url, toolbarColor })).opened === true; } catch { return false; }
}
