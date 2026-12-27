# RigKeep

**Know your rig. Skip the breakdowns.**

RigKeep is an offline-first maintenance tracker for US owners of **travel trailers** and **fifth wheels**. It tells you exactly what your rig needs next and lets you mark it done in one tap, even with no signal at the campground.

- **Core loop (under 30 seconds):** Home → the one most urgent job → **Mark done** → Log sheet (date and miles prefilled) → **Save** → haptic, the Rig Health gauge moves, and the next due date is recalculated.
- **No account, no server:** everything lives on the phone.
- **US units:** miles, USD, US English.

<p align="center">
  <img src="RigKeep/design/01-splash.png" width="180" alt="Splash" />
  <img src="RigKeep/design/15-home.png" width="180" alt="Home" />
  <img src="RigKeep/design/16-log-a-job.png" width="180" alt="Log a job" />
  <img src="RigKeep/design/17-job-logged.png" width="180" alt="Job logged" />
</p>
<p align="center"><sub>Design mockups from <code>RigKeep/design</code>. The app is built to match them.</sub></p>

---

## Contents

- [Features](#features)
- [What's new in v1.1](#whats-new-in-v11)
- [Getting started](#getting-started)
- [Expo Go vs a development build](#expo-go-vs-a-development-build)
- [Scripts](#scripts)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Design system](#design-system)
- [Maintenance rules](#maintenance-rules)
- [Accessibility](#accessibility)
- [Privacy](#privacy)
- [Configuration](#configuration)
- [Developer tools](#developer-tools)
- [Testing](#testing)
- [Status and what's left](#status-and-whats-left)
- [Before release](#before-release)
- [License](#license)

---

## Features

### Setup (about 90 seconds)
- **Road-trip onboarding:** the landscape moves from dawn to day, gold, dusk and night as you answer, and Roamy (the round yellow trailer) drives further along the road at each step.
- **Questions:** goals, rig type (motorhomes shown as "Soon"), model year and nickname, the tire date code, and when the roof, bearings and brakes were last done.
- **Saved progress:** closing the app never restarts setup.
- **Tire date code scan:** on-device text recognition reads the last four digits (WWYY) of the sidewall code.
  - A code is accepted only when two frames in a row agree, and the parser rejects anything implausible, so a bad scan never saves a wrong date.
  - **Type it instead**, an "installed on" estimate, and **Skip for now** are always available.
- **Building your plan:** runs for the real time it takes to save, with a minimum of 1.5 seconds, and never fakes progress.
- **Then:** your plan, a quick first job (tire pressure), reminders, and the paywall shown once at the end.

### Daily use
| Tab | What it does |
|---|---|
| **Home** | Rig Health as a half-circle road gauge over the day scene, the most urgent job with **Mark done**, and what's coming up. |
| **Pre-trip** | A saved eight-item checklist. Roamy drives on as you tick items, and **Finish** celebrates and resets it. |
| **History** | Six months of spending as a bar chart, filters by system, every logged job with its photo and note, and a service history PDF (Pro). |
| **Rig** | Needs attention (late and due-soon jobs from any system), tire life, every part, every job's interval with a Default or Edited badge, and your lug nut torque spec. |

### Also
- **Trip Ready poster:** appears once each time the rig becomes Trip Ready (nothing critical overdue and Rig Health at 90 or more). It shows a forgiving streak and shares an image that contains only the rig's nickname.
- **Notifications (local, offline):**
  - A daily summary at your chosen time, never between 9 PM and 8 AM.
  - **Mark done**, **Tomorrow** and **Open** buttons.
  - Trip-season prompts on Fridays from April to October, and tire-age heads-ups.
- **iOS widgets:** Rig Health (small and medium), Next job (small), and Lock Screen widgets (circular, rectangular and inline), fed a 14-day timeline so the day rolls over without opening the app.
- **Pro:** more rigs, mileage-based reminders, the service history PDF and the resale packet. Free keeps one rig, the core loop, date reminders, widgets and everything else in v1.1.

---

## What's new in v1.1

Picked from research into what towable owners ask for and what other RV apps offer. Everything below lives on the phone and works offline. Find it on **My rig → Your data** unless noted.

| Feature | What it does |
|---|---|
| **Backup and restore** | One file with every rig, job, cost, note and photo, saved through the share sheet to Files, iCloud Drive or Google Drive. Restore it on a new phone, including from Welcome. The app reminds you a month after your last backup if something changed. |
| **Warranty** | Purchase date and dealer, each coverage with its time left, and an issue tracker with photos: found, reported, approved, fixed or denied, plus claim numbers. Reminders cover registering within 30 days, reporting a problem within 20 days, and coverage ending. **Send issues to my dealer** makes a PDF with photos. |
| **Tires, one by one** | Tap Tire life. Set axles and a spare, and give each tire its own date code, so replacing one doesn't reset the rest. Tire life follows the oldest road tire. |
| **Seal checks** | A guided walk around the roof, caps, windows, slides and seams, with a photo and a verdict for each. It logs the roof seal inspection, tracks whether checks come about every 3 months (what many warranties ask for), turns "needs work" into a warranty issue, and shares a seal record PDF. |
| **Rig binder** | VIN (checked as you type), make, model and plate, plus a button that opens NHTSA's recall lookup. Papers have renewal dates or **Never expires**, reminders, card photos and a call button. Appliance models and serial numbers have data plate photos. |
| **Storage** | Put the rig in storage and use-based jobs (lube, filters, sanitizing) stop counting the stored days. Roof, battery, propane and alarm checks keep their dates, and trip prompts pause. On return, it offers the pre-trip check. |
| **Generator** (optional) | A parts tile for built-in or portable generators: oil changes by hour meter or months, with a 20-hour break-in change and the monthly run. Oil changes appear in History. |
| **Resale packet** (Pro) | From History or My rig. One PDF for a buyer: IDs, key dates, tires, seal record, serial numbers, warranty work, generator and the full service history. Costs, notes, photos, open issues and the plate are your choice. Insurance, registration and phone numbers are never included. |

Four database migrations (2–5 in `src/db/schema.ts`) upgrade existing installs in place, and backups made by older versions still restore.

---

## Getting started

### Requirements
- Node.js 20 or newer (developed on Node 24) and npm
- An iPhone or Android phone with **Expo Go**, on the same Wi-Fi as your computer

### Install and run
```bash
git clone https://github.com/preyanshu/rigkeep.git
cd rigkeep
npm install
npx expo start --port 8082
```
Scan the QR code with the iPhone Camera app (or from Expo Go on Android).

> `.npmrc` sets `legacy-peer-deps=true`. expo-router pulls in a web-only package that asks for a newer React than SDK 58 pins, and React Native never uses it.

### If screens look stale
Expo Go caches screen chunks. Restart the server with a clean cache and force-quit Expo Go:
```bash
npx expo start --clear --port 8082
```

---

## Expo Go vs a development build

Most of the app runs in Expo Go. These features need native code that Expo Go doesn't include:

| Feature | Expo Go | Development build |
|---|---|---|
| Onboarding, core loop, all tabs, PDFs, notifications, backups, v1.1 features | Yes | Yes |
| Live tire date scanning (camera works, but no text recognition) | Falls back to typing | Yes |
| Home Screen and Lock Screen widgets | No | Yes |
| Real purchases (RevenueCat) | No | Yes, once configured |

A development build for an iPhone needs an Apple Developer Program membership. From a Mac you can run `npx expo run:ios --device`; otherwise use EAS Build.

---

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the dev server |
| `npm test` | Run the Jest test suite (240 tests) |
| `npm run lint` | ESLint (eslint-config-expo) |
| `npm run typecheck` | TypeScript, strict |
| `npx expo export --platform ios --platform android` | Bundle both platforms (a quick build check) |

---

## Tech stack

- **Expo SDK 58**, React Native 0.88, React 19, **TypeScript** (strict, `noUncheckedIndexedAccess`)
- **Expo Router**: file-based navigation
- **expo-sqlite**: local database with versioned migrations
- **zustand**: app state
- **react-native-reanimated 4** and **react-native-svg**: all illustration and motion
- **expo-glass-effect** (Liquid Glass on iOS 26+) with an **expo-blur** fallback
- **expo-notifications**, **expo-camera** with **expo-text-extractor** (Apple Vision / ML Kit), **expo-image-picker**, **expo-file-system**
- **expo-print**, **expo-sharing**, **react-native-view-shot**: PDF and poster sharing
- **expo-widgets** with **@expo/ui** (SwiftUI): iOS widgets
- **react-native-purchases**: RevenueCat
- **Jest** with **jest-expo**: tests

---

## Project structure

```
RigKeep/                 Design pack: PROMPT.md (the build spec), design PNGs and HTML source
assets/                  App icon, splash, Android icon layers, fonts
src/
  app/                   Routes (Expo Router)
    _layout.tsx          Root: fonts, Pro state, notification taps
    index.tsx            Entry: resumes setup or opens Home
    onboarding/          Splash, Welcome, How it works, Goals, Rig type, Rig details,
                         Tire scan, Tire age, Last done, Building, Plan, First job, Reminders
    (tabs)/              Home, Pre-trip, History, Rig (floating glass tab bar)
    job-logged.tsx       Gauge travel, confetti, Undo
    trip-ready.tsx       Poster and streak
    paywall.tsx          Pro paywall
    add-rig.tsx          Add another rig (Pro)
    backup.tsx           Back up and restore
    warranty.tsx         Purchase, coverage and warranty issues
    seals.tsx            Seal check record; seal-check.tsx is the guided walk
    binder.tsx           Rig IDs, recalls, papers and appliance serials
    resale.tsx           Resale packet options (Pro)
    privacy.tsx          Privacy policy
    dev/gallery.tsx      Hidden component gallery (dev builds only)
  engine/                Pure TypeScript schedule engine: no React, no database
  db/                    SQLite schema, migrations and the repository
  state/                 zustand stores: the active rig, Pro, warranty, tires, seals, binder, generator
  components/            UI: Scene, Roamy, RoadGauge, glass, sheets, cards, …
  notifications/         Pure planner, scheduler and tap handling
  widgets/               Widget snapshot and timeline, the three widgets, sync
  purchases/             RevenueCat wrapper and offer formatting
  history/               Spending math and the PDF builder
  rig/                   Parts, tires by position, seal checks, generator, their PDFs and repository
  backup/                Backup file format (pure) and file I/O
  warranty/              Coverage and issue logic, repository, dealer PDF
  binder/                VIN check, renewals, repository
  resale/                Resale packet builder (pure) and sharing
  onboarding/            Setup state, steps and saving the rig
  ocr/                   Tire scan frame reading
  motion/                Easings, entrance animation, loop gating
  theme/                 Tokens and typography
  strings.ts             Every user-facing string (US English)
  format.ts              Dates, money, miles and due labels
```

---

## How it works

### Data flow
1. **SQLite** stores rigs, parts, task instances, the log, the checklist, notification preferences and settings. In v1.1 it also stores warranties and issues, tires, seal checks, documents, appliances, storage periods and the generator.
2. The **rig store** loads the active rig and hands it to the engine's `evaluateRig`, which returns every task's due date and status, the urgency queue, Rig Health and Trip Ready.
3. After every evaluation (a log, undo, edit, rig switch or app open) the store:
   - re-plans notifications: cancels everything it scheduled, then schedules the next 14 days, so nothing is ever duplicated
   - pushes a 14-day widget timeline
   - detects crossing into Trip Ready, so the poster shows exactly once

### The schedule engine (`src/engine`)
A pure TypeScript module, fully unit-tested:
- **Triggers:** `calendar` (every N months, or yearly on a date), `mileage` (every N miles or N months, whichever comes first), `event` (lug nuts at 10, 25 and 50 miles after a wheel is mounted) and `manufacture_date` (counted from a part's date, such as tires, propane tanks or alarm expiry).
- **Key functions:** `generateTasksForRig`, `computeNextDue`, `taskStatus`, `rigHealth`, `tireAge`, `streak`, plus `previewCompletion`, which shows "72% to 78%" before you save, computed exactly as saving will.
- **History is never deleted:** saying No to a part retires its jobs, and they come back with their history.
- **Storage** (`storage.ts`): templates marked `pausesInStorage` have their due dates pushed out by the days the rig was stored since they were last done, so they can't come due while stored.

### Photos
Photos for jobs, warranty issues, seal checks, papers and appliances are copied into the app's documents folder (iOS can purge the picker's cache). They're stored as relative paths, because the absolute container path changes when iOS updates the app.

### Backups
A backup is one JSON file: every owner table plus each photo as base64. Restore validates the file first. It writes photos to a side folder and swaps them in only after the database transaction commits, so a failed restore leaves the phone as it was. Columns come from the live schema, never from the file, and this phone's notification permission and purchase status are kept.

---

## Design system

Defined in `src/theme/tokens.ts`. The 24 mockups in `RigKeep/design` are the visual reference.

- **Colors:** pine `#0E3B32`, sun `#FFB938`, coral `#F4623A`, paper `#F3F6F2`, ink `#10251F`, muted `#51625B`, line `#DCE4DD`, cream `#FFF6E2`.
- **Tiers:** critical, seasonal and routine each have their own tag colors, and a tier is always shown with text, never color alone.
- **Fonts:** Bricolage Grotesque 700/800 for headings and big numbers, Instrument Sans 400–700 for everything else (bundled).
- **`<Scene>`:** sky, sun, mountains, hills, pines, ground and road as separate SVG layers, in five times of day (dawn, day, gold, dusk, night). Near layers drift fastest. The geometry reproduces every design screen to within 1 px.
- **`<Roamy>`:** the mascot, with happy, cheer and sleep moods. He drives in, bobs, spins his wheel and blinks.
- **`<RoadGauge>`:** Rig Health as a half-circle road filling with sun yellow toward a finish flag. The fill and the marker move together on one native transform.
- **Liquid Glass:** used only for floating and navigation layers (tab bar, rig pill, bell, close buttons, scan controls), never for content cards. It falls back to a blur with a hairline edge, and turns solid under Reduce Transparency.
- **Motion:** only transform and opacity animate. Loops pause when a screen isn't focused, and everything shows its finished state under Reduce Motion.

---

## Maintenance rules

From `RigKeep/PROMPT.md`:

- **Rig Health** = Σ(weight × score) / Σ(weight).
  - Weights: critical 3, seasonal 2, routine 1.
  - Scores: on time 1; due within 14 days 0.7; overdue falls from 0.5 to 0 over 30 days.
- **Trip Ready** = no critical job overdue **and** Rig Health ≥ 90.
- **Generic defaults:** every interval is labelled "Default (generic)", carries a source note and "Follow your owner's manual", and can be edited and reset.
- **No torque number:** the app never ships a lug-nut torque value. The owner enters their manufacturer's spec.
- **Tire date code:** the last four digits (WWYY). The week must be 01–53, the year can't be in the future or more than 20 years old, and three-digit pre-2000 codes are ignored.
- **Parts:** asked about one at a time, when a job needs them. A job for a part you haven't been asked about yet still shows (the safer choice).
- **Streak:** forgiving. A week with something critical overdue adds nothing but never resets the count.

---

## Accessibility

- Every control has a VoiceOver label; the gauge speaks "Rig Health 78 percent".
- **WCAG AA contrast** is enforced by a test over 33 real text, background and control color pairs (`src/theme/__tests__/contrast.test.ts`).
- **Dynamic Type:** text scales, controls grow instead of clipping, and big display numbers are capped where a layout would break.
- **Reduce Motion** and **Reduce Transparency** are honored everywhere.
- Touch targets are at least 44 pt. Light mode only for v1.

---

## Privacy

All data stays on the phone. There's no account, no server and no analytics. Reminders are local notifications. The camera reads the tire code and takes log photos on the phone. Backups are files you save yourself, and RigKeep never uploads them. **Check recalls** opens NHTSA's site with your VIN, and only when you tap it. Apple and RevenueCat see only the purchase and an anonymous ID. The full policy is in the app (Rig → **Privacy**).

---

## Configuration

`app.json`:

| Setting | Purpose |
|---|---|
| `expo.ios.bundleIdentifier` / `expo.android.package` | `com.rigkeep.app` |
| `expo.scheme` | `rigkeep`: deep links, such as widgets opening a job's Log sheet |
| `expo.extra.revenueCat.iosApiKey` / `androidApiKey` | RevenueCat public SDK keys. **Empty for now:** the paywall shows sample prices and purchases are disabled |
| `expo-widgets` plugin | Widget definitions. App group `group.com.rigkeep.app` (default) |
| `expo-camera` plugin | Camera permission text; microphone off |

### Setting up purchases
1. Create the products in App Store Connect (a yearly plan with a 7-day free trial, and a monthly plan).
2. In RevenueCat, create a `pro` entitlement and an offering with **annual** and **monthly** packages.
3. Put the public SDK keys in `expo.extra.revenueCat`.

Prices, the trial length and the saving shown on the paywall then come from the store, in the customer's currency.

---

## Developer tools

Only in development; release builds don't include them.

- **Component gallery:** long-press the rig-name pill on Home. It shows every building block, glass in all three modes, and the bottom sheet.
- **Reset setup and start over:** wipes local data and photos.
- **Open Trip Ready poster** and **Open paywall:** preview them without earning them.
- **Pretend Pro (dev only):** unlocks the Pro features without a purchase.

---

## Testing

```bash
npm test
```

There are 240 tests in 25 suites, covering:
- the schedule engine: all four trigger types, part gating, the health formula, tire age, the streak replay and the completion preview
- the tire date code parser and the scan's frame confirmation
- the notification planner: quiet hours, one summary per day, snoozes, trip season, tire heads-ups, Free vs Pro mileage, the Day 5 trial reminder
- the widget snapshot and 14-day timeline
- spending math, the service history PDF (including HTML escaping) and paywall offer formatting
- due labels and formatting, parts rows and "needs attention"
- WCAG AA contrast
- v1.1: the backup format and restore plan (including older backups and path-safety), warranty deadlines and the dealer PDF, tires by position, seal records and their PDF, VIN check digits and renewals, storage pauses, generator due logic, every new reminder, and the resale packet's privacy rules

---

## Status and what's left

All ten build phases in `RigKeep/PROMPT.md` are complete, and v1.1 (phases 11–16) is on top. All of it was checked on an iPhone in Expo Go.

**Still to do, blocked on an Apple Developer account:**
- [ ] A development build to try the widgets and live tire scanning
- [ ] RevenueCat keys and App Store products for real purchases
- [ ] A TestFlight build
- [ ] The Liquid Glass app icon, made in Icon Composer on a Mac. A standard Roamy icon is in place until then.
- [ ] Automatic iCloud sync of backups (needs the iCloud entitlement). Until then, backups are saved by hand from the share sheet.

**Possible follow-ups:**
- Background notification actions, so **Mark done** and **Tomorrow** work without opening the app (needs `expo-task-manager`)
- Android widgets (supported by expo-widgets; v1 is iOS-only)
- Scene artwork inside the widgets, rendered to an image by the app
- Clean up 8 older lint errors from the React Compiler rules (Reanimated shared values and setState in effects)
- Departure and arrival checklists, tow vehicle, household sharing, make- and model-specific plans

---

## Before release

- [ ] Have an **RV technician review the task seed list** (`src/engine/seeds.ts`), especially the fifth-wheel tasks and their tiers.
- [ ] Confirm pricing and the trial length (currently placeholders: $29 a year or $3.99 a month, with a 7-day trial).
- [ ] Publish the privacy policy at a public URL for the App Store listing.

---

## License

[MIT](LICENSE) © 2026 Preyanshu Mishra
