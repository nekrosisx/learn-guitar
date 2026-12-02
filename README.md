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
