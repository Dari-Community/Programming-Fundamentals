// Seasonal decorations: winter (gentle snow and snowy caps on the home path) shows by itself from 1 December to the
// end of February, unless the learner turns it off in settings. The switch is kept on this device only.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

/** Is `date` (local calendar) inside the winter window, 1 Dec – 28/29 Feb? */
export function isWinterSeason(date: Date = new Date()): boolean {
  const m = date.getMonth(); // 0 = January
  return m === 11 || m === 0 || m === 1;
}

interface SeasonPrefs {
  /** The learner turned the winter decorations off. */
  winterOff: boolean;
  setWinterOff(off: boolean): void;
}

const memory = new Map<string, string>();
const storage = createJSONStorage(() => {
  try { if (typeof localStorage !== "undefined") return localStorage; } catch { /* blocked storage */ }
  return { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v), removeItem: (k: string) => void memory.delete(k) };
});

export const useSeasonPrefs = create<SeasonPrefs>()(persist((set) => ({
  winterOff: false,
  setWinterOff: (winterOff) => set({ winterOff }),
}), { name: "barfi-season", version: 1, storage }));

/** Whether the winter decorations should show now: in season and not turned off. */
export const winterActive = (off: boolean, date: Date = new Date()) => !off && isWinterSeason(date);

/** The hook the screens use. */
export function useWinter(date?: Date): boolean {
  const off = useSeasonPrefs((s) => s.winterOff);
  return winterActive(off, date);
}
