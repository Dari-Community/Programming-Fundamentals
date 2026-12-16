// What the social feed keeps on this device: posts waiting to reach the server (and the learner's own recent
// posts, shown even without an account), which posts already went out, when congratulations were last seen,
// and which learner's page is open. Kept apart from the progress store: none of this is progress.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { enqueue, MAX_OUTBOX, type FeedDraft } from "./feed";

/** Keys already on the server, remembered so a post is never sent twice from this device. */
const MAX_POSTED = 200;

export type PeoplePage = { kind: "find" } | { kind: "learner"; id: string } | { kind: "list"; id: string; which: "followers" | "following" };

interface SocialState {
  /** Posts not yet on the server. */
  outbox: FeedDraft[];
  /** Keys of posts already on the server. */
  posted: string[];
  /** The learner's own latest posts (shown as a preview when the feed cannot reach the server). */
  mine: FeedDraft[];
  /** When the learner last opened the feed (ISO), for the count of new congratulations. */
  seenAt: string;
  /** New congratulations since `seenAt` (read from the server; not saved). */
  unseen: number;
  /** The page open under "Find friends", and the pages to go back to (not saved). */
  people: PeoplePage;
  peopleBack: PeoplePage[];
  record(drafts: FeedDraft[]): void;
  markPosted(keys: string[]): void;
  markSeen(): void;
  setUnseen(n: number): void;
  /** Open a people page; `fresh` starts a new trail (opened from another screen). */
  openPeople(p: PeoplePage, fresh?: boolean): void;
  /** Go back one people page; false when there is nothing to go back to. */
  backPeople(): boolean;
}

export const useSocial = create<SocialState>()(persist((set, get) => ({
  outbox: [], posted: [], mine: [], seenAt: "", unseen: 0, people: { kind: "find" }, peopleBack: [],
  record(drafts) {
    if (!drafts.length) return;
    const s = get();
    const known = new Set([...s.posted, ...s.outbox.map((d) => d.key)]);
    if (!drafts.some((d) => !known.has(d.key))) return;
    set({ outbox: enqueue(s.outbox, s.posted, drafts), mine: enqueue(s.mine, [], drafts, MAX_OUTBOX) });
  },
  markPosted(keys) {
    if (!keys.length) return;
    const s = get(), done = new Set(keys);
    set({ outbox: s.outbox.filter((d) => !done.has(d.key)), posted: [...s.posted.filter((k) => !done.has(k)), ...keys].slice(-MAX_POSTED) });
  },
  markSeen: () => set({ seenAt: new Date().toISOString(), unseen: 0 }),
  setUnseen: (unseen) => set({ unseen: Math.max(0, Math.floor(unseen) || 0) }),
  openPeople: (people, fresh = false) => set((s) => ({ people, peopleBack: fresh ? [] : [...s.peopleBack, s.people].slice(-20) })),
  backPeople() {
    const { peopleBack } = get();
    if (!peopleBack.length) return false;
    set({ people: peopleBack[peopleBack.length - 1], peopleBack: peopleBack.slice(0, -1) });
    return true;
  },
}), {
  name: "barfi-social", version: 1,
  storage: createJSONStorage(() => ({
    getItem: (n) => { try { return localStorage.getItem(n); } catch { return null; } },
    setItem: (n, v) => { try { localStorage.setItem(n, v); } catch { /* storage full or blocked: keep going in memory */ } },
    removeItem: (n) => { try { localStorage.removeItem(n); } catch { /* ignore */ } },
  })),
  partialize: (s) => ({ outbox: s.outbox, posted: s.posted, mine: s.mine, seenAt: s.seenAt }),
  // Hand-edited or old data must never crash the app.
  merge: (persisted, current) => {
    const p = (persisted ?? {}) as Partial<SocialState>;
    const list = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
    return { ...current, outbox: list<FeedDraft>(p.outbox), posted: list<string>(p.posted), mine: list<FeedDraft>(p.mine), seenAt: typeof p.seenAt === "string" ? p.seenAt : "" };
  },
}));
