import {
  defaults, dayProgress, workdayProgress, scheduledShifts, duration, formatTime,
  progressColor, timelineBlocksFor, scaleMarks, alarmsBetween
} from "./clock.mjs";
import { alarmPrefix } from "./alarms.mjs";

const byId = id => document.getElementById(id);
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const controls = [...document.querySelectorAll("input[name=mode]")];
let preferences = { ...defaults };
const states = { setup: "Set a schedule to see workday progress", before: "Before work",
  finished: "Shift complete", off: "Day off" };
// Below this many pixels per hour the scale keeps hour labels and half-hour ticks only.
const fineScale = 30;
// In the alarm window (popup.html?alarm=beep:HH:MM) a banner names the alarm.
const alarmName = new URLSearchParams(location.search).get("alarm");
const alarmTime = alarmName?.match(new RegExp(`^${alarmPrefix}(\\d\\d:\\d\\d)$`))?.[1] ?? null;

function element(tag, className, left) {
  const node = document.createElement(tag);
  node.className = className;
  if (left !== undefined) node.style.left = `${left}%`;
  return node;
}

function drawScale(from, to, now, { fold, alarms }) {
  const position = time => 100 * (time - from) / (to - from);
  const perHour = byId("meter").clientWidth * 3600000 / (to - from);
  const fine = fold && perHour >= fineScale;
  const edge = time => fold && (time === from || time === to);
  const nodes = [];
  for (const mark of scaleMarks(from, to, fine ? 10 : 30)) {
    const kind = mark.minute === 0 ? "hour" : mark.minute === 30 ? "half" : "minor";
    const tick = element("span", `tick ${kind}`, position(mark.time));
    tick.classList.toggle("past", mark.time <= now);
    tick.classList.toggle("edge", edge(mark.time));
    nodes.push(tick);
    if (kind === "half" && fine) {
      const half = element("span", "label half", position(mark.time));
      half.textContent = ":30";
      half.classList.toggle("past", mark.time <= now);
      nodes.push(half);
    }
  }
  for (const mark of scaleMarks(from, to, 60)) {
    const label = element("span", "label", position(mark.time));
    // The span's closing midnight reads 24, like the end of a ruler.
    label.textContent = mark.time === to && mark.hour === 0 ? "24" : String(mark.hour);
    label.classList.toggle("past", mark.time <= now);
    label.classList.toggle("edge", edge(mark.time));
    label.classList.toggle("alarm", alarms.includes(mark.time));
    nodes.push(label);
  }
  for (const alarm of alarms) nodes.push(element("span", "tick alarm", position(alarm)));
  byId("scale").classList.toggle("dense", perHour < 16);
  byId("scale").replaceChildren(...nodes);
}

// The current block blinks. Blocks are redrawn every second, so the blink's
// phase comes from the clock; otherwise each redraw would restart it.
const blinkPeriod = 1200;

function drawBlocks(blocks, dark) {
  byId("meter").replaceChildren(...blocks.map(block => {
    const node = element("span", "block");
    if (block.current) {
      node.classList.add("now");
      node.style.animationDuration = `${blinkPeriod}ms`;
      node.style.animationDelay = `-${Date.now() % blinkPeriod}ms`;
    }
    if (block.paused) {
      node.classList.add("paused");
      node.classList.toggle("lit", block.lit > 0);
      return node;
    }
    const fill = node.appendChild(element("span", "fill"));
    fill.style.background = progressColor(block.color, dark);
    fill.style.opacity = block.current ? 0.3 + 0.7 * block.lit : block.lit >= 1 ? 1 : 0;
    return node;
  }));
}

// Day mode: a thin line under the bar for each shift overlapping today.
function drawShiftLine(from, to, now) {
  const position = time => 100 * (time - from) / (to - from);
  const nodes = [];
  for (const { start, end, pause } of scheduledShifts(now, preferences.schedule)) {
    if (end <= from || start >= to) continue;
    const pieces = pause ? [[start, pause[0], ""], [pause[0], pause[1], " pause"], [pause[1], end, ""]] : [[start, end, ""]];
    for (const [a, b, kind] of pieces) {
      const left = Math.max(from, a), right = Math.min(to, b);
      if (right <= left) continue;
      const segment = element("span", `segment${kind}`, position(left));
      segment.style.width = `${position(right) - position(left)}%`;
      nodes.push(segment);
    }
    for (const time of [start, end]) if (time >= from && time <= to) nodes.push(element("span", "cap", position(time)));
  }
  byId("shift-line").replaceChildren(...nodes);
  byId("shift-line").hidden = !nodes.length;
  return nodes.length > 0;
}

function render() {
  const now = new Date();
  const day = preferences.mode !== "workday";
  const dark = preferences.theme === "dark" || (preferences.theme === "system" && systemDark.matches);
  const time = value => formatTime(value, preferences.hour12);
  const result = day ? dayProgress(now) : workdayProgress(now, preferences.schedule);
  const remaining = value => duration(value - now);
  let message = "";
  if (day) message = `${remaining(result.end)} until midnight`;
  else if (result.state === "working") message = `${remaining(result.end)} until ${time(result.end)}`;
  else if (result.state === "break") message = `Resumes in ${remaining(result.resume)} · clock-out ${time(result.end)}`;
  else if (result.next) {
    const next = new Date(result.next);
    const sameDay = next.toDateString() === now.toDateString();
    const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(next);
    const start = `${sameDay ? "" : weekday + " "}${time(next)}`;
    message = result.state === "before" ? `Starts at ${start} · in ${remaining(next)}` : `Next shift · ${start}`;
  }
  document.documentElement.dataset.theme = preferences.theme;
  if (alarmTime) {
    const [hours, minutes] = alarmTime.split(":").map(Number);
    byId("alarm-title").textContent = `Alarm · ${time(new Date(2000, 0, 1, hours, minutes))}`;
  }
  controls.forEach(control => { control.checked = control.value === preferences.mode; });
  byId("now").textContent = time(now);
  byId("now").dateTime = now.toISOString();

  const showPercent = day || result.state === "working" || result.state === "break";
  const percent = Math.round(result.percent ?? 0);
  byId("summary").hidden = !showPercent;
  byId("percent").textContent = `${percent}%`;
  byId("unit").textContent = day ? "of today" : "of shift";
  byId("paused").hidden = result.state !== "break";
  byId("state").hidden = showPercent;
  byId("state").textContent = states[result.state] ?? "";
  byId("setup").hidden = result.state !== "setup";

  const range = day ? [result.start, result.end] : result.shift && [result.shift.start, result.shift.end];
  byId("timeline").hidden = !range;
  let shiftShown = false, alarmShown = false;
  if (range) {
    const [from, to] = range;
    const alarms = alarmsBetween(preferences.alarmTimes, from, to);
    alarmShown = alarms.length > 0;
    drawScale(from, to, now, { fold: !day, alarms });
    drawBlocks(timelineBlocksFor(now, from, to, day ? null : result.shift.pause), dark);
    shiftShown = day ? drawShiftLine(from, to, now) : true;
    if (!day) byId("shift-line").hidden = true;
    const meter = byId("meter");
    meter.setAttribute("aria-label", day ? "Day progress" : "Workday progress");
    meter.setAttribute("aria-valuenow", percent);
  }
  byId("key").hidden = !shiftShown && !alarmShown;
  byId("key-shift").hidden = !shiftShown;
  byId("key-shift-label").textContent = day ? "Shift" : "Clock-in / out";
  byId("key-alarm").hidden = !alarmShown;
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
if (alarmTime) {
  byId("alarm-banner").hidden = false;
  // Dismiss clears the matching notification and closes the window.
  byId("alarm-dismiss").addEventListener("click", async () => {
    await chrome.notifications.clear(alarmName).catch(() => {});
    window.close();
  });
  // Fit the window to the popup's width and its content's height now, and
  // again whenever the content changes size (e.g. switching Day and Workday).
  // The first fit can't wait for ResizeObserver: a window that opens behind
  // other apps isn't rendered, so the observer wouldn't fire until it's seen.
  const windowId = (await chrome.windows.getCurrent().catch(() => null))?.id;
  const fitWindow = () => {
    const body = document.body.getBoundingClientRect();
    chrome.windows.update(windowId, {
      width: outerWidth - innerWidth + Math.ceil(body.width),
      height: outerHeight - innerHeight + Math.ceil(body.height)
    }).catch(() => {}); // Keep the current size.
  };
  if (windowId !== undefined) {
    fitWindow();
    new ResizeObserver(fitWindow).observe(document.body);
  }
  byId("alarm-dismiss").focus();
}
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
