export const alarmSounds = [
  { id: "classic", label: "Classic Beep", file: "alarm-beep.wav" },
  { id: "chime", label: "Soft Chime", file: "alarm-chime.wav" },
  { id: "double", label: "Double Beep", file: "alarm-double.wav" },
  { id: "ping", label: "Bright Ping", file: "alarm-ping.wav" },
];
export const defaultAlarmSound = alarmSounds[0].id;

export const alarmPrefix = "beep:";

export function nextAlarmTime(time, now = new Date()) {
  const [hour, minute] = time.split(":").map(Number);
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next <= now) {
    next.setDate(next.getDate() + 1);
    next.setHours(hour, minute, 0, 0);
  }
  return next.getTime();
}

export async function syncBeepAlarms() {
  const { alarmTimes } = await chrome.storage.local.get({ alarmTimes: [] });
  const alarms = await chrome.alarms.getAll();
  const now = new Date();
  for (const { name } of alarms) {
    if (name.startsWith(alarmPrefix) && !alarmTimes.includes(name.slice(alarmPrefix.length))) {
      await chrome.alarms.clear(name);
    }
  }
  for (const time of alarmTimes) {
    const name = alarmPrefix + time;
    if (!alarms.some(alarm => alarm.name === name)) {
      await chrome.alarms.create(name, { when: nextAlarmTime(time, now) });
    }
  }
}
