import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A tiny fake browser: an AudioContext that starts suspended (as on iOS), a document that records listeners,
// and an <audio> element that records play() calls.
type Listener = (e: unknown) => void;

function fakeBrowser(opts: { session?: boolean; transientThrows?: boolean; webAudio?: boolean } = {}) {
  const docListeners = new Map<string, Listener[]>();
  const contexts: FakeContext[] = [];
  const played: string[] = [];
  const started: number[] = [];

  class FakeContext {
    state: string = "suspended";
    currentTime = 0;
    destination = {};
    resumes = 0;
    constructor() { contexts.push(this); }
    resume() { this.resumes++; this.state = "running"; return Promise.resolve(); }
    createBuffer(ch: number, len: number) { return { ch, len }; }
    createBufferSource() {
      return { buffer: null as unknown, connect: (n: unknown) => n, start: () => { started.push(1); } };
    }
    createGain() { return { gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (n: unknown) => n }; }
    createOscillator() {
      return { type: "", frequency: { setValueAtTime() {} }, connect: (n: unknown) => n, start() {}, stop() {} };
    }
    decodeAudioData() { return new Promise(() => {}); }
  }

  class FakeAudio {
    src = ""; muted = false; volume = 1; preload = ""; currentTime = 0;
    constructor(src?: string) { if (src) this.src = src; }
    play() { if (!this.muted) played.push(this.src); return Promise.resolve(); }
    pause() {}
  }

  let sessionType = "auto";
  const session = {
    get type() { return sessionType; },
    set type(v: string) { if (v === "transient" && opts.transientThrows) throw new TypeError("bad type"); sessionType = v; },
  };

  vi.stubGlobal("window", {
    ...(opts.webAudio === false ? {} : { AudioContext: FakeContext }),
    addEventListener() {},
  });
  vi.stubGlobal("navigator", opts.session === false ? {} : { audioSession: session });
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener(ev: string, fn: Listener) { docListeners.set(ev, [...(docListeners.get(ev) ?? []), fn]); },
  });
  const fire = (ev: string, e: unknown = {}) => (docListeners.get(ev) ?? []).forEach((fn) => fn(e));
  return { fire, contexts, played, started, docListeners, sessionType: () => sessionType };
}

async function load() {
  vi.resetModules();
  return import("./sound");
}

describe("sound on iPhone", () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("asks for a transient audio session, falling back to playback, and skips browsers without one", async () => {
    const { configureAudioSession } = await load();
    let t = "auto";
    expect(configureAudioSession({ audioSession: { get type() { return t; }, set type(v) { t = v; } } })).toBe("transient");
    let u = "auto";
    const picky = { get type() { return u; }, set type(v: string) { if (v === "transient") throw new TypeError(); u = v; } };
    expect(configureAudioSession({ audioSession: picky })).toBe("playback");
    expect(configureAudioSession({})).toBeNull();
    expect(configureAudioSession(undefined)).toBeNull();
  });

  it("unlocks on touchend/click/keydown, not on pointerdown", async () => {
    const b = fakeBrowser();
    const s = await load();
    expect([...b.docListeners.keys()]).toEqual(expect.arrayContaining(["touchend", "click", "keydown", "visibilitychange"]));
    const button = { disabled: false, classList: { contains: () => false } };
    b.fire("pointerdown", { target: { closest: () => button } });
    expect(s._soundState().unlocked).toBe(false);
    expect(b.contexts.length).toBe(0);
    b.fire("touchend");
    expect(s._soundState().unlocked).toBe(true);
    expect(b.contexts.length).toBe(1);
    expect(b.contexts[0].resumes).toBeGreaterThan(0);
    expect(b.started.length).toBe(1); // the one-sample silent buffer
    expect(b.sessionType()).toBe("transient");
  });

  it("uses playback when transient is refused", async () => {
    const b = fakeBrowser({ transientThrows: true });
    await load();
    b.fire("click");
    expect(b.sessionType()).toBe("playback");
  });

  it("resumes a context iOS suspended in the background before playing, and on return", async () => {
    const b = fakeBrowser();
    const s = await load();
    b.fire("touchend");
    const c = b.contexts[0];
    c.state = "interrupted";
    b.fire("visibilitychange");
    expect(c.state).toBe("running");
    c.state = "suspended";
    s.sfx.correct();
    expect(c.state).toBe("running");
  });

  it("falls back to <audio> with the mp3 when Web Audio is missing", async () => {
    const b = fakeBrowser({ webAudio: false, session: false });
    const s = await load();
    b.fire("touchend");
    expect(s._soundState().poolSize).toBeGreaterThan(0);
    s.sfx.correct();
    expect(b.played.at(-1)).toMatch(/sfx\/correct\.mp3\?v=\d+$/);
  });

  it("stays silent when sound is off", async () => {
    const b = fakeBrowser({ webAudio: false, session: false });
    const s = await load();
    b.fire("touchend");
    s.setSoundEnabled(false);
    s.sfx.win();
    expect(b.played.length).toBe(0);
  });
});
