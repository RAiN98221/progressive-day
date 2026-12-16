import { alarmSounds } from "./alarms.mjs";

// Offscreen documents only get chrome.runtime (no chrome.storage), so the
// worker sends the chosen sound's file with the message.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== "play-beep") return;
  const file = alarmSounds.find(sound => sound.file === message.file)?.file ?? alarmSounds[0].file;
  playAlarmSound(file, respond).catch(() => respond(false));
  return true;
});

async function playAlarmSound(file, respond) {
  const sound = new Audio(file);
  sound.addEventListener("ended", () => respond(true), { once: true });
  sound.addEventListener("error", () => respond(false), { once: true });
  await sound.play();
}
