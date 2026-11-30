import { createStore, setAside } from "../lib/store";
import { setAcousticsProvider } from "../lib/sound";
import { isLinux, noWinApis } from "../platform/native";
import { isLanguage, type LanguageSetting } from "../i18n/core";
import type { AlarmDuration, AlarmSound } from "../lib/sound";
import { CLOSED_DEFAULTS, normalizeClosed, type ClosedSettings } from "../notch/row/parts";
import type { RimPreset, RimEffect } from "../notch/rim";
import { normalizeClockLook, normalizeLook, normalizeLookColor, type ClockLook, type LookColor, type TimerLook } from "../features/timer/looks";
import { normalizeFocusSound, type FocusSound } from "../features/timer/focusSound";
import { WATER_DEFAULTS, normalizeWater, type WaterConfig } from "../features/water/water";
import { BRIGHTNESS_STEP_DEFAULT, normalizeBrightnessStep, type BrightnessStep } from "../features/overview/brightness";
import { OVERVIEW_PARTS_DEFAULT, normalizeOverviewParts, type OverviewParts } from "../features/overview/parts";
import { normalizeCards, USAGE_CARDS_DEFAULTS, type UsageCards } from "../features/usage/cards";
import { THEME_DEFAULTS, legacyIconColors, normalizeThemeSettings, type ThemeSettings } from "../features/themes/themes";
import type { ColorScheme } from "../features/system/levels";
import { normalizeInterval, type Interval } from "../features/system/interval";
import { normalizeFavorites, normalizeIconSize, type Favorite, type LauncherIconSize } from "../features/launcher/apps";
import { NOTICE_DEFAULTS, normalizeNotices, type NoticeSettings } from "../features/notices/rules";
import { WINDOW_DEFAULTS, normalizeWindow, type WindowSettings } from "../features/window/model";
import { DOCK_DEFAULTS, dockBesideBar, normalizeDock, type Dock } from "../notch/edge";
import { normalizeMonitorMode, type MonitorMode } from "../notch/follow";
import { CALENDAR_DEFAULTS, normalizeCalendar, type CalendarSettings } from "../features/calendar/model";
import { CLOSED_SIZE_DEFAULTS, fitCapsuleTop, normalizeClosedSize, normalizeLineColor, type ClosedSize, type LineColor } from "../notch/collapsed";
import { DEFAULT_OFF, TOOL_IDS } from "./tools";
import { normalizeRainRadius, type RainRadius } from "../features/weather/rain";
import { LYRIC_SOURCE_DEFAULTS, normalizeSources, type LyricSourceSetting } from "../features/now-playing/lyricSources";
import { normalizeSearch, type SearchSetting } from "../features/overview/search";
import { TASKBAR_DEFAULTS, normalizeTaskbar, type TaskbarSettings } from "../features/taskbar/model";
import { normalizeCloudflare, type CloudflareZone } from "../features/cloudflare/cloudflare";
import { WALLPAPER_DEFAULTS, normalizeWallpapers, type WallpaperSettings } from "../features/wallpapers/model";

export type AskProvider = "openrouter" | "openai" | "anthropic" | "custom";
export type AskEffort = "off" | "low" | "medium" | "high" | "xhigh";

export interface AskProviderConfig {
  model: string;
  effort: AskEffort;
  /** Only for "custom": OpenAI-compatible base, e.g. https://…/v1 */
  baseUrl: string;
}

export interface Settings {
  /** Open on hover or only on click. */
  openMode: "hover" | "click";
  hoverDelay: "fast" | "normal" | "patient";
  /** Order = order in the tool bar. Installed plugins are tools `plugin:<id>` (src/features/plugins). */
  tools: { id: string; enabled: boolean }[];
  /** Portfolio: Trading 212 account, and the base currency ("" = not chosen yet, see features/trading/base.ts). */
  trading: { env: "live" | "demo"; base: string };
  /** AI usage: which providers are shown (order = display order). */
  usage: { claude: boolean; codex: boolean; gemini: boolean; cursor: boolean; openrouter: boolean; deepseek: boolean; zai: boolean };
  /** AI usage cards: order, names typed by the user, model prices set by hand. */
  aiUsage: UsageCards;
  ask: { provider: AskProvider; configs: Record<AskProvider, AskProviderConfig> };
  /** `auto` = detected via IP (again on every start); a picked location stays. */
  weather: { name: string; detail?: string; lat: number; lon: number; auto?: boolean } | null;
  /** How far Weather's rain map reaches from the place, in km (its own picker, RainMap.tsx). */
  rainRadius: RainRadius;
  /**
   * Display: always on top or hidden in fullscreen; monitor name (null = primary);
   * `offset` = horizontal offset from the center in CSS px (set by dragging).
   */
  display: {
    /** Replaced by `behavior.rules`; only read once to seed them for older installs. */
    visibility: "always" | "hide-fullscreen";
    monitor: string | null;
    /** "chosen": on `monitor`; "follow": where the pointer is while closed; "all": a closed copy on every other monitor (src/notch/monitor.ts). */
    monitorMode: MonitorMode;
    offset: number;
    /** Focus mode look: half transparent (as before) or shrunk to a thin line at the edge. */
    focusStyle: "dim" | "line";
    /** Three quick clicks on the notch turn focus mode on and off; off by default (src/notch/focusRules.ts). */
    focusClicks: boolean;
    /**
     * Closed look outside focus mode: the notch, the floating capsule, or a thin line (no
     * music etc.; only a finished timer opens it into the notch until dismissed). Hover and
     * click work as usual.
     */
    idleStyle: "notch" | "capsule" | "line";
    /** The line's colour wherever it shows (closed, in focus mode, under a window rule): the closed notch's, white or the accent (#87). */
    lineColor: LineColor;
    /** The equalizer and the scrolling texts move even with the system's animations off (design/still.ts, #118). */
    keepMotion: boolean;
    /** The brightness slider sets every screen to its level, not only the one it is used on; off by default (brightness.rs, #102). */
    brightnessAll: boolean;
    /** How far one wheel notch over the brightness slider moves it, in percent (overview/brightness.ts, #102). */
    brightnessStep: BrightnessStep;
    /** Distance of the capsule from the top edge of the monitor in CSS px at 100 % (set by dragging or in the settings, 0 to 8000). */
    y: number;
    /** Smooth concave flare ears at the top of the notch joining the screen bezel (notch idle/open only). */
    ears: boolean;
    /** Ear curvature radius in CSS px (8 to 24, default 13). */
    earRadius: number;
    /** Rising orb birth animation ("Naissance") on initial launch sequence. */
    birthAnimation: boolean;
    hoverPeek: boolean;
    satelliteBubble: boolean;
    rimPreset: RimPreset;
    rimThickness: number;
    rimGlow: number;
    rimEffect: RimEffect;
    rimSpeed: number;
    rimCustomStart: string;
    rimCustomEnd: string;
    frostedGlass: boolean;
    glassOpacity: number;
    surfaceSheen: boolean;
    refractiveHighlight: boolean;
    chargerAnimation: "cinematic" | "subtle" | "off";
    dockMagnifyDots: boolean;
    panelWidth: number;
    panelHeight: number;
    panelMinWidth: number;
    panelMaxHeight: number;
    tabTuck: boolean;
    tuckStyle: "line" | "eyes";
    tabStripImmunity: boolean;
    immunityHeight: number;
    wheelActivityCycling: boolean;
    pressToPin: boolean;
    notchLocked: boolean;
    lockClickThrough: boolean;
    defaultTab: string;
    ferrofluidStretch: boolean;
    ferrofluidSpikes: boolean;
    dropletBead: boolean;
    idleSag: boolean;
    weatherDrips: boolean;
  };
  /** What the closed notch row shows: which parts, in which order, and their options. */
  closed: ClosedSettings;
  /** Size of the closed notch, capsule and line, and the line's distance from the edge (src/notch/collapsed.ts). */
  closedSize: ClosedSize;
  /** Gaming mode: FPS + load in the closed notch: off, only in fullscreen, or always. */
  gaming: { mode: "off" | "fullscreen" | "on" };
  /** Dots like on iPhone: mic/camera (green) or screen recording (red) in use. */
  privacyDots: boolean;
  /** Discord call in the notch (local RPC, on = Discord tool enabled). The client secret is stored with the secrets. */
  discord: { clientId: string };
  alarm: { sound: AlarmSound; volume: number; duration: AlarmDuration };
  /** Interface language: "system" follows Windows (English when it is not one of src/i18n/core.ts). */
  lang: LanguageSetting;
  /** Temperature and clock format; picked from the Windows region on first start. */
  units: { temp: "c" | "f"; clock: "24" | "12" };
  /**
   * Presentation mode: hides clipboard previews, balances and the vault while sharing
   * the screen. `manual` = switched on by hand, `auto` = on while a recording is detected.
   * `hideFromCapture`: Cupcake's windows stay out of other apps' screen sharing and recordings (src-tauri sharing.rs), off by default.
   */
  presentation: { manual: boolean; auto: boolean; hideFromCapture: boolean };
  /** Check for a new version every 4 hours, anonymously (installs only on click). `count`: the anonymous daily count (src/lib/dailyCount.ts). */
  updates: { auto: boolean; count: boolean };
  /** Look of the big countdown in the Timer tool and the detached timer window; background sound while a focus timer runs, volume 0 to 1. */
  timer: { look: TimerLook; clockLook: ClockLook; color: LookColor; clockColor: LookColor; focusSound: FocusSound; focusVolume: number };
  /** To-do reminders (sound), dates in plain words in the new-task field, the water reminder and the quote line in Overview. */
  /** `search`: Overview's web search line and its engine, or "off". `overview`: which of Overview's other parts show (overview/parts.ts). */
  productivity: { reminderSound: boolean; nlDates: boolean; quotes: boolean; search: SearchSetting; water: WaterConfig; overview: OverviewParts };
  /** Terminal tool: shell, font size in px, start folder ("" = home), end the shell when the notch closes. */
  terminal: { shell: "pwsh" | "powershell" | "cmd"; fontSize: number; startDir: string; endOnClose: boolean };
  /**
   * Music: the lyrics panel in Now Playing is open; the Song title part shows the current lyric line; the closed notch
   * shows only cover and line while synced lyrics play; the player shown whatever else plays (media app ID, null = automatic).
   * Lyrics: the sources in the order they are asked; word-by-word highlighting where the source times words; the source's
   * translation; a translation through the Ask provider for songs without one; romanisation of Japanese, Chinese and Korean.
   * Looks of the equalizer and the progress bar in the Music tool (the closed row keeps its four bars).
   */
  music: {
    lyricsOpen: boolean;
    titleLyrics: boolean;
    /** A title too wide for its part keeps scrolling while the song plays, instead of three laps (#53). */
    titleLoop: boolean;
    notchLyrics: boolean;
    pinned: string | null;
    lyricSources: LyricSourceSetting[];
    lyricWords: boolean;
    lyricTranslation: boolean;
    lyricRoman: boolean;
    /** The closed notch's lyric line in Latin letters instead of as sung, where it has a romanisation (issue #10). */
    closedRoman: boolean;
    /** The Music tool's whole panel shows the cover behind it, blurred and darkened (NowPlayingView CoverBackdrop). */
    coverBackground: boolean;
    /** The closed notch's lyric line translated instead of as sung, where the song has a translation. */
    closedTranslation: boolean;
    /** Lyrics translated on this computer into Cupcake's language, with downloaded models (offline.ts). */
    offlineTranslation: boolean;
    /** The language to translate into ("" = Cupcake's own, offline.ts `targetOf`). */
    offlineTarget: string;
    eqStyle: "bars" | "spectrum" | "wave";
    progressStyle: "line" | "wavy";
  };
  /** Panel theme, custom themes and the day and night switch (src/features/themes). */
  themes: ThemeSettings;
  /**
   * Hardware tool: colours of the readings, the GPU shown (adapter name, "" = automatic: the busiest; index among adapters of that name), process ranking,
   * and how many seconds apart it reads while shown.
   */
  system: { colors: ColorScheme; gpu: string; gpuIndex: number; sort: "cpu" | "mem"; interval: Interval };
  /**
   * App launcher: pinned apps, `null` until the first app list arrives, which pins the detected
   * AI apps once. `hotkeys`: the first six on Alt+1 to Alt+6, opt-in (other apps lose those keys).
   * `hotkeyOffer`: the opt-in under the tiles, until its × hides it for good (the switch stays in Settings).
   */
  launcher: { favorites: Favorite[] | null; hotkeys: boolean; hotkeyOffer: boolean; iconSize: LauncherIconSize; names: boolean };
  /** GitHub activity: the public username. An optional token is stored with the secrets. */
  /** `repo`: the repo the GitHub widget's Overview reads (`owner/name`); empty for all of `user`'s own. */
  github: { user: string; repo: string };
  /** LeetCode activity: the public username. */
  leetcode: { user: string };
  /** The zone the bar's Cloudflare widget reads, with its name and account for the dashboard and the Workers; the token is with the secrets. */
  cloudflare: CloudflareZone;
  /** Calendar: ICS links and CalDAV accounts (the link or app password is stored with the secrets), the notice before an event, the next-event part's horizon. */
  calendar: CalendarSettings;
  /** Live notices: Windows notifications and cupcake-notify in the closed notch, with per-app rules and quiet hours. */
  notices: NoticeSettings;
  /** Window behaviour: full-screen and app rules, shortcuts, panel sizes and scale, close delay, mouse (src/features/window). */
  behavior: WindowSettings;
  /** The screen edge the notch and the line hang from, and whether from the screen's edge or the taskbar's (the capsule floats on the top frame). */
  dock: Dock;
  /**
   * Capture tool: what a screenshot takes ("all" or a monitor id), the recording source
   * (null = primary monitor), frame rate, microphone and system audio, and whether new
   * screenshots also go on the Shelf, and whether Windows' yellow frame marks what is recorded.
   */
  capture: { shotTarget: string; source: string | null; fps: 30 | 60; mic: boolean; system: boolean; shelf: boolean; border: boolean };
  /** Recorder tool: which inputs a sound-only recording takes, and whether its note on consent was read. */
  recorder: { mic: boolean; system: boolean; noted: boolean };
  /** Camera tool: the camera picked by its deviceId ("" = the first one) and whether the picture is mirrored. */
  camera: { deviceId: string; mirror: boolean };
  /** First-run setup (src/features/setup) finished or skipped. Settings saved without the field come from an older version, which counts as done. */
  setup: { done: boolean };
  /** Clipboard tool: the small chip that decodes a JWT, Unix time, Base64, UUID, JSON, colour or tracking link on an entry. Only visual, on by default. */
  clipChips: boolean;
  /** Clipboard tool: a click on an entry also pastes it into the app that had the keyboard before the notch opened (clipboard.rs). Off by default: it changes what a click does. */
  clipPaste: boolean;
  acoustics: {
    enabled: boolean;
    volume: number;
    mechanicalClicks: boolean;
    springWhoosh: boolean;
    chimes: boolean;
  };
  /** Translate tool: the target language ("" = Cupcake's own) and whether the provider set in Ask may translate a pair with no model on this PC. Off by default: the text would leave the PC. */
  translate: { target: string; provider: boolean };
  /** Cupcake's bar in place of Windows' taskbar (Windows only, off by default): its zones, size, background and pinned apps (src/features/taskbar). */
  taskbar: TaskbarSettings;
  /** Screen Time records which app is in front, per hour, only on this PC and only once turned on (src/features/screentime). */
  screenTime: { on: boolean };
  /** The Wallpapers tool: its source, its folder, the fit and the automatic change (src/features/wallpapers). */
  wallpapers: WallpaperSettings;
  /** The Files tool (Windows): the folder its results go to, "" for beside the originals (src/features/files). */
  files: { outDir: string };
  /** The Pomelo wheel (Windows, not in the Store build): a separate program Cupcake starts while this is on (src/features/pomelo). */
  pomelo: { wheel: boolean };
  /** Native extensions toggles: independent enablement state per extension ID. */
  extensions: Record<string, boolean>;
}

export const EXTENSION_DEFAULTS: Record<string, boolean> = {
  downloader: true,
  ferrofluid: true,
  "capture-annotation": true,
  "acoustic-feedback": true,
  "notices-pro": true,
  "satellite-bubble": true,
  "privacy-inspector": true,
  "plugin-marketplace": true,
};

export function normalizeExtensions(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== "object") return { ...EXTENSION_DEFAULTS };
  const out: Record<string, boolean> = { ...EXTENSION_DEFAULTS };
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "boolean") out[k] = v;
  }
  return out;
}

const defaults: Settings = {
  openMode: "hover",
  hoverDelay: "normal",
  tools: TOOL_IDS.map((id) => ({ id, enabled: !DEFAULT_OFF.has(id) })),
  trading: { env: "live", base: "" },
  usage: { claude: true, codex: true, gemini: true, cursor: false, openrouter: false, deepseek: false, zai: false },
  aiUsage: USAGE_CARDS_DEFAULTS,
  ask: {
    provider: "custom",
    configs: {
      openrouter: { model: "", effort: "medium", baseUrl: "" },
      openai: { model: "", effort: "off", baseUrl: "" },
      anthropic: { model: "claude-opus-5-5", effort: "medium", baseUrl: "" },
      custom: { model: "", effort: "off", baseUrl: "" },
    },
  },
  weather: null,
  rainRadius: 15,
  display: {
    visibility: "always", monitor: null, monitorMode: "chosen", offset: 0, focusStyle: "dim", focusClicks: false, idleStyle: "notch", lineColor: "notch", keepMotion: false, brightnessAll: false, brightnessStep: BRIGHTNESS_STEP_DEFAULT, y: 5, ears: true, earRadius: 13, birthAnimation: true, hoverPeek: true, satelliteBubble: true,
    rimPreset: "none", rimThickness: 1.0, rimGlow: 0, rimEffect: "none", rimSpeed: 1.0, rimCustomStart: "#60a5fa", rimCustomEnd: "#c084fc",
    frostedGlass: false, glassOpacity: 75, surfaceSheen: true, refractiveHighlight: true,
    chargerAnimation: "cinematic", dockMagnifyDots: true,
    panelWidth: 640, panelHeight: 350, panelMinWidth: 640, panelMaxHeight: 350,
    tabTuck: false, tuckStyle: "eyes",
    tabStripImmunity: true, immunityHeight: 40,
    wheelActivityCycling: true, pressToPin: false,
    notchLocked: false, lockClickThrough: false, defaultTab: "",
    ferrofluidStretch: true, ferrofluidSpikes: true, dropletBead: true, idleSag: true, weatherDrips: true
  },
  closed: CLOSED_DEFAULTS,
  closedSize: CLOSED_SIZE_DEFAULTS,
  gaming: { mode: "off" },
  privacyDots: false,
  discord: { clientId: "" },
  alarm: { sound: "chime", volume: 0.7, duration: 5 },
  lang: "system",
  units: regionUnits(),
  presentation: { manual: false, auto: true, hideFromCapture: false },
  updates: { auto: true, count: true },
  timer: { look: "clean", clockLook: "standard", color: "orange", clockColor: "white", focusSound: "off", focusVolume: 0.3 },
  productivity: { reminderSound: true, nlDates: true, quotes: false, search: "off", water: WATER_DEFAULTS, overview: OVERVIEW_PARTS_DEFAULT },
  terminal: { shell: "pwsh", fontSize: 13, startDir: "", endOnClose: false },
  music: {
    lyricsOpen: false,
    titleLyrics: false,
    titleLoop: false,
    notchLyrics: false,
    pinned: null,
    lyricSources: LYRIC_SOURCE_DEFAULTS,
    lyricWords: true,
    lyricTranslation: true,
    lyricRoman: false,
    closedRoman: false,
    coverBackground: false,
    closedTranslation: false,
    offlineTranslation: false,
    offlineTarget: "",
    eqStyle: "bars",
    progressStyle: "line",
  },
  themes: THEME_DEFAULTS,
  system: { colors: "calm", gpu: "", gpuIndex: 0, sort: "cpu", interval: 1 },
  launcher: { favorites: null, hotkeys: false, hotkeyOffer: true, iconSize: "medium", names: true },
  github: { user: "", repo: "" },
  leetcode: { user: "" },
  cloudflare: { zone: "", zoneName: "", account: "" },
  calendar: CALENDAR_DEFAULTS,
  notices: NOTICE_DEFAULTS,
  behavior: WINDOW_DEFAULTS,
  dock: DOCK_DEFAULTS,
  capture: { shotTarget: "all", source: null, fps: 30, mic: false, system: true, shelf: false, border: true },
  recorder: { mic: true, system: true, noted: false },
  camera: { deviceId: "", mirror: true },
  setup: { done: false },
  clipChips: true,
  clipPaste: false,
  acoustics: {
    enabled: true,
    volume: 0.5,
    mechanicalClicks: true,
    springWhoosh: true,
    chimes: true,
  },
  translate: { target: "", provider: false },
  taskbar: TASKBAR_DEFAULTS,
  screenTime: { on: false },
  wallpapers: WALLPAPER_DEFAULTS,
  files: { outDir: "" },
  pomelo: { wheel: false },
  extensions: EXTENSION_DEFAULTS,
};

/** °F and 12 h where the Windows region uses them (US & co.), otherwise °C and 24 h. */
function regionUnits(): Settings["units"] {
  const loc = navigator.language || "en-US";
  let region = "";
  let cycle: string | undefined;
  try {
    region = new Intl.Locale(loc).maximize().region ?? "";
    cycle = new Intl.DateTimeFormat(loc, { hour: "numeric" }).resolvedOptions().hourCycle;
  } catch {
    // Unknown locale → metric, 24 h.
  }
  return {
    temp: ["US", "LR", "MM", "BS", "BZ", "KY", "PW", "FM", "MH"].includes(region) ? "f" : "c",
    clock: cycle === "h12" || cycle === "h11" ? "12" : "24",
  };
}

export const hoverDelayMs: Record<Settings["hoverDelay"], number> = { fast: 90, normal: 220, patient: 480 };

/** No settings saved yet = fresh install (read before the store writes its defaults). */
export const firstRun = (() => {
  try {
    return localStorage.getItem("notch:settings") === null;
  } catch {
    return false;
  }
})();

export const settings = createStore<Settings>(defaults, { persist: "settings" });

// Fill in settings from older versions: new fields + append new tools.
try {
  settings.set(migrate);
  setAcousticsProvider(() => settings.get().acoustics);
} catch {
  // A saved value of the wrong shape must not stop the app from loading: keep it aside and start from the defaults.
  setAside("notch:settings", localStorage.getItem("notch:settings"));
  settings.set(defaults);
}

/** Crest's bar is on. Windows only: a Mac, which has no bar, never reads it on from a restored backup. */
export function barOn(s: Settings): boolean {
  return s.taskbar.enabled && !noWinApis;
}

/** The screen edge Crest's bar takes while it is on, null while it is off. */
export function barEdge(s: Settings): "bottom" | "top" | null {
  return barOn(s) ? s.taskbar.position : null;
}

/** The notch leaves the bar's edge to Crest's bar (edge.ts dockBesideBar), as the settings load (a restored backup too) and on every update (the bar turned on or moved). */
function besideBar(s: Settings): Settings {
  return { ...s, dock: dockBesideBar(s.dock, barEdge(s)) };
}

function migrate({ language: _old, ...s }: Settings & { language?: unknown }): Settings {
  const known = new Set<string>(TOOL_IDS);
  // Plugin tools stay; src/features/plugins/store.ts drops those no longer installed once it has read the list.
  const tools = (s.tools ?? []).filter((t) => known.has(t.id) || /^plugin:[a-z0-9-]{3,32}$/.test(t.id));
  for (const id of TOOL_IDS) {
    if (tools.some((t) => t.id === id)) continue;
    // Overview is the start page, so put it first for existing installs.
    if (id === "overview") tools.unshift({ id, enabled: true });
    else tools.push({ id, enabled: !DEFAULT_OFF.has(id) });
  }
  return besideBar({
    ...defaults,
    ...s,
    // The old `language` was forced to English, never a choice: those settings start from the system language.
    lang: s.lang === "system" || isLanguage(s.lang) ? s.lang : "system",
    tools,
    trading: { ...defaults.trading, ...s.trading },
    usage: { ...defaults.usage, ...s.usage },
    aiUsage: normalizeCards(s.aiUsage),
    // A saved y that is not a finite number (null, a string) would place the capsule nowhere; a Mac has no Follow or All modes (an older build offered them).
    display: {
      ...defaults.display,
      ...s.display,
      focusStyle: s.display?.focusStyle === "line" ? "line" : "dim",
      // Linux has no click-through to go with it (the pointer is not polled there, see linux/input.rs).
      focusClicks: !isLinux && s.display?.focusClicks === true,
      lineColor: normalizeLineColor(s.display?.lineColor),
      keepMotion: s.display?.keepMotion === true,
      brightnessAll: s.display?.brightnessAll === true,
      brightnessStep: normalizeBrightnessStep(s.display?.brightnessStep),
      y: fitCapsuleTop(s.display?.y),
      monitorMode: noWinApis ? "chosen" : normalizeMonitorMode(s.display?.monitorMode),
      ears: typeof s.display?.ears === "boolean" ? s.display.ears : defaults.display.ears,
      earRadius:
        typeof s.display?.earRadius === "number" && Number.isFinite(s.display.earRadius)
          ? Math.max(8, Math.min(24, Math.round(s.display.earRadius)))
          : defaults.display.earRadius,
      birthAnimation: typeof s.display?.birthAnimation === "boolean" ? s.display.birthAnimation : defaults.display.birthAnimation,
      hoverPeek: typeof s.display?.hoverPeek === "boolean" ? s.display.hoverPeek : defaults.display.hoverPeek,
      satelliteBubble: typeof s.display?.satelliteBubble === "boolean" ? s.display.satelliteBubble : defaults.display.satelliteBubble,
      rimPreset: ["none", "silver", "aurora", "cyberpunk", "gold", "crimson", "emerald", "violet", "sunset", "ice", "rgb", "custom"].includes(s.display?.rimPreset as string)
        ? (s.display!.rimPreset as RimPreset)
        : ((s.display?.rimPreset as unknown as string) === "frosted" ? "silver" : defaults.display.rimPreset),
      rimThickness:
        typeof s.display?.rimThickness === "number" && Number.isFinite(s.display.rimThickness)
          ? Math.max(0.5, Math.min(6.0, s.display.rimThickness))
          : defaults.display.rimThickness,
      rimGlow:
        typeof s.display?.rimGlow === "number" && Number.isFinite(s.display.rimGlow)
          ? Math.max(0, Math.min(100, Math.round(s.display.rimGlow)))
          : defaults.display.rimGlow,
      rimEffect: ["none", "breathing", "wave", "zoom", "shifting", "neon"].includes(s.display?.rimEffect as string)
        ? (s.display!.rimEffect as RimEffect)
        : defaults.display.rimEffect,
      rimSpeed:
        typeof s.display?.rimSpeed === "number" && Number.isFinite(s.display.rimSpeed)
          ? Math.max(0.5, Math.min(3.0, s.display.rimSpeed))
          : defaults.display.rimSpeed,
      rimCustomStart: typeof s.display?.rimCustomStart === "string" ? s.display.rimCustomStart : defaults.display.rimCustomStart,
      rimCustomEnd: typeof s.display?.rimCustomEnd === "string" ? s.display.rimCustomEnd : defaults.display.rimCustomEnd,
      frostedGlass: typeof s.display?.frostedGlass === "boolean" ? s.display.frostedGlass : defaults.display.frostedGlass,
      glassOpacity:
        typeof s.display?.glassOpacity === "number" && Number.isFinite(s.display.glassOpacity)
          ? Math.max(20, Math.min(95, Math.round(s.display.glassOpacity)))
          : defaults.display.glassOpacity,
      surfaceSheen: typeof s.display?.surfaceSheen === "boolean" ? s.display.surfaceSheen : defaults.display.surfaceSheen,
      refractiveHighlight:
        typeof s.display?.refractiveHighlight === "boolean" ? s.display.refractiveHighlight : defaults.display.refractiveHighlight,
      chargerAnimation: ["cinematic", "subtle", "off"].includes(s.display?.chargerAnimation as string)
        ? (s.display!.chargerAnimation as "cinematic" | "subtle" | "off")
        : defaults.display.chargerAnimation,
      dockMagnifyDots: typeof s.display?.dockMagnifyDots === "boolean" ? s.display.dockMagnifyDots : defaults.display.dockMagnifyDots,
      panelWidth:
        typeof s.display?.panelWidth === "number" && Number.isFinite(s.display.panelWidth)
          ? Math.max(640, Math.min(880, Math.round(s.display.panelWidth)))
          : typeof s.display?.panelMinWidth === "number" && Number.isFinite(s.display.panelMinWidth)
          ? Math.max(640, Math.min(880, Math.round(s.display.panelMinWidth)))
          : defaults.display.panelWidth,
      panelHeight:
        typeof s.display?.panelHeight === "number" && Number.isFinite(s.display.panelHeight)
          ? Math.max(350, Math.min(800, Math.round(s.display.panelHeight)))
          : typeof s.display?.panelMaxHeight === "number" && Number.isFinite(s.display.panelMaxHeight)
          ? Math.max(350, Math.min(800, Math.round(s.display.panelMaxHeight)))
          : defaults.display.panelHeight,
      panelMinWidth:
        typeof s.display?.panelWidth === "number" && Number.isFinite(s.display.panelWidth)
          ? Math.max(640, Math.min(880, Math.round(s.display.panelWidth)))
          : typeof s.display?.panelMinWidth === "number" && Number.isFinite(s.display.panelMinWidth)
          ? Math.max(640, Math.min(880, Math.round(s.display.panelMinWidth)))
          : defaults.display.panelMinWidth,
      panelMaxHeight:
        typeof s.display?.panelHeight === "number" && Number.isFinite(s.display.panelHeight)
          ? Math.max(350, Math.min(800, Math.round(s.display.panelHeight)))
          : typeof s.display?.panelMaxHeight === "number" && Number.isFinite(s.display.panelMaxHeight)
          ? Math.max(350, Math.min(800, Math.round(s.display.panelMaxHeight)))
          : defaults.display.panelMaxHeight,
      tabTuck: typeof s.display?.tabTuck === "boolean" ? s.display.tabTuck : defaults.display.tabTuck,
      tuckStyle: ["line", "eyes"].includes(s.display?.tuckStyle as string)
        ? (s.display!.tuckStyle as "line" | "eyes")
        : defaults.display.tuckStyle,
      tabStripImmunity: typeof s.display?.tabStripImmunity === "boolean" ? s.display.tabStripImmunity : defaults.display.tabStripImmunity,
      immunityHeight:
        typeof s.display?.immunityHeight === "number" && Number.isFinite(s.display.immunityHeight)
          ? Math.max(20, Math.min(80, Math.round(s.display.immunityHeight)))
          : defaults.display.immunityHeight,
      wheelActivityCycling: typeof s.display?.wheelActivityCycling === "boolean" ? s.display.wheelActivityCycling : defaults.display.wheelActivityCycling,
      pressToPin: typeof s.display?.pressToPin === "boolean" ? s.display.pressToPin : defaults.display.pressToPin,
      notchLocked: typeof s.display?.notchLocked === "boolean" ? s.display.notchLocked : defaults.display.notchLocked,
      lockClickThrough: typeof s.display?.lockClickThrough === "boolean" ? s.display.lockClickThrough : defaults.display.lockClickThrough,
      defaultTab: typeof s.display?.defaultTab === "string" ? s.display.defaultTab : defaults.display.defaultTab,
      ferrofluidStretch: typeof s.display?.ferrofluidStretch === "boolean" ? s.display.ferrofluidStretch : defaults.display.ferrofluidStretch,
      ferrofluidSpikes: typeof s.display?.ferrofluidSpikes === "boolean" ? s.display.ferrofluidSpikes : defaults.display.ferrofluidSpikes,
      dropletBead: typeof s.display?.dropletBead === "boolean" ? s.display.dropletBead : defaults.display.dropletBead,
      idleSag: typeof s.display?.idleSag === "boolean" ? s.display.idleSag : defaults.display.idleSag,
      weatherDrips: typeof s.display?.weatherDrips === "boolean" ? s.display.weatherDrips : defaults.display.weatherDrips,
    },
    gaming: { ...defaults.gaming, ...s.gaming },
    discord: { ...defaults.discord, ...s.discord },
    alarm: { ...defaults.alarm, ...s.alarm },
    units: { ...defaults.units, ...s.units },
    rainRadius: normalizeRainRadius(s.rainRadius),
    presentation: { ...defaults.presentation, ...s.presentation },
    updates: { ...defaults.updates, ...s.updates },
    timer: {
      ...defaults.timer,
      ...s.timer,
      look: normalizeLook(s.timer?.look),
      clockLook: normalizeClockLook(s.timer?.clockLook),
      color: normalizeLookColor(s.timer?.color, "orange"),
      clockColor: normalizeLookColor(s.timer?.clockColor, "white"),
      focusSound: normalizeFocusSound(s.timer?.focusSound),
    },
    productivity: {
      ...defaults.productivity,
      ...s.productivity,
      search: normalizeSearch(s.productivity?.search),
      water: normalizeWater(s.productivity?.water),
      overview: normalizeOverviewParts(s.productivity?.overview, noWinApis),
    },
    terminal: { ...defaults.terminal, ...s.terminal },
    music: { ...defaults.music, ...s.music, lyricSources: normalizeSources(s.music?.lyricSources) },
    // Coloured icons moved from Hardware (closed-row readings only) to Themes (the whole app).
    themes: normalizeThemeSettings(s.themes, legacyIconColors(s.system)),
    system: (({ iconColors: _moved, ...rest }: Partial<Settings["system"]> & { iconColors?: unknown }) => ({ ...defaults.system, ...rest, interval: normalizeInterval(rest.interval) }))(s.system ?? {}),
    // Only an explicit opt-in turns the keys on; an older saved `shortcuts: true` does not.
    launcher: {
      favorites: normalizeFavorites(s.launcher?.favorites),
      hotkeys: s.launcher?.hotkeys === true,
      hotkeyOffer: s.launcher?.hotkeyOffer !== false,
      iconSize: normalizeIconSize(s.launcher?.iconSize),
      names: s.launcher?.names !== false,
    },
    github: { ...defaults.github, ...s.github, repo: typeof s.github?.repo === "string" ? s.github.repo : "" },
    leetcode: { ...defaults.leetcode, ...s.leetcode },
    cloudflare: normalizeCloudflare(s.cloudflare),
    calendar: normalizeCalendar(s.calendar),
    capture: { ...defaults.capture, ...s.capture },
    recorder: { ...defaults.recorder, ...s.recorder },
    camera: { ...defaults.camera, ...s.camera },
    closed: normalizeClosed(s.closed),
    closedSize: normalizeClosedSize(s.closedSize),
    notices: normalizeNotices(s.notices),
    ask: migrateAsk(s.ask),
    // Only an explicit true sends text to the provider.
    translate: { target: typeof s.translate?.target === "string" ? s.translate.target : "", provider: s.translate?.provider === true },
    behavior: normalizeWindow(s.behavior, s.display?.visibility),
    dock: normalizeDock(s.dock),
    // Only a fresh install starts from the defaults (done: false); settings saved by 0.2.x have no `setup` and never see it.
    setup: { done: s.setup ? s.setup.done === true : true },
    acoustics: {
      ...defaults.acoustics,
      ...s.acoustics,
      volume: typeof s.acoustics?.volume === "number" && !isNaN(s.acoustics.volume) ? Math.max(0, Math.min(1, s.acoustics.volume)) : defaults.acoustics.volume,
      enabled: typeof s.acoustics?.enabled === "boolean" ? s.acoustics.enabled : defaults.acoustics.enabled,
      mechanicalClicks: typeof s.acoustics?.mechanicalClicks === "boolean" ? s.acoustics.mechanicalClicks : defaults.acoustics.mechanicalClicks,
      springWhoosh: typeof s.acoustics?.springWhoosh === "boolean" ? s.acoustics.springWhoosh : defaults.acoustics.springWhoosh,
      chimes: typeof s.acoustics?.chimes === "boolean" ? s.acoustics.chimes : defaults.acoustics.chimes,
    },
    taskbar: normalizeTaskbar(s.taskbar),
    // Only an explicit true records: the switch is the consent.
    screenTime: { on: s.screenTime?.on === true },
    wallpapers: normalizeWallpapers(s.wallpapers),
    files: { outDir: typeof s.files?.outDir === "string" ? s.files.outDir : "" },
    // Only an explicit true starts a process.
    pomelo: { wheel: s.pomelo?.wheel === true },
    extensions: normalizeExtensions(s.extensions),
  });
}

/** Migrates the old shape ({ provider: "demo", model }) and adds missing providers. */
function migrateAsk(old: Partial<Settings["ask"]> | undefined): Settings["ask"] {
  const known = Object.keys(defaults.ask.configs) as AskProvider[];
  const provider = old?.provider && known.includes(old.provider) ? old.provider : defaults.ask.provider;
  const configs = { ...defaults.ask.configs };
  for (const p of known) configs[p] = { ...defaults.ask.configs[p], ...old?.configs?.[p] };
  return { provider, configs };
}

export function updateAsk(provider: AskProvider, patch: Partial<AskProviderConfig>) {
  settings.set((s) => ({ ...s, ask: { ...s.ask, configs: { ...s.ask.configs, [provider]: { ...s.ask.configs[provider], ...patch } } } }));
}

export function updateSettings(patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) {
  settings.set((s) => besideBar({ ...s, ...(typeof patch === "function" ? patch(s) : patch) }));
}
