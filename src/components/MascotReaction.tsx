// The mascot's reaction to an in-lesson moment. For now Barfi's still picture with a small bounce; the animated
// character drops in here (its states "correct", "combo" and "streak" match these kinds) without touching the callers.
import { mascotImg } from "./ui";

export type ReactionKind = "correct" | "combo" | "streak";

const PICTURE: Record<ReactionKind, Parameters<typeof mascotImg>[0]> = { correct: "wave", combo: "celebrate", streak: "celebrate" };

export function MascotReaction({ kind, className = "", label }: { kind: ReactionKind; className?: string; label?: string }) {
  return (
    <span className={`mascot-reaction mr-${kind} ${className}`} data-kind={kind} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <img src={mascotImg(PICTURE[kind])} alt="" draggable={false} />
    </span>
  );
}
