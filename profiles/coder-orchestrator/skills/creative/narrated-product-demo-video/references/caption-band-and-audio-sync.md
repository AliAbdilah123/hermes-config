# Dedicated caption band, audio-driven scenes, before/after parity

Use when a demo video mixes static before/after evidence with live app capture, or
whenever burned-in subtitles keep covering the UI you are trying to prove.

## Burned subtitles will cover the evidence — reserve a band instead

The default `subtitles=` filter draws over the image. On a product demo that means
covering the exact control, timestamp, or validation message the caption describes.
Four successive attempts at shrinking the font (24 → 17 → 16 px) still reviewed as
obstructive. The fix is geometric, not typographic: compose the frame with a reserved
band so the caption can never overlap the app.

Compile every scene to the same 1600×900 canvas with three fixed zones:

```python
HDR, BAND = 58, 132          # top label band, bottom caption band
APP = 900 - HDR - BAND       # 710 px of real screenshot

filt = [
  f"scale=1600:{APP}:force_original_aspect_ratio=decrease",
  f"pad=1600:{APP}:(ow-iw)/2:(oh-ih)/2:color=0x0b0e13",   # letterbox in canvas ink, never white
  f"pad=1600:900:0:{HDR}:color=0x0b0e13",                  # push app below header
  f"drawbox=x=0:y=0:w=1600:h={HDR}:color={state_color}:t=fill",
  f"drawtext=fontfile={FONT}:text='{esc(label)}':fontcolor=white:fontsize=28:x=42:y=13",
  # caption drawn INSIDE the bottom band, never over the app
  *[f"drawtext=fontfile={FONT}:text='{esc(line)}':fontcolor=white:fontsize=26:"
    f"x=(w-text_w)/2:y={900-BAND+20+j*36}" for j, line in enumerate(textwrap.wrap(text, 68)[:2])],
  "fps=30", "format=yuv420p",
]
```

Notes that each cost a re-render:

- Letterbox with the canvas ink colour, not `color=white`. White padding produced
  visible white columns beside the screenshot that a reviewer read as a layout bug.
- Wrap the caption yourself and cap at two lines. Letting libass wrap inside a fixed
  band clips descenders.
- Reserve `BAND` tall enough for two 26 px lines (~132 px), not one line.
- Prefer embedded `drawtext` over an external `.srt` + `subtitles=` once timing is
  computed; the SRT adds a second source of truth for the same text.

## Drive scene duration from the audio, not from guessed timestamps

Hand-written `.srt` timestamps drifted against the visual: captions for later
features played over earlier screens. Build one schedule as the single source of
truth, then render audio and video from it.

```python
seg = max(5.0, audio_duration + 1.4)     # never shorter than comfortable reading
sched.append(dict(i=i, start=t, dur=seg, audio=ad))
t += seg
```

Per scene: render TTS, probe it, pad/pad-trim to exactly `dur`, then `-shortest` the
mp4 so the clip length equals the narration slot.

```bash
ffmpeg -nostdin -loop 1 -t "$DUR" -i scene.png -i seg.wav -vf "$FILTERS" \
  -af "adelay=450|450,apad,atrim=0:$DUR,loudnorm=I=-15:TP=-1.5:LRA=11" \
  -c:v libx264 -preset fast -crf 20 -c:a aac -ar 48000 -b:a 160k -shortest seg.mp4
```

Then `concat -c copy` the segments. Frame boundaries land exactly on narration
boundaries, so no caption can describe the wrong screen.

## Before/after parity

A comparison must vary one thing. If the BEFORE evidence is dark-theme and every
AFTER capture is light-theme, the viewer cannot tell which change caused the
improvement — the reviewer flagged exactly this as a theme confound.

Recapture the after screens in the same theme as the supplied before artefacts
(click the theme toggle, then screenshot each route), and verify it numerically:

```python
im = Image.open(path).convert('RGB').resize((10, 10))
mean = tuple(sum(c[i] for c in im.getdata()) // 100 for i in range(3))
assert sum(mean) < 200, "scene is light-theme while BEFORE is dark"
```

Label every scene with an explicit `BEFORE - …` / `AFTER - …` header band in a muted
red/green. Never rely on ordering or styling to convey which is which.

## Every caption must be provable from its own frame

Vision review rejected captions like "responsive across screen sizes" and "every
daily value is accessible" over a single static screenshot: one viewport cannot prove
responsiveness, and accessible names are invisible in pixels. Either show the
evidence (side-by-side viewports, an accessibility-tree note) or narrow the claim to
what the frame literally shows ("dense labels are thinned to every fifth day").

When a caption covers several features, give each feature its own scene rather than
listing them over one screen.

## Narrate the artefact you actually built

If the final cut is a scene sequence with fixed visual evidence, do not also narrate
an interaction-only walkthrough — the spoken claim and the footage diverge and the
viewer cannot reconcile them. Write narration per scene, then verify by pointing a
vision model at a contact sheet (`fps=1/N,scale=560:-1,tile=4x2`) and at one
full-resolution frame per scene.

## ffmpeg traps

- `drawtext` treats `%` as a format directive: `70% zoom` fails with
  `Stray % near ' zoom'`. Escape as `\%`, and escape `:` and `'` too.
- A shell `while read … | ffmpeg -vf "…"` loop over a heredoc table silently mangles
  filters (fields split on the `|` inside the filter string). Drive ffmpeg from
  Python with `subprocess.run([...])` argument lists instead.
- `-af volumedetect -f null -` returns non-zero; use `-f null /dev/null` or
  `astats=metadata=1:reset=0` and read `Peak/RMS level dB` (target peak ≤ −1 dB,
  RMS ≈ −18 dB).
- Always pass `-nostdin` in automated renders so ffmpeg never consumes caller stdin
  (it will otherwise eat a `while read` loop's remaining lines).

## Local TTS fallback

When the configured hosted TTS provider errors out, `espeak-ng` renders intelligible
narration with no network:

```bash
espeak-ng -v en-us+m3 -s 170 -p 42 -w voice.wav narration.txt
```

`-s` is words/min (170 reads a 90-word script in ~45 s), `-p` pitch, `+m3` the male
variant. It sounds synthetic — state that caveat at delivery rather than passing it
off as a produced voice track, and offer to re-cut when a real voice is available.
