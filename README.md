# Training Card

A lightweight, mobile workout tracker hosted on GitHub Pages. No build step or runtime package dependencies.

## ATHLOS program (v3.1)

Switch between the four-day upper/lower rotation and the two-day full-body fallback; each remembers its own place. Upper A and B include 20 minutes of moderate cardio. The optional conditioning day can be logged without lifting; low-volume power work appears later in the program and is optional. The first block caps sets at two per exercise, encourages 3–4 reps in reserve, and lasts at least 14 days and four completed resistance sessions. Loads from an earlier plan are only conservative suggestions, never a required prescription. Subsequent blocks encourage modest progressive overload and gradually grow aerobic and step goals. Use a shorter day or rest when recovery is poor. Avoid painful movements and seek appropriate clinical assessment for recurring or worsening symptoms.

Daily check-ins track steps, sleep, additional cardio minutes, and shoulder comfort. Actual cardio minutes recorded on a workout are counted separately; enter only additional activity in the check-in. Averages use logged days only. Weekly lift targets exclude conditioning-only sessions. All check-ins are stored locally and included in backups; conflicting daily records are rejected on merge.

## Use

The dashboard recommends the next core workout, shows weekly consistency and estimates session duration. Choose an exercise variation, equipment label, weight convention, increment, planned sets and rest time before starting a workout. Log each set's actual load/result, then check it off. RIR means reps in reserve; ATHLOS progression uses logged RIR. Completed exercises collapse. Copy a prior result explicitly without marking the new set complete. A rest timer starts after each completed set and survives a reload. Adjust unfinished sets during a workout. Start, resume after a reload, finish early, or discard an in-progress workout. Correct finished workouts from Progress → Edit, then save or cancel the staged corrections.

Progress shows actual completed loads and reps, estimated one-rep max for eligible loaded lifts (not a tested max), time-filtered charts, weekly sets by primary exercise group, calendar-week consistency, and goal-aware body-weight averages. Power, timed, distance, AMRAP and drop-set work use manual progression. Normal sessions earn a suggested increase only when every planned set meets the target at the same load; ATHLOS additionally requires at least one logged RIR per set. Rebuild sessions repeat comfortable loads. Suggestions never rewrite completed sets. Deload work is recorded but does not replace normal-session targets.

Settings controls the weight goal, available time, weekly workout goal, personal reminders and JSON export/import. There is no automatic cloud synchronization; move a backup between devices manually. Use merge to combine nonconflicting histories from different devices; duplicate records are ignored and conflicting records are rejected rather than overwritten. Replace import remains available with a recovery download and local pre-import copy. Keep periodic exports outside the browser.

## Data migration and limitations

- Version 3.1 continues to read/write the same v2 storage; existing active/finished session snapshots are never rewritten. New prescriptions have distinct slot IDs, while identical variations retain exercise-level history. The initial plan defaults to a gradual cut and 75 minutes (existing non-default time is retained). Version 2 writes `gym-card-state-v2`; the original `gym-card-state` is never modified.
- The full old object remains under `legacy` and in every exported backup. Measurements migrate to local calendar dates. Old loads seed initial targets only for the default variation/equipment.
- Old checkmarks are archived, not treated as a current session. Old history is marked unverified because the original app may have stored a future load instead of the actual load. Missing per-set results cannot be reconstructed.
- Storage is scoped to browser and origin. Open the same original site/browser to migrate its data. GitHub contains code, not workout records.
- Corrupt saves and read failures pause saving. Quota failures show a persistent warning. A second-tab update pauses writes to avoid silent overwrites.
- Legacy entries retain their recorded date labels; their original UTC date-boundary ambiguity cannot be resolved automatically.
- Weekly muscle-group sets are primary-group counts, not estimates of every muscle stimulated. The weight chart compares loads and reps rather than summing unrelated lifts as “total strength.”

## Install and offline use

Open the published site in your usual browser to retain your saved history. Add it to the Home Screen using the browser's install/share menu when supported. After the first successful online load and service-worker installation, the app can be reopened offline. Workout data remains on the current browser/device; installation does not create cloud sync. Export backups regularly, especially before changing device or browser.

## Development

Use Node 22+ for tests, and Python 3 to serve:

```sh
npm test
npm run serve
```

Open http://localhost:8080 (ES modules require HTTP rather than opening a file directly).

```sh
npm install --no-save --package-lock=false playwright@1.56.1
npx playwright install chromium
node tests/browser.mjs
```

CI runs regression tests and an isolated phone-size browser flow. Browser tests use synthetic data only.

- `workouts.js`: stable exercise definitions and variations
- `program.js`: rotating modes, return-to-training block and wellness metrics
- `core.js`: session, migration, progression and calendar calculations
- `storage.js`: persistence, validation and backup handling
- `app.js`: views, interaction, timers and screen wake lock
- `charts.js`, `insights.js`, `styles.css`: charts, workout guidance and styling
- `sw.js`, `manifest.webmanifest`: offline static assets and install metadata; bump the cache identifier whenever shipping a new release.

The workout plan is editable source data. Personal reminders are user-editable; the app does not diagnose symptoms or automatically prescribe exercise substitutions.
