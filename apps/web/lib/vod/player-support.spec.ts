import Hls from "hls.js";
import { describe, expect, it, vi } from "vitest";
import {
  detectHlsSupport,
  HLS_MAX_MEDIA_RETRIES,
  HLS_MAX_NETWORK_RETRIES,
  masterPlaylistUrl,
} from "./player-support";
import { attachHlsPlayer } from "./attach-hls-player";

describe("detectHlsSupport (unit)", () => {
  it("detects native HLS via canPlayType", () => {
    const video = {
      canPlayType: (t: string) =>
        t === "application/vnd.apple.mpegurl" ? "probably" : "",
    } as unknown as HTMLVideoElement;
    expect(detectHlsSupport(video, () => false)).toBe("native");
  });

  it("detects mse when hls.js reports supported", () => {
    const video = {
      canPlayType: () => "",
    } as unknown as HTMLVideoElement;
    expect(detectHlsSupport(video, () => true)).toBe("mse");
  });

  it("reports unsupported when neither native nor mse", () => {
    const video = {
      canPlayType: () => "",
    } as unknown as HTMLVideoElement;
    expect(detectHlsSupport(video, () => false)).toBe("unsupported");
  });
});

describe("masterPlaylistUrl (unit)", () => {
  it("builds student vs review same-origin masters", () => {
    expect(masterPlaylistUrl("sid12345678", "student")).toBe(
      "/api/vod/delivery/sessions/sid12345678/media/master.m3u8",
    );
    expect(masterPlaylistUrl("sid12345678", "owner_review")).toBe(
      "/api/vod/delivery/review/sessions/sid12345678/media/master.m3u8",
    );
  });
});

describe("attachHlsPlayer (unit — labeled stubs)", () => {
  function fakeVideo() {
    const listeners = new Map<string, Set<() => void>>();
    return {
      src: "",
      ended: false,
      addEventListener(type: string, fn: () => void) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener(type: string, fn: () => void) {
        listeners.get(type)?.delete(fn);
      },
      removeAttribute() {
        this.src = "";
      },
      load: vi.fn(),
      canPlayType: () => "",
      _emit(type: string) {
        listeners.get(type)?.forEach((fn) => fn());
      },
    };
  }

  it("unsupported browser surfaces error and does not set unprotected src", () => {
    const video = fakeVideo();
    const states: string[] = [];
    const errors: string[] = [];
    const attached = attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/x/media/master.m3u8",
      onState: (s) => states.push(s),
      onError: (m) => errors.push(m),
      hlsIsSupported: () => false,
    });
    expect(attached.support).toBe("unsupported");
    expect(errors[0]).toMatch(/HLS/);
    expect(video.src).toBe("");
    attached.destroy();
  });

  it("native HLS sets same-origin master and cleans up on destroy", () => {
    const video = fakeVideo();
    (video as { canPlayType: (t: string) => string }).canPlayType = (t) =>
      t.includes("mpegurl") ? "maybe" : "";
    const url = "/api/vod/delivery/sessions/sid12345678/media/master.m3u8";
    const attached = attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: url,
      onState: () => undefined,
      onError: () => undefined,
      hlsIsSupported: () => false,
    });
    expect(attached.support).toBe("native");
    expect(video.src).toBe(url);
    attached.destroy();
    expect(video.src).toBe("");
    expect(video.load).toHaveBeenCalled();
  });

  it("hls.js init uses withCredentials and destroys instance", () => {
    const video = fakeVideo();
    const destroy = vi.fn();
    const loadSource = vi.fn();
    const attachMedia = vi.fn();
    const on = vi.fn();
    let capturedConfig: { xhrSetup: (xhr: { withCredentials: boolean }) => void } | null =
      null;
    const createHls = (config: {
      xhrSetup: (xhr: { withCredentials: boolean }) => void;
    }) => {
      capturedConfig = config;
      return {
        loadSource,
        attachMedia,
        on,
        destroy,
        startLoad: vi.fn(),
        recoverMediaError: vi.fn(),
      };
    };

    const attached = attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/sid12345678/media/master.m3u8",
      onState: () => undefined,
      onError: () => undefined,
      hlsIsSupported: () => true,
      createHls: createHls as never,
    });
    expect(attached.support).toBe("mse");
    expect(loadSource).toHaveBeenCalledOnce();
    expect(attachMedia).toHaveBeenCalledOnce();
    expect(capturedConfig).toBeTruthy();
    const xhr = { withCredentials: false };
    capturedConfig!.xhrSetup(xhr);
    expect(xhr.withCredentials).toBe(true);
    attached.destroy();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("bounds network recovery then errors (no infinite retry)", () => {
    const video = fakeVideo();
    let errorHandler: ((e: string, data: unknown) => void) | null = null;
    const startLoad = vi.fn();
    const createHls = vi.fn(() => ({
      loadSource: vi.fn(),
      attachMedia: vi.fn(),
      on: (_evt: string, fn: (e: string, data: unknown) => void) => {
        // Capture ERROR handler (second registration after MANIFEST_PARSED)
        errorHandler = fn;
      },
      destroy: vi.fn(),
      startLoad,
      recoverMediaError: vi.fn(),
    }));

    // Hls.Events.ERROR and ErrorTypes used inside attach — stub via real Hls enums
    // by letting createHls receive events from our fake; we invoke ERROR manually
    // using the same shape after importing Hls constants in the module under test.
    const errors: string[] = [];
    attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/sid12345678/media/master.m3u8",
      onState: () => undefined,
      onError: (m) => errors.push(m),
      hlsIsSupported: () => true,
      createHls: createHls as never,
    });

    // Fire fatal NETWORK_ERROR beyond retry budget.
    expect(errorHandler).toBeTruthy();
    for (let i = 0; i <= HLS_MAX_NETWORK_RETRIES; i++) {
      errorHandler!("", {
        fatal: true,
        type: Hls.ErrorTypes.NETWORK_ERROR,
      });
    }
    expect(startLoad.mock.calls.length).toBe(HLS_MAX_NETWORK_RETRIES);
    expect(errors.length).toBe(1);
    expect(HLS_MAX_MEDIA_RETRIES).toBeGreaterThan(0);
  });

  it("prevents duplicate init destroying previous instance", () => {
    const video = fakeVideo();
    (video as { canPlayType: (t: string) => string }).canPlayType = (t) =>
      t.includes("mpegurl") ? "maybe" : "";
    const first = attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/a/media/master.m3u8",
      onState: () => undefined,
      onError: () => undefined,
    });
    first.destroy();
    const second = attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/b/media/master.m3u8",
      onState: () => undefined,
      onError: () => undefined,
    });
    expect(video.src).toContain("/sessions/b/");
    second.destroy();
  });

  it("discovers levels, manual override, return to Auto; rejects missing index", () => {
    const video = fakeVideo();
    const handlers = new Map<string, (e: string, data: unknown) => void>();
    const hlsInstance = {
      levels: [
        { height: 360, width: 640, bitrate: 800_000 },
        { height: 720, width: 1280, bitrate: 2_500_000 },
      ],
      currentLevel: -1,
      loadLevel: -1,
      loadSource: vi.fn(),
      attachMedia: vi.fn(),
      on: (evt: string, fn: (e: string, data: unknown) => void) => {
        handlers.set(String(evt), fn);
      },
      destroy: vi.fn(),
      startLoad: vi.fn(),
      recoverMediaError: vi.fn(),
    };
    const attached = attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/sid12345678/media/master.m3u8",
      onState: () => undefined,
      onError: () => undefined,
      hlsIsSupported: () => true,
      createHls: (() => hlsInstance) as never,
    });
    expect(attached.qualityControlsAvailable).toBe(true);
    handlers.get(String(Hls.Events.MANIFEST_PARSED))?.("", {
      levels: hlsInstance.levels,
    });
    expect(attached.getLevels().map((l) => l.label)).toEqual(["360p", "720p"]);
    expect(attached.getMode()).toBe("auto");
    expect(attached.setManualLevel(1)).toBe(true);
    expect(attached.getMode()).toBe("manual");
    expect(hlsInstance.currentLevel).toBe(1);
    expect(attached.setManualLevel(99)).toBe(false);
    attached.setAuto();
    expect(attached.getMode()).toBe("auto");
    expect(hlsInstance.currentLevel).toBe(-1);
    attached.destroy();
  });

  it("native HLS hides enforceable quality controls", () => {
    const video = fakeVideo();
    (video as { canPlayType: (t: string) => string }).canPlayType = (t) =>
      t.includes("mpegurl") ? "maybe" : "";
    const attached = attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/sid12345678/media/master.m3u8",
      onState: () => undefined,
      onError: () => undefined,
      hlsIsSupported: () => false,
    });
    expect(attached.support).toBe("native");
    expect(attached.qualityControlsAvailable).toBe(false);
    expect(attached.setManualLevel(0)).toBe(false);
    attached.destroy();
  });

  it("does not retry auth failures indefinitely", () => {
    const video = fakeVideo();
    let errorHandler: ((e: string, data: unknown) => void) | null = null;
    const startLoad = vi.fn();
    attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/sid12345678/media/master.m3u8",
      onState: () => undefined,
      onError: () => undefined,
      hlsIsSupported: () => true,
      createHls: (() => ({
        loadSource: vi.fn(),
        attachMedia: vi.fn(),
        on: (_evt: string, fn: (e: string, data: unknown) => void) => {
          errorHandler = fn;
        },
        destroy: vi.fn(),
        startLoad,
        recoverMediaError: vi.fn(),
        levels: [],
        currentLevel: -1,
        loadLevel: -1,
      })) as never,
    });
    errorHandler!("", {
      fatal: true,
      type: Hls.ErrorTypes.NETWORK_ERROR,
      details: "fragLoadError",
      response: { code: 403 },
    });
    expect(startLoad).not.toHaveBeenCalled();
  });

  it("L-84-4: treats networkDetails.status 401 as auth (no retry)", () => {
    const video = fakeVideo();
    const handlers = new Map<string, (e: string, data: unknown) => void>();
    const startLoad = vi.fn();
    attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/sid12345678/media/master.m3u8",
      onState: () => undefined,
      onError: () => undefined,
      hlsIsSupported: () => true,
      createHls: (() => ({
        loadSource: vi.fn(),
        attachMedia: vi.fn(),
        on: (evt: string, fn: (e: string, data: unknown) => void) => {
          handlers.set(String(evt), fn);
        },
        destroy: vi.fn(),
        startLoad,
        recoverMediaError: vi.fn(),
        levels: [],
        currentLevel: -1,
        loadLevel: -1,
      })) as never,
    });
    handlers.get(String(Hls.Events.ERROR))?.("", {
      fatal: true,
      type: Hls.ErrorTypes.NETWORK_ERROR,
      details: "fragLoadError",
      networkDetails: { status: 401 },
    });
    expect(startLoad).not.toHaveBeenCalled();
  });

  it("L-84-1: clears lastFailure after LEVEL_SWITCHED recovery", () => {
    const video = fakeVideo();
    const handlers = new Map<string, (e: string, data: unknown) => void>();
    const diags: Array<{ lastFailure: string }> = [];
    attachHlsPlayer({
      video: video as unknown as HTMLVideoElement,
      masterUrl: "/api/vod/delivery/sessions/sid12345678/media/master.m3u8",
      onState: () => undefined,
      onError: () => undefined,
      onDiag: (d) => diags.push({ lastFailure: d.lastFailure }),
      hlsIsSupported: () => true,
      createHls: (() => ({
        loadSource: vi.fn(),
        attachMedia: vi.fn(),
        on: (evt: string, fn: (e: string, data: unknown) => void) => {
          handlers.set(String(evt), fn);
        },
        destroy: vi.fn(),
        startLoad: vi.fn(),
        recoverMediaError: vi.fn(),
        levels: [],
        currentLevel: 0,
        loadLevel: 0,
      })) as never,
    });
    handlers.get(String(Hls.Events.ERROR))?.("", {
      fatal: false,
      type: Hls.ErrorTypes.NETWORK_ERROR,
      details: "fragLoadError",
    });
    expect(diags.at(-1)?.lastFailure).toBe("segment");
    handlers.get(String(Hls.Events.LEVEL_SWITCHED))?.("", {});
    expect(diags.at(-1)?.lastFailure).toBe("none");
  });
});
