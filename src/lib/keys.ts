// Keyboard shortcuts for lessons on a computer or a tablet with a keyboard: 1–9 (Latin, Persian ۱–۹ or Arabic-Indic
// ١–٩ digits) pick an answer, Enter checks and continues, Escape closes sheets. Shortcuts never fire while typing.

const PERSIAN = "۰۱۲۳۴۵۶۷۸۹", ARABIC = "٠١٢٣٤٥٦٧٨٩";

/** The digit a key stands for (0–9), in any of the three digit sets, or null for any other key. */
export function digitOf(key: string): number | null {
  if (key.length !== 1) return null;
  if (key >= "0" && key <= "9") return key.charCodeAt(0) - 48;
  const p = PERSIAN.indexOf(key);
  if (p >= 0) return p;
  const a = ARABIC.indexOf(key);
  return a >= 0 ? a : null;
}

/** The option (0-based) a key picks among `count` options, or null. Keys 1–9 only. */
export function optionForKey(key: string, count: number): number | null {
  const d = digitOf(key);
  return d !== null && d >= 1 && d <= Math.min(9, count) ? d - 1 : null;
}

/** Whether the key press happens inside a text field (where digits and Enter belong to the field). */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  if (el.isContentEditable) return true;
  if (el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
  if (el.tagName !== "INPUT") return false;
  const type = (el as HTMLInputElement).type;
  return !["button", "checkbox", "radio", "submit", "reset", "range", "color", "file"].includes(type);
}

/** Marks the page once a physical keyboard is used (html[data-kbd]), so number hints show on answer options only then. */
export function detectKeyboard(root: HTMLElement = document.documentElement) {
  const on = (e: KeyboardEvent) => {
    // Phones send "Unidentified"/229 for their on-screen keyboards; those are not a physical keyboard.
    if (e.key === "Unidentified" || e.keyCode === 229 || isTyping(e.target)) return;
    if (e.key.length === 1 || e.key === "Enter" || e.key === "Tab" || e.key === "Escape" || e.key.startsWith("Arrow")) {
      root.dataset.kbd = "1";
      window.removeEventListener("keydown", on, true);
    }
  };
  window.addEventListener("keydown", on, true);
  return () => window.removeEventListener("keydown", on, true);
}
