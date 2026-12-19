import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useStore, goalOf, xpToday } from "../store";
import { UI } from "../i18n/ui";
import { peekCourse, loadCourse, getOutline, characters, img, type Course } from "../content";
import { say } from "../lib/speech";
import { Mascot, kidForImage } from "../mascot";
import { Live3D, StillArt } from "../three/Live3D";
import { MOMENT_MOOD } from "../three/moments";
import { artUrl, isArt } from "./art";
export type { ArtName } from "./art";

const ICONS = {
  star: '<path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/>',
  check: '<path fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/>',
  lock: '<path fill="currentColor" d="M7 10V8a5 5 0 0110 0v2h1a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1zm2 0h6V8a3 3 0 00-6 0z"/>',
  trophy: '<path fill="currentColor" d="M7 3h10v2h3v3a4 4 0 01-4 4h-.3A5 5 0 0113 14.9V18h3v3H8v-3h3v-3.1A5 5 0 018.3 12H8a4 4 0 01-4-4V5h3zm-1 4v1a2 2 0 002 2V7zm12 0v3a2 2 0 002-2V7z"/>',
  dumbbell: '<path fill="currentColor" d="M3 9h2V7h3v10H5v-2H3zm18 0h-2V7h-3v10h3v-2h2zM9 11h6v2H9z"/>',
  fire: '<path fill="currentColor" d="M12 2s5 4.5 5 10a5 5 0 01-10 0c0-2 1-3.5 1-3.5S9 11 10.5 11C10.5 6.5 12 2 12 2z"/>',
  gem: '<path fill="currentColor" d="M6 3h12l4 6-10 12L2 9z"/>',
  home: '<path fill="currentColor" d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/>',
  users: '<path fill="currentColor" d="M8 11a4 4 0 110-8 4 4 0 010 8zm8 0a3 3 0 110-6 3 3 0 010 6zM1 20c0-3.9 3.1-7 7-7s7 3.1 7 7zm15 0c0-2.2-.8-4.3-2.2-5.8A6 6 0 0123 20z"/>',
  user: '<path fill="currentColor" d="M12 12a5 5 0 110-10 5 5 0 010 10zm-9 10c0-5 4-8 9-8s9 3 9 8z"/>',
  close: '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/>',
  bolt: '<path fill="currentColor" d="M13.5 2L4 13.5h6.5L9 22l10-12h-6.6z"/>',
  shield: '<path fill="currentColor" d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z"/>',
  cards: '<path fill="currentColor" d="M4 6a2 2 0 012-2h9a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2zm15 1.5l1.3.4a2 2 0 011.4 2.4l-2.6 9.6a2 2 0 01-1.2 1.3c.7-.6 1.1-1.4 1.1-2.4z"/>',
  podium: '<path fill="currentColor" d="M9 6h6v15H9zM2 11h6v10H2zm14 3h6v7h-6zM12 1.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2L8.8 3.8 11 3.5z"/>',
  teacher: '<path fill="currentColor" d="M3 4h18v11H13l-4 4v-4H3zm4 4v2h10V8zm0 3v2h7v-2z"/>',
  target: '<path fill="currentColor" d="M12 2a10 10 0 110 20 10 10 0 010-20zm0 3a7 7 0 100 14 7 7 0 000-14zm0 3a4 4 0 110 8 4 4 0 010-8zm0 2.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"/>',
  shop: '<path fill="currentColor" d="M4 4h16l1 5a3 3 0 01-5 2.2A3 3 0 0112 12a3 3 0 01-4-.8A3 3 0 013 9zm1 9.5A4.9 4.9 0 008 14a5 5 0 004-1.5 5 5 0 007.9 1V21H5z"/>',
  send: '<path fill="currentColor" d="M3 11.5L21 3l-8.5 18-2.2-7.3z"/>',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ name }: { name: IconName }) => (
  <span className="icon" aria-hidden="true"><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: ICONS[name] }} /></span>
);

/**
 * An illustrated icon from components/art.ts (gradient, game style). Any other text (an emoji that lesson content
 * brings along) is shown as it is, so callers can pass content values straight through.
 */
export function Art({ name, className = "" }: { name: string; className?: string }) {
  if (!isArt(name)) return <span className={`art art-text ${className}`} aria-hidden="true">{name}</span>;
  return <img className={`art ${className}`} src={artUrl(name)} alt="" aria-hidden="true" draggable={false} />;
}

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

// Every load shows one of Barfi's friends with one of several animations, picked fresh each time.
const LOADING_STYLES = ["bounce", "orbit", "walk", "dots"] as const;
const loadingCast = () => [
  characters.mascot.images.think, characters.mascot.images.wave, characters.mascot.images.celebrate,
  ...characters.guides.map((g) => g.image),
];
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];

/** The loader. `screen`: the whole-screen loader (app start, a lesson opening): the character about half the screen tall. */
export function Loading({ failed = false, onRetry, screen = false }: { failed?: boolean; onRetry?(): void; screen?: boolean }) {
  const t = useT();
  const [look] = useState(() => ({ style: pick(LOADING_STYLES), image: pick(loadingCast()), line: pick(t.loadingLines) }));
  return (
    <div className={`loading is-${failed ? "failed" : look.style}${screen ? " is-screen" : ""}`} role="status" aria-live="polite">
      <div className="loading-stage">
        {look.style === "orbit" && <span className="loading-orbit" aria-hidden="true"><i /><i /><i /></span>}
        <Mascot src={img(failed ? characters.mascot.images.think : look.image)} state={failed ? "think" : "loading"} tappable={false} />
        {look.style === "walk" && <span className="loading-track" aria-hidden="true"><i /></span>}
      </div>
      {look.style === "dots" && !failed && <span className="loading-dots" aria-hidden="true"><i /><i /><i /></span>}
      <p>{failed ? t.loadFailed : look.line}</p>
      {failed && onRetry && <button className="btn primary small" onClick={onRetry}>{t.tryAgain}</button>}
    </div>
  );
}

export const mascot = characters.mascot;
export const mascotImg = (k: keyof typeof mascot.images) => img(mascot.images[k]);

/** The English words for the listening label, read after the Dari or Pashto ones. */
export const TAP_TO_LISTEN_EN = "Tap to listen";

/**
 * Props that make a whole card play `text` aloud: a tap anywhere on it, or Enter / Space with the card focused,
 * plays (or replays) the sound. There is no separate speaker button to find.
 */
export function sayCard(text: string, label: string) {
  const play = () => say(text);
  return {
    role: "button", tabIndex: 0, "aria-label": `${label} · ${TAP_TO_LISTEN_EN}: ${text}`, "data-say": "",
    onClick: (e: { stopPropagation(): void }) => { e.stopPropagation(); play(); },
    onKeyDown: (e: { key: string; preventDefault(): void; stopPropagation(): void }) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); e.stopPropagation(); play(); }
    },
  } as const;
}

/** How the learner's last answer went, for the guide in the speech bubble (Session provides it). */
export const LessonMood = createContext<"good" | "bad" | undefined>(undefined);

/** The guide and a speech bubble. With `say`, the whole bubble is a card that plays that English text when tapped. */
export function Speech({ image, children, className = "", say: text, moment }: { image: string; children: ReactNode; className?: string; say?: string; moment?: "lessonStart" | "hint" }) {
  const t = useT();
  const answer = useContext(LessonMood);
  // The guide in real 3D when 3D can run, otherwise the picture standing still. In a lesson the guide's box fills the
  // screen's free height beside the bubble (CSS), so "auto" framing shows the whole body when the box is tall and the
  // head and shoulders when it is not. A lesson start
  // waves, a hint thinks, a right answer cheers, a wrong one is gently sad, otherwise idle (breathing, blinking).
  const who = kidForImage(image) ?? "barfi";
  const mood = answer === "good" ? "cheer" : answer === "bad" ? "sad" : moment ? MOMENT_MOOD[moment] : "idle";
  const done = className.includes("done");
  return <div className={`speech ${className}`}><Live3D who={who} mood={done ? "celebrate" : mood} play={answer ?? "ask"} frame={className.includes("big") ? "body" : "auto"} confetti={false} still={<StillArt src={image} />} />
    {text ? <div className="bubble say-card" {...sayCard(text, t.tapToListen)}>{children}</div> : <div className="bubble">{children}</div>}</div>;
}

export function Option({ selected, emoji, title, sub, onClick }: { selected: boolean; emoji: string; title: string; sub?: string; onClick(): void }) {
  return (
    <button className={`choice opt ${selected ? "selected" : ""}`} aria-pressed={selected} onClick={onClick}>
      <span className="opt-emoji" aria-hidden="true"><Art name={emoji} /></span>
      <span><strong>{title}</strong>{sub ? <small>{sub}</small> : null}</span>
    </button>
  );
}
