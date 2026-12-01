import { defaults, suggestedSchedule, scheduleError, formatTime } from "./clock.mjs";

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
