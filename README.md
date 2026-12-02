# learn-guitar

A free app for learning electric guitar from the ground up.

## Plan (draft)

Everything is in standard E tuning for now. Styles that need other tunings come later.

1. **Lesson path.** Basics first: how to sit and hold the guitar, tuning, picking hand, fretting hand, and muting strings you aren't playing. Then power chords, open chords, alternate picking, and playing in time. After that, two branches:
   - **Blues:** pentatonic scale, bends, vibrato, the 12-bar form.
   - **Math rock:** clean fingerpicking, tapping, harmonics, odd time signatures.

   Each lesson ends with a short check before moving on. Later additions: metal and other styles that use different tunings.
2. **The app.** Follows the lesson path. Includes a tuner, metronome, chord-change timer, and a practice log. Runs in a browser on phone or laptop.
3. **Play-alongs.** Practice with music instead of a click.
   - A backing track for each lesson, in the lesson's key and at a set tempo.
   - Slowed-down loops of one section of a song.
   - Drum beats in odd time signatures for the math rock lessons.
   - Songs split into parts so the guitar part can be muted and you play it yourself.
   - The tempo goes up a little each time you play the section cleanly.
4. **Listening.** Uses a mic or audio interface to tell you whether notes are clean and whether you're in time with the play-along.
5. **Sharing.** Lessons stay free for everyone. Decide later whether anything extra is worth charging for.

## How it teaches

### Stages

Each stage lists what you practice and the check you must pass before moving on. Pass the check on two different days to count it. Times are rough guides for about 30 minutes a day.

| Stage | What you practice | Check to move on |
|---|---|---|
| 0. Setup (week 1) | Sitting and holding the guitar, holding the pick, tuning with a tuner, string names, reading tab and chord diagrams | Tune all six strings in under 2 minutes. Name every open string. |
| 1. Both hands (weeks 1 to 3) | 1-2-3-4 finger exercise on every string, alternate picking (down-up) on one string, muting with the fretting hand, short single-note riffs | 1-2-3-4 across all strings in eighth notes at 70 bpm, with no buzzing notes. |
| 2. First chords (weeks 3 to 6) | Power chords with the root on the 6th and 5th strings. Open chords E, A, D, Em, Am, G, C. One-minute chord changes. Down strums in time. | 30 clean changes in one minute for each common pair (for example G to C, Em to D). A power-chord riff at 90 bpm. |
| 3. Rhythm (weeks 6 to 10) | Down-up strumming in eighth notes, four basic strum patterns, counting out loud, palm muting, muting between chords, small F chord, first barre chords (F, Bm) | Play one full song start to finish with a backing track, without stopping. |
| 4. Single notes and lead basics (weeks 10 to 14) | Minor pentatonic scale (first position), hammer-ons, pull-offs, slides, bends to the correct pitch, vibrato | Pentatonic up and down in eighth notes at 80 bpm. Half-step and whole-step bends that match the target note on a tuner. |
| 5a. Blues | 12-bar shuffle in A and E, the other four pentatonic positions, classic blues licks, playing a short solo over a 12-bar backing track | Play rhythm through a 12-bar backing track, then solo over it for 3 rounds. |
| 5b. Math rock | Fingerpicking patterns, natural harmonics (12th, 7th, 5th frets), two-hand tapping, maj7 and add9 chord shapes, counting and playing in 5/4 and 7/8 | Play a tapping pattern in time at the target tempo. Play one section of a math rock song, in time, with a drum track. |

Songs: each stage has a short list of songs in standard tuning that use only the skills learned so far. Your own songs, such as the Ichika Nito song you're learning now, can be added to the stage they fit.

### Daily routine (30 minutes)

| Block | Time | What |
|---|---|---|
| Warm-up | 5 min | 1-2-3-4 finger exercise, slow and clean. Later stages rotate in older drills so they aren't forgotten. |
| Technique | 8 min | The current stage's main drill, with a metronome. |
| Chord changes | 5 min | One-minute changes on two chord pairs. Write down the count. |
| Rhythm | 5 min | Strumming or riff work with a metronome or drum beat. |
| Song | 7 min | The current song, one section at a time, then the whole thing. |

A 15-minute version keeps warm-up, technique, and song at 5 minutes each.

Rules:
- Start slow. Raise the tempo by 5 bpm only after three clean passes in a row.
- Log the tempo and chord-change counts every day so progress is visible.
- If a check isn't passed after two weeks, the stage adds extra drills for the part that is failing.

## Build order

What gets made, in order, and what you can practice with after each step.

1. **Lesson content (written first).** All the stages, exercises, checks, and the daily routine as text, plus chord and tab diagrams. *You can start practicing right away using it with any free tuner and metronome.*
2. **App, first version.** Shows today's routine with a timer for each block, plus the lesson pages, tuner, metronome, chord-change counter, and practice log. *You practice daily inside the app, and it tracks your progress.*
3. **Play-alongs.** Backing tracks and drum beats for each stage, section loops with slow-down, and the automatic tempo increase. *You practice songs and drills with music instead of only a click.*
4. **Listening.** The app hears you play and marks notes as clean or not, and in time or not. It can also run the stage checks for you. *You get feedback without a teacher.*
5. **Sharing.** Open the app to other people.

## Free tools for making the app's media

Only free tools. "Run locally" means it is downloaded and run on your own computer. Licenses matter because the app may be shared or sold later. Check each license again before release.

| Need | Tool | License | Notes |
|---|---|---|---|
| Split a song into parts (guitar, bass, drums, vocals) | Demucs (htdemucs_6s has a guitar part) — https://github.com/adefossez/demucs | MIT | Run locally. Only for songs you have the rights to. Do not put split copyrighted songs in the app. |
| Turn a recorded part into notes (audio to MIDI) | Basic Pitch by Spotify — https://github.com/spotify/basic-pitch-ts | Apache 2.0 | Also runs inside the browser, so it can be used for step 4. |
| Make backing tracks from a text description | ACE-Step — https://github.com/ace-step/ACE-Step | Apache 2.0 | Run locally. Needs a decent GPU. Output quality varies, so listen before using. |
| Make backing tracks (second option) | Stable Audio Open — https://huggingface.co/stabilityai/stable-audio-open-1.0 | Stability AI Community License | Free unless the business earns over $1M a year. |
| Drum beats, including odd time signatures | Write them as MIDI and play them in the app with Tone.js — https://tonejs.github.io | MIT | Not AI. More reliable than AI for exact beats in 5/4, 7/8, etc. |
| Lesson narration (voice) | Kokoro — https://huggingface.co/hexgrad/Kokoro-82M | Apache 2.0 | Run locally. Small and fast. |
| Tabs and sheet music shown in the app, with playback | alphaTab — https://www.alphatab.net | MPL 2.0 | Reads Guitar Pro and MusicXML files. |
| Writing tabs | TuxGuitar — https://www.tuxguitar.app or MuseScore — https://musescore.org | LGPL / GPL | Desktop programs. Exported files are yours. |
| Chord and scale diagrams | SVGuitar — https://github.com/omnibrain/svguitar | MIT | Draws diagrams from data, so they stay consistent. |
| Pictures (lesson covers, icons) | FLUX.1 schnell — https://huggingface.co/black-forest-labs/FLUX.1-schnell | Apache 2.0 | Run locally. Avoid FLUX.1 dev, which is non-commercial. |

Avoid for app media: Meta MusicGen weights (non-commercial license), and the free tiers of Suno and Udio (free-tier songs can't be used commercially).
