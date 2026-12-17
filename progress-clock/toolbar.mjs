import { defaults, dayProgress, workdayProgress, autoDayReason, autoDayTags, progressPercent, progressColor, duration, formatTime } from "./clock.mjs";
import { drawLogo } from "./logo.mjs";
import { alarmPrefix, alarmSounds, defaultAlarmSound, defaultAlarmWindow, nextAlarmTime, syncBeepAlarms } from "./alarms.mjs";

const monitor = "theme-monitor.html";
const monitorUrl = chrome.runtime.getURL(monitor);
const progressAlarm = "day-progress";
let updates = Promise.resolve();

// Five blocks like the popup's bar, lit left to right in the bar's colours,
// on a transparent background. Block widths and gaps are whole pixels at each
// size, so the edges stay sharp.
const blockCount = 5;
const blockSizes = { 16: [2, 1], 24: [3, 1], 32: [4, 2] }; // [width, gap] in pixels

function drawIcon(size, dark, percent) {
  const context = new OffscreenCanvas(size, size).getContext("2d");
  const [width, gap] = blockSizes[size] ?? [Math.floor(size / 7), Math.max(1, Math.round(size / 16))];
  const left = Math.floor((size - blockCount * width - (blockCount - 1) * gap) / 2);
  const top = Math.round(size / 8), height = size - 2 * top;
  for (let index = 0; index < blockCount; index++) {
    const x = left + index * (width + gap);
    const lit = Math.max(0, Math.min(1, percent / (100 / blockCount) - index));
    context.fillStyle = dark ? "#546b82" : "#a1b8c9";
    context.beginPath();
    context.roundRect(x, top, width, height, width / 3);
    context.fill();
    const litHeight = Math.round(height * lit);
    if (litHeight > 0) {
      context.fillStyle = progressColor((index + 0.5) / blockCount, dark);
      context.beginPath();
      context.roundRect(x, top + height - litHeight, width, litHeight, Math.min(width / 3, litHeight / 2));
      context.fill();
    }
  }
  return context.getImageData(0, 0, size, size);
}

// The icon and tooltip redraw just after each minute starts, so a shift's
// start or end shows on time. Chrome won't fire an alarm sooner than 30 s
// from now, so the first one may be the minute after next. A missing or
// drifted alarm (e.g. after the computer slept) is recreated.
const alarmOffset = 500;
async function keepProgressAlarm() {
  const alarm = await chrome.alarms.get(progressAlarm);
  if (alarm && (alarm.scheduledTime - alarmOffset) % 60000 < 2000) return;
  const minute = Math.ceil(Date.now() / 60000) * 60000 + alarmOffset;
  await chrome.alarms.create(progressAlarm, {
    when: minute - Date.now() < 30000 ? minute + 60000 : minute,
    periodInMinutes: 1
  });
}

async function updateIcon() {
  await keepProgressAlarm();
  const { theme, mode, schedule, hour12, autoDay } = await chrome.storage.local.get({
    theme: defaults.theme, mode: defaults.mode, schedule: defaults.schedule, hour12: defaults.hour12, autoDay: defaults.autoDay
  });
  // Chrome allows one offscreen document. Look at whichever is open, not just
  // the theme monitor: an alarm-audio document can be left behind if the worker
  // stopped during playback, and creating the monitor would then throw.
  const [offscreen] = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  const monitorOpen = offscreen?.documentUrl === monitorUrl;
  if (offscreen && (!monitorOpen || theme !== "system")) await chrome.offscreen.closeDocument();
  let dark = theme === "dark";
  if (theme === "system") {
    if (!monitorOpen) {
      await chrome.offscreen.createDocument({
        url: monitor,
        reasons: ["MATCH_MEDIA"],
        justification: "Match the toolbar icon to the system color scheme."
      });
    }
    dark = await readSystemTheme();
  }
  const now = new Date();
  const percent = progressPercent(now, mode, schedule, autoDay);
  await chrome.action.setIcon({
    imageData: Object.fromEntries([16, 24, 32].map(size => [size, drawIcon(size, dark, percent)]))
  });
  // The tooltip shows the time left; it refreshes with the icon, once a minute.
  await chrome.action.setTitle({ title: `Progressive Day\n${progressSummary(now, mode, schedule, hour12, autoDay)}` });
}

// The monitor can miss the first message while its script is still loading, so
// retry briefly, then fall back to light rather than failing the icon update.
async function readSystemTheme() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const dark = await chrome.runtime.sendMessage({ type: "read-system-theme" });
      if (typeof dark === "boolean") return dark;
    } catch {
      // No listener yet; wait and retry.
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  console.warn("Progressive Day could not read the system color scheme; using light");
  return false;
}

function refresh() {
  enqueue(updateIcon);
}

function enqueue(operation, label = operation.name) {
  const result = updates.then(operation);
  // Log the original message and stack: the Errors page otherwise points only
  // at this line, which hides where the failure happened.
  updates = result.catch(error => console.error(
    `Progressive Day ${label || "background operation"} failed: ${error?.message ?? error}\n${error?.stack ?? ""}`
  ));
  return result;
}

async function playBeep() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  // Chrome allows one offscreen document. Restore theme monitoring after audio.
  if (contexts.length) await chrome.offscreen.closeDocument();
  try {
    await chrome.offscreen.createDocument({
      url: "alarm-audio.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Play the sound for a user-configured alarm."
    });
    try {
      const { alarmSound } = await chrome.storage.local.get({ alarmSound: defaultAlarmSound });
      const file = (alarmSounds.find(({ id }) => id === alarmSound) ?? alarmSounds[0]).file;
      if (!await chrome.runtime.sendMessage({ type: "play-beep", file })) throw new Error("Alarm audio could not play");
    } finally {
      await chrome.offscreen.closeDocument();
    }
  } finally {
    refresh();
  }
}

// One line for the toolbar tooltip and the alarm notification,
// e.g. "60% of today · 9h 36m until midnight", or after the shift with autoDay
// on, "Shift done · 75% of today · 6h until midnight".
function progressSummary(now, mode, schedule, hour12, autoDay) {
  const auto = autoDayReason(now, mode, schedule, autoDay);
  if (mode !== "workday" || auto) {
    const { percent, end } = dayProgress(now);
    return `${auto ? `${autoDayTags[auto]} · ` : ""}${Math.round(percent)}% of today · ${duration(end - now)} until midnight`;
  }
  const progress = workdayProgress(now, schedule);
  const percent = `${Math.round(progress.percent ?? 0)}% of shift`;
  if (progress.state === "working") return `${percent} · ${duration(progress.end - now)} until ${formatTime(progress.end, hour12)}`;
  if (progress.state === "break") return `${percent} · On break, back in ${duration(progress.resume - now)} · ends ${formatTime(progress.end, hour12)}`;
  if (progress.state === "setup") return "Set your work hours in Settings";
  const finished = progress.state === "finished" ? "Shift complete · " : "";
  if (!progress.next) return `${finished}No shift scheduled`;
  const next = new Date(progress.next);
  const weekday = next.toDateString() === now.toDateString() ? "" : `${new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(next)} `;
  if (progress.state === "before") return `Starts at ${formatTime(next, hour12)} · in ${duration(next - now)}`;
  return `${finished}Next shift ${weekday}${formatTime(next, hour12)}`;
}

// The alarm window is popup.html?alarm=<alarm name> in a small popup-type
// window. Find the open one, if any.
const alarmPage = `${chrome.runtime.getURL("popup.html")}?alarm=`;
async function findAlarmWindow() {
  const tabs = await chrome.runtime.getContexts({ contextTypes: ["TAB"] });
  return tabs.find(tab => tab.documentUrl?.startsWith(alarmPage));
}

// Open the alarm window at the top right of the last Chrome window, or reuse
// the open one for a newer alarm. The page sizes the window to its content.
async function openAlarmWindow(name) {
  const url = `popup.html?alarm=${encodeURIComponent(name)}`;
  const open = await findAlarmWindow();
  if (open) {
    await chrome.tabs.update(open.tabId, { url });
    await chrome.windows.update(open.windowId, { focused: true });
    return;
  }
  const width = 360;
  let position = {};
  try {
    const last = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
    if (last.state === "normal" || last.state === "maximized") {
      position = { left: last.left + last.width - width - 16, top: last.top + 72 };
    }
  } catch {
    // No browser window: Chrome picks the position.
  }
  const window = await chrome.windows.create({ url, type: "popup", width, height: 320, focused: true, ...position });
  // Windows may refuse to bring the window forward; flash it in the taskbar.
  if (!window.focused) await chrome.windows.update(window.id, { drawAttention: true }).catch(() => {});
}

// Show a desktop notification for the alarm, plus the alarm window (or, with
// that setting off, the toolbar popup). The window covers notifications the
// OS blocks without telling Chrome. openPopup rejects without a focused
// window (and before Chrome 127), so it is best effort.
async function showAlarm(name, scheduledTime) {
  const { mode, schedule, hour12, autoDay, alarmWindow } = await chrome.storage.local.get({
    mode: defaults.mode, schedule: defaults.schedule, hour12: defaults.hour12, autoDay: defaults.autoDay, alarmWindow: defaultAlarmWindow
  });
  try {
    await chrome.notifications.create(name, {
      type: "basic",
      iconUrl: await logoUrl(progressPercent(new Date(), mode, schedule, autoDay)).catch(() => "icon.png"),
      title: `Alarm · ${formatTime(new Date(scheduledTime), hour12)}`,
      message: progressSummary(new Date(), mode, schedule, hour12, autoDay),
      buttons: [{ title: "Dismiss" }],
      requireInteraction: true,
      silent: true // The alarm sound plays separately.
    });
  } finally {
    if (alarmWindow) await openAlarmWindow(name);
    else await chrome.action.openPopup().catch(() => {});
  }
}

// The logo with the current percent, as a data URL for the notification.
async function logoUrl(percent) {
  const canvas = new OffscreenCanvas(128, 128);
  drawLogo(canvas.getContext("2d"), percent);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
  return `data:image/png;base64,${btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""))}`;
}

// Clicking the notification brings the alarm window forward if it is open;
// otherwise it brings Chrome forward and opens the toolbar popup.
async function openPopupFromNotification(id) {
  await chrome.notifications.clear(id);
  const open = await findAlarmWindow();
  if (open) {
    await chrome.windows.update(open.windowId, { focused: true });
    return;
  }
  try {
    const window = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
    await chrome.windows.update(window.id, { focused: true });
    await chrome.action.openPopup({ windowId: window.id });
  } catch {
    // No browser window to open it in, or this Chrome can't open popups.
  }
}

function initialize() {
  enqueue(syncBeepAlarms);
  refresh();
}

chrome.runtime.onInstalled.addListener(initialize);
chrome.runtime.onStartup.addListener(initialize);
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === progressAlarm) refresh();
  if (alarm.name.startsWith(alarmPrefix)) enqueue(async () => {
    const time = alarm.name.slice(alarmPrefix.length);
    const { alarmTimes } = await chrome.storage.local.get({ alarmTimes: [] });
    if (!alarmTimes.includes(time)) return;
    const now = new Date();
    await chrome.alarms.create(alarm.name, { when: nextAlarmTime(time, now) });
    if (now - alarm.scheduledTime > 5 * 60 * 1000) return;
    try {
      await showAlarm(alarm.name, alarm.scheduledTime);
    } finally {
      // A notification failure must not stop the sound.
      await playBeep();
    }
  }, `alarm ${alarm.name}`);
});
chrome.notifications.onClicked.addListener(id => {
  if (id.startsWith(alarmPrefix)) openPopupFromNotification(id);
});
// The notification's Dismiss also closes the alarm window, unless a newer
// alarm has taken the window over.
chrome.notifications.onButtonClicked.addListener(async id => {
  if (!id.startsWith(alarmPrefix)) return;
  await chrome.notifications.clear(id);
  const open = await findAlarmWindow();
  if (open?.documentUrl === alarmPage + encodeURIComponent(id)) await chrome.windows.remove(open.windowId).catch(() => {});
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.theme || changes.mode || changes.schedule || changes.hour12 || changes.autoDay)) refresh();
  if (area === "local" && changes.alarmTimes) enqueue(syncBeepAlarms);
});
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "system-theme-changed" && sender.url === monitorUrl) refresh();
});
