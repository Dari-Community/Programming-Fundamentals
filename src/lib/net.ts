// Online or not. The browser's online/offline events, and in the Android app the system's network status as well.
import { create } from "zustand";

export const useNet = create<{ online: boolean }>(() => ({ online: typeof navigator === "undefined" || navigator.onLine !== false }));
export const isOnline = () => useNet.getState().online;

if (typeof window !== "undefined") {
  window.addEventListener("online", () => useNet.setState({ online: true }));
  window.addEventListener("offline", () => useNet.setState({ online: false }));
}
