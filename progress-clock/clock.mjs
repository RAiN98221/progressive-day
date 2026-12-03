export const defaults = {
  mode: "day", theme: "system", hour12: true, countdown: true, schedule: null, alarmTimes: []
};

export const suggestedSchedule = {
  days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00", breakStart: "", breakEnd: ""
};

const minutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const validTime = time => typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
const offset = (time, start) => (minutes(time) - minutes(start) + 1440) % 1440;

export function scheduleError(schedule) {
  const { days, start, end, breakStart, breakEnd } = schedule;
  if (!Array.isArray(days) || !days.length || days.some(day => !Number.isInteger(day) || day < 0 || day > 6)) {
    return "Select at least one workday.";
  }
  if (!validTime(start) || !validTime(end) || start === end) {
    return "Enter different start and end times.";
  }
  if (breakStart || breakEnd) {
    if (!validTime(breakStart) || !validTime(breakEnd)) return "Enter both break times.";
    const from = offset(breakStart, start);
    const to = offset(breakEnd, start);
    if (!(from < to && to <= offset(end, start)) || (from === 0 && to === offset(end, start))) {
      return "Schedule the break within the shift and leave some working time.";
    }
  }
  return "";
}

function at(date, dayOffset, minute = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + dayOffset, 0, minute).getTime();
}

export function dayProgress(now) {
  const start = at(now, 0);
  const end = at(now, 1);
  return { percent: 100 * (now - start) / (end - start), end,
    noon: 100 * (at(now, 0, 720) - start) / (end - start) };
}

function shiftOn(date, day, schedule) {
  const startMinute = minutes(schedule.start);
  const start = at(date, day, startMinute);
  const end = at(date, day, startMinute + offset(schedule.end, schedule.start));
  // Local times inside a spring-forward gap normalize forward. Clamp a
  // normalized break to the actual shift and discard empty intervals.
  const bound = time => Math.min(end, Math.max(start, time));
  const range = schedule.breakStart ? [
    bound(at(date, day, startMinute + offset(schedule.breakStart, schedule.start))),
    bound(at(date, day, startMinute + offset(schedule.breakEnd, schedule.start)))
  ] : null;
  const pause = range && range[0] < range[1] && range[1] - range[0] < end - start ? range : null;
  return { start, end, pause };
}

export function workdayProgress(now, schedule) {
  if (!schedule || scheduleError(schedule)) return { state: "setup" };
  const shifts = [];
  for (let day = -1; day <= 8; day++) {
    const weekday = new Date(at(now, day, 720)).getDay();
    if (schedule.days.includes(weekday)) {
      const shift = shiftOn(now, day, schedule);
      if (shift.end > shift.start) shifts.push(shift);
    }
  }
  const today = at(now, 0);
  const tomorrow = at(now, 1);
  const active = shifts.find(shift => shift.start <= now && now < shift.end);
  if (active) {
    const { start, end, pause } = active;
    const breakLength = pause ? pause[1] - pause[0] : 0;
    const breakElapsed = pause ? Math.max(0, Math.min(breakLength, now - pause[0])) : 0;
    const onBreak = pause && pause[0] <= now && now < pause[1];
    return { state: onBreak ? "break" : "working", end, resume: pause?.[1],
      percent: 100 * (now - start - breakElapsed) / (end - start - breakLength) };
  }
  const next = shifts.find(shift => shift.start > now);
  if (next?.start < tomorrow) return { state: "before", next: next.start, percent: 0 };
  const finished = shifts.some(shift => shift.end >= today && shift.end <= now);
  return { state: finished ? "finished" : "off", next: next?.start, percent: finished ? 100 : 0 };
}

export function duration(milliseconds) {
  const total = Math.max(0, Math.ceil(milliseconds / 60000));
  const days = Math.floor(total / 1440);
  const hours = Math.floor(total / 60) % 24;
  const mins = total % 60;
  return [days && `${days}d`, hours && `${hours}h`, (mins || !total) && `${mins}m`].filter(Boolean).join(" ");
}

export function formatTime(time, hour12, { seconds = false } = {}) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric", minute: "2-digit", second: seconds ? "2-digit" : undefined,
    hourCycle: hour12 ? "h12" : "h23"
  }).format(time);
}

export function progressColorStops(percent, dark) {
  const end = Math.max(0, Math.min(100, percent)) / 100;
  const palette = dark
    ? [[39, 230, 204], [105, 177, 255], [190, 143, 255]]
    : [[0, 118, 105], [29, 93, 191], [116, 58, 191]];
  const positions = [0, 0.5].filter(position => position < end);
  positions.push(end);
  return positions.map(position => {
    const segment = position < 0.5 ? 0 : 1;
    const mix = position * 2 - segment;
    const channels = palette[segment].map((channel, index) =>
      Math.round(channel + (palette[segment + 1][index] - channel) * mix));
    return [position, `rgb(${channels.join(", ")})`];
  });
}
