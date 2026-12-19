// What the 3D stages need to know before loading three.js: is WebGL there, is this a cheap phone, and does a
// character's GLB exist yet. Nothing here imports three.js, so the main bundle stays small.

let webgl: boolean | null = null;

/** True when the browser can make a WebGL context (checked once, the test context is released right away). */
export function hasWebGL(): boolean {
  if (webgl !== null) return webgl;
  try {
    if (typeof document === "undefined" || typeof window === "undefined" || !("WebGLRenderingContext" in window)) return (webgl = false);
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") ?? c.getContext("webgl")) as WebGLRenderingContext | null;
    webgl = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl = false;
  }
  return webgl;
}

/** A cheap or old phone: few cores or little memory. The stages draw fewer pixels and steps there. */
export function isLowEnd(): boolean {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Navigator & { deviceMemory?: number };
  return (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 3;
}

/** Where a character's rigged model lives: public/3d/<who>.glb. */
export const glbUrl = (who: string) => `${import.meta.env.BASE_URL ?? "/"}3d/${who}.glb`;

/** A GLB file starts with the bytes "glTF" (a missing file comes back as the app's index.html with a 200). */
export const isGlb = (bytes: ArrayBuffer | Uint8Array) => {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return b.length >= 12 && b[0] === 0x67 && b[1] === 0x6c && b[2] === 0x54 && b[3] === 0x46;
};

const glbs = new Map<string, Promise<ArrayBuffer | null>>();

/** The character's GLB bytes, or null while the model does not exist yet. Fetched once per page load. */
export function loadGlb(who: string): Promise<ArrayBuffer | null> {
  let p = glbs.get(who);
  if (!p) {
    p = (async () => {
      try {
        const r = await fetch(glbUrl(who));
        if (!r.ok || /text\/html/i.test(r.headers.get("content-type") ?? "")) return null;
        const buf = await r.arrayBuffer();
        return isGlb(buf) ? buf : null;
      } catch {
        return null;
      }
    })();
    glbs.set(who, p);
  }
  return p;
}

/**
 * Calls `onChange(running)` when the element should animate: on screen and the tab visible.
 * Returns the cleanup. Used to pause the WebGL loops when nobody can see them.
 */
export function watchVisible(el: Element, onChange: (running: boolean) => void): () => void {
  let onScreen = true;
  let shown = typeof document === "undefined" || document.visibilityState !== "hidden";
  const emit = () => onChange(onScreen && shown);
  const vis = () => { shown = document.visibilityState !== "hidden"; emit(); };
  document.addEventListener("visibilitychange", vis);
  let io: IntersectionObserver | null = null;
  if (typeof IntersectionObserver === "function") {
    io = new IntersectionObserver((es) => { onScreen = es.some((e) => e.isIntersecting); emit(); });
    io.observe(el);
  }
  emit();
  return () => { document.removeEventListener("visibilitychange", vis); io?.disconnect(); };
}
