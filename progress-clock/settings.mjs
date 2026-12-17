import { defaults, suggestedSchedule, scheduleError, formatTime, progressColor, progressPercent } from "./clock.mjs";
import { drawLogo } from "./logo.mjs";

import { alarmSounds, defaultAlarmSound, defaultAlarmWindow } from "./alarms.mjs";

const byId = id => document.getElementById(id);
const days = [...document.querySelectorAll("input[name=days]")];
const form = byId("preferences");
const themes = [...document.querySelectorAll("input[name=theme]")];
const themeValue = () => themes.find(input => input.checked)?.value ?? defaults.theme;
const format = byId("format");
const breakEnabled = byId("break-enabled");
const autoDaySwitch = byId("auto-day");
const status = byId("status");

// Success messages show in one toast at the top right; errors stay next to
// their section. The toast hides after 4 seconds, but not while the pointer
// or keyboard focus is on it. Dismissing it from the keyboard returns focus
// to where it came from, since the toast sits at the end of the page.
const toast = byId("toast");
let toastTimer, returnFocus = null;
function hideToast() {
  clearTimeout(toastTimer);
  toast.classList.remove("show");
}
function armToast(focusInside = toast.contains(document.activeElement)) {
  clearTimeout(toastTimer);
  if (!toast.matches(":hover") && !focusInside) toastTimer = setTimeout(hideToast, 4000);
}
function showToast(text) {
  byId("toast-text").textContent = text;
  toast.classList.add("show");
  armToast();
}
byId("toast-close").addEventListener("click", () => {
  hideToast();
  returnFocus?.focus();
});
toast.addEventListener("mouseenter", () => clearTimeout(toastTimer));
toast.addEventListener("focusin", event => {
  clearTimeout(toastTimer);
  if (!toast.contains(event.relatedTarget)) returnFocus = event.relatedTarget;
});
toast.addEventListener("mouseleave", () => armToast());
toast.addEventListener("focusout", event => armToast(toast.contains(event.relatedTarget)));

// Sidebar: version, a link to the extension's Chrome page, and the nav link
// of the section in view marked as current.
byId("version").textContent = `Version ${chrome.runtime.getManifest().version}`;
byId("manage").addEventListener("click", () => {
  chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
});
const navLinks = [...document.querySelectorAll(".sidebar nav a")];
// The current section is the last one whose top has passed 40% of the window,
// or the last section once the page is scrolled to the bottom. A clicked link
// stays current until the user scrolls by hand, because a short last section
// can't scroll to the top.
let clicked = null;
function markCurrent() {
  const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  let current = navLinks[0];
  for (const link of navLinks) {
    if (byId(link.hash.slice(1)).getBoundingClientRect().top <= innerHeight * 0.4) current = link;
  }
  if (atBottom) current = navLinks.at(-1);
  current = clicked ?? current;
  for (const link of navLinks) {
    if (link === current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}
for (const link of navLinks) link.addEventListener("click", () => { clicked = link; markCurrent(); });
for (const type of ["wheel", "touchstart", "keydown"]) {
  addEventListener(type, () => { clicked = null; }, { passive: true });
}
addEventListener("scroll", markCurrent, { passive: true });
addEventListener("resize", markCurrent);
markCurrent();

function readSchedule() {
  return {
    days: days.filter(day => day.checked).map(day => Number(day.value)),
    start: byId("start").value, end: byId("end").value,
    breakStart: breakEnabled.checked ? byId("breakStart").value : "",
    breakEnd: breakEnabled.checked ? byId("breakEnd").value : ""
  };
}

const systemDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => themeValue() === "dark" || (themeValue() === "system" && systemDark.matches);
const toMinutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
const clockLabel = value => formatTime(new Date(2000, 0, 1, 0, toMinutes(value)), format.value === "12");

function scaleNode(className, minute, text) {
  const node = document.createElement("span");
  node.className = className;
  node.style.left = `${100 * minute / 1440}%`;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Workdays as text, joining runs of three or more: "Mon–Fri", "Mon, Wed, Sat–Sun".
function daysText() {
  const checked = days.map(day => day.checked);
  const names = days.map(day => day.nextElementSibling.textContent);
  const parts = [];
  for (let index = 0; index < days.length; index++) {
    if (!checked[index]) continue;
    let end = index;
    while (end + 1 < days.length && checked[end + 1]) end++;
    parts.push(end - index >= 2 ? `${names[index]}–${names[end]}` : names.slice(index, end + 1).join(", "));
    index = end;
  }
  return parts.join(", ");
}

// A 24-hour preview of one scheduled day: hourly labels and 15-minute ticks,
// 48 half-hour blocks coloured by position in the shift (break excluded),
// a striped break and start/end flags. Overnight shifts wrap at midnight.
function updatePreview() {
  const schedule = readSchedule();
  const error = scheduleError(schedule);
  const valid = !error;
  const shiftKnown = valid || (/^\d\d:\d\d$/.test(schedule.start) && /^\d\d:\d\d$/.test(schedule.end) && schedule.start !== schedule.end);
  const start = shiftKnown ? toMinutes(schedule.start) : 0;
  const length = shiftKnown ? (toMinutes(schedule.end) - start + 1440) % 1440 : 0;
  const hasBreak = valid && Boolean(schedule.breakStart);
  const breakFrom = hasBreak ? (toMinutes(schedule.breakStart) - start + 1440) % 1440 : 0;
  const breakTo = hasBreak ? (toMinutes(schedule.breakEnd) - start + 1440) % 1440 : 0;
  const work = length - (breakTo - breakFrom);
  // Offset of a clock minute from the shift start, and whether it falls in the shift.
  const offset = minute => (minute - start + 2880) % 1440;
  const inShift = minute => shiftKnown && (offset(minute) < length || minute % 1440 === (start + length) % 1440);
  const worked = at => Math.max(0, at - Math.max(0, Math.min(at, breakTo) - breakFrom));

  const scale = [];
  for (let minute = 0; minute <= 1440; minute += 15) {
    const kind = minute % 60 === 0 ? "hour" : minute % 30 === 0 ? "half" : "minor";
    scale.push(scaleNode(`tick ${kind}${inShift(minute) ? "" : " past"}`, minute));
  }
  // Label every hour when there is room, else every second hour (narrow windows).
  const hourStep = byId("preview-scale").clientWidth / 24 < 24 ? 2 : 1;
  for (let hour = 0; hour <= 24; hour += hourStep) {
    scale.push(scaleNode(`label${inShift(hour * 60) ? "" : " past"}`, hour * 60, String(hour)));
  }
  byId("preview-scale").replaceChildren(...scale);

  const dark = isDark();
  const blocks = [];
  for (let index = 0; index < 48; index++) {
    const at = offset(index * 30 + 15);
    const node = document.createElement("span");
    node.className = "block";
    if (shiftKnown && at < length) {
      if (hasBreak && at >= breakFrom && at < breakTo) node.classList.add("paused", "lit");
      else node.style.background = progressColor(work > 0 ? worked(at) / work : 0, dark);
    }
    blocks.push(node);
  }
  byId("preview-blocks").replaceChildren(...blocks);

  const flags = shiftKnown ? [schedule.start, schedule.end].map((value, index) => {
    // A shift ending at midnight ends at the right edge (24), not at 0.
    const minute = index === 1 && toMinutes(value) === 0 ? 1440 : toMinutes(value);
    const flag = scaleNode("flag", minute);
    flag.append(document.createElement("i"), clockLabel(value));
    // Near either end, align the text to the edge so it stays inside the bar.
    if (minute < 90) flag.classList.add("from-left");
    if (minute > 1350) flag.classList.add("from-right");
    return flag;
  }) : [];
  byId("preview-flags").replaceChildren(...flags);
  byId("preview-key-break").hidden = !hasBreak;

  const overnight = shiftKnown && toMinutes(schedule.end) <= start ? " next day" : "";
  const summary = shiftKnown
    ? `${daysText() || "No workdays"} · ${clockLabel(schedule.start)} – ${clockLabel(schedule.end)}${overnight}`
    : "Set start and end times";
  const hours = Math.floor(work / 60), mins = work % 60;
  byId("preview-summary").textContent = summary;
  byId("preview-total").textContent = valid
    ? `${hours}h${mins ? ` ${mins}m` : ""} of work${hasBreak ? ` · ${breakTo - breakFrom} min break` : ""}`
    : error;
  byId("preview-total").classList.toggle("invalid", !valid);
  byId("preview-blocks").setAttribute("aria-label", `Schedule preview: ${summary}`);
}

// Disables a control while its change saves and returns a function that
// re-enables it. Chrome drops focus from a disabled control, so focus goes
// back to it if it had focus.
function disableWhileSaving(control) {
  const focused = document.activeElement === control;
  control.disabled = true;
  return () => {
    control.disabled = false;
    if (focused) control.focus();
  };
}

function toggleBreak() {
  byId("break-times").hidden = !breakEnabled.checked;
  for (const id of ["breakStart", "breakEnd"]) {
    byId(id).disabled = !breakEnabled.checked;
    byId(id).required = breakEnabled.checked;
  }
}

let preferences;
try {
  preferences = await chrome.storage.local.get(defaults);
} catch {
  preferences = { ...defaults };
  status.textContent = "Saved settings couldn’t be loaded.";
}
const schedule = preferences.schedule ?? suggestedSchedule;
days.forEach(day => { day.checked = schedule.days.includes(Number(day.value)); });
for (const field of ["start", "end", "breakStart", "breakEnd"]) byId(field).value = schedule[field] ?? "";
breakEnabled.checked = Boolean(schedule.breakStart);
for (const input of themes) input.checked = input.value === preferences.theme;
document.documentElement.dataset.theme = themeValue();
format.value = preferences.hour12 ? "12" : "24";
autoDaySwitch.checked = preferences.autoDay;
toggleBreak();
updatePreview();
systemDark.addEventListener("change", updatePreview);
addEventListener("resize", updatePreview);

// Saved on change, apart from the schedule's Save button.
autoDaySwitch.addEventListener("change", async () => {
  const on = autoDaySwitch.checked;
  const enable = disableWhileSaving(autoDaySwitch);
  try {
    await chrome.storage.local.set({ autoDay: on }); // The storage listener below redraws the logo.
    showToast(on ? "Day after work turned on" : "Day after work turned off");
  } catch {
    autoDaySwitch.checked = !on;
    status.textContent = "That setting couldn’t be saved. Try again.";
  } finally {
    enable();
  }
});

form.addEventListener("input", () => {
  status.textContent = "";
  toggleBreak();
  updatePreview();
});
form.addEventListener("submit", async event => {
  event.preventDefault();
  const schedule = readSchedule();
  const error = scheduleError(schedule);
  if (error) {
    status.textContent = error;
    return;
  }
  const enable = disableWhileSaving(byId("save-schedule"));
  try {
    await chrome.storage.local.set({ schedule });
    status.textContent = "";
    showToast("Schedule saved");
  } catch {
    status.textContent = "The schedule couldn’t be saved. Try again.";
  } finally {
    enable();
  }
});

let appearanceWrites = Promise.resolve();
byId("appearance").addEventListener("change", () => {
  const values = { theme: themeValue(), hour12: format.value === "12" };
  document.documentElement.dataset.theme = values.theme;
  updatePreview();
  renderAlarms();
  appearanceWrites = appearanceWrites.then(async () => {
    const feedback = byId("appearance-status");
    try {
      await chrome.storage.local.set(values);
      feedback.textContent = "";
      showToast("Appearance saved");
    } catch {
      feedback.textContent = "Appearance preferences couldn’t be saved.";
    }
  });
});

const alarmForm = byId("alarm-form");
const alarmHour = byId("alarm-hour");
const alarmMinute = byId("alarm-minute");

for (const [select, count] of [[alarmHour, 24], [alarmMinute, 60]]) {
  for (let index = 0; index < count; index++) {
    const value = String(index).padStart(2, "0");
    select.add(new Option(value, value));
  }
}

function selectedAlarmTime() {
  return alarmHour.value && alarmMinute.value ? `${alarmHour.value}:${alarmMinute.value}` : "";
}
const alarmStatus = byId("alarm-status");
const testSound = byId("test-sound");
const soundSelect = byId("alarm-sound");
for (const { id, label } of alarmSounds) soundSelect.add(new Option(label, id));
const alarmWindowSwitch = byId("alarm-window");
const { alarmSound, alarmWindow } = await chrome.storage.local.get({ alarmSound: defaultAlarmSound, alarmWindow: defaultAlarmWindow });
soundSelect.value = alarmSounds.some(({ id }) => id === alarmSound) ? alarmSound : defaultAlarmSound;
alarmWindowSwitch.checked = alarmWindow;

alarmWindowSwitch.addEventListener("change", async () => {
  const on = alarmWindowSwitch.checked;
  const enable = disableWhileSaving(alarmWindowSwitch);
  try {
    await chrome.storage.local.set({ alarmWindow: on });
    alarmStatus.textContent = "";
    showToast(on ? "Alarm window turned on" : "Alarm window turned off");
  } catch {
    alarmWindowSwitch.checked = !on;
    alarmStatus.textContent = "The alarm window setting couldn’t be saved. Try again.";
  } finally {
    enable();
  }
});

soundSelect.addEventListener("change", async () => {
  const enable = disableWhileSaving(soundSelect);
  try {
    await chrome.storage.local.set({ alarmSound: soundSelect.value });
    alarmStatus.textContent = "";
    showToast("Alarm sound saved");
  } catch {
    const saved = await chrome.storage.local.get({ alarmSound: defaultAlarmSound }).catch(() => ({ alarmSound: defaultAlarmSound }));
    soundSelect.value = alarmSounds.some(({ id }) => id === saved.alarmSound) ? saved.alarmSound : defaultAlarmSound;
    alarmStatus.textContent = "The alarm sound couldn’t be saved. Try again.";
  } finally {
    enable();
  }
});

let alarmTimes = preferences.alarmTimes;
let alarmWrites = Promise.resolve();

const alarmRow = byId("alarm-row").content.firstElementChild;
function renderAlarms() {
  byId("alarm-list").replaceChildren(...alarmTimes.map(time => {
    const [hours, minutes] = time.split(":").map(Number);
    const label = formatTime(new Date(2000, 0, 1, hours, minutes), format.value === "12");
    const row = alarmRow.cloneNode(true);
    row.querySelector("strong").textContent = label;
    const remove = row.querySelector("button");
    remove.setAttribute("aria-label", `Remove ${label} alarm`);
    remove.addEventListener("click", () => saveAlarm(time, false));
    return row;
  }));
}

function saveAlarm(time, add) {
  alarmWrites = alarmWrites.then(async () => {
    try {
      const saved = await chrome.storage.local.get({ alarmTimes: [] });
      if (add && saved.alarmTimes.includes(time)) {
        alarmStatus.textContent = "An alarm already exists at that time.";
        return;
      }
      const next = add ? [...saved.alarmTimes, time].sort() : saved.alarmTimes.filter(value => value !== time);
      await chrome.storage.local.set({ alarmTimes: next });
      alarmTimes = next;
      renderAlarms();
      if (add && selectedAlarmTime() === time) {
        alarmHour.value = "";
        alarmMinute.value = "";
      }
      alarmStatus.textContent = "";
      showToast(add ? "Alarm added" : "Alarm removed");
      if (!add) alarmHour.focus();
    } catch {
      alarmStatus.textContent = "The alarm couldn’t be updated. Try again.";
    }
  });
}

alarmForm.addEventListener("submit", event => {
  event.preventDefault();
  const time = selectedAlarmTime();
  if (time) saveAlarm(time, true);
});
testSound.addEventListener("click", async () => {
  const enable = disableWhileSaving(testSound);
  try {
    const { file } = alarmSounds.find(({ id }) => id === soundSelect.value) ?? alarmSounds[0];
    const audio = new Audio(chrome.runtime.getURL(file));
    await audio.play();
    alarmStatus.textContent = "";
    showToast("Test sound playing");
  } catch {
    alarmStatus.textContent = "The test sound couldn’t play.";
  } finally {
    enable();
  }
});
// The sidebar logo shows the saved mode's percent, like the toolbar icon:
// redrawn just after each minute starts and when the mode or schedule changes.
const logo = byId("logo").getContext("2d");
function drawSidebarLogo() {
  logo.reset();
  logo.scale(logo.canvas.width / 128, logo.canvas.height / 128);
  drawLogo(logo, progressPercent(new Date(), preferences.mode, preferences.schedule, preferences.autoDay));
}
(function logoTick() {
  drawSidebarLogo();
  setTimeout(logoTick, 60500 - Date.now() % 60000);
})();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !(changes.mode || changes.schedule || changes.autoDay)) return;
  for (const key of ["mode", "schedule", "autoDay"]) if (changes[key]) preferences[key] = changes[key].newValue ?? defaults[key];
  drawSidebarLogo();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.alarmTimes) return;
  alarmTimes = changes.alarmTimes.newValue ?? [];
  renderAlarms();
});
renderAlarms();
