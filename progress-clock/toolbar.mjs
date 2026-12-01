import { defaults, dayProgress, workdayProgress } from "./clock.mjs";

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
    context.strokeStyle = dark ? "#27e6cc" : "#007669";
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
  const percent = Math.round(progress.percent ?? 0);
  await chrome.action.setIcon({
    imageData: Object.fromEntries([16, 24, 32].map(size => [size, drawIcon(size, dark, percent)]))
  });
}

function refresh() {
  updates = updates.then(updateIcon).catch(error => console.error("Could not update toolbar icon", error));
}

chrome.runtime.onInstalled.addListener(refresh);
chrome.runtime.onStartup.addListener(refresh);
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === progressAlarm) refresh();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.theme || changes.mode || changes.schedule)) refresh();
});
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "system-theme-changed" && sender.url === monitorUrl) refresh();
});
