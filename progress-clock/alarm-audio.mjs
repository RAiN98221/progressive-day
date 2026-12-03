import { alarmSounds, defaultAlarmSound } from "./alarms.mjs";

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== "play-beep") return;
  playAlarmSound(respond).catch(() => respond(false));
  return true;
});

async function playAlarmSound(respond) {
  const { alarmSound } = await chrome.storage.local.get({ alarmSound: defaultAlarmSound });
  const file = (alarmSounds.find(({ id }) => id === alarmSound) ?? alarmSounds[0]).file;
  const sound = new Audio(file);
  sound.addEventListener("ended", () => respond(true), { once: true });
  sound.addEventListener("error", () => respond(false), { once: true });
  await sound.play();
}
