# Progressive Day design plan

Progressive Day gives people two answers from the Chrome toolbar. **Day** shows how much of today has passed. **Workday** shows where they are in their scheduled shift. Both use the same compact horizontal progress bar.

## Design inspiration

The original inspiration is Daylight Machines’ Linear Clock. Its horizontal display turns the day into a scale you can read at a glance. Forty-eight half-hour blocks fill from midnight, with the current block gradually lighting up. Its schedule mode uses color to distinguish intervals such as work and lunch. [JC Torres, Yanko Design, November 13, 2026](https://www.yankodesign.com/2026/11/13/daylight-machines-linear-clock-turns-24-hours-into-a-glowing-progress-bar/)

Translate the ruler-like scale into a compact Chrome popup. Use a continuous fill with three reference labels in Day mode so the bar shows where the current time falls in the day. Keep Workday focused on the configured shift, with an explicit break label and resume countdown. A segmented display or colored schedule overlay can be explored after testing readability at popup size.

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

[Current UI mockup](progress-clock-ui-v4.png) shows the Day timeline, Workday and On break views, and Scheduled break settings.

1. **Toolbar.** A thick-stroke ring opens the popup over the current page. It uses the extension’s theme and shows progress for the selected Day or Workday mode as a solid color that shifts from blue to red as progress grows. It refreshes when the mode or schedule changes and about once a minute while Chrome is running. In Workday mode, the ring pauses during a scheduled break and stays empty until a schedule is saved. The extension listing shows how to pin it.
2. **Popup.** Use a horizontal progress bar with a blue-to-purple-to-red gradient on a slate track, with blue controls, in the compact navy popup. Add a keyboard-accessible **Day / Workday** switch under the header. Remember the last view. Show the current time, a labeled progress percentage and a countdown with an explicit endpoint. Day can read **60% of today · 9h 36m until midnight**. Workday can read **60% of shift · 3h 12m until 6:00 PM** for a 10 AM to 6 PM shift at 2:48 PM.
3. **Time scale.** In Day mode, place **Midnight · Noon · Midnight** under the bar. Position labels using their actual timestamps, including on daylight saving transition days. In Workday mode, keep the configured clock-out time in the countdown and show **On break** while the bar is paused.
4. **Settings tab.** The gear opens theme (System, Light or Dark), time format, and show or hide countdown. Add schedule controls for start time, end time, workdays and one optional **Scheduled break** with the hint “Pause workday progress during this time.” Support one recurring schedule. Show a preview of the configured hours. Day mode is usable immediately. Opening Workday before setup shows **Set work hours**.

## Workday states

| State | Display |
| --- | --- |
| Before work | Starts at 9:00 AM with time until start |
| Working | Percent of scheduled working time elapsed, time until clock-out and the scheduled end |
| On break | On break, time until work resumes and a paused progress bar |
| Shift finished | Shift complete, with the next scheduled start |
| Day off | Day off, with the next scheduled start |

The workday bar measures elapsed scheduled work divided by total scheduled work, excluding the break. The clock-out countdown measures actual time until the scheduled end and includes any upcoming break. For a 9 AM to 5 PM shift with lunch from noon to 1 PM, the bar stays at about 43% through lunch. At 12:30 PM the break view shows 30 minutes until work resumes.

For overnight shifts, the selected weekday is the start day. A Friday 10 PM to Saturday 6 AM shift remains active on Saturday morning. Reject equal start and end times, invalid break ranges and schedules without a workday. Resolve times in the browser's local timezone and calculate from actual timestamps so the bar and countdown follow midnight and daylight saving changes.

## Daily alarms

Settings supports multiple local alarm times, each repeating daily. Users can remove an alarm or test the bundled two-tone beep. Chrome plays the beep with the popup closed. A delayed alarm can play within five minutes of its scheduled time. Older missed alarms are skipped.

## Delivery and validation

To install the local build, open `chrome://extensions`, enable **Developer mode**, and select the `progress-clock` folder using **Load unpacked**. Pin **Progressive Day** from the Extensions menu for direct toolbar access.

- **First build.** Implement the toolbar, popup and settings in Manifest V3. Store preferences locally and calculate from the clock on open and while the popup is visible. The launch feature set needs only local preferences and works offline.
- **Release checks.** Verify first-run setup, keyboard use, theme contrast, persistence, midnight, a daylight saving change, a scheduled break, overnight shifts and the transition from a day off to the next scheduled shift. Aim for **3–5 engineering days** for the expanded local version, assuming one developer and one design pass. Store release is separate.
- **Next experiment.** Prototype an optional toolbar badge if testers want to see progress without opening the popup. Consider one-day overrides and clock-out alerts after that. Keep payroll, timesheets and a new-tab dashboard outside the initial scope.

## Pricing

Ship Day and one Workday schedule free. Basic schedules already overlap with DoneAt and Day Percent. Ask early testers which view they use, how often they return and whether varied schedules are a recurring problem. If that problem shows up consistently, test interest in a **$5 one-time upgrade** for multiple schedules or rotating shifts before building billing. The price is an experiment. Listings do not establish competitor sales or predict conversion.
