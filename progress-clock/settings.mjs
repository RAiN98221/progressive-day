import { defaults, suggestedSchedule, scheduleError, formatTime } from "./clock.mjs";

import { alarmSounds, defaultAlarmSound } from "./alarms.mjs";

const byId = id => document.getElementById(id);
const days = [...document.querySelectorAll("input[name=days]")];
const form = byId("preferences");
const theme = byId("theme");
const format = byId("format");
const countdown = byId("countdown");
const breakEnabled = byId("break-enabled");
const status = byId("status");

function readSchedule() {
  return {
    days: days.filter(day => day.checked).map(day => Number(day.value)),
    start: byId("start").value, end: byId("end").value,
    breakStart: breakEnabled.checked ? byId("breakStart").value : "",
    breakEnd: breakEnabled.checked ? byId("breakEnd").value : ""
  };
}

function updatePreview() {
  const schedule = readSchedule();
  const preview = byId("preview");
  preview.textContent = "";
  if (scheduleError(schedule) || (breakEnabled.checked && !schedule.breakStart)) return;
  const time = value => {
    const [hours, minutes] = value.split(":").map(Number);
    return formatTime(new Date(2000, 0, 1, hours, minutes), format.value === "12");
  };
  const selected = days.filter(day => day.checked).map(day => day.nextElementSibling.textContent).join(", ");
  const overnight = schedule.end < schedule.start ? " next day" : "";
  preview.textContent = `${selected} · ${time(schedule.start)}–${time(schedule.end)}${overnight}`;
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
  preferences = defaults;
  status.textContent = "Saved settings couldn’t be loaded.";
}
const schedule = preferences.schedule ?? suggestedSchedule;
days.forEach(day => { day.checked = schedule.days.includes(Number(day.value)); });
for (const field of ["start", "end", "breakStart", "breakEnd"]) byId(field).value = schedule[field] ?? "";
breakEnabled.checked = Boolean(schedule.breakStart);
theme.value = preferences.theme;
document.documentElement.dataset.theme = theme.value;
format.value = preferences.hour12 ? "12" : "24";
countdown.checked = preferences.countdown;
toggleBreak();
updatePreview();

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
  const button = byId("save-schedule");
  button.disabled = true;
  try {
    await chrome.storage.local.set({ schedule });
    status.textContent = "Schedule saved.";
  } catch {
    status.textContent = "The schedule couldn’t be saved. Try again.";
  } finally {
    button.disabled = false;
  }
});

let appearanceWrites = Promise.resolve();
byId("appearance").addEventListener("change", () => {
  const values = { theme: theme.value, hour12: format.value === "12", countdown: countdown.checked };
  document.documentElement.dataset.theme = values.theme;
  updatePreview();
  renderAlarms();
  appearanceWrites = appearanceWrites.then(async () => {
    const feedback = byId("appearance-status");
    try {
      await chrome.storage.local.set(values);
      feedback.textContent = "Appearance saved.";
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
const testBeep = byId("test-beep");
const soundSelect = byId("alarm-sound");
for (const { id, label } of alarmSounds) soundSelect.add(new Option(label, id));
const { alarmSound } = await chrome.storage.local.get({ alarmSound: defaultAlarmSound });
soundSelect.value = alarmSounds.some(({ id }) => id === alarmSound) ? alarmSound : defaultAlarmSound;

soundSelect.addEventListener("change", async () => {
  soundSelect.disabled = true;
  try {
    await chrome.storage.local.set({ alarmSound: soundSelect.value });
    alarmStatus.textContent = "Alarm sound saved.";
  } catch {
    const saved = await chrome.storage.local.get({ alarmSound: defaultAlarmSound }).catch(() => ({ alarmSound: defaultAlarmSound }));
    soundSelect.value = alarmSounds.some(({ id }) => id === saved.alarmSound) ? saved.alarmSound : defaultAlarmSound;
    alarmStatus.textContent = "The alarm sound couldn’t be saved. Try again.";
  } finally {
    soundSelect.disabled = false;
  }
});

let alarmTimes = preferences.alarmTimes;
let alarmWrites = Promise.resolve();

function renderAlarms() {
  const list = byId("alarm-list");
  list.replaceChildren();
  for (const time of alarmTimes) {
    const [hours, minutes] = time.split(":").map(Number);
    const label = formatTime(new Date(2000, 0, 1, hours, minutes), format.value === "12");
    const row = document.createElement("li");
    const remove = document.createElement("button");
    remove.className = "secondary";
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${label} alarm`);
    remove.addEventListener("click", () => saveAlarm(time, false));
    row.append(label, remove);
    list.append(row);
  }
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
      alarmStatus.textContent = add ? "Alarm saved." : "Alarm removed.";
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
testBeep.addEventListener("click", async () => {
  testBeep.disabled = true;
  try {
    const { file } = alarmSounds.find(({ id }) => id === soundSelect.value) ?? alarmSounds[0];
    const audio = new Audio(chrome.runtime.getURL(file));
    await audio.play();
    alarmStatus.textContent = "Test beep playing.";
  } catch {
    alarmStatus.textContent = "The test beep couldn’t play.";
  } finally {
    testBeep.disabled = false;
  }
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.alarmTimes) return;
  alarmTimes = changes.alarmTimes.newValue ?? [];
  renderAlarms();
});
renderAlarms();
