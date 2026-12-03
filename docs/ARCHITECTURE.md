# Architecture

## Overview

- **Content** lives in `content/` as Markdown files with YAML frontmatter. It is readable directly on GitHub, so it can be used for practice before the app exists. The app reads the same files.
- **App** is a Vite + React + TypeScript web app at the repo root (`src/`). It is installable and works offline (PWA via `vite-plugin-pwa`). All data stays on the device (IndexedDB). No server.

```
content/
  routine.md                 daily routine (blocks, minutes, rules)
  chords.json                chord shapes used by diagrams
  stages/
    00-setup.md              one file per stage (frontmatter = stage data, body = intro)
    01-....md                stages run in one straight line, by `order`
  lessons/
    00-setup/01-holding-the-guitar.md   one file per lesson
    ...
src/
  content/       loading + parsing + types (import.meta.glob of content/**, ?raw)
  audio/         metronome scheduler, pitch detection (tuner), shared AudioContext
  progress/      practice log, finished lessons, check passes, tempo rule, linear unlock and resume rules (IndexedDB via idb-keyval)
  playalong/    backing tracks, drum patterns, and styles (src/playalong/styles.ts)
  components/    ChordDiagram (svguitar), Tab (monospace block), Timer, Step, RecordBox, JamPicker, etc.
  pages/         Home, Path, Lesson, Tools (Tuner, Metronome, Changes), Log, Settings
tests/           vitest
```

## Content format

### Stage file (`content/stages/NN-slug.md`)

```yaml
---
id: stage-1
order: 1                       # stages are one straight line: orders run 0, 1, 2, ... with no gaps
title: Both hands
weeks: "1-3"                   # rough guide at ~30 min/day
goal: One sentence on what you can do at the end of this stage.
principles:                    # 3 to 6 short sentences: what this stage trains (shown on Path)
  - Fret just behind the fret wire, with the fingertip.
  - Play every note clean before you play it fast.
  - Keep your hands relaxed.
checks:                        # all must be passed on 2 different days
  - id: s1-spider-70
    text: Play the 1-2-3-4 exercise across all six strings in eighth notes at 70 bpm with no buzzing notes.
    kind: tempo                # tempo | count | manual
    bpm: 70                    # kind: tempo
    subdivision: eighth
  - id: s2-changes-g-c
    text: 30 clean changes between G and C in one minute.
    kind: count                # kind: count
    target: 30
    chords: [G, C]
songs:                         # title + artist + why only. Never copy tabs or lyrics.
  - title: Seven Nation Army
    artist: The White Stripes
    why: Single-note riff on one string, good for alternate picking.
---
Markdown body: short intro to the stage. Plain musician language. No tech terms, no metaphors.
```

Older files may still have `branch` and `requires`. The parser ignores them. Only `order` matters.

### Lesson file (`content/lessons/NN-stage-slug/NN-slug.md`)

```yaml
---
id: s1-spider                  # unique
stage: stage-1
order: 1                       # strict lesson order inside the stage: 1, 2, 3, ... with no gaps
kind: lesson                   # lesson (default) | piece
title: The 1-2-3-4 finger exercise
summary: One sentence.
exercises:
  - id: s1-spider-ex1
    name: 1-2-3-4 on one string
    block: warmup              # warmup | technique | changes | rhythm | song
    minutes: 5
    bpm: { start: 50, target: 70 }   # omit if no metronome
    subdivision: eighth        # quarter | eighth | triplet | sixteenth
    timeSignature: "4/4"
    chords: []                 # chord names from chords.json (for changes blocks)
    instructions: >
      What to do, step by step.
    tab: |
      e|-----------------|
      B|-----------------|
      G|-----------------|
      D|-----------------|
      A|-----------------|
      E|-1-2-3-4---------|
---
Markdown body: what this is, how to do it (numbered steps), common mistakes, what "clean" sounds like.
Chord diagrams: write `[chord:G]` on its own line; the app renders it from chords.json.
```

A `piece` is a fun, real piece of music that uses the stage's techniques (an original riff, a 12-bar blues, a short math-rock section). Each stage should have at least one (validate warns if not).

An exercise can also have a `jam`: practice over a backing track in a style the player picks.

```yaml
    jam:
      key: A                   # root note: C, C#, Db, D, ... B
      mode: minor              # major | minor | dominant (dominant = blues/rock with 7th chords)
      chords: [G, C]           # optional. If given, the track loops these (one bar each) instead of the style's own progression
      styles: [blues-shuffle, rock]   # optional. Limit which styles are offered. Default: all that fit the mode
```

`chords` must be understood by `chordInfo` (src/playalong/theory.ts) but do not have to be in chords.json. The existing `backing` field works as before; an exercise with both offers the lesson's own track as "Lesson track" next to the styles. `practices` still lists the checks an exercise helps with.

Validation (`validate`) also checks that stage orders run 0..N and lesson orders run 1..N inside each stage, that each stage has 3 to 6 principles, and that `kind`, `jam.key`, `jam.mode`, `jam.chords` and `jam.styles` are valid.

### `content/chords.json`

```json
{
  "G": { "frets": [3, 2, 0, 0, 0, 3], "fingers": [2, 1, 0, 0, 0, 3] },
  "F (small)": { "frets": [-1, -1, 3, 2, 1, 1], "fingers": [0, 0, 3, 2, 1, 1], "barre": { "fret": 1, "from": 1, "to": 2 } }
}
```
`frets` runs low E to high e. `-1` = not played, `0` = open. `barre.from`/`to` are string numbers (1 = high e).

### `content/routine.md`

Frontmatter lists the blocks (`id`, `name`, `minutes`, `minutesShort`; the parser needs `blocks`) and `rules` (strings). Home shows the rules in "Rules for practicing". Body explains the daily routine: warm up 5 minutes from a finished lesson, continue the current lesson step by step, then play along with the current piece or a style you like. There is a 15-minute version.

## App behavior

- **Home**: where you left off. "Continue" card with the stage ("Stage 3 of 10"), lesson title, "Step 2 of 4: name", a bar of the lesson's steps and a Continue button (`#/lesson/<id>?step=<exerciseId>`). First time: "Start with Stage 1: ...". After the last lesson of a stage: "Pass the stage checks" (links to `#/path?stage=<id>`). All stages passed: "You finished the path". Also: a small "Warm up first (5 min)" card (one warm-up from a finished lesson, rotating by day; hidden when no lesson is finished), a tip when a check of the current stage is still open after 14 days, "N of M lessons done" with the next two lessons dimmed and locked, and the collapsible "Rules for practicing". `#/today` redirects to Home.
- **Path**: one strict line of stages. Each stage shows its goal, status (Passed / Current / Locked), "What this stage trains" (the principles), the numbered lessons (finished, current "Continue", or locked; pieces have a music icon and a "Piece" badge), then the checks, then songs. Only the current stage is expanded by default; `?stage=<id>` expands and scrolls to a stage. Checks stay locked ("Finish the lessons above first") until every lesson of the stage is finished. Locked lessons are not links.
- **Lesson**: the Markdown body, then the exercises as numbered steps (accordion). Each step has the exercise card (with the style picker when the exercise has a `jam`), a timer, and the "Finished this step?" box that writes a log entry. `?step=<exerciseId>` opens and scrolls to a step; otherwise the first step without a log entry opens. Opening a lesson or step saves the place (`last`). "Finish lesson" is enabled when every step has a log entry; it marks the lesson finished and goes to the next lesson (or to the stage checks on Path after the last lesson of a stage). Previous/next follow path order across stages; next stays locked until this lesson is finished. A locked lesson shows a notice with a link to Home.
- **Style picker** (`JamPicker`): on an exercise with `jam`, "Pick a backing track" chips (Lesson track first if the exercise also has `backing`, then the styles), the style's "sounds like" note, the chords, and the play-along panel for the generated track. The panel is keyed by style so changing style stops the old track. The last style per exercise is remembered in localStorage (`lg-style:<exerciseId>`).
- **Tools**: tuner (mic, standard E, shows note + cents), metronome (bpm 30-250, time signatures 2/4-7/8 incl. 5/4 and 7/8, subdivisions, accent on beat 1, tap tempo), chord-change counter (60 s timer + tap count, pick two chords).
- **Log**: practice history per day, best bpm per exercise, change counts over time. Entries for exercises that no longer exist show as "Older exercise".
- **Settings**: theme, "Open all lessons" (localStorage `lg-open-all`, default off; for trying things out: every lesson and check opens in any order), install, offline status, erase progress.

### Rules in code (`src/progress/`)
- Progress state: practice `entries`, check `passes`, `stageStarts`, `lessonsDone` (lesson id to date finished) and `last` (`{ lessonId, exerciseId?, at }`, where the user left off). Old saved data loads with defaults for the new fields. Store actions: `finishLesson`, `unfinishLesson`, `setLast`.
- A step (exercise) is done when it has any log entry.
- A check passes when recorded as met on 2 different calendar days. A stage is passed when all its checks pass.
- The path is strictly linear. `pathOrder` sorts lessons by stage order, then lesson order. `stageUnlocked`: every earlier stage is passed (the first stage is always open). `lessonUnlocked`: its stage is open and every earlier lesson of the stage is finished (a passed stage can be revisited in any order). `stageChecksOpen`: every lesson of the stage is finished.
- `resumePoint`: the lesson the user left (`last`) if it is open and not finished, otherwise the first open unfinished lesson of the current stage. The step is the first exercise without a log entry, else the last one. When every lesson of the stage is finished but its checks are not passed: the checks. Null when every stage is passed.
- `warmupPick`: one warm-up exercise (technique exercises if none) from a finished lesson, rotating by day.
- "Open all lessons" makes every lesson and the checks open.
- Tempo rule: after 3 clean passes in a row at a bpm, suggest +5 bpm (never above the exercise target unless the user chooses).
- If a stage's check is not passed 14 days after the stage was started, Home shows a tip linking to the exercise that practices it (`overdueChecks`).

### Audio
- One shared `AudioContext`, created on first user tap.
- Metronome: lookahead scheduler (setInterval ~25 ms, schedule ~100 ms ahead using `AudioContext.currentTime`). Clicks are short oscillator blips; beat 1 higher pitch.
- Tuner: `getUserMedia` with echoCancellation/noiseSuppression/autoGainControl off, AnalyserNode time-domain data, YIN or autocorrelation pitch detection, 70-1400 Hz range.

## Testing
- `npm test` (vitest): content validation (every file parses, ids unique, references resolve, chords exist), progress rules, metronome timing math, pitch detection on synthetic sine waves.
- `npm run build` must succeed.

## Licenses
Dependencies must be MIT, Apache 2.0, BSD, ISC, or MPL 2.0.

## Step 3: Play-alongs (`src/playalong/`)

Everything is generated in the browser or loaded from the user's own files. No copyrighted audio ships with the app.

- **Backing tracks from content.** An exercise may have an optional `backing` field:
  ```yaml
  backing:
    chords: [A7, A7, A7, A7, D7, D7, A7, A7, E7, D7, A7, E7]   # one entry per bar; "G C" = two chords in one bar
    feel: shuffle            # straight | shuffle
    drums: shuffle           # rock | shuffle | half-time | waltz | odd-5-4 | odd-7-8-223 | odd-7-8-322 | none
    bass: root-fifth         # root | root-fifth | walking | none
    loop: true
  ```
  The app synthesizes drums (kick, snare, hi-hat from noise and oscillators), bass, and a soft chord pad with the Web Audio API and plays them at the exercise's bpm and time signature, using the same lookahead scheduler as the metronome. Volume per part, and a count-in of one bar.
- **Styles from a `jam`.** `src/playalong/styles.ts` turns a `jam` (key, mode, optional chords) into a `Backing` plus time signature and tempo: `stylesFor(jam)`, `buildJamBacking(jam, styleId, exerciseBpm?)`, `STYLES`. Styles: `blues-shuffle` (12 bars, 4/4 shuffle, 80 bpm), `rock` (4/4, 100), `ballad` (half-time, 70), `waltz` (3/4, 90), `odd-5` (5/4, 90), `math-7` (7/8, 180 counted in eighth notes) and `drums-only` (no chords, no bass, no speed trainer). Each style has `fits` (the modes it has a progression for). Chords are spelled with flats for F, Bb, Eb, Ab, Db and their relative minors, with sharps otherwise. With `jam.chords` the style plays them in a loop, one bar each in every style (list the full form, e.g. 12 entries for a blues). The start tempo is the exercise's `bpm.start` and the speed-trainer target is `bpm.target`; both are doubled in x/8 styles because there the bpm counts eighth notes.
- **Drum beats tool.** Tools gets a "Drums" tab: pick a pattern and time signature (incl. 5/4, 7/8 as 2+2+3 and 3+2+2), bpm, play.
- **Song section looper.** Tools gets a "Song loop" tab: the user loads their own audio files (one full mix, or several parts such as guitar, bass, drums, other made with Demucs on their computer). Files stay on the device (IndexedDB). Waveform display, set loop start/end, speed 50-100% with pitch kept (`HTMLMediaElement.preservesPitch`, or Web Audio with a simple time-stretch), mute/solo per part so the guitar part can be muted.
- **Speed trainer.** In the looper and in backing tracks: start at a chosen speed; each time the user marks a pass as clean, count it; after 3 clean passes in a row raise speed by 5% (looper) or 5 bpm (backing), up to the target. Same rule as `tempoAdvice`.

## Step 4: Listening (`src/listen/`)

Uses the mic or an audio interface input (`getUserMedia`, processing off). Runs in an AudioWorklet where possible.

- **Latency calibration.** One-time: the app plays clicks, the user plays a muted string on each click; the median offset is stored as input+output latency and subtracted from all timing results.
- **Timing feedback.** Onset detection (spectral flux with adaptive threshold). Each onset is matched to the nearest expected note time from the metronome or backing track grid (using the exercise's subdivision). Show early/late in milliseconds per note, a running "in time" percentage (within ±30 ms counts as in time), and a simple dot chart per bar.
- **Clean note check (single notes).** For exercises with a `tab`, parse the tab into the expected sequence of (string, fret) → pitch. After each onset, run pitch detection (the tuner's YIN) on the next ~80 ms and compare to the expected pitch. A note is clean if the pitch matches within 50 cents and the note lasts at least 60% of its expected length without dropping in level by more than a set amount (to catch notes that are cut off or buzz out).
- **Chord check.** For chord exercises: compute a chroma (12 pitch-class energy) vector after each strum, compare with the chord's expected pitch classes from `chords.json`; report missing strings as "this note didn't ring". Chord-change counter can count clean changes automatically.
- **Running checks.** A check of kind `tempo` can be run by the app: the user plays the exercise at the check's bpm for 8 bars with the listener on; it passes when ≥90% of notes are clean and in time. A pass is recorded the same way as the manual button.
- Optional later: Basic Pitch (`@spotify/basic-pitch`, Apache 2.0) for full polyphonic note detection.
