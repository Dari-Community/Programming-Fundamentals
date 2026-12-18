// Barfi's illustrated icons: small game-style pictures (soft gradients, a darker "3D" base, a white shine) that
// replace emoji wherever the app used them as icons, so they look the same on every phone and in both themes.
// Hand-drawn for Barfi on a 64×64 grid and released as CC0 (see docs/CREDITS.md). Each icon is a standalone SVG
// shown through a data: URL, so gradient ids never clash and an icon works anywhere (also inside HTML strings).
// The one-colour UI glyphs (nav, close, check, ...) stay in ICONS in components/ui.tsx.

type Stop = [string, string];
const lg = (id: string, [a, b]: Stop, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const rg = (id: string, [a, b]: Stop, cx = 0.35, cy = 0.3) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.85"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
/** A shape with a darker copy 2.5 units below it: the chunky, pressed-button look of the app. */
const chunky = (d: string, dark: string, fill: string, extra = "") =>
  `<path d="${d}" fill="${dark}" transform="translate(0 2.5)"${extra}/><path d="${d}" fill="${fill}"${extra}/>`;
const shine = (d: string, o = 0.5) => `<path d="${d}" fill="#fff" opacity="${o}"/>`;
const circle = (cx: number, cy: number, r: number, fill: string, extra = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"${extra}/>`;
const line = (d: string, color: string, w = 4, extra = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

// Shared colour pairs (top, bottom).
const GOLD: Stop = ["#ffe680", "#f5a623"], GOLD_D = "#c27c0e";
const BLUE: Stop = ["#7fd4ff", "#2f7fe0"], BLUE_D = "#1d5fb3";
const GREEN: Stop = ["#9be86b", "#3cb043"], GREEN_D = "#26822d";
const RED: Stop = ["#ff8a80", "#e53935"], RED_D = "#b02a26";
const PURPLE: Stop = ["#c9a8ff", "#7c4dff"], PURPLE_D = "#5a32c7";
const PINK: Stop = ["#ffb3d1", "#f0518f"], PINK_D = "#c23570";
const ORANGE: Stop = ["#ffc56b", "#ff7a1a"], ORANGE_D = "#cc5a0a";
const SILVER: Stop = ["#f4f7fb", "#aab6c8"], SILVER_D = "#7b889c";
const BRONZE: Stop = ["#f3c08f", "#c26d32"], BRONZE_D = "#8c4a1e";
const NAVY: Stop = ["#5f73b8", "#25336b"], NAVY_D = "#18224a";
const WHITE: Stop = ["#ffffff", "#dfe8f5"], WHITE_D = "#aebcd2";

const STAR = "M32 7l7.2 14.6 16.1 2.3-11.6 11.4 2.7 16L32 43.7l-14.4 7.6 2.7-16L8.7 23.9l16.1-2.3z";
const SHIELD = "M32 5l20 7v17c0 14-9 24-20 29-11-5-20-15-20-29V12z";
const FLAME = "M32 4c4 10 16 16 16 32 0 12-7 20-16 20s-16-8-16-19c0-8 4-13 8-17 0 6 2 10 5 11-1-9 1-19 3-27z";
const BOLT = "M37 4L14 36h15l-4 24 25-34H35z";
const CLOUD = "M18 48a11 11 0 01-1-22 15 15 0 0129-3 12 12 0 012 25z";
const BELL = "M32 6a4 4 0 014 4v1.5c7 2 11 8 11 15.5v10l5 7H12l5-7V27c0-7.5 4-13.5 11-15.5V10a4 4 0 014-4z";

/** A league crest in its own colours, with a star. */
const crest = (c: Stop, dark: string) => lg("a", c) + chunky(SHIELD, dark, "url(#a)") + shine("M18 15l14-5v15c-5 1-10 4-14 9z", 0.35) +
  `<path d="M32 19l3.8 7.6 8.4 1.2-6.1 6 1.4 8.4L32 38.2l-7.5 4 1.4-8.4-6.1-6 8.4-1.2z" fill="#fff" opacity=".92"/>`;
/** A medal on a ribbon. */
const medal = (c: Stop, dark: string) => lg("a", c) +
  `<path d="M20 4h10l6 18h-10zM44 4H34l-6 18h10z" fill="#4f93db"/><path d="M30 4h4l-2 8z" fill="#e5534b"/>` +
  chunky("M32 20a17 17 0 110 34 17 17 0 010-34z", dark, "url(#a)") + circle(32, 37, 11, "#fff", ' opacity=".35"') +
  `<path d="M32 29l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z" fill="#fff"/>`;
/** A theme swatch: a rounded tile with a little scene. */
const tile = (c: Stop, dark: string, scene: string) => lg("a", c) + chunky("M10 8h44a4 4 0 014 4v38a4 4 0 01-4 4H10a4 4 0 01-4-4V12a4 4 0 014-4z", dark, "url(#a)") + scene;

/** A course badge: a wide rounded card with a thick pressed base and a glossy top, like a flag on a button. */
const courseCard = (c: Stop, dark: string, scene: string) => lg("a", c) +
  `<path d="M9 11h46a7 7 0 017 7v28a7 7 0 01-7 7H9a7 7 0 01-7-7V18a7 7 0 017-7z" fill="${dark}" transform="translate(0 4)"/>` +
  `<path d="M9 11h46a7 7 0 017 7v28a7 7 0 01-7 7H9a7 7 0 01-7-7V18a7 7 0 017-7z" fill="url(#a)"/>` +
  shine("M9 13h46a5 5 0 015 5v3c-14 3-42 3-56 0v-3a5 5 0 015-5z", 0.3) + scene +
  `<path d="M53 15l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#fff" opacity=".9"/>`;

const ART = {
  courseCode: courseCard(["#a07bff", "#5b34d6"], "#3d1f9e",
    `<path d="M19 26l-7 6.5 7 6.5M45 26l7 6.5-7 6.5" fill="none" stroke="#2a1470" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 2)" opacity=".35"/>` +
    line("M19 26l-7 6.5 7 6.5M45 26l7 6.5-7 6.5", "#fff", 5) + line("M36 22l-8 21", "#7dff8a", 5)),
  courseEn: courseCard(["#6cc8ff", "#1f6fd6"], "#14509e",
    `<path d="M17 20h30a5 5 0 015 5v13a5 5 0 01-5 5H30l-7 6v-6h-6a5 5 0 01-5-5V25a5 5 0 015-5z" fill="#0f3f80" opacity=".3" transform="translate(0 2)"/>` +
    `<path d="M17 20h30a5 5 0 015 5v13a5 5 0 01-5 5H30l-7 6v-6h-6a5 5 0 01-5-5V25a5 5 0 015-5z" fill="#fff"/>` +
    line("M21 38.5l5.5-13.5 5.5 13.5M23.2 34h6.6", "#1f6fd6", 3.6) +
    `<circle cx="39.5" cy="34.5" r="3.8" fill="none" stroke="#e5534b" stroke-width="3.4"/>` + line("M43.3 30.5v8", "#e5534b", 3.4)),
  // Three toy blocks with A, B and C (the children's alphabet course).
  courseAbc: courseCard(["#ffd36b", "#ff9f1a"], "#c46a00",
    `<rect x="7" y="23" width="16" height="17" rx="3.5" fill="#8a4a00" opacity=".3" transform="translate(0 2.5)"/><rect x="7" y="23" width="16" height="17" rx="3.5" fill="#e5534b"/>` +
    `<rect x="24" y="19" width="16" height="17" rx="3.5" fill="#8a4a00" opacity=".3" transform="translate(0 2.5)"/><rect x="24" y="19" width="16" height="17" rx="3.5" fill="#2f7fe0"/>` +
    `<rect x="41" y="25" width="16" height="17" rx="3.5" fill="#8a4a00" opacity=".3" transform="translate(0 2.5)"/><rect x="41" y="25" width="16" height="17" rx="3.5" fill="#3cb043"/>` +
    line("M11 36.5l4-10 4 10M12.6 33h4.8", "#fff", 2.8) +
    line("M29 32.5v-10h3.6a2.5 2.5 0 010 5H29h4.2a2.5 2.5 0 010 5z", "#fff", 2.8) +
    line("M52.6 30a4.6 4.6 0 100 7", "#fff", 2.8)),
  courseDs: courseCard(["#5fe0b5", "#14a37a"], "#0b7354",
    `<path d="M14 45V36M24 45V30M34 45V33M44 45V25" fill="none" stroke="#0a5e45" stroke-width="6" stroke-linecap="round" transform="translate(0 2)" opacity=".3"/>` +
    line("M14 45V36M24 45V30M34 45V33M44 45V25", "#fff", 6) +
    line("M13 30l11-7 10 4 13-9", "#ffb020", 3.6) + circle(47, 18, 3.6, "#ffb020", ' stroke="#fff" stroke-width="2"')),
  flame: lg("a", ["#ffb347", "#ff4e1a"]) + lg("b", ["#fff7a8", "#ffc21a"]) + chunky(FLAME, "#c23a0e", "url(#a)") +
    `<path d="M32 28c3 6 8 9 8 17 0 5-4 9-8 9s-8-4-8-9c0-5 4-9 8-17z" fill="url(#b)"/>` + shine("M27 14c-3 5-5 8-6 13 3-2 4-4 6-6z", 0.45),
  "flame-out": lg("a", ["#d5dbe5", "#8a95a8"]) + chunky(FLAME, "#646f82", "url(#a)") + line("M33 20l-5 12 7 4-6 14", "#fff", 3.5),
  shield: lg("a", BLUE) + lg("b", ["#c8f0ff", "#7fd4ff"]) + chunky(SHIELD, BLUE_D, "url(#a)") +
    `<path d="M32 12l14 5v12c0 10-6 17-14 21z" fill="url(#b)" opacity=".55"/>` +
    line("M32 20v22M22.5 25.5l19 11M41.5 25.5l-19 11", "#fff", 3.2) + shine("M17 15l15-5v6l-15 5z", 0.35),
  bolt: lg("a", ["#fff07a", "#ffa51f"]) + chunky(BOLT, GOLD_D, "url(#a)") + shine("M34 9L19 31h6z", 0.55),
  gem: lg("a", ["#9cecff", "#2f80ed"]) + chunky("M18 10h28l12 14-26 32L6 24z", "#1b5bb5", "url(#a)") +
    `<path d="M6 24h52L46 10H18z" fill="#fff" opacity=".35"/><path d="M18 10l6 14 8-14 8 14 6-14" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/><path d="M24 24l8 32 8-32" fill="none" stroke="#fff" stroke-width="2" opacity=".45"/>`,
  trophy: lg("a", GOLD) + line("M18 14H10v6a9 9 0 009 9M46 14h8v6a9 9 0 01-9 9", GOLD_D, 4.5) +
    chunky("M17 7h30v15c0 10-7 17-15 17s-15-7-15-17z", GOLD_D, "url(#a)") + chunky("M28 38h8v8h-8z", GOLD_D, "url(#a)") +
    chunky("M18 48h28a2 2 0 012 2v5H16v-5a2 2 0 012-2z", "#8a5a12", "#b97a1c") + shine("M22 11h5v13c0 4 1 7 3 9-5-1-8-5-8-10z", 0.5),
  crown: lg("a", GOLD) + chunky("M8 20l12 11 12-19 12 19 12-11-6 30H14z", GOLD_D, "url(#a)") +
    `<path d="M14 44h36v6H14z" fill="${GOLD_D}" opacity=".35"/>` + circle(32, 34, 4.5, "#e5534b") + circle(20, 38, 3.5, "#4f93db") + circle(44, 38, 3.5, "#3cb043") +
    circle(8, 20, 3.5, "#ffd34d") + circle(32, 12, 3.5, "#ffd34d") + circle(56, 20, 3.5, "#ffd34d"),
  sparkles: lg("a", ["#fff3a0", "#ffb31a"]) + chunky("M27 6c2 13 6 17 19 19-13 2-17 6-19 19-2-13-6-17-19-19 13-2 17-6 19-19z", GOLD_D, "url(#a)") +
    chunky("M48 36c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9z", GOLD_D, "url(#a)") + circle(50, 13, 3.5, "#ffd34d"),
  star: lg("a", ["#fff08a", "#ffae0f"]) + chunky(STAR, GOLD_D, "url(#a)") + shine("M32 14l4 8.5-11 1.6z", 0.6),
  paw: lg("a", ["#ffd0a6", "#f08a4b"]) + chunky("M32 32c8 0 15 8 15 15 0 6-6 8-15 8s-15-2-15-8c0-7 7-15 15-15z", "#c4612a", "url(#a)") +
    chunky("M15 22a6 7.5 0 110 15 6 7.5 0 010-15zM49 22a6 7.5 0 110 15 6 7.5 0 010-15zM25 9a6 7.5 0 110 15 6 7.5 0 010-15zM39 9a6 7.5 0 110 15 6 7.5 0 010-15z", "#c4612a", "url(#a)"),
  calendar: lg("a", WHITE) + lg("b", RED) + chunky("M12 12h40a4 4 0 014 4v36a4 4 0 01-4 4H12a4 4 0 01-4-4V16a4 4 0 014-4z", WHITE_D, "url(#a)") +
    `<path d="M12 12h40a4 4 0 014 4v8H8v-8a4 4 0 014-4z" fill="url(#b)"/>` + line("M21 6v12M43 6v12", "#5b6475", 4.5) +
    [0, 1, 2, 3].map((x) => [0, 1].map((y) => `<rect x="${15 + x * 9.5}" y="${31 + y * 10}" width="6" height="6" rx="1.5" fill="#c7d2e3"/>`).join("")).join(""),
  "calendar-check": lg("a", WHITE) + lg("b", GREEN) + chunky("M12 12h40a4 4 0 014 4v36a4 4 0 01-4 4H12a4 4 0 01-4-4V16a4 4 0 014-4z", WHITE_D, "url(#a)") +
    `<path d="M12 12h40a4 4 0 014 4v8H8v-8a4 4 0 014-4z" fill="url(#b)"/>` + line("M21 6v12M43 6v12", "#5b6475", 4.5) + line("M22 40l7 7 13-14", "#3cb043", 5.5),
  laptop: lg("a", ["#5a6578", "#2d3546"]) + lg("b", ["#6fc3ff", "#2f7fe0"]) + lg("c", SILVER) +
    chunky("M14 10h36a4 4 0 014 4v28H10V14a4 4 0 014-4z", "#1d2330", "url(#a)") + `<rect x="14" y="14" width="36" height="24" rx="2" fill="url(#b)"/>` +
    line("M19 21h10M19 27h16M23 33h8", "#fff", 3, ' opacity=".9"') + chunky("M4 44h56l-4 8H8z", SILVER_D, "url(#c)"),
  globe: rg("a", ["#9ee0ff", "#1f78d1"]) + lg("b", GREEN) + chunky("M32 6a25 25 0 110 50 25 25 0 010-50z", "#165aa0", "url(#a)") +
    `<path d="M15 16c5 1 7 5 12 5 4 0 4 5 1 7-4 2-9 0-11 4-1 3 2 6-1 8-4-3-8-10-7-17 1-3 3-5 6-7zM38 9c5 1 10 4 13 9-3 2-7 0-9 3-2 4 3 7 6 6 3 0 5 3 4 7-2 5-6 9-10 11-1-4 1-8-2-10-3-3-1-8 2-10-3-2-7-1-8-5 0-3 2-6 4-11z" fill="url(#b)"/>` +
    shine("M18 13a22 22 0 0112-4c-6 3-9 7-11 11z", 0.45),
  whirl: lg("a", ["#d8ccff", "#7c5cff"]) + chunky("M8 12c0-4 48-4 48 0s-48 4-48 0zM12 22c0-4 40-4 40 0s-40 4-40 0zM16 32c0-3.5 30-3.5 30 0s-30 3.5-30 0zM20 41c0-3 22-3 22 0s-22 3-22 0zM25 50c0-2.5 12-2.5 12 0s-12 2.5-12 0z", PURPLE_D, "url(#a)") +
    line("M10 12h44M14 22h36", "#fff", 2, ' opacity=".5"'),
  books: lg("a", RED) + lg("b", BLUE) + lg("c", GREEN) +
    chunky("M8 12h12v42H8z", RED_D, "url(#a)") + chunky("M22 8h13v46H22z", BLUE_D, "url(#b)") + chunky("M38 14l11-3 9 40-11 3z", GREEN_D, "url(#c)") +
    line("M11 20h6M11 46h6M25 16h7M25 46h7", "#fff", 2.5, ' opacity=".7"'),
  target: lg("a", RED) + chunky("M30 8a24 24 0 110 48 24 24 0 010-48z", RED_D, "url(#a)") + circle(30, 32, 17, "#fff") + circle(30, 32, 11, "url(#a)") + circle(30, 32, 5, "#fff") +
    line("M31 31L54 10", "#5b6475", 3.5) + `<path d="M50 6l8 0-2 6-6 2z" fill="#ffb31a"/>`,
  mountain: lg("a", ["#9cc0e8", "#4a6fa5"]) + lg("b", ["#bcd5ef", "#6f92c4"]) + chunky("M2 54l20-32 9 13 10-19 21 38z", "#33507d", "url(#a)") +
    `<path d="M41 16l-6 11 3 3 3-4 4 4 2-3z" fill="#fff"/><path d="M22 22l-6 10 3 2 3-3 3 3 2-2z" fill="#fff"/>` + line("M41 16V5", "#5b6475", 2.5) + `<path d="M41 5h9l-2 3 2 3h-9z" fill="#e5534b"/>`,
  volcano: lg("a", ["#c98a5e", "#6e3a1d"]) + lg("b", ["#fff07a", "#ff5a1f"]) + chunky("M4 56l18-28h20l18 28z", "#4a2512", "url(#a)") +
    `<path d="M22 28h20l-3 6c-2-2-4 2-7 0s-5 2-7 0z" fill="url(#b)"/>` + chunky("M26 24c-6-2-8-8-3-12 1-6 9-8 13-4 6-2 11 4 8 10-2 5-8 7-12 4-2 2-4 2-6 2z", "#cc3a0a", "url(#b)"),
  gradcap: lg("a", NAVY) + chunky("M32 10l28 12-28 12L4 22z", NAVY_D, "url(#a)") + chunky("M16 29v11c0 5 7 9 16 9s16-4 16-9V29l-16 7z", NAVY_D, "url(#a)") +
    line("M54 24v16", "#ffc21a", 3) + circle(54, 42, 3.5, "#ffc21a") + shine("M32 14l18 8-18 4-18-4z", 0.25),
  brain: lg("a", PINK) + chunky("M30 10c-6-3-14 1-15 8-6 2-8 9-5 14-3 5 0 12 6 13 2 6 9 8 14 5zM34 10c6-3 14 1 15 8 6 2 8 9 5 14 3 5 0 12-6 13-2 6-9 8-14 5z", PINK_D, "url(#a)") +
    line("M32 11v38M22 20c4 0 6 3 6 6M16 32c4-1 8 1 9 5M42 20c-4 0-6 3-6 6M48 32c-4-1-8 1-9 5M23 44c2-3 5-3 7-2M41 44c-2-3-5-3-7-2", "#c23570", 2.5, ' opacity=".7"'),
  letters: lg("a", ORANGE) + chunky("M12 8h40a4 4 0 014 4v38a4 4 0 01-4 4H12a4 4 0 01-4-4V12a4 4 0 014-4z", ORANGE_D, "url(#a)") +
    `<path fill="#fff" fill-rule="evenodd" d="M15 44l9-26h6l9 26h-6l-2-6h-8l-2 6zm8.5-11h5L26 25z"/><path fill="#fff" d="M41 26h5v8a6 6 0 11-5 5.9zm4 10a3 3 0 100 6 3 3 0 000-6z"/>` + shine("M12 12h12l-12 10z", 0.3),
  "league-bronze": crest(BRONZE, BRONZE_D),
  "league-silver": crest(SILVER, SILVER_D),
  "league-gold": crest(GOLD, GOLD_D),
  "league-sapphire": crest(["#7fb2ff", "#2448c9"], "#18318d"),
  "league-ruby": crest(["#ff8fa6", "#d1173f"], "#930d2b"),
  "league-diamond": crest(["#b5f3ff", "#26b5d8"], "#14819b"),
  "medal-gold": medal(GOLD, GOLD_D),
  "medal-silver": medal(SILVER, SILVER_D),
  "medal-bronze": medal(BRONZE, BRONZE_D),
  "theme-sunset": tile(["#ffb26b", "#e9507a"], "#a83457", circle(32, 40, 12, "#ffe680") + `<path d="M6 42h52v8a4 4 0 01-4 4H10a4 4 0 01-4-4z" fill="#7a2c5a" opacity=".55"/>`),
  "theme-night": tile(["#4b5fae", "#1b2350"], "#10163a", `<path d="M38 16a13 13 0 1010 21 11 11 0 01-10-21z" fill="#ffe680"/>` + circle(18, 18, 1.8, "#fff") + circle(24, 32, 1.4, "#fff") + circle(14, 40, 1.8, "#fff") + circle(48, 46, 1.4, "#fff")),
  "theme-garden": tile(["#b5f08a", "#3cb043"], GREEN_D, `<path d="M32 30v20" stroke="#26822d" stroke-width="3"/><path d="M32 44c-6 0-10-4-10-8 5 0 9 3 10 8zM24 16c2 6 4 6 8 4 4 2 6 2 8-4 0 10-3 15-8 15s-8-5-8-15z" fill="#f0518f"/><path d="M32 18c-3 4-3 9 0 13 3-4 3-9 0-13z" fill="#ff8fb8"/>`),
  flower: lg("a", ["#fff59a", "#ffc21a"]) + lg("b", ORANGE) +
    [0, 60, 120, 180, 240, 300].map((r) => `<ellipse cx="32" cy="16" rx="8" ry="11" transform="rotate(${r} 32 32)" fill="url(#a)" stroke="${GOLD_D}" stroke-width="1.5"/>`).join("") +
    circle(32, 32, 9, "url(#b)") + circle(29, 29, 3, "#fff", ' opacity=".5"'),
  bow: lg("a", PINK) + chunky("M30 30L8 16c-4 0-5 4-5 14s1 14 5 14l22-12zM34 30l22-14c4 0 5 4 5 14s-1 14-5 14L34 32z", PINK_D, "url(#a)") +
    chunky("M26 26h12v10H26z", PINK_D, "#f7699f") + `<path d="M28 36l-8 18 6-2 4 4 4-18zM36 36l8 18-6-2-4 4-4-18z" fill="#e64887"/>`,
  headphones: lg("a", ["#7a8699", "#3a4354"]) + lg("b", RED) + line("M12 40V30a20 20 0 0140 0v10", "#3a4354", 6) +
    chunky("M8 36h8a2 2 0 012 2v14a2 2 0 01-2 2H8a4 4 0 01-4-4V40a4 4 0 014-4zM56 36h-8a2 2 0 00-2 2v14a2 2 0 002 2h8a4 4 0 004-4V40a4 4 0 00-4-4z", RED_D, "url(#b)"),
  snowflake: lg("a", ["#d6f4ff", "#5ab8f0"]) + `<g transform="translate(0 2.5)">${line("M32 6v52M9.5 19l45 26M54.5 19l-45 26", "#3a8cc4", 6)}</g>` +
    line("M32 6v52M9.5 19l45 26M54.5 19l-45 26", "url(#a)", 6) + line("M26 10l6 6 6-6M26 54l6-6 6 6M10 27l8-2-2-8M54 37l-8 2 2 8M54 27l-8-2 2-8M10 37l8 2-2 8", "#bfeaff", 3.5),
  cloud: lg("a", WHITE) + chunky(CLOUD, "#8fb0d9", "url(#a)") + shine("M20 30a8 8 0 018-8c-3 2-5 4-5 8z", 0.8),
  seedling: lg("a", GREEN) + lg("b", BRONZE) + line("M32 50V30", GREEN_D, 4) + chunky("M32 34c-12 0-18-8-18-16 10 0 18 6 18 16zM32 30c0-10 8-16 18-16 0 8-6 16-18 16z", GREEN_D, "url(#a)") +
    chunky("M16 50h32l-4 8H20z", BRONZE_D, "url(#b)"),
  sprout: lg("a", GREEN) + lg("b", BRONZE) + line("M32 52V14", GREEN_D, 4) +
    chunky("M32 40c-10 0-16-6-16-13 8 0 16 5 16 13zM32 32c0-8 7-13 15-13 0 7-6 13-15 13zM32 22c-7 0-11-5-11-10 6 0 11 4 11 10zM32 16c0-6 4-10 10-10 0 5-4 10-10 10z", GREEN_D, "url(#a)") +
    chunky("M16 50h32l-4 8H20z", BRONZE_D, "url(#b)"),
  tree: lg("a", ["#9be86b", "#2e9a3a"]) + lg("b", BRONZE) + chunky("M28 38h8v16h-8z", BRONZE_D, "url(#b)") +
    chunky("M32 4c10 0 16 7 16 13 6 3 8 9 6 14-2 6-8 9-14 8-3 3-13 3-16 0-6 1-12-2-14-8-2-5 0-11 6-14 0-6 6-13 16-13z", "#1f7a2a", "url(#a)") + shine("M22 12c3-3 7-4 10-4-4 2-6 4-7 7z", 0.45),
  phone: lg("a", ["#5a6578", "#2d3546"]) + lg("b", BLUE) + chunky("M20 4h24a4 4 0 014 4v48a4 4 0 01-4 4H20a4 4 0 01-4-4V8a4 4 0 014-4z", "#1d2330", "url(#a)") +
    `<rect x="20" y="10" width="24" height="40" rx="2" fill="url(#b)"/>` + circle(32, 54.5, 2, "#8a95a8") + shine("M22 12h10l-10 12z", 0.35),
  install: lg("a", ["#5a6578", "#2d3546"]) + lg("b", BLUE) + lg("c", GREEN) + chunky("M20 4h24a4 4 0 014 4v48a4 4 0 01-4 4H20a4 4 0 01-4-4V8a4 4 0 014-4z", "#1d2330", "url(#a)") +
    `<rect x="20" y="10" width="24" height="40" rx="2" fill="url(#b)"/>` + chunky("M32 16v14h-7l7 9 7-9h-7z", GREEN_D, "#fff") + line("M25 44h14", "#fff", 3),
  briefcase: lg("a", ["#c98a5e", "#8a4f2a"]) + line("M24 16v-4a3 3 0 013-3h10a3 3 0 013 3v4", "#5e3318", 4) +
    chunky("M10 16h44a4 4 0 014 4v28a4 4 0 01-4 4H10a4 4 0 01-4-4V20a4 4 0 014-4z", "#5e3318", "url(#a)") + `<path d="M6 30h52v4H6z" fill="#5e3318" opacity=".45"/>` + chunky("M28 28h8v8h-8z", GOLD_D, "#ffd34d"),
  rocket: lg("a", WHITE) + lg("b", RED) + lg("c", ORANGE) + `<path d="M24 46c-4 4-4 10-6 14 4-2 10-2 14-6z" fill="url(#c)"/>` +
    chunky("M20 36l-10 2 8-12h8zM28 44l-2 10 12-8v-8z", RED_D, "url(#b)") + chunky("M54 10c-12 0-24 6-32 22l10 10c16-8 22-20 22-32z", WHITE_D, "url(#a)") +
    circle(40, 24, 5.5, "#4f93db", ' stroke="#2f5f9e" stroke-width="2.5"'),
  dice: lg("a", WHITE) + chunky("M14 10h36a6 6 0 016 6v32a6 6 0 01-6 6H14a6 6 0 01-6-6V16a6 6 0 016-6z", WHITE_D, "url(#a)") +
    [[20, 20], [44, 20], [32, 32], [20, 44], [44, 44]].map(([x, y]) => circle(x, y, 4.5, "#e5534b")).join(""),
  speaker: lg("a", BLUE) + chunky("M8 24h10l14-12v40L18 40H8z", BLUE_D, "url(#a)") + line("M40 24c3 3 3 13 0 16M46 18c7 7 7 21 0 28", "#2f7fe0", 4.5),
  "speaker-off": lg("a", ["#d5dbe5", "#8a95a8"]) + chunky("M8 24h10l14-12v40L18 40H8z", "#646f82", "url(#a)") + line("M40 24l14 16M54 24L40 40", "#e5534b", 5),
  mic: lg("a", RED) + lg("b", SILVER) + chunky("M32 4a10 10 0 0110 10v16a10 10 0 01-20 0V14A10 10 0 0132 4z", RED_D, "url(#a)") +
    line("M16 28c0 9 7 16 16 16s16-7 16-16M32 44v10M22 56h20", "#5b6475", 4) + shine("M27 10a5 5 0 014-3v20h-4z", 0.4),
  turtle: lg("a", GREEN) + lg("b", ["#ffd59a", "#e09a4a"]) + chunky("M52 36a6 6 0 110-10l4-1a5 5 0 010 10zM14 44l-4 8h8l3-6zM42 46l3 6h8l-4-8z", "#b8762e", "url(#b)") +
    chunky("M8 42c0-14 10-24 24-24s24 10 24 24z", GREEN_D, "url(#a)") + `<path d="M20 40l5-12h14l5 12z" fill="#fff" opacity=".22"/>` + circle(54, 29, 1.6, "#2d3546"),
  book: lg("a", WHITE) + lg("b", BLUE) + chunky("M4 14c10-4 20-3 28 3 8-6 18-7 28-3v38c-10-4-20-3-28 3-8-6-18-7-28-3z", BLUE_D, "url(#b)") +
    `<path d="M8 16c8-3 17-2 24 3v32c-7-5-16-6-24-3zM56 16c-8-3-17-2-24 3v32c7-5 16-6 24-3z" fill="url(#a)"/>` + line("M13 25h13M13 32h13M38 25h13M38 32h13", "#b5c3d8", 2.5),
  notebook: lg("a", BLUE) + chunky("M14 6h34a4 4 0 014 4v44a4 4 0 01-4 4H14z", BLUE_D, "url(#a)") + `<path d="M14 6h6v52h-6z" fill="${BLUE_D}"/>` +
    `<rect x="26" y="16" width="20" height="10" rx="2" fill="#fff" opacity=".85"/>` + shine("M24 30h4v24h-4z", 0.2),
  pencil: lg("a", GOLD) + chunky("M44 6l14 14-30 30-14-14z", GOLD_D, "url(#a)") + `<path d="M14 36l14 14-18 6z" fill="#f3c08f"/><path d="M8 52l2 4 4-2z" fill="#3a4354"/>` +
    chunky("M44 6l5-5 14 14-5 5z", RED_D, "#ff8a80") + line("M38 12l14 14", "#fff", 2, ' opacity=".5"'),
  chat: lg("a", BLUE) + lg("b", WHITE) + chunky("M8 8h34a4 4 0 014 4v20a4 4 0 01-4 4H22l-10 8v-8H8a4 4 0 01-4-4V12a4 4 0 014-4z", BLUE_D, "url(#a)") +
    chunky("M26 30h30a4 4 0 014 4v14a4 4 0 01-4 4h-2v7l-9-7H26a4 4 0 01-4-4V34a4 4 0 014-4z", WHITE_D, "url(#b)") + circle(17, 22, 2.5, "#fff") + circle(25, 22, 2.5, "#fff") + circle(33, 22, 2.5, "#fff"),
  bug: lg("a", RED) + line("M22 16l-6-8M42 16l6-8M14 32H4M60 32H50M14 44l-8 6M50 44l8 6", "#3a4354", 3.5) + chunky("M20 18a12 9 0 0124 0z", "#1d2330", "#3a4354") +
    chunky("M32 18c10 0 18 9 18 20s-8 20-18 20-18-9-18-20 8-20 18-20z", RED_D, "url(#a)") + line("M32 19v38", "#1d2330", 2.5) +
    circle(24, 32, 3.5, "#1d2330") + circle(40, 32, 3.5, "#1d2330") + circle(25, 46, 3, "#1d2330") + circle(39, 46, 3, "#1d2330"),
  compass: lg("a", SILVER) + chunky("M32 4a26 26 0 110 52 26 26 0 010-52z", SILVER_D, "url(#a)") + circle(32, 30, 20, "#fff") +
    `<path d="M32 12l6 18H26z" fill="#e5534b"/><path d="M32 48l-6-18h12z" fill="#4f93db"/>` + circle(32, 30, 3, "#3a4354"),
  repeat: lg("a", GREEN) + `<g transform="translate(0 2.5)">${line("M14 30a18 18 0 0130-13M50 34a18 18 0 01-30 13", GREEN_D, 7)}</g>` +
    line("M14 30a18 18 0 0130-13M50 34a18 18 0 01-30 13", "url(#a)", 7) + `<path d="M50 6v16H34zM14 58V42h16z" fill="#3cb043"/>`,
  flag: lg("a", RED) + lg("b", ["#9cc0e8", "#4a6fa5"]) + chunky("M4 58l16-24 10 12 8-10 22 22z", "#33507d", "url(#b)") + line("M38 36V6", "#5b6475", 3.5) +
    chunky("M38 6h18l-5 7 5 7H38z", RED_D, "url(#a)"),
  cards: lg("a", WHITE) + lg("b", PURPLE) + chunky("M10 14l22-6 10 38-22 6z", WHITE_D, "url(#a)") + chunky("M26 10h24a4 4 0 014 4v36a4 4 0 01-4 4H26a4 4 0 01-4-4V14a4 4 0 014-4z", PURPLE_D, "url(#b)") +
    `<path d="M38 22l5 10-5 10-5-10z" fill="#fff"/>`,
  party: lg("a", ORANGE) + chunky("M6 58l12-36 24 24z", ORANGE_D, "url(#a)") + line("M12 40l12 12M15 31l18 18", "#fff", 2.5, ' opacity=".6"') +
    line("M30 18c2-6 6-6 6-12M40 26c6-4 10 0 16-4M44 12l2-4", "#7c4dff", 3.5) + circle(52, 8, 3, "#4f93db") + circle(54, 36, 3, "#e5534b") + circle(26, 6, 2.5, "#3cb043") + circle(40, 38, 2.5, "#ffc21a"),
  hourglass: lg("a", ["#8a5a32", "#5e3318"]) + lg("b", ["#fff07a", "#ffa51f"]) + chunky("M12 4h40v6H12zM12 54h40v6H12z", "#3d200d", "url(#a)") +
    `<path d="M16 10h32c0 12-10 16-12 22 2 6 12 10 12 22H16c0-12 10-16 12-22-2-6-12-10-12-22z" fill="#e6f2ff" opacity=".9" stroke="#9fb4cf" stroke-width="2"/>` +
    `<path d="M22 18h20c-2 5-8 8-10 12-2-4-8-7-10-12zM20 52c2-7 8-10 12-14 4 4 10 7 12 14z" fill="url(#b)"/>`,
  bell: lg("a", GOLD) + chunky(BELL, GOLD_D, "url(#a)") + chunky("M26 48h12a6 6 0 01-12 0z", GOLD_D, "#f5a623") + shine("M24 18c-3 3-4 6-4 10v8l3-3V27c0-3 0-6 1-9z", 0.5),
  "bell-off": lg("a", ["#d5dbe5", "#8a95a8"]) + chunky(BELL, "#646f82", "url(#a)") + chunky("M26 48h12a6 6 0 01-12 0z", "#646f82", "#a3abba") + line("M10 8l44 48", "#e5534b", 5),
  vibrate: lg("a", ["#5a6578", "#2d3546"]) + lg("b", PURPLE) + chunky("M22 6h20a4 4 0 014 4v44a4 4 0 01-4 4H22a4 4 0 01-4-4V10a4 4 0 014-4z", "#1d2330", "url(#a)") +
    `<rect x="22" y="11" width="20" height="38" rx="2" fill="url(#b)"/>` + line("M10 20l-4 6 4 6-4 6M54 20l4 6-4 6 4 6", "#7c4dff", 3.5),
  moon: lg("a", ["#fff3a8", "#ffc21a"]) + chunky("M38 6a26 26 0 1020 38A22 22 0 0138 6z", GOLD_D, "url(#a)") + circle(26, 30, 3.5, "#f5a623", ' opacity=".5"') + circle(34, 44, 2.5, "#f5a623", ' opacity=".5"'),
  sun: lg("a", ["#fff07a", "#ff9f1a"]) + `<g stroke="#ffb31a" stroke-width="5" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((r) => `<path d="M32 4v7" transform="rotate(${r} 32 32)"/>`).join("")}</g>` +
    chunky("M32 16a16 16 0 110 32 16 16 0 010-32z", GOLD_D, "url(#a)") + shine("M24 22a10 10 0 018-4c-3 2-5 4-6 7z", 0.6),
  lock: lg("a", GOLD) + line("M20 28v-8a12 12 0 0124 0v8", "#8a95a8", 6) + chunky("M14 26h36a4 4 0 014 4v22a4 4 0 01-4 4H14a4 4 0 01-4-4V30a4 4 0 014-4z", GOLD_D, "url(#a)") +
    `<path d="M32 34a4 4 0 012 7.5V47h-4v-5.5A4 4 0 0132 34z" fill="#8a5a12"/>`,
  palette: lg("a", ["#ffe2b8", "#e8b27a"]) + chunky("M32 6C17 6 6 17 6 30s11 26 25 26c5 0 7-3 5-7-2-3 0-7 4-7h6c6 0 12-5 12-12C58 16 46 6 32 6z", "#b07a44", "url(#a)") +
    circle(20, 24, 5, "#e5534b") + circle(32, 16, 5, "#ffc21a") + circle(44, 22, 5, "#3cb043") + circle(18, 38, 5, "#4f93db"),
  gear: lg("a", SILVER) + chunky("M28 4h8l1.5 7 5 2 6-4 5.5 5.5-4 6 2 5 7 1.5v8l-7 1.5-2 5 4 6-5.5 5.5-6-4-5 2L36 60h-8l-1.5-7-5-2-6 4L10 49.5l4-6-2-5L5 37v-8l7-1.5 2-5-4-6L15.5 9l6 4 5-2z", SILVER_D, "url(#a)") +
    circle(32, 32, 10, "#5b6475") + circle(32, 32, 5, "#dfe6f0"),
  "arrow-up": lg("a", GREEN) + chunky("M32 6l22 24H40v26H24V30H10z", GREEN_D, "url(#a)") + shine("M32 12L18 27h8z", 0.45),
  "arrow-down": lg("a", BLUE) + chunky("M32 58L10 34h14V8h16v26h14z", BLUE_D, "url(#a)") + shine("M26 12h5v24h-5z", 0.4),
  wifi: lg("a", GREEN) + `<g transform="translate(0 2.5)">${line("M8 26a34 34 0 0148 0M16 35a22 22 0 0132 0M24 44a10 10 0 0116 0", GREEN_D, 6)}</g>` +
    line("M8 26a34 34 0 0148 0M16 35a22 22 0 0132 0M24 44a10 10 0 0116 0", "url(#a)", 6) + chunky("M32 48a4 4 0 110 8 4 4 0 010-8z", GREEN_D, "#3cb043"),
  teacher: lg("a", ["#4caf7a", "#1e7046"]) + lg("b", BRONZE) + chunky("M6 8h52v34H6z", "#5e3318", "url(#b)") + `<rect x="10" y="12" width="44" height="26" rx="1.5" fill="url(#a)"/>` +
    line("M16 20h14M16 27h22M16 33h8", "#fff", 2.5, ' opacity=".85"') + line("M20 42l-6 16M44 42l6 16", "#5e3318", 4),
  chart: lg("a", WHITE) + lg("b", BLUE) + lg("c", GREEN) + lg("d", ORANGE) +
    chunky("M10 8h44a4 4 0 014 4v38a4 4 0 01-4 4H10a4 4 0 01-4-4V12a4 4 0 014-4z", WHITE_D, "url(#a)") +
    chunky("M14 34h8v14h-8z", BLUE_D, "url(#b)") + chunky("M28 22h8v26h-8z", GREEN_D, "url(#c)") + chunky("M42 28h8v20h-8z", ORANGE_D, "url(#d)") +
    line("M14 22l10-6 8 4 14-8", "#e5534b", 3) + circle(46, 12, 2.5, "#e5534b"),
  diagram: lg("a", PURPLE) + lg("b", BLUE) + line("M18 18L44 26M18 18l6 26M44 26L24 44", "#9aa6ba", 3) +
    chunky("M18 10a8 8 0 110 16 8 8 0 010-16z", PURPLE_D, "url(#a)") + chunky("M44 18a8 8 0 110 16 8 8 0 010-16z", BLUE_D, "url(#b)") + chunky("M24 36a8 8 0 110 16 8 8 0 010-16z", GREEN_D, "#3cb043"),
} as const;

export type ArtName = keyof typeof ART;
export const ART_NAMES = Object.keys(ART) as ArtName[];
export const isArt = (x: unknown): x is ArtName => typeof x === "string" && x in ART;

const cache = new Map<ArtName, string>();
/** The icon as a data: URL (built once per icon). */
export function artUrl(name: ArtName): string {
  let url = cache.get(name);
  if (!url) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs></defs>${ART[name]}</svg>`;
    url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    cache.set(name, url);
  }
  return url;
}
/** For HTML strings (the interactive diagrams). */
export const artHtml = (name: ArtName, cls = "art") => `<img class="${cls}" src="${artUrl(name)}" alt="" aria-hidden="true" draggable="false">`;
