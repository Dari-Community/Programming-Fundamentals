import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A tiny fake browser: an AudioContext that starts suspended (as on iOS), a document that records listeners,
// and an <audio> element that records play() calls (and whether it was muted / playsinline).
type Listener = (e: unknown) => void;

type Opts = {
  session?: boolean; sessionRefuses?: boolean; webAudio?: boolean; touch?: boolean;
  /** The context refuses to resume (iOS outside a real activation, or stuck after the background). */
  resumeFails?: boolean; mediaFails?: boolean;
};

function fakeBrowser(opts: Opts = {}) {
  const docListeners = new Map<string, { fn: Listener; capture: boolean }[]>();
  const winListeners = new Map<string, Listener[]>();
  const contexts: FakeContext[] = [];
  const played: { src: string; muted: boolean; inline: boolean; loop: boolean }[] = [];
  const started: { silent: boolean }[] = [];
  let resumeFails = !!opts.resumeFails;

  class FakeParam {
    value = 1;
    setValueAtTime() {} linearRampToValueAtTime() {} setTargetAtTime() {} exponentialRampToValueAtTime() {}
  }
  const node = () => ({ connect: (n: unknown) => n, gain: new FakeParam() });

  class FakeContext {
    state: string = "suspended";
    currentTime = 0;
    sampleRate = 48000;
    destination = { name: "destination" };
    resumes = 0;
    closed = false;
    options: unknown;
    compressor: { connectedTo: unknown } | null = null;
    constructor(o?: unknown) { this.options = o; contexts.push(this); }
    resume() { this.resumes++; if (resumeFails) return Promise.reject(new Error("not allowed")); this.state = "running"; return Promise.resolve(); }
    close() { this.closed = true; this.state = "closed"; return Promise.resolve(); }
    createBuffer(ch: number, len: number) { return { ch, len }; }
    createBufferSource() {
      const s = { buffer: null as unknown, connect: (n: unknown) => n, start: () => { started.push({ silent: (s.buffer as { len?: number } | null)?.len === 1 }); } };
      return s;
    }
    createGain() { return node(); }
    createDynamicsCompressor() {
      const c = { threshold: new FakeParam(), knee: new FakeParam(), ratio: new FakeParam(), attack: new FakeParam(), release: new FakeParam(),
        connectedTo: null as unknown, connect: (n: unknown) => { c.connectedTo = n; return n; } };
      this.compressor = c;
      return c;
    }
    createBiquadFilter() { return { type: "", frequency: new FakeParam(), connect: (n: unknown) => n }; }
    createOscillator() {
      return { type: "", frequency: new FakeParam(), connect: (n: unknown) => n, start() {}, stop() {} };
    }
    decodeAudioData() { return new Promise(() => {}); }
  }

  class FakeAudio {
    src = ""; muted = false; volume = 1; preload = ""; currentTime = 0; loop = false; paused = true;
    attrs = new Set<string>();
    constructor(src?: string) { if (src) this.src = src; }
    setAttribute(k: string) { this.attrs.add(k); }
    addEventListener() {}
    play() {
      if (opts.mediaFails) return Promise.reject(new Error("NotAllowedError"));
      this.paused = false;
      played.push({ src: this.src, muted: this.muted, inline: this.attrs.has("playsinline"), loop: this.loop });
      return Promise.resolve();
    }
    pause() { this.paused = true; }
  }

  let sessionType = "auto";
  const session = {
    get type() { return sessionType; },
    set type(v: string) { if (opts.sessionRefuses) return; sessionType = v; },
  };

  vi.stubGlobal("window", {
    ...(opts.webAudio === false ? {} : { AudioContext: FakeContext }),
    addEventListener(ev: string, fn: Listener) { winListeners.set(ev, [...(winListeners.get(ev) ?? []), fn]); },
  });
  vi.stubGlobal("navigator", { userAgent: "test", maxTouchPoints: opts.touch === false ? 0 : 5, ...(opts.session === false ? {} : { audioSession: session }) });
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const doc = {
    visibilityState: "visible",
    addEventListener(ev: string, fn: Listener, o?: { capture?: boolean }) {
      docListeners.set(ev, [...(docListeners.get(ev) ?? []), { fn, capture: !!o?.capture }]);
    },
  };
  vi.stubGlobal("document", doc);
  const fire = (ev: string, e: unknown = {}) => (docListeners.get(ev) ?? []).forEach((l) => l.fn(e));
  const fireWin = (ev: string) => (winListeners.get(ev) ?? []).forEach((fn) => fn({}));
  const flush = () => new Promise((r) => setTimeout(r, 0));
  return {
    fire, fireWin, flush, contexts, played, started, docListeners, doc,
    sessionType: () => sessionType, setResumeFails: (v: boolean) => { resumeFails = v; },
  };
}

async function load() {
  vi.resetModules();
  return import("./sound");
}

const sfxPlays = (b: ReturnType<typeof fakeBrowser>, name: string) => b.played.filter((p) => p.src.includes(`sfx/${name}.mp3`));

describe("sound on iPhone (Safari, home-screen app, and Chrome iOS / WKWebView)", () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("asks for the ambient audio session, and reports null where there is none or it is refused", async () => {
    const { configureAudioSession } = await load();
    let t = "auto";
    expect(configureAudioSession({ audioSession: { get type() { return t; }, set type(v) { t = v; } } })).toBe("ambient");
    expect(t).toBe("ambient");
    expect(configureAudioSession({ audioSession: { get type() { return "auto"; }, set type(_v: string) { /* ignored */ } } })).toBeNull();
    expect(configureAudioSession({ audioSession: { get type() { return "auto"; }, set type(_v: string) { throw new TypeError(); } } })).toBeNull();
    expect(configureAudioSession({})).toBeNull();
    expect(configureAudioSession(undefined)).toBeNull();
  });

  it("listens to every gesture in the capture phase, plus visibilitychange/pageshow/focus", async () => {
    const b = fakeBrowser();
    await load();
    for (const ev of ["touchstart", "touchend", "pointerdown", "mousedown", "click", "keydown"]) {
      expect(b.docListeners.get(ev)?.some((l) => l.capture)).toBe(true);
    }
    expect(b.docListeners.has("visibilitychange")).toBe(true);
  });

  it("creates and unlocks the context in the first gesture: ambient session, resume, one silent sample", async () => {
    const b = fakeBrowser();
    const s = await load();
    expect(b.contexts.length).toBe(0); // nothing before a gesture
    b.fire("touchstart");
    expect(s._soundState().unlocked).toBe(true);
    expect(b.contexts.length).toBe(1);
    expect(b.contexts[0].options).toEqual({ latencyHint: "interactive" }); // no forced sampleRate
    expect(b.contexts[0].resumes).toBe(1);
    expect(b.started.filter((x) => x.silent).length).toBe(1);
    expect(b.sessionType()).toBe("ambient");
  });

  it("routes sounds through a master gain and a limiter", async () => {
    const b = fakeBrowser();
    await load();
    b.fire("click");
    expect(b.contexts[0].compressor?.connectedTo).toBe(b.contexts[0].destination);
  });

  it("plays a silent, unmuted, playsinline <audio> inside the gesture (opens the session in WKWebView), looping on touch devices", async () => {
    const b = fakeBrowser();
    const s = await load();
    b.fire("touchend");
    await b.flush();
    const keep = b.played.find((p) => p.src.startsWith("data:audio/wav;base64,") && p.loop);
    expect(keep).toBeTruthy();
    expect(keep!.muted).toBe(false);
    expect(keep!.inline).toBe(true);
    expect(s._soundState().keepAlive).toBe(true);
    // Hidden (background / lock screen): the keep-alive stops; the next gesture starts it again.
    b.doc.visibilityState = "hidden"; b.fire("visibilitychange");
    expect(s._soundState().keepAlive).toBe(false);
    b.doc.visibilityState = "visible"; b.fire("click"); await b.flush();
    expect(s._soundState().keepAlive).toBe(true);
  });

  it("plays the keep-alive once (no loop) on desktops", async () => {
    const b = fakeBrowser({ touch: false });
    await load();
    b.fire("click"); await b.flush();
    b.fire("click"); await b.flush();
    const keeps = b.played.filter((p) => p.src.startsWith("data:audio/wav"));
    expect(keeps.some((p) => p.loop)).toBe(false);
    // the keep-alive itself plays once; the <audio> pool unlock plays each element once
    expect(keeps.length).toBe(1 + 6);
  });

  it("works where navigator.audioSession is missing (WKWebView): still unlocks via the media element", async () => {
    const b = fakeBrowser({ session: false });
    const s = await load();
    b.fire("touchend"); await b.flush();
    expect(s._soundState().sessionType).toBeNull();
    expect(b.contexts[0].state).toBe("running");
    expect(s._soundState().keepAlive).toBe(true);
  });

  it("resumes on every gesture while not running, including iOS 'interrupted'", async () => {
    const b = fakeBrowser();
    await load();
    b.fire("touchstart");
    const c = b.contexts[0];
    c.state = "interrupted";
    b.fire("touchend");
    expect(c.state).toBe("running");
    expect(c.resumes).toBe(2);
    b.fire("click"); // running: no extra resume
    expect(c.resumes).toBe(2);
  });

  it("resumes on visibilitychange and pageshow when the app comes back", async () => {
    const b = fakeBrowser();
    await load();
    b.fire("click");
    const c = b.contexts[0];
    c.state = "suspended";
    b.fire("visibilitychange");
    expect(c.state).toBe("running");
    c.state = "interrupted";
    b.fireWin("pageshow");
    expect(c.state).toBe("running");
  });

  it("recreates the context when iOS closed it", async () => {
    const b = fakeBrowser();
    await load();
    b.fire("click");
    b.contexts[0].state = "closed";
    b.fire("touchend");
    expect(b.contexts.length).toBe(2);
    expect(b.contexts[1].state).toBe("running");
  });

  it("recreates a context that stays stuck after a few gestures", async () => {
    const b = fakeBrowser();
    await load();
    b.fire("click");
    b.setResumeFails(true);
    b.contexts[0].state = "suspended";
    b.fire("touchend"); b.fire("touchend");
    expect(b.contexts.length).toBe(1);
    b.setResumeFails(false);
    b.fire("touchend");
    expect(b.contexts.length).toBe(2);
    expect(b.contexts[0].closed).toBe(true);
    expect(b.contexts[1].state).toBe("running");
  });

  it("queues sounds asked for before unlock and plays them once unlocked (not lost)", async () => {
    const b = fakeBrowser({ webAudio: false, session: false });
    const s = await load();
    s.sfx.win();
    expect(s._soundState().pending).toBe(1);
    expect(sfxPlays(b, "win").length).toBe(0);
    b.fire("touchend"); await b.flush();
    expect(s._soundState().pending).toBe(0);
    expect(sfxPlays(b, "win").length).toBe(1);
  });

  it("drops queued sounds that are too old to make sense", async () => {
    const b = fakeBrowser({ webAudio: false, session: false });
    const s = await load();
    const spy = vi.spyOn(performance, "now");
    spy.mockReturnValue(1000);
    s.sfx.correct();
    spy.mockReturnValue(1000 + s.PENDING_TTL_MS + 1);
    b.fire("touchend"); await b.flush();
    expect(sfxPlays(b, "correct").length).toBe(0);
    spy.mockRestore();
  });

  it("plays a queued sound through Web Audio once the context resumes", async () => {
    const b = fakeBrowser({ mediaFails: true });
    const s = await load();
    s.sfx.correct();
    const before = b.started.length;
    b.fire("touchend"); await b.flush();
    // the silent sample, then the queued sound (as its stand-in chime, since files are not decoded in tests)
    expect(s._soundState().pending).toBe(0);
    expect(b.started.length).toBe(before + 1);
  });

  it("falls back to <audio> with the mp3 when Web Audio is missing", async () => {
    const b = fakeBrowser({ webAudio: false, session: false });
    const s = await load();
    b.fire("touchend"); await b.flush();
    expect(s._soundState().poolReady).toBeGreaterThan(0);
    s.sfx.correct();
    expect(b.played.at(-1)?.src).toMatch(/sfx\/correct\.mp3\?v=\d+$/);
    expect(b.played.at(-1)?.muted).toBe(false);
  });

  it("stays silent when sound is off, and forgets anything queued", async () => {
    const b = fakeBrowser({ webAudio: false, session: false });
    const s = await load();
    s.sfx.win();
    s.setSoundEnabled(false);
    expect(s._soundState().pending).toBe(0);
    b.fire("touchend"); await b.flush();
    s.sfx.win();
    expect(sfxPlays(b, "win").length).toBe(0);
  });

  it("builds a valid silent WAV data URI", async () => {
    fakeBrowser();
    const s = await load();
    const uri = s.silentWav();
    expect(uri.startsWith("data:audio/wav;base64,UklGR")).toBe(true); // "RIFF"
  });
});
