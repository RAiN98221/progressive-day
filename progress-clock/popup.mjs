import { defaults, dayProgress, workdayProgress, duration, formatTime, progressColorStops } from "./clock.mjs";

const byId = id => document.getElementById(id);
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const controls = [...document.querySelectorAll("input[name=mode]")];
let preferences = { ...defaults };
const states = { setup: "Set a schedule to see workday progress", break: "On break",
  before: "Work hasn’t started", finished: "Shift complete", off: "Day off" };

function render() {
  const now = new Date();
  const day = preferences.mode !== "workday";
  const time = value => formatTime(value, preferences.hour12);
  const result = day ? dayProgress(now) : workdayProgress(now, preferences.schedule);
  const remaining = value => duration(value - now);
  let message = "";
  if (day) message = `${remaining(result.end)} until midnight`;
  else if (result.state === "working") message = `${remaining(result.end)} until ${time(result.end)}`;
  else if (result.state === "break") message = `Resumes in ${remaining(result.resume)}`;
  else if (result.next) {
    const next = new Date(result.next);
    const sameDay = next.toDateString() === now.toDateString();
    const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(next);
    const start = `${sameDay ? "" : weekday + " "}${time(next)}`;
    message = result.state === "before" ? `Starts at ${start} · in ${remaining(next)}` : `Next shift · ${start}`;
  }
  document.documentElement.dataset.theme = preferences.theme;
  controls.forEach(control => { control.checked = control.value === preferences.mode; });
  byId("now").textContent = formatTime(now, preferences.hour12, { seconds: true });
  byId("now").dateTime = now.toISOString();
  const state = states[result.state];
  byId("state").hidden = !state;
  byId("state").textContent = state ?? "";
  byId("setup").hidden = result.state !== "setup";
  byId("progress").hidden = result.percent === undefined;
  const percent = Math.round(result.percent ?? 0);
  byId("percent").textContent = `${percent}%`;
  byId("unit").textContent = day ? "of today" : "of shift";
  byId("meter").setAttribute("aria-label", day ? "Day progress" : "Workday progress");
  byId("meter").setAttribute("aria-valuenow", percent);
  const fill = byId("fill");
  fill.style.width = `${percent}%`;
  const dark = preferences.theme === "dark" || (preferences.theme === "system" && systemDark.matches);
  if (percent > 0) {
    const stops = progressColorStops(percent, dark);
    fill.style.backgroundImage = `linear-gradient(to right, ${stops.map(([position, color]) =>
      `${color} ${position * 10000 / percent}%`).join(", ")})`;
  } else {
    fill.style.removeProperty("background-image");
  }
  byId("scale").hidden = !day;
  if (day) byId("noon").style.left = `${result.noon}%`;
  byId("countdown").textContent = message;
  byId("countdown").hidden = !preferences.countdown || !message;
}

function showError(message) {
  byId("error").textContent = message;
  byId("error").hidden = false;
}

async function openSettings() {
  try {
    await chrome.runtime.openOptionsPage();
  } catch {
    showError("Chrome couldn’t open settings. Try again.");
  }
}
byId("settings").addEventListener("click", openSettings);
byId("setup").addEventListener("click", openSettings);

try {
  preferences = await chrome.storage.local.get(defaults);
} catch {
  showError("Saved settings couldn’t be loaded.");
}
render();
setInterval(render, 1000);
window.addEventListener("focus", render);
systemDark.addEventListener("change", render);

for (const control of controls) {
  control.addEventListener("change", async () => {
    const mode = control.value;
    preferences.mode = mode;
    render();
    try {
      await chrome.storage.local.set({ mode });
    } catch {
      showError("The selected mode couldn’t be saved.");
    }
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  for (const [key, change] of Object.entries(changes)) preferences[key] = change.newValue ?? defaults[key];
  render();
});
