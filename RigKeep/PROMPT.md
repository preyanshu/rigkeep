# RigKeep: Master Build Prompt (React Native / Expo, iOS widgets, Liquid Glass)

## How to use this file

1. Unzip the RigKeep folder. It holds this file as `PROMPT.md` and a `design` folder.
2. `design/*.png` are the 24 screens, numbered as in the table below. `design/source/*.html` is the markup behind each one: read it for exact colors, sizes, spacing, SVG paths and animation keyframes. It is reference only. Rebuild everything as native React Native components; never load it in a WebView.
3. Open the folder in Claude Code and say: "Read PROMPT.md, then look at every PNG in design. Start with Phase 0 and stop for my confirmation after each phase."
4. Move to the next phase only after the "Done when" checks pass.

Before building, have an RV technician review the seed task list, especially the fifth-wheel tasks. Pricing and trial length are placeholders.

---

## ROLE

You are a senior React Native / Expo engineer and iOS designer. Build "RigKeep" end to end. Work in the phases below, one at a time. Do not start a phase until I confirm the previous one. At the end of each phase, list what exists, what you tested, and what is next.

## PRODUCT

RigKeep is an offline-first RV maintenance tracker for US owners of TRAVEL TRAILERS and FIFTH WHEELS (v1). Motorhomes are shown as "soon".

One sentence: tells the owner exactly what maintenance their rig needs next and lets them mark it done in one tap, even offline.

Core loop (under 30 seconds): Home -> "Due now" card -> Mark done -> Log sheet (date and trailer miles prefilled; optional cost, photo, note) -> Save -> haptic + Rig Health road gauge animates + next due date recalculates.

Market: United States only. Units: miles, USD, US English.
Primary success metric: the user logs a task in their FIRST session.

## DESIGN SOURCE OF TRUTH

Match the 24 attached screens (names and numbers):

| # | Onboarding | # | App | # | Outside the app |
|---|---|---|---|---|---|
| 1 | Splash | 15 | Home | 23 | Home Screen widgets |
| 2 | Welcome | 16 | Log a job | 24 | Reminders on the Lock Screen |
| 3 | How it works | 17 | Job logged | | |
| 4 | Goals | 18 | Trip Ready | | |
| 5 | Rig type | 19 | Pre-trip check | | |
| 6 | Year and name | 20 | History | | |
| 7 | Tire date scan | 21 | My rig | | |
| 8 | Tire age | 22 | Your rigs | | |
| 9 | Last done | | | | |
| 10 | Building your plan | | | | |
| 11 | Your plan | | | | |
| 12 | First job | | | | |
| 13 | Reminders | | | | |
| 14 | Paywall | | | | |

The screenshot wins for visuals and this text wins for behavior. Ask me before deviating.

## DESIGN TOKENS

Concept: setup is a road trip. The landscape moves from dawn to day, gold, dusk and night as the user answers, Roamy drives further along the road at each step, and the paywall is the campsite at night.

- Colors: pine `#0E3B32`, sun `#FFB938`, coral `#F4623A`, paper `#F3F6F2`, ink `#10251F`, muted `#51625B`, line `#DCE4DD`, cream `#FFF6E2` (text on dark).
- Sky pairs (upper / lower band, flat, no gradients): dawn `#FFE6C9` / `#FFD3A6`, day `#D3ECE9` / `#BCE0DC`, gold `#FFDD98` / `#FFCB6B`, dusk `#FAAE80` / `#F48F5E`, night `#0D2C36` / `#123A45`.
- Tags: critical `#FFE1D6` / `#9A2E10`, seasonal `#FFEBC2` / `#6E4600`, routine `#DDEFE6` / `#0F5240`.
- Fonts: Bricolage Grotesque 700/800 (headings, big numbers), Instrument Sans 400-700 (everything else).
- Radii: buttons and pills fully round, cards 24, sheets 36. Touch targets at least 44.
- Icons: inline stroke SVG (24 grid, 2px stroke, round caps). No emoji.
- `<Scene time parallax />`: sky, sun, mountains, hills, pines, ground and road as separate react-native-svg layers.
- `<Roamy size mood driving />`: round yellow vintage trailer, window as the face under a striped awning, pine lower half, one wheel, hitch. Moods: happy, cheer, sleep.
- `<RoadGauge value from />`: Rig Health as a half-circle road that fills with sun yellow toward a coral flag, with a white marker. It replaces the ring everywhere.
- Tier labels always use text, never color alone. WCAG AA contrast.

## MOTION (react-native-reanimated)

- Screen entrance: content rises 24px and fades, about 650 ms, 90 ms stagger.
- Roamy drives in from the left (1.5 s), then bobs; wheels spin, eyes blink about every 4 s.
- Scene parallax: near hills fastest, mountains slowest; road dashes scroll while driving.
- Road gauge: fill and marker travel together from the old value to the new one (1.5 s).
- Sheets slide up (700 ms); confetti falls once on Job logged and Trip Ready.
- Only transform and opacity on the UI thread. Pause loops when a screen is not focused.
- Reduce Motion: show every screen in its finished state with no loops.

## LIQUID GLASS (iOS 26+) WITH FALLBACK

Use `expo-glass-effect` (`GlassView`, `GlassContainer`) for FLOATING and NAVIGATION layers only, never for content cards:

- floating bottom tab bar (Home, Pre-trip, History, Rig)
- rig-switcher pill and bell button over the Home landscape
- bottom-sheet grabber area and the sheet's top edge (Log sheet, Rig switcher)
- Tire scan screen controls (close, flash) and the result sheet
- close buttons on the Paywall and Trip Ready
- the labels on the My rig illustration

Rules:

- Group adjacent glass elements with `GlassContainer`.
- Check `isLiquidGlassAvailable()` AND `isGlassEffectAPIAvailable()` before using glass.
- On iOS below 26 and on Android, fall back to `expo-blur` `BlurView` plus a translucent fill and a 1px hairline.
- Honor Reduce Transparency (use solid colors).
- Never set opacity 0 on a `GlassView` or any of its parents (use its animate props).
- Text on glass must stay AA contrast; add a subtle tint when needed.
- Keep cards, sheets and primary buttons opaque.

## STACK

Expo (latest stable SDK) + TypeScript (strict) + Expo Router, `expo-sqlite`, `zustand`, `react-native-reanimated`, `react-native-svg`, `expo-haptics`, `expo-notifications`, `expo-camera`, on-device text recognition (ML Kit via a maintained RN/Expo wrapper, or Apple Vision through a small Expo module; ask me which), `expo-image-picker`, `expo-print` + `expo-sharing`, `react-native-view-shot`, `expo-blur`, `expo-glass-effect`, `expo-widgets` (iOS), RevenueCat (purchases).

No backend in v1. Everything works offline. Development builds (EAS) are required for widgets and camera OCR; Expo Go is not enough. Ask before adding any dependency not listed.

## DOMAIN RULES

- Rig types: `travel_trailer`, `fifth_wheel` (v1). Others are disabled.
- Tiers: critical (weight 3), seasonal (2), routine (1).
- Triggers: calendar, mileage, event, manufacture_date.
- Rig Health = sum(weight * score) / sum(weight). Score: on time = 1; due within 14 days = 0.7; overdue decays linearly from 0.5 to 0 over 30 days.
- Trip Ready = no critical task overdue AND Rig Health >= 90.
- All intervals are generic DEFAULTS, user-editable, labelled "Default (generic)" with a `source_note` and "follow your owner's manual".
- Never ship a universal lug-nut torque number; the user enters their manufacturer's spec.
- Never state a recommendation as a guarantee.

## TIRE DATE CODE

Call it "tire date code" in the UI (not "DOT code"). It is the last four digits (WWYY) of the code on the sidewall. The letters before it may read DOT or BIS, or be absent, and the full code may be on only one sidewall (hint: "check the inside sidewall too").

- Parse WW 01-53 and YY plausible (not in the future, not older than 20 years). Ignore 3-digit pre-2000 codes.
- Fallback: "Tires installed on [date]", labelled as an estimate.

## TASK SEEDS (all editable defaults, each with a source_note)

**CRITICAL**
- Tire age: inspect yearly from year 5, replace by year 7, counted from the date code.
- Lug nut re-torque at 10, 25 and 50 miles after any wheel is mounted (event).
- Wheel bearings: repack every 12 months or 12,000 mi, whichever comes first.
- Brakes: inspect every 6 months (requires electric brakes).
- Roof sealant: inspect every 6 months; reseal every 2-3 years.
- Propane: leak check each season; tank replace at 10 years; LP detector at 5 years; smoke/CO alarm expiry dates.

**SEASONAL**
- Winterize / de-winterize.
- Spring battery test.
- Slide-out and seal lube (requires slides).
- Water heater flush yearly + anode rod check (requires anode rod).

**ROUTINE**
- A/C filter.
- Hitch clean and lube yearly.
- Torque RV and hitch bolts every 6 months.
- Sanitize fresh water system.

**FIFTH WHEEL ONLY** (mark "verify with a technician" in `source_note`)
- King pin and hitch plate inspect/lube yearly.
- Landing gear lube yearly.
- Pin box and frame inspection each season.

**Components** (asked lazily, one at a time, when a task needs them): brakes, water heater with anode rod?, rooftop A/C, slide-outs count, propane tanks + tank dates, king pin hitch (fifth wheel).

## DATA MODEL (expo-sqlite, with migrations)

Tables: `rigs`, `components`, `task_templates`, `task_instances`, `log_entries`, `checklist_items`, `notification_prefs`, `settings`.

Write a pure TypeScript schedule engine with unit tests: `generateTasksForRig`, `computeNextDue`, `taskStatus`, `rigHealth`, `tireAge`, `streak`.

## PHASES

### P0: Foundations
Project, tokens, fonts, Roamy, base components (Button, Card, Chip, TierTag, IconBubble, BottomSheet, GlassTabBar, GlassPill, icons), and a hidden `/dev/gallery`.
**Done when:** the gallery matches the designs on iOS 26 (glass), iOS 18 (fallback) and Android.

### P1: Data and engine
Schema, seeds, engine, tests.
**Done when:** tests pass for all four trigger types, component gating, the health formula and tire age.

### P2: Splash and onboarding (1-9)
Order: Splash, Welcome, How it works, Goals, Rig type, Year and name, Tire date scan, Tire age, Last done. A road progress bar with Roamy covers the 7 question steps.
- Goals: multi-select; it changes which tips come first, never the maintenance data.
- Rig type: travel trailer or fifth wheel; motorhome disabled, "Soon".
- Scan: on-device OCR, result card, "Type it instead", "Skip for now", permission-denied handling, 10-second timeout to manual entry. If skipped, go straight to Last done.
- Last done: This year / Before that / Not sure. "Not sure" makes the job due now.
- Save progress after each step so closing the app never restarts setup.

**Done when:** first open to a saved rig takes under 90 seconds, and bad scans never save a wrong date.

### P3: Plan, first job, Home and the core loop (10-13, 15-17)
- Building your plan runs for the real generation time, minimum 1.5 s, and never fakes progress.
- Your plan shows the first three jobs. First job is tire pressure; marking it done logs a real entry.
- The Reminders screen explains first; only "Turn on reminders" triggers the iOS permission prompt.
- Home: road gauge over the day scene, the one most urgent job, Coming up list, floating tab bar.
- Log a job sheet, then Job logged with gauge travel, confetti, haptic, next date and Undo.

**Done when:** the loop takes under 30 seconds, and Home never opens empty after setup.

### P4: My rig (21)
Rig illustration with tappable status pins, tire life bar, parts list, interval editor ("Default (generic)" vs "Edited", reset). Editing components regenerates tasks without deleting history.

### P5: Pre-trip (19) and History (20)
- Persisted checklist; Finish resets it with a Roamy celebration.
- Spend bar chart (react-native-svg), filter chips, log detail with photo and note.

### P6: Trip Ready poster (18)
Show once per crossing into Trip Ready. Forgiving streak: a missed week pauses it, never resets it. Share card image via view-shot + expo-sharing, showing only the rig nickname.

### P7: Smart notifications (24)
- One daily summary at a user-chosen time (default 9:00, never 21:00-08:00).
- Categories with actions Done / Snooze 1 day / Open.
- Trip-season prompt and tire-age milestone heads-up.
- Ask permission only from the Reminders screen (13), or later from settings.
- Reschedule on every change; never duplicate. Works offline.

### P8: iOS widgets (23), native via `expo-widgets`
- Small: scene with road gauge, or next job.
- Medium: scene with road gauge and Roamy, plus the next three jobs.
- Lock Screen: `accessoryCircular`, `accessoryRectangular`, `accessoryInline` (gauge + "Roof seal, 12 days late").

Widgets render only SwiftUI-backed Expo UI components, so build them to match the design colors and use glass or system materials where supported. The widget cannot read SQLite: after every log, edit, rig switch and at app open, compute a snapshot (health, next task, overdue days, tire line, trip-ready flag) and push timeline entries for the next 14 days so day rollovers work without the app. Include empty (pre-setup) and Trip Ready states, and deep links to the right screen. Verify the exact API against the installed `expo-widgets` version before coding.
**Done when:** widgets update within seconds of logging a task and work offline.

### P9: Your rigs (22), Pro, Paywall (14)
- Free = 1 rig, core loop, date reminders, widgets.
- Pro = multiple rigs, mileage reminders, service history PDF. Do not advertise cloud backup until it exists.
- The paywall appears once at the end of onboarding, and again from "Add another rig" and "Export PDF".
- Placeholder prices: $29 a year or $3.99 a month, 7-day trial. Always read the real localized price, trial length and saving from RevenueCat.
- Keep it honest: a visible close button from the first frame, "Stay on Free", the renewal price and date next to the button, Restore and Terms. Send the Day 5 trial reminder it promises (offer to turn on notifications if they are off; if refused, change that line).
- PDF export via `expo-print` lists every log entry.

**Done when:** Free users can close the paywall and use the whole core loop, and Pro unlocks all three features.

### P10: Polish and release
Airplane-mode test of every flow, VoiceOver labels (the gauge has a spoken value), Dynamic Type, Reduce Motion (gauge, scenes, Roamy, confetti), Reduce Transparency, light mode only for v1, empty and error states with Roamy, app icon (Liquid Glass icon via Icon Composer), privacy policy ("all data stays on your phone"), TestFlight build.
**Done when:** no network is needed, AA contrast is verified, and cold start to Home takes under 2 seconds.

## NON-GOALS (v1)

Marketplace, campground/trip planning, community, AI chat, service booking, OBD/sensors, per-model schedule data, motorhomes, a backend.

## WORKING RULES

Small typed modules, no dead code, no network calls, all strings in one file, accessibility labels on every control, and tests for the engine, health score, tire-date parser and notification scheduler. Ask me before guessing about anything safety-related or ambiguous in the designs.
