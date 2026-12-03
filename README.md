# learn-guitar

A free app for learning electric guitar from the ground up.

## Plan (draft)

Everything is in standard E tuning for now. Styles that need other tunings come later.

1. **Lesson path.** One straight path, in order of how hard each skill is. It starts with how to sit and hold the guitar, tuning, fretting, picking and muting, then open chords, rhythm, power chords, the notes on the neck, barre chords, lead playing, and finally fingerstyle, tapping and odd meters. Blues and math rock are not side branches: their pieces sit inside the stages where their techniques are taught. Each stage is built from researched core principles (docs/core-principles.md) and ends with real pieces to play over a backing track.

   Each stage ends with checks to pass before moving on. Later additions: metal and other styles that use different tunings.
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

The full lesson list is in docs/CURRICULUM.md. Each stage has lessons in a fixed order, then checks. Pass each check on two different days to open the next stage. Times are rough guides for about 30 minutes a day.

| # | Stage | About |
|---|---|---|
| 0 | Setup and first sounds | 1 week |
| 1 | Fretting and picking | 2 to 3 weeks |
| 2 | Open chords | 3 to 4 weeks |
| 3 | Rhythm and strumming | 3 weeks |
| 4 | Power chords and riffs | 3 weeks |
| 5 | Know the neck and hear it | 3 weeks |
| 6 | Barre chords and chord colors | 4 weeks |
| 7 | Lead basics | 4 weeks |
| 8 | Lead across the neck | 5 weeks |
| 9 | Fingerstyle, tapping and odd meters | 5 to 6 weeks |

Pieces: every stage has at least one piece, an original riff, progression or solo that uses the stage's skills. You pick the backing track style: blues shuffle, rock, slow ballad, waltz, 5/4, math rock 7/8, or drums only. Each stage also lists well-known songs that use the same skills. Your own songs, such as the Ichika Nito song you're learning now, can be added to the stage they fit.

### Daily practice (30 minutes)

1. Warm up for 5 minutes with an exercise from a lesson you already finished. Home suggests one.
2. Continue the current lesson, step by step, with the timer and the metronome.
3. Play along with the current piece, or a style you like.

Rules:
- Start slow. Raise the tempo by 5 bpm only after three clean passes in a row.
- Log the tempo and chord-change counts every day so progress is visible.
- If a check isn't passed after two weeks, Home points you to the exercise that trains it.

## Build order

What gets made, in order, and what you can practice with after each step.

1. **Lesson content (written first).** All the stages, exercises, checks, and the daily routine as text, plus chord and tab diagrams. *You can start practicing right away using it with any free tuner and metronome.*
2. **App, first version.** Home shows where you left off; lessons have a timer for each step, plus the lesson pages, tuner, metronome, chord-change counter, and practice log. *You practice daily inside the app, and it tracks your progress.*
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
