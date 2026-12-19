// A character on a screen: real 3D (Live3D via ArtCharacter) playing the mood for its state, or the artwork standing
// still where 3D can't run. No CSS motion on the picture (no breathing, blinking lids, jumps or dances).
import { ArtCharacter } from "../mascot/Art3D";
import type { LiveState } from "../mascot";

export function Character({ src, className = "", state, frame }: { src: string; className?: string; state?: LiveState; frame?: "body" | "bust" }) {
  return <ArtCharacter src={src} className={`char ${className}`} state={state} frame={frame} tappable={false} />;
}
