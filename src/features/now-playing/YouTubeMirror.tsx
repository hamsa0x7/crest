import { useEffect, useMemo, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createStore } from "../../lib/store";
import { isPipWindow } from "../../lib/windowKind";
import { isNative } from "../../platform/native";

/** Videos whose owner disabled embedding (or that failed): back to the artwork. */
export const unembeddable = createStore<string[]>([]);

/** A manually chosen or pasted video ID to play in Notch or PiP, synced across windows via localStorage. */
const CUSTOM_VIDEO_KEY = "cupcake:custom-video";
function readStoredCustomVideo(): string | null {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(CUSTOM_VIDEO_KEY) : null;
    return raw ? extractYouTubeId(raw) : null;
  } catch {
    return null;
  }
}
export const customVideo = createStore<string | null>(readStoredCustomVideo());
customVideo.subscribe(() => {
  try {
    if (typeof localStorage === "undefined") return;
    const id = customVideo.get();
    if (id) localStorage.setItem(CUSTOM_VIDEO_KEY, id);
    else localStorage.removeItem(CUSTOM_VIDEO_KEY);
  } catch {
    // ignore storage errors
  }
});
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === CUSTOM_VIDEO_KEY) {
      customVideo.set(readStoredCustomVideo());
    }
  });
}

/** Tracks whether the PiP window is open so the Notch player yields audible playback to PiP. */
const pipOpen = createStore<boolean>(false);
if (isNative && !isPipWindow) {
  void invoke<boolean>("is_pip_open").then((open) => pipOpen.set(open)).catch(() => {});
  void listen<boolean>("pip://open", (e) => pipOpen.set(Boolean(e.payload))).catch(() => {});
}
export const customVideoPlaying = createStore<boolean>(true);
export const customVideoProgress = createStore<{ time: number; duration: number }>({ time: 0, duration: 0 });

type PlayerCommand = { func: string; args: unknown[] };
let postCommandFn: ((func: string, args?: unknown[]) => void) | null = null;
const pendingCommands: PlayerCommand[] = [];

export function sendPlayerCommand(func: string, args: unknown[] = []) {
  if (postCommandFn) {
    postCommandFn(func, args);
  } else {
    pendingCommands.push({ func, args });
  }
}

export function playCustomVideo() {
  customVideoPlaying.set(true);
  sendPlayerCommand("playVideo");
}

export function pauseCustomVideo() {
  customVideoPlaying.set(false);
  sendPlayerCommand("pauseVideo");
}

export function toggleCustomVideo() {
  if (customVideoPlaying.get()) {
    pauseCustomVideo();
  } else {
    playCustomVideo();
  }
}

export function seekCustomVideo(seconds: number) {
  sendPlayerCommand("seekTo", [seconds, true]);
}

export function extractYouTubeId(text: string): string | null {
  const trimmed = text.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/))([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

/** More drift than this (s) from the browser's position triggers a seek. */
const MAX_DRIFT = 0.6;
/** Minimum ms between sync seeks so YouTube has time to buffer without stuttering. */
const SEEK_COOLDOWN_MS = 2500;
/** YouTube player errors meaning "can't play here". */
const FATAL_ERRORS = new Set([2, 5, 100, 101, 150, 153]);

/**
 * YouTube player mirroring the video the browser plays (muted),
 * or playing a custom chosen video (unmuted with controls).
 */
export function YouTubeMirror({
  videoId,
  positionMs,
  playing,
  live,
  className,
}: {
  videoId: string;
  positionMs: number;
  playing: boolean;
  live: boolean;
  className?: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const time = useRef(-1);
  const state = useRef(-1);
  const lastSeekAt = useRef(0);
  const isCustom = videoId === customVideo.get();
  const isPipOpen = pipOpen.use();
  const yieldToPip = !isPipWindow && isPipOpen;
  // Anchor positionMs to performance.now() so tick() can extrapolate live playback
  // even when the parent (e.g. NowPlayingView) doesn't re-render every second.
  const posAnchor = useRef({ ms: positionMs, at: performance.now() });
  const prevProps = useRef({ positionMs, playing });
  if (prevProps.current.positionMs !== positionMs || prevProps.current.playing !== playing) {
    posAnchor.current = { ms: positionMs, at: performance.now() };
    prevProps.current = { positionMs, playing };
  }
  const latest = useRef({ positionMs, playing, live, isCustom, yieldToPip });
  latest.current = { positionMs, playing, live, isCustom, yieldToPip };

  // The start position only matters when a new video loads.
  const src = useMemo(() => {
    const start = Math.max(0, Math.floor(latest.current.positionMs / 1000));
    const params = new URLSearchParams({
      enablejsapi: "1",
      mute: isCustom && !latest.current.yieldToPip ? "0" : "1",
      autoplay: latest.current.yieldToPip ? "0" : "1",
      controls: "0",
      disablekb: "1",
      fs: "0",
      playsinline: "1",
      rel: "0",
      iv_load_policy: "3",
      origin: window.location.origin,
    });
    if (!latest.current.live && start > 0) params.set("start", String(start));
    return `https://www.youtube-nocookie.com/embed/${videoId}?${params}`;
  }, [videoId, isCustom]);

  useEffect(() => {
    time.current = -1;
    state.current = -1;
    lastSeekAt.current = 0;
    posAnchor.current = { ms: latest.current.positionMs, at: performance.now() };
    if (latest.current.isCustom) {
      customVideoPlaying.set(true);
      customVideoProgress.set({ time: 0, duration: 0 });
    }
    const post = (message: object) =>
      frame.current?.contentWindow?.postMessage(JSON.stringify(message), "https://www.youtube-nocookie.com");
    const command = (func: string, args: unknown[] = []) => post({ event: "command", func, args, id: 1, channel: "widget" });
    const listen = () => post({ event: "listening", id: 1, channel: "widget" });

    postCommandFn = command;
    while (pendingCommands.length > 0) {
      const next = pendingCommands.shift();
      if (next) command(next.func, next.args);
    }

    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      let data: { event?: string; info?: unknown };
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }
      if (data.event === "onReady") {
        if (latest.current.isCustom && !latest.current.yieldToPip) {
          command("unMute");
          command("setVolume", [100]);
          command("playVideo");
        } else {
          command("mute");
          if (latest.current.yieldToPip) command("pauseVideo");
        }
      }
      if (data.event === "infoDelivery" && data.info && typeof data.info === "object") {
        const info = data.info as { currentTime?: number; duration?: number; playerState?: number };
        if (typeof info.currentTime === "number") {
          time.current = info.currentTime;
          customVideoProgress.set((p) => ({ ...p, time: info.currentTime! }));
        }
        if (typeof info.duration === "number") {
          customVideoProgress.set((p) => ({ ...p, duration: info.duration! }));
        }
        if (typeof info.playerState === "number") {
          state.current = info.playerState;
          // Only sync play/pause on settled states (1 = playing, 2 = paused, 0 = ended).
          // Updating on buffering (3) or unstarted (-1) would flip customVideoPlaying to false and cause tick() to pause it ~2s later.
          if (latest.current.isCustom && (info.playerState === 1 || info.playerState === 2 || info.playerState === 0)) {
            customVideoPlaying.set(info.playerState === 1);
          }
        }
      }
      if (data.event === "onError" && FATAL_ERRORS.has(Number(data.info))) {
        unembeddable.set((list) => (list.includes(videoId) ? list : [...list, videoId]));
      }
    };
    window.addEventListener("message", onMessage);

    const el = frame.current;
    el?.addEventListener("load", listen);
    listen();

    const tick = window.setInterval(() => {
      listen();
      const { playing, live, isCustom, yieldToPip } = latest.current;

      if (yieldToPip) {
        if (state.current === 1) command("pauseVideo");
        return;
      }

      if (isCustom) {
        const shouldPlay = customVideoPlaying.get();
        if (shouldPlay && (state.current === 2 || state.current === 5)) command("playVideo");
        if (!shouldPlay && state.current === 1) command("pauseVideo");
      } else {
        const now = performance.now();
        const expectedSec = playing
          ? (posAnchor.current.ms + (now - posAnchor.current.at)) / 1000
          : posAnchor.current.ms / 1000;
        if (!live && time.current >= 0 && Math.abs(time.current - expectedSec) > MAX_DRIFT && now - lastSeekAt.current > SEEK_COOLDOWN_MS) {
          lastSeekAt.current = now;
          command("seekTo", [playing ? expectedSec + 0.25 : expectedSec, true]);
        }
        if (playing && state.current !== 1 && state.current !== 3) command("playVideo");
        if (!playing && state.current === 1) command("pauseVideo");
      }
    }, 500);

    return () => {
      postCommandFn = null;
      el?.removeEventListener("load", listen);
      window.removeEventListener("message", onMessage);
      window.clearInterval(tick);
    };
  }, [videoId]);

  return (
    <iframe
      ref={frame}
      key={videoId}
      className={`rounded-[12px] bg-black aspect-video w-full ${className ?? ""}`}
      src={src}
      title="YouTube"
      allow="autoplay; encrypted-media"
      referrerPolicy="strict-origin-when-cross-origin"
      tabIndex={-1}
    />
  );
}

/** The browser's YouTube video or manually selected video, unless it can't be embedded. */
export function useMirrorVideo(youtubeId: string | null | undefined) {
  const manual = customVideo.use();
  const id = youtubeId || manual;
  const blocked = unembeddable.use();
  return id && !blocked.includes(id) ? id : null;
}
