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
    01-both-hands.md
    02-first-chords.md
    03-rhythm.md
    04-lead-basics.md
    05a-blues.md
    05b-math-rock.md
  lessons/
    00-setup/01-holding-the-guitar.md   one file per lesson
    ...
src/
  content/       loading + parsing + types (import.meta.glob of content/**, ?raw)
  audio/         metronome scheduler, pitch detection (tuner), shared AudioContext
  progress/      practice log, check passes, tempo rule, stage unlock (IndexedDB via idb-keyval)
  components/    ChordDiagram (svguitar), Tab (monospace block), Timer, etc.
  pages/         Today, Path, Lesson, Tools (Tuner, Metronome, Changes), Log
tests/           vitest
```

## Content format

### Stage file (`content/stages/NN-slug.md`)

```yaml
---
id: stage-1                    # stage-0 .. stage-4, stage-5a, stage-5b
order: 1
title: Both hands
weeks: "1-3"                   # rough guide at ~30 min/day
branch: null                   # null, "blues", or "math-rock"
requires: [stage-0]            # stage ids that must be passed first
goal: One sentence on what you can do at the end of this stage.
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

### Lesson file (`content/lessons/NN-stage-slug/NN-slug.md`)

```yaml
---
id: s1-spider                  # unique
stage: stage-1
order: 1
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

### `content/chords.json`

```json
{
  "G": { "frets": [3, 2, 0, 0, 0, 3], "fingers": [2, 1, 0, 0, 0, 3] },
  "F (small)": { "frets": [-1, -1, 3, 2, 1, 1], "fingers": [0, 0, 3, 2, 1, 1], "barre": { "fret": 1, "from": 1, "to": 2 } }
}
```
`frets` runs low E to high e. `-1` = not played, `0` = open. `barre.from`/`to` are string numbers (1 = high e).

### `content/routine.md`

Frontmatter lists the blocks (`id`, `name`, `minutes`, `minutesShort`) and `rules` (strings). Body explains the routine.

## App behaviour

- **Today**: builds the daily routine from the current stage: one exercise per block, chosen from the stage's lessons (warm-up rotates in older stages' warm-up/technique exercises). Each block has a countdown timer and a record field (bpm reached, change count, or done). Toggle 30/15 minutes.
- **Path**: the stages in order. Locked until `requires` are passed. Each stage shows lessons, checks, songs.
- **Lesson**: renders the Markdown, tab blocks, chord diagrams, and exercises with a "practice this" button that opens the metronome at the exercise's bpm.
- **Tools**: tuner (mic, standard E, shows note + cents), metronome (bpm 30-250, time signatures 2/4-7/8 incl. 5/4 and 7/8, subdivisions, accent on beat 1, tap tempo), chord-change counter (60 s timer + tap count, pick two chords).
- **Log**: practice history per day, best bpm per exercise, change counts over time.

### Rules in code (`src/progress/`)
- A check passes when recorded as met on 2 different calendar days.
- A stage is passed when all its checks pass. Next stages unlock when all `requires` are passed.
- Tempo rule: after 3 clean passes in a row at a bpm, suggest +5 bpm (never above the exercise target unless the user chooses).
- If a stage's check is not passed 14 days after the stage was started, Today adds an extra technique block for that check's exercise.

### Audio
- One shared `AudioContext`, created on first user tap.
- Metronome: lookahead scheduler (setInterval ~25 ms, schedule ~100 ms ahead using `AudioContext.currentTime`). Clicks are short oscillator blips; beat 1 higher pitch.
- Tuner: `getUserMedia` with echoCancellation/noiseSuppression/autoGainControl off, AnalyserNode time-domain data, YIN or autocorrelation pitch detection, 70-1400 Hz range.

## Testing
- `npm test` (vitest): content validation (every file parses, ids unique, references resolve, chords exist), progress rules, metronome timing math, pitch detection on synthetic sine waves.
- `npm run build` must succeed.

## Licenses
Dependencies must be MIT, Apache 2.0, BSD, ISC, or MPL 2.0.
