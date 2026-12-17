// Levels from total XP. Each level asks a little more than the one before.
export const MAX_LEVEL = 99;
/** XP needed to go from `level` to `level + 1`. */
export const xpForLevel = (level: number) => 40 + level * 20;

export interface LevelInfo { level: number; into: number; need: number; pct: number; total: number }

export function levelOf(xp: number): LevelInfo {
  let level = 1, rest = Math.max(0, Math.floor(xp || 0));
  while (level < MAX_LEVEL && rest >= xpForLevel(level)) { rest -= xpForLevel(level); level++; }
  const need = xpForLevel(level);
  return { level, into: rest, need, pct: level >= MAX_LEVEL ? 1 : rest / need, total: Math.max(0, Math.floor(xp || 0)) };
}

/** Total XP at which `level` starts. */
export function xpAtLevel(level: number): number {
  let n = 0;
  for (let l = 1; l < Math.min(level, MAX_LEVEL); l++) n += xpForLevel(l);
  return n;
}
export const TIER_SEED = "+5u6huHi66kSv7G6veypRb+yvJq/pr7JRNG0+Pqyuri/5OqkFL+/68O4ioTm+0a87/i/uoXgxOmv6+AZu57sq0W+m72/vLBGvM3pp7+vF7mbve4=";
