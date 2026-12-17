# Progressive Day design plan

Progressive Day gives people two answers from the Chrome toolbar. **Day** shows how much of today has passed. **Workday** shows where they are in their scheduled shift. Both use the same compact horizontal progress bar.

## Design inspiration

The original inspiration is Daylight Machines’ Linear Clock. Its horizontal display turns the day into a scale you can read at a glance. Forty-eight half-hour blocks fill from midnight, with the current block gradually lighting up. Its schedule mode uses color to distinguish intervals such as work and lunch. [JC Torres, Yanko Design, November 13, 2026](https://www.yankodesign.com/2026/11/13/daylight-machines-linear-clock-turns-24-hours-into-a-glowing-progress-bar/)

Translate the ruler-like scale into a compact Chrome popup. The bar is the main design element: 48 thin blocks under a ruler-style time scale, as on the device. Day mode spans the whole day. Workday mode folds the same bar to the configured shift. Everything else in the popup stays visually secondary.

## Competitive review

Review date November 24, 2026. Coverage includes discoverable public Chrome Web Store listings for day progress, workday progress, shift countdowns and adjacent timers that inform a design decision. The comparison reflects publisher descriptions. Store search coverage is incomplete and behavior was assessed from listings.

| Extension | Advantage | Implication for Progressive Day |
| --- | --- | --- |
| [DoneAt](https://chromewebstore.google.com/detail/bepmkflijihfjodllcjogafffdcjabcf) | Toolbar popup with workdays, lunch, overnight shifts and next-shift countdown. | Make shift states and breaks part of the core design. |
| [Day Percent](https://chromewebstore.google.com/detail/eagjjbicnlghfjbpdiklhkbfhepaomip) | Custom interval progress visible directly on the toolbar icon. | Prototype an optional percentage badge after launch. |
| [ZenTime](https://chromewebstore.google.com/detail/hhpooaoidaochdaakciejkkkgcfnogpo) | Toolbar clock with real-time day percentage and a horizontal bar. | Keep clock and percentage visible together. |
| [Daily Work Timer](https://chromewebstore.google.com/detail/lppijjahkonfnklmmibnmmiadhgimamn) | Scheduled hours, progress bar and notifications that stop after work. | Consider an opt-in clock-out alert if requested. |
| [Work Hours Bar](https://chromewebstore.google.com/detail/bhkncddffplfboikelelnondijockgif) | Live percentage on Google Calendar and the extension homepage. | Give progress a clear percentage and a remaining-time label. |
| [TimeToLeave](https://chromewebstore.google.com/detail/daagomjkpgcaeonjjkdlkiaipoaojabb) | Start an eight-hour countdown from an arrival time, including a Now shortcut. | Consider a one-day schedule override for late starts. |
| [Wage Goblin Clock](https://chromewebstore.google.com/detail/ggfgdcegfjhmifoaploaledihkaodkah) | Separate clock window, overnight shifts and optional earnings. | Make the schedule useful with only start and end times. |
| [Work-Income](https://chromewebstore.google.com/detail/mlhjafamlkdihfohhhnbnaapolngekom) | Pairs manual start and stop with a workday countdown and earnings estimates. | Manual shifts are a later workflow to test with people who lack set hours. |
| [Workday Finish Time Calculator](https://chromewebstore.google.com/detail/imgcnlhmjbengfhjgkfbblikgkopmgee) | Derives finish time from start, target hours and lunch duration. | Show the scheduled finish time alongside the countdown. |
| [Day Progress](https://chromewebstore.google.com/detail/pckgaffeccnpfhomdjlnifmkahccfbdk) | New-tab percentage, midnight countdown and a 100-block visualization. | Make percentage and countdown readable as text. |
| [Fullscreen Clock](https://chromewebstore.google.com/detail/imhpcoigjijfdameajbnnnfebmomogch) | Separate full-screen clock with a day progress bar. | Reserve full-screen presentation for demand from users. |
| [Time Progress](https://chromewebstore.google.com/detail/ckbgekhcdpnpkjmeocbfjnnjobobkpll) | Day, week, month and year indicators with system theme support. | Keep system theme and defer wider time horizons. |
| [Time In Progress](https://chromewebstore.google.com/detail/lbjfkabfkoddnnlhflkalihllelljhkn) | Free calendar progress with paid custom targets, reminders and layouts. | Use its free core as a pricing reference. Sales are undisclosed. |
| [TimeUntil](https://chromewebstore.google.com/detail/mafaappcfkngejifejpinmcgnkcoiokb) | Recurring and custom countdowns with a toolbar badge, popup and side panel. | Test recurring custom schedules only if people need more than one. |
| [Priority Tab Modern](https://chromewebstore.google.com/detail/hccjdlakhoalklkaocjeicplecebmhfn) | Calendar-day and optional workday progress in a new-tab dashboard. | Use a two-mode switch in the compact popup. |
| [New Tab Focus Clock](https://chromewebstore.google.com/detail/dhkapihaomieoiihekjdnncdekhmfgaj) | Clock and calendar progress as part of a larger focus dashboard. | Keep the first view centered on the clock. |
| [SLA Time Tracker](https://chromewebstore.google.com/detail/mlpjfdabcnimopadeagffhhhplfeekfi) | Counts down deadlines only during work hours and pauses on weekends. | Business-hours deadlines are a separate use case to validate. |

DoneAt sets the closest benchmark for shift handling. Day Percent sets it for visibility while the popup is closed. Priority Tab Modern already covers both calendar and workday progress on a new tab. Our design hypothesis is that people will value switching between those two views in a small, consistent toolbar popup. The listings establish feature overlap. Demand and willingness to pay still need validation.

## Launch design

[Popup redesign mockups](https://claude.ai/artifact/T62YHvWiZgiAg8URGwBH7D) (December 11, 2026) show Day mode, the four Workday states, Workday settings and the alternatives that were not chosen. They are dark-theme only. The light theme uses the same layout with the existing light tokens.

1. **Toolbar.** A mini bar of five blocks on a transparent background opens the popup over the current page. It uses the extension’s theme (System follows the device) and shows progress for the selected Day or Workday mode: the blocks fill left to right, each in the bar’s blue → purple → red colour at its position, like the popup’s bar. Block edges are snapped to whole pixels at 16, 24 and 32 px, and empty blocks are drawn solid so the icon stays visible at 0%. The 128 px logo (`icon.png`, used by Chrome and the store) is the same mini bar with **52** in seven-segment digits over it, as an LCD watermark. The Settings sidebar and alarm notifications draw this logo with the current percent instead. The icon refreshes when the mode or schedule changes and just after each minute starts while Chrome is running. In Workday mode, the bar pauses during a scheduled break and stays empty until a schedule is saved. Its tooltip shows the same one-line summary as alarm notifications, such as **60% of shift · 3h 12m until 6:00 PM**, **Starts at 9:00 AM · in 1h 30m** or **Next shift Mon 9:00 AM**. The extension listing shows how to pin it.
2. **Popup.** Everything sits in one LCD-style panel drawn in ink (light grey on dark, near-black on light), so the progress bar is the only colour and stays the largest element. The header holds the ring logo, the title in condensed capitals, a compact keyboard-accessible **Day / Workday** switch (outlined; the chosen mode is filled), a **?** that opens the key, and the settings gear. Remember the last view. Above the bar, one row shows the percentage in seven-segment digits with **of today** or **of shift**, and a seven-segment clock with small seconds and PM/AM (no PM/AM in 24-hour format). Unlit segments stay faintly visible. There is no countdown line; the time left appears in alarm notifications.
3. **Timeline bar.** See [Timeline bar](#timeline-bar).
4. **Settings tab.** The gear opens theme (System, Light or Dark) and time format. Add schedule controls for start time, end time, workdays and one optional **Scheduled break** with the hint “Pause workday progress during this time.” Support one recurring schedule. Show a preview of the configured hours as a 24-hour bar: every hour labeled (every second hour when the bar is too narrow), ticks every 15 minutes, hours inside the shift bright and the rest dimmed, work blocks in the progress palette, the break striped, and the start and end flagged under the bar. Day mode is usable immediately. Opening Workday before setup shows **Set work hours**.
   - **Layout.** A dark sidebar holds the logo (showing the current percent), jump links to **Schedule**, **Alarms** and **Appearance** (the link for the section in view is marked current), the version number and **Manage in Chrome**, which opens the extension's Chrome page. Each section is a card with an icon tile, title and one-line description. Under 760 px wide the sidebar becomes a top bar.
   - **Controls.** Each setting is a row with a leading icon. Workdays are pill chips with a check mark when on. The break, **Show the day after work** and the alarm window are switches, and the break times sit in an inset under the break switch. Theme is a three-way segmented control. Buttons, chips, switches and focus rings use the teal accent; blue stays the shift colour in the preview, and the bar keeps the blue-to-purple-to-red palette.
   - **Feedback.** Successful saves (schedule, alarm added or removed, alarm sound, appearance, test sound) show one toast at the top right with a check icon and a dismiss button. It hides after 4 seconds but stays while hovered or focused. Errors stay inline under their section.

## Timeline bar

The bar always has **48 blocks**, spread evenly across whatever span it covers. Finished blocks are lit, the current block lights up gradually, and future blocks are dim, so the empty part of the span stays visible. When the popup is opened, the lit blocks and all break blocks fill in from the start of the bar, one after another (about 18 ms apart, each rising and fading in over 160 ms). This is skipped in the alarm window and when reduced motion is on. Switching between Day and Workday zooms the scale and the bar between the whole day and the shift over about 0.4 s, redrawing them for a time range part-way between the two, so labels and ticks move rather than stretch. There is no zoom when the shift isn't on the day shown (e.g. a day off) or when reduced motion is on.

| Mode | Span | One block |
| --- | --- | --- |
| Day | Local midnight to the next midnight | 30 minutes (about 29 or 31 on daylight saving days) |
| Workday, 8-hour shift | Shift start to shift end | 10 minutes |
| Workday, 12-hour shift | Shift start to shift end | 15 minutes |

- **Scale.** A ruler sits above the bar. Every hour is labeled in a narrow font with 24-hour numbers, whatever the time format setting. Hours already passed are dimmed. Long ticks mark hours and medium ticks mark half hours. When an hour gets at least 30 px, Workday mode adds short ticks every 10 minutes and small **:30** labels. Place every label and tick at its actual timestamp, so the repeated or skipped hour shows correctly on daylight saving days. Overnight shift labels wrap at midnight (22, 23, 0, 1 …).
- **Colour.** Each block takes the blue → purple → red palette at its position in the span. In Day mode, a given time of day always has the same colour. In Workday mode, colour follows worked time, so the break does not use up colour. Break blocks are striped. During a break, the current break block is outlined.
- **Markers.** Blue always means the shift and red always means an alarm.
  - In Day mode, a thin blue line under the bar spans today's shift, with ticks at clock-in and clock-out and a dotted gap for the break. It is hidden on days off and before setup.
  - In Workday mode, the bar edges are the shift. The first and last hour labels and their ticks are blue and bold, with no extra time text.
  - Each saved alarm inside the span adds a red tick at its exact time. An alarm on the hour also turns that hour's label red.
  - The **?** in the header opens a key: Now, Time worked (Time passed in Day mode), Break, Shift start / end (Shift in Day mode), Alarm and Passed. Esc or a click outside closes it.

## Workday states

| State | Display |
| --- | --- |
| Before work | **Before work** in place of the percentage, and today's shift as an empty bar |
| Working | Percent of scheduled working time elapsed |
| On break | Percent paused with an **On break** tag |
| Shift finished | **Shift complete** and the finished shift as a full bar |
| Day off | **Day off** and the next shift as an empty bar |

**Show the day after work** (Settings, Schedule; off by default). When it is on, Workday mode shows the whole day once today’s shift is finished and on days off: the switch lights **Day**, and a **Shift done** or **Day off** tag sits next to the percent. The saved mode stays Workday, so before the next shift (from midnight) the popup shows the shift again. Clicking **Workday** meanwhile shows the finished shift until the popup closes. The toolbar icon, its tooltip (e.g. **Shift done · 75% of today · 6h until midnight**), the settings logo and alarm notifications follow the same rule.

The workday bar measures elapsed scheduled work divided by total scheduled work, excluding the break. The time left in alarm notifications measures actual time until the scheduled end and includes any upcoming break. For a 9 AM to 5 PM shift with lunch from noon to 1 PM, the bar stays at about 43% through lunch.

For overnight shifts, the selected weekday is the start day. A Friday 10 PM to Saturday 6 AM shift remains active on Saturday morning. Reject equal start and end times, invalid break ranges and schedules without a workday. Resolve times in the browser's local timezone and calculate from actual timestamps so the bar and the time left follow midnight and daylight saving changes.

## Daily alarms

Settings supports multiple local alarm times, each repeating daily. Users can remove an alarm, choose one of four bundled sounds (Classic Beep, Soft Chime, Double Beep or Bright Ping) and play it with **Test sound**. Chrome plays the chosen sound with the popup closed. When an alarm fires, a desktop notification shows the alarm time and a one-line progress summary for the selected mode, such as **60% of today · 9h 36m until midnight**. It stays until the user clicks **Dismiss** or closes it. Each alarm also opens an **alarm window**: the popup in its own small window at the top right of the Chrome window. The panel's top row reads **ALARM** with the alarm time in the same seven-segment digits as the clock, and **Dismiss**; until then a soft backlight in the bar's blue-to-purple-to-red colours slowly brightens and dims behind the clock, like breathing (it stays lit when reduced motion is on). Chrome can't tell when the operating system blocks its notifications, so the window makes sure the alarm is seen. It is on by default and can be turned off in Settings (**Alarm window**). A newer alarm reuses the open window. Dismissing the window also clears every alarm notification; dismissing a notification closes the window if it shows that alarm; clicking the notification brings the window forward. With the alarm window off, clicking the notification brings Chrome forward and opens the toolbar popup, and the popup also opens directly if a Chrome window is in front when the alarm fires. That needs Chrome 127 or later; older versions show only the notification. A delayed alarm can play within five minutes of its scheduled time. Older missed alarms are skipped.

## Delivery and validation

To install the local build, open `chrome://extensions`, enable **Developer mode**, and select the `progress-clock` folder using **Load unpacked**. Pin **Progressive Day** from the Extensions menu for direct toolbar access.

- **First build.** Implement the toolbar, popup and settings in Manifest V3. Store preferences locally and calculate from the clock on open and while the popup is visible. The launch feature set needs only local preferences and works offline.
- **Release checks.** Verify first-run setup, keyboard use, theme contrast, persistence, midnight, a daylight saving change, a scheduled break, overnight shifts and the transition from a day off to the next scheduled shift. Aim for **3–5 engineering days** for the expanded local version, assuming one developer and one design pass. Store release is separate.
- **Next experiment.** Prototype an optional toolbar badge if testers want to see progress without opening the popup. Consider one-day overrides and clock-out alerts after that. Keep payroll, timesheets and a new-tab dashboard outside the initial scope.

## Pricing

Ship Day and one Workday schedule free. Basic schedules already overlap with DoneAt and Day Percent. Ask early testers which view they use, how often they return and whether varied schedules are a recurring problem. If that problem shows up consistently, test interest in a **$5 one-time upgrade** for multiple schedules or rotating shifts before building billing. The price is an experiment. Listings do not establish competitor sales or predict conversion.
