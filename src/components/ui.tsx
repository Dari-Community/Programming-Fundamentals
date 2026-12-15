import { useEffect, useState, type ReactNode } from "react";
import { useStore, goalOf, xpToday } from "../store";
import { UI } from "../i18n/ui";
import { peekCourse, loadCourse, getOutline, characters, img, type Course } from "../content";
import { say } from "../lib/speech";

const ICONS = {
  star: '<path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/>',
  check: '<path fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/>',
  lock: '<path fill="currentColor" d="M7 10V8a5 5 0 0110 0v2h1a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1zm2 0h6V8a3 3 0 00-6 0z"/>',
  trophy: '<path fill="currentColor" d="M7 3h10v2h3v3a4 4 0 01-4 4h-.3A5 5 0 0113 14.9V18h3v3H8v-3h3v-3.1A5 5 0 018.3 12H8a4 4 0 01-4-4V5h3zm-1 4v1a2 2 0 002 2V7zm12 0v3a2 2 0 002-2V7z"/>',
  dumbbell: '<path fill="currentColor" d="M3 9h2V7h3v10H5v-2H3zm18 0h-2V7h-3v10h3v-2h2zM9 11h6v2H9z"/>',
  heart: '<path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3.1 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.7 0 5.9 3.8 4.4 7.2C19.5 16.4 12 21 12 21z"/>',
  fire: '<path fill="currentColor" d="M12 2s5 4.5 5 10a5 5 0 01-10 0c0-2 1-3.5 1-3.5S9 11 10.5 11C10.5 6.5 12 2 12 2z"/>',
  gem: '<path fill="currentColor" d="M6 3h12l4 6-10 12L2 9z"/>',
  home: '<path fill="currentColor" d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/>',
  users: '<path fill="currentColor" d="M8 11a4 4 0 110-8 4 4 0 010 8zm8 0a3 3 0 110-6 3 3 0 010 6zM1 20c0-3.9 3.1-7 7-7s7 3.1 7 7zm15 0c0-2.2-.8-4.3-2.2-5.8A6 6 0 0123 20z"/>',
  user: '<path fill="currentColor" d="M12 12a5 5 0 110-10 5 5 0 010 10zm-9 10c0-5 4-8 9-8s9 3 9 8z"/>',
  close: '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/>',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ name }: { name: IconName }) => (
  <span className="icon" aria-hidden="true"><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: ICONS[name] }} /></span>
);

export function GoalRing({ size = 44 }: { size?: number }) {
  const s = useStore();
  const pct = Math.min(1, xpToday(s) / goalOf(s).xp), r = size / 2 - 4, c = 2 * Math.PI * r;
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={6} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--gold)" strokeWidth={6} fill="none" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
}

export function useLang() { return useStore((s) => s.language) ?? "fa"; }
export function useT() { return UI[useLang()]; }
/** The current course, or null while its lessons are still loading (with an error flag and a retry). */
export function useCourse(): { course: Course | null; failed: boolean; retry(): void } {
  const lang = useLang(), id = useStore((s) => s.course);
  const [state, setState] = useState({ key: "", failed: false, tries: 0 });
  const course = peekCourse(id, lang) ?? null;
  const key = `${id}:${lang}`;
  useEffect(() => {
    if (course) return;
    let live = true;
    loadCourse(id, lang).then(() => live && setState((s) => ({ ...s, key, failed: false })), () => live && setState((s) => ({ ...s, key, failed: true })));
    return () => { live = false; };
  }, [course, id, lang, key, state.tries]);
  return { course, failed: !course && state.key === key && state.failed, retry: () => setState((s) => ({ ...s, failed: false, tries: s.tries + 1 })) };
}
/** Unit titles and lesson ids of the current course; always available, no loading. */
export function useOutline() {
  const lang = useLang(), id = useStore((s) => s.course);
  return getOutline(id, lang);
}

export function Loading({ failed = false, onRetry }: { failed?: boolean; onRetry?(): void }) {
  const t = useT();
  return (
    <div className="loading" role="status" aria-live="polite">
      <img src={img(characters.mascot.images.think)} alt="" />
      <p>{failed ? t.loadFailed : t.loading}</p>
      {failed && onRetry && <button className="btn primary small" onClick={onRetry}>{t.tryAgain}</button>}
    </div>
  );
}

export const mascot = characters.mascot;
export const mascotImg = (k: keyof typeof mascot.images) => img(mascot.images[k]);

export function SayButton({ text, big = false }: { text: string; big?: boolean }) {
  const t = useT();
  return <button type="button" className={`say ${big ? "big" : ""}`} aria-label={t.listen} onClick={(e) => { e.stopPropagation(); say(text); }}>🔊</button>;
}

export const Speech = ({ image, children, className = "" }: { image: string; children: ReactNode; className?: string }) => (
  <div className={`speech ${className}`}><img src={image} alt="" /><div className="bubble">{children}</div></div>
);

export function Option({ selected, emoji, title, sub, onClick }: { selected: boolean; emoji: string; title: string; sub?: string; onClick(): void }) {
  return (
    <button className={`choice opt ${selected ? "selected" : ""}`} aria-pressed={selected} onClick={onClick}>
      <span className="opt-emoji" aria-hidden="true">{emoji}</span>
      <span><strong>{title}</strong>{sub ? <small>{sub}</small> : null}</span>
    </button>
  );
}
