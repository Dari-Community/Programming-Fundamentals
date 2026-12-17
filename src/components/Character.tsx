// A character that feels alive. Barfi and the four guides are rigged SVG characters (src/mascot): they breathe,
// blink, sway, look toward taps, talk while the voice reads, cheer on a right answer, tilt their head kindly on a
// wrong one and dance at the end of a lesson. The moods still come from the same places as before (the session's
// mood-good / mood-bad, tts-speaking, .speech.done, and the dance / sad classes on this component).
// With prefers-reduced-motion only slow breathing and blinks remain.
import { Mascot, type LiveState } from "../mascot";

export function Character({ src, className = "", state }: { src: string; className?: string; state?: LiveState }) {
  return (
    <span className={`char live ${className}`} aria-hidden="true">
      <Mascot src={src} state={state} />
    </span>
  );
}
