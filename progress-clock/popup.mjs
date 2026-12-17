import {
  defaults, dayProgress, workdayProgress, autoDayReason, autoDayTags, scheduledShifts, formatTime,
  progressColor, timelineBlocksFor, scaleMarks, alarmsBetween
} from "./clock.mjs";
import { alarmPrefix } from "./alarms.mjs";

const byId = id => document.getElementById(id);
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const controls = [...document.querySelectorAll("input[name=mode]")];
let preferences = { ...defaults };
const states = { setup: "No work hours yet", before: "Before work",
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

// The clock and the percent are seven-segment displays. Each slot's segments are drawn once;
// showDigits only switches them on and off.
const digitSegments = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];

function segmentDisplay(container, slots, height) {
  const width = height * 0.52, thick = height * 0.13, gap = thick * 0.18;
  const space = height * 0.16, colon = height * 0.22, half = thick / 2;
  const across = (x1, x2, y) => [[x1, y], [x1 + half, y - half], [x2 - half, y - half], [x2, y], [x2 - half, y + half], [x1 + half, y + half]];
  const down = (x, y1, y2) => [[x, y1], [x + half, y1 + half], [x + half, y2 - half], [x, y2], [x - half, y2 - half], [x - half, y1 + half]];
  const left = half + gap, right = width - half - gap;
  const shapes = {
    a: across(left, right, half), g: across(left, right, height / 2), d: across(left, right, height - half),
    f: down(half, half + gap, height / 2 - gap), b: down(width - half, half + gap, height / 2 - gap),
    e: down(half, height / 2 + gap, height - half - gap), c: down(width - half, height / 2 + gap, height - half - gap)
  };
  let x = 0, markup = "";
  for (const slot of slots) {
    if (slot === ":") {
      const dot = thick * 1.05, dotX = x + colon / 2 - dot / 2;
      for (const y of [0.3, 0.7]) markup += `<rect class="on" x="${dotX}" y="${height * y - dot / 2}" width="${dot}" height="${dot}" rx="${dot / 4}"/>`;
      x += colon + space * 0.4;
      continue;
    }
    for (const [name, points] of Object.entries(shapes)) {
      markup += `<polygon data-segment="${name}" points="${points.map(([px, py]) => `${(px + x).toFixed(2)},${py.toFixed(2)}`).join(" ")}"/>`;
    }
    x += width + space;
  }
  const total = (x - space + height * 0.12).toFixed(1);
  container.innerHTML = `<svg width="${total}" height="${height}" viewBox="0 0 ${total} ${height}"><g transform="skewX(-6) translate(${height * 0.1} 0)">${markup}</g></svg>`;
  const segments = [...container.querySelectorAll("polygon")];
  return Array.from({ length: segments.length / 7 }, (_, index) => segments.slice(index * 7, index * 7 + 7));
}

// `text` has one character per digit slot: a digit or a space for a blank slot.
function showDigits(digits, text) {
  digits.forEach((segments, index) => {
    const lit = digitSegments[text[index]] ?? "";
    for (const segment of segments) segment.classList.toggle("on", lit.includes(segment.dataset.segment));
  });
}

const timeDigits = segmentDisplay(byId("lcd-time"), "88:88", 20);
const secondDigits = segmentDisplay(byId("lcd-seconds"), "88", 11);
const percentDigits = segmentDisplay(byId("lcd-percent"), "888", 22);
const alarmDigits = alarmTime && segmentDisplay(byId("alarm-time"), "88:88", 20);

const two = value => String(value).padStart(2, "0");

// Shows hours and minutes on a clock's digits, and lights its AM or PM
// (`prefix` names the period's elements). 12-hour time leaves the first slot
// blank before 10; 24-hour time pads with 0.
function showTime(digits, prefix, hours, minutes) {
  showDigits(digits, (preferences.hour12 ? String(hours % 12 || 12).padStart(2, " ") : two(hours)) + two(minutes));
  byId(`${prefix}-period`).hidden = !preferences.hour12;
  byId(`${prefix}-pm`).classList.toggle("on", hours >= 12);
  byId(`${prefix}-am`).classList.toggle("on", hours < 12);
}

function drawClock(now) {
  showTime(timeDigits, "lcd", now.getHours(), now.getMinutes());
  showDigits(secondDigits, two(now.getSeconds()));
  byId("now-text").textContent = formatTime(now, preferences.hour12);
  byId("now").dateTime = now.toISOString();
}

// The key explains the bar's markers. Its samples take the bar's colours.
function drawKey(day, dark) {
  for (const item of document.querySelectorAll("#key [data-mode]")) item.hidden = item.dataset.mode !== (day ? "day" : "workday");
  byId("key-fill-label").textContent = day ? "Time passed" : "Time worked";
  byId("key-fill").style.background = `linear-gradient(90deg, ${[0, 0.5, 1].map(stop => progressColor(stop, dark)).join(", ")})`;
  byId("key-now").style.background = byId("key-now-next").style.background = progressColor(0.5, dark);
}

// The current block blinks. Blocks are redrawn every second, so the blink's
// phase comes from the clock; otherwise each redraw would restart it.
const blinkPeriod = 1200;

// When the popup is opened (not the alarm window), the bar fills in from its
// start, one block after another. Each block's delay counts from when the
// popup opened, so a redraw part-way through carries on where it was.
// Animations are timed with performance.now(), which never steps back when
// the system clock is adjusted.
const openedAt = performance.now();
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const fillIntro = !alarmTime && !reducedMotion.matches;
const fillStep = 18, fillFade = 160;

// Switching Day and Workday zooms the scale and the bar between the whole day
// and the shift: each frame redraws them for a time range part-way between the two.
const zoomDuration = 420;
let shownRange = null; // the range the scale and the bar show now
let zoomFrom = null; // set by a mode switch, picked up by the next render
let zoom = null; // { from: [start, end], startedAt }
let zoomFrame = 0;
// After the shift, Workday mode can show the day (autoDay). Clicking Workday
// then shows the finished shift until the popup closes.
let peekWorkday = false;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

function zoomedRange(range) {
  if (zoomFrom) {
    const [a, b] = zoomFrom;
    // Only zoom between ranges that overlap, e.g. not into a shift on another day.
    zoom = range && a < range[1] && range[0] < b && !reducedMotion.matches ? { from: zoomFrom, startedAt: performance.now() } : null;
    zoomFrom = null;
  }
  if (!zoom) return range;
  const t = Math.max(0, (performance.now() - zoom.startedAt) / zoomDuration);
  if (t >= 1 || !range) {
    zoom = null;
    return range;
  }
  zoomFrame ||= requestAnimationFrame(() => {
    zoomFrame = 0;
    render();
  });
  const k = ease(t);
  return range.map((end, index) => zoom.from[index] + (end - zoom.from[index]) * k);
}

function introAnimation(index) {
  const delay = index * fillStep - (performance.now() - openedAt);
  return fillIntro && delay + fillFade > 0 ? `fill-in ${fillFade}ms ease-out ${delay}ms backwards` : "";
}

function drawBlocks(blocks, dark) {
  byId("meter").replaceChildren(...blocks.map((block, index) => {
    const node = element("span", "block");
    if (block.current) {
      node.classList.add("now");
      node.style.animationDuration = `${blinkPeriod}ms`;
      node.style.animationDelay = `-${Date.now() % blinkPeriod}ms`;
    }
    if (block.paused) {
      node.classList.add("paused");
      node.classList.toggle("lit", block.lit > 0);
      // Every break block fills in with the rest, scheduled ones included. The
      // current one fills in, then blinks: the later animation wins while it runs.
      const intro = introAnimation(index);
      if (intro) node.style.animation = block.current ? `blink ${blinkPeriod}ms ease-in-out ${node.style.animationDelay} infinite, ${intro}` : intro;
      return node;
    }
    const fill = node.appendChild(element("span", "fill"));
    fill.style.background = progressColor(block.color, dark);
    fill.style.opacity = block.current ? 0.3 + 0.7 * block.lit : block.lit >= 1 ? 1 : 0;
    if (fill.style.opacity > 0) fill.style.animation = introAnimation(index);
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
}

function render() {
  const now = new Date();
  const autoDay = !peekWorkday && autoDayReason(now, preferences.mode, preferences.schedule, preferences.autoDay);
  const day = preferences.mode !== "workday" || Boolean(autoDay);
  const dark = preferences.theme === "dark" || (preferences.theme === "system" && systemDark.matches);
  const time = value => formatTime(value, preferences.hour12);
  const result = day ? dayProgress(now) : workdayProgress(now, preferences.schedule);
  document.documentElement.dataset.theme = preferences.theme;
  if (alarmTime) {
    const [hours, minutes] = alarmTime.split(":").map(Number);
    showTime(alarmDigits, "alarm", hours, minutes);
    byId("alarm-text").textContent = ` · ${time(new Date(2000, 0, 1, hours, minutes))}`;
    // The clock's backlight takes the bar's colours.
    byId("now").style.setProperty("--backlight", `linear-gradient(90deg, ${[0, 0.5, 1].map(stop => `color-mix(in srgb, ${progressColor(stop, dark)} 24%, transparent)`).join(", ")})`);
  }
  controls.forEach(control => { control.checked = control.value === (day ? "day" : "workday"); });
  drawClock(now);

  const showPercent = day || result.state === "working" || result.state === "break";
  const percent = Math.round(result.percent ?? 0);
  byId("summary").hidden = !showPercent;
  byId("percent-text").textContent = `${percent}%`;
  showDigits(percentDigits, String(percent).padStart(3, " "));
  byId("unit").textContent = day ? "of today" : "of shift";
  byId("tag").hidden = !autoDay && result.state !== "break";
  byId("tag").textContent = autoDay ? autoDayTags[autoDay] : "On break";
  byId("state").hidden = showPercent;
  byId("state").textContent = states[result.state] ?? "";
  byId("setup").hidden = result.state !== "setup";

  const range = zoomedRange(day ? [result.start, result.end] : result.shift && [result.shift.start, result.shift.end]);
  shownRange = range;
  byId("timeline").hidden = !range;
  if (range) {
    const [from, to] = range;
    drawScale(from, to, now, { fold: !day, alarms: alarmsBetween(preferences.alarmTimes, from, to) });
    drawBlocks(timelineBlocksFor(now, from, to, day ? null : result.shift.pause), dark);
    if (day) drawShiftLine(from, to, now);
    else byId("shift-line").hidden = true;
    const meter = byId("meter");
    meter.setAttribute("aria-label", day ? "Day progress" : "Workday progress");
    meter.setAttribute("aria-valuenow", percent);
  }
  // The ? opens the key; it's only offered while the bar is shown.
  byId("help").hidden = !range;
  fitTitle();
  if (!range && byId("key").matches(":popover-open")) byId("key").hidePopover();
  drawKey(day, dark);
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
// The title is set for Bahnschrift (Windows). Where it isn't installed, a
// wider fallback font would push it under the mode switch, so shrink it to fit
// (again once fonts load, and when the ? appears).
function fitTitle() {
  const title = byId("title");
  const overflows = () => title.scrollWidth > title.clientWidth;
  // The title shrinks first, down to 10px, then the switch, down to 9.5px.
  for (let size = 13; overflows() && size > 10; size -= 0.5) title.style.fontSize = `${size - 0.5}px`;
  for (let size = 12; overflows() && size > 9.5; size -= 0.5) {
    for (const label of document.querySelectorAll(".modes span")) label.style.fontSize = `${size - 0.5}px`;
  }
}
document.fonts.ready.then(fitTitle);

// Redraw just after each second starts, so the clock's seconds change on time.
// One failed redraw mustn't stop the next.
(function tick() {
  try {
    render();
  } finally {
    setTimeout(tick, 1010 - Date.now() % 1000);
  }
})();
if (alarmTime) {
  byId("alarm-banner").hidden = false;
  document.body.classList.add("alarming");
  // Dismiss clears every alarm notification (a newer alarm reuses this
  // window, so older ones may still be up) and closes the window.
  byId("alarm-dismiss").addEventListener("click", async () => {
    const shown = await chrome.notifications.getAll().catch(() => ({}));
    await Promise.all(Object.keys(shown).filter(id => id.startsWith(alarmPrefix)).map(id => chrome.notifications.clear(id).catch(() => {})));
    window.close();
  });
  // Fit the window to the popup's width and its content's height now, and
  // again whenever the content changes size (e.g. switching Day and Workday).
  // The first fit can't wait for ResizeObserver: a window that opens behind
  // other apps isn't rendered, so the observer wouldn't fire until it's seen.
  const windowId = (await chrome.windows.getCurrent().catch(() => null))?.id;
  const fitWindow = async () => {
    const body = document.body.getBoundingClientRect();
    try {
      await chrome.windows.update(windowId, {
        width: outerWidth - innerWidth + Math.ceil(body.width),
        height: outerHeight - innerHeight + Math.ceil(body.height)
      });
    } catch {} // Keep the current size. A size Chrome rejects throws before any promise.
  };
  if (windowId !== undefined) {
    fitWindow();
    new ResizeObserver(fitWindow).observe(document.body);
  }
  byId("alarm-dismiss").focus();
}
// The key opens just under the header, across the popup.
byId("key").addEventListener("beforetoggle", event => {
  if (event.newState === "open") byId("key").style.top = `${byId("help").getBoundingClientRect().bottom + 4}px`;
});
window.addEventListener("focus", render);
systemDark.addEventListener("change", render);

for (const control of controls) {
  control.addEventListener("change", async () => {
    const mode = control.value;
    zoomFrom = shownRange;
    // While Workday shows the day, the switch only peeks at the shift: the
    // saved mode stays Workday.
    if (autoDayReason(new Date(), preferences.mode, preferences.schedule, preferences.autoDay)) {
      peekWorkday = mode === "workday";
      render();
      return;
    }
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
