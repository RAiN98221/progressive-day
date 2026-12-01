const dark = matchMedia("(prefers-color-scheme: dark)");

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type === "read-system-theme") respond(dark.matches);
});

dark.addEventListener("change", () => {
  chrome.runtime.sendMessage({ type: "system-theme-changed" })
    .catch(error => console.error("Could not report system color scheme", error));
});
