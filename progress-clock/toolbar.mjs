import { defaults, dayProgress, workdayProgress, progressColorStops } from "./clock.mjs";
import { alarmPrefix, nextAlarmTime, syncBeepAlarms } from "./alarms.mjs";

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
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [monitorUrl]
  });
  let dark = theme === "dark";
  if (theme === "system") {
    if (!contexts.length) {
      await chrome.offscreen.createDocument({
        url: monitor,
        reasons: ["MATCH_MEDIA"],
        justification: "Match the toolbar icon to the system color scheme."
      });
    }
    dark = await chrome.runtime.sendMessage({ type: "read-system-theme" });
  } else if (contexts.length) {
    await chrome.offscreen.closeDocument();
  }
  const now = new Date();
  const progress = mode === "workday" ? workdayProgress(now, schedule) : dayProgress(now);
  // Round like the popup so both show the same value and colour.
  const percent = Math.round(Math.max(0, Math.min(100, progress.percent ?? 0)));
  await chrome.action.setIcon({
    imageData: Object.fromEntries([16, 24, 32].map(size => [size, drawIcon(size, dark, percent)]))
  });
}

function refresh() {
  enqueue(updateIcon);
}

function enqueue(operation) {
  const result = updates.then(operation);
  updates = result.catch(error => console.error("Progressive Day background operation failed", error));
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
      if (!await chrome.runtime.sendMessage({ type: "play-beep" })) throw new Error("Alarm audio could not play");
    } finally {
      await chrome.offscreen.closeDocument();
    }
  } finally {
    refresh();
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
    if (now - alarm.scheduledTime <= 5 * 60 * 1000) await playBeep();
  });
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.theme || changes.mode || changes.schedule)) refresh();
  if (area === "local" && changes.alarmTimes) enqueue(syncBeepAlarms);
});
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "system-theme-changed" && sender.url === monitorUrl) refresh();
});
