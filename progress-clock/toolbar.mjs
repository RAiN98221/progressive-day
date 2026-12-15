import { defaults, dayProgress, workdayProgress, progressColorStops, duration, formatTime } from "./clock.mjs";
import { alarmPrefix, alarmSounds, defaultAlarmSound, nextAlarmTime, syncBeepAlarms } from "./alarms.mjs";

const monitor = "theme-monitor.html";
const monitorUrl = chrome.runtime.getURL(monitor);
const progressAlarm = "day-progress";
let updates = Promise.resolve();

function drawIcon(size, dark, percent) {
  const context = new OffscreenCanvas(size, size).getContext("2d");
  context.scale(size / 16, size / 16);
  context.fillStyle = dark ? "#0e1b2b" : "#e0edf5";
  context.beginPath();
  context.roundRect(0, 0, 16, 16, 2.5);
  context.fill();

  const top = -Math.PI / 2;
  const turn = 2 * Math.PI;
  context.lineWidth = 2.5;
  context.strokeStyle = dark ? "#546b82" : "#a1b8c9";
  context.beginPath();
  context.arc(8, 8, 6, top, top + turn);
  context.stroke();
  if (percent > 0) {
    // A solid ring in the current progress colour (the gradient's end stop).
    const stops = progressColorStops(percent, dark);
    context.strokeStyle = stops[stops.length - 1][1];
    context.beginPath();
    context.arc(8, 8, 6, top, top + turn * percent / 100);
    context.stroke();
  }
  return context.getImageData(0, 0, size, size);
}

async function updateIcon() {
  if (!await chrome.alarms.get(progressAlarm)) {
    await chrome.alarms.create(progressAlarm, { periodInMinutes: 1 });
  }
  const { theme, mode, schedule } = await chrome.storage.local.get({
    theme: defaults.theme, mode: defaults.mode, schedule: defaults.schedule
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
  const progress = mode === "workday" ? workdayProgress(now, schedule) : dayProgress(now);
  // Round like the popup so both show the same value and colour.
  const percent = Math.round(Math.max(0, Math.min(100, progress.percent ?? 0)));
  await chrome.action.setIcon({
    imageData: Object.fromEntries([16, 24, 32].map(size => [size, drawIcon(size, dark, percent)]))
  });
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

// A one-line summary like the popup caption, e.g. "60% of today · 9h 36m until midnight".
function alarmSummary(now, mode, schedule, hour12) {
  if (mode !== "workday") {
    const { percent, end } = dayProgress(now);
    return `${Math.round(percent)}% of today · ${duration(end - now)} until midnight`;
  }
  const progress = workdayProgress(now, schedule);
  if (progress.state === "working" || progress.state === "break") {
    return `${Math.round(progress.percent)}% of shift · ${duration(progress.end - now)} until ${formatTime(progress.end, hour12)}`;
  }
  if (progress.state === "finished") return "Shift complete";
  return progress.next ? `Next shift starts ${formatTime(progress.next, hour12)}` : "No shift scheduled";
}

// Show a desktop notification for the alarm, and open the popup too when a
// Chrome window is in front. openPopup rejects without a focused window (and
// before Chrome 127), so it is best effort; the notification always shows.
async function showAlarm(name, scheduledTime) {
  const { mode, schedule, hour12 } = await chrome.storage.local.get({
    mode: defaults.mode, schedule: defaults.schedule, hour12: defaults.hour12
  });
  await chrome.notifications.create(name, {
    type: "basic",
    iconUrl: "icon.png",
    title: `Alarm · ${formatTime(new Date(scheduledTime), hour12)}`,
    message: alarmSummary(new Date(), mode, schedule, hour12),
    buttons: [{ title: "Dismiss" }],
    requireInteraction: true,
    silent: true // The alarm sound plays separately.
  });
  await chrome.action.openPopup().catch(() => {});
}

// Bring Chrome forward and open the popup when the notification is clicked.
async function openPopupFromNotification(id) {
  await chrome.notifications.clear(id);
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
chrome.notifications.onButtonClicked.addListener(id => {
  if (id.startsWith(alarmPrefix)) chrome.notifications.clear(id);
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.theme || changes.mode || changes.schedule)) refresh();
  if (area === "local" && changes.alarmTimes) enqueue(syncBeepAlarms);
});
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "system-theme-changed" && sender.url === monitorUrl) refresh();
});
