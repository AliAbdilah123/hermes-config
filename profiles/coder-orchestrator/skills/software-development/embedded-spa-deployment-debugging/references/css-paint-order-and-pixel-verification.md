# CSS paint-order defects + pixel-measured visual verification

Two halves: how to fix an overlay that paints **over** UI content instead of behind it, and how to
*prove* a CSS visual fix landed in a compiled/embedded binary when browser automation is unreliable.

## 1. Root cause class: decorative overlays built as pseudo-elements

Symptom reports: "the sliding shine / glow / grain / gradient sweep disrupts components and appears
on top instead of the background", text looks washed out, a band bleeds past a rounded border.

Cause: `.btn:after {position:absolute; inset:...; background:#fff4; animation:shimmer 4s}`.
`::before`/`::after` are **children of the element box**, so they paint above the element's text and
icons. To stop them escaping the element you then add `position:relative; overflow:hidden` — which
also clips focus rings, box-shadows, and any legitimately-overflowing content, and the rotation
still crosses the label.

Lazy correct fix: make the sheen a **background layer**, not an element. Backgrounds are behind
content by definition — no z-index, no pseudo-element, no `overflow:hidden`, focus rings stay clean.
Sweep it with `background-position` instead of `left`:

```css
.primary{background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;border-color:transparent}
.primary:disabled{background:var(--panel);color:var(--muted);border-color:var(--line);opacity:1;animation:none}
@media(prefers-reduced-motion:no-preference){
  .primary{background:linear-gradient(120deg,#fff0 38%,#fff3 50%,#fff0 62%) 120% 0/250% 100% no-repeat,
                       linear-gradient(135deg,#4f46e5,#6366f1);
           animation:shimmer 4s infinite}
  @keyframes shimmer{0%,65%{background-position:120% 0,0 0}100%{background-position:-20% 0,0 0}}
}
```

Notes worth keeping:
- Keep the base gradient as the **last** background layer and its position pinned (`0 0`) in every
  keyframe, or the fill drifts.
- Animate only the top (sheen) layer. Multiple layers need matching comma counts in
  `background-position`, otherwise the whole background repositions.
- `animation:none` on `:disabled`, otherwise a disabled button keeps sweeping — reads as "still
  active" and defeats the disabled affordance.
- Delete `position:relative;overflow:hidden` from the base rule if nothing else needs them.
  Leaving them silently clips future focus outlines.
- `prefers-reduced-motion` guard stays outside the base rule so reduced-motion users get the plain
  gradient.

## 2. Static CSS harness before touching the real app

Fastest loop: pull the exact rule text out of the shipped bundle and render it in a throwaway HTML
file with two buttons — one animated, one `disabled` — plus hand-set `:root` variables the rule
references. Catches "background shorthand resets `background-color`" style mistakes in seconds
without a build/deploy cycle.

```python
css = open('bundle.css').read()
i = css.find('.primary{background:linear-gradient'); j = css.find('}.work-item{transition')
rules = css[i:j+1]                      # whole .primary/disabled/@media block
```
Then `:root{--panel:...;--muted:...;--line:...}` and `<button class=primary>`.

## 3. Pixel-measured verification (works when browser tools are flaky)

`browser_navigate` can return `Resource temporarily unavailable (os error 11)` / time out against a
daemon that is running fine. Don't conclude the page is broken and don't retry-then-navigate — fall
back to a headless screenshot, which needs no CDP handshake:

```bash
B=$(ls -d ~/.cache/ms-playwright/chromium-12*/chrome-linux/chrome | head -1)   # or: which chromium-browser
"$B" --headless=new --no-sandbox --hide-scrollbars --window-size=1400,900 \
     --screenshot=/tmp/live.png --virtual-time-budget=1200 https://host/
```
(Snap-packaged `chromium-browser` writes its screenshot to the snap sandbox instead of the given
path, so prefer the Playwright-cached binary while selecting by glob — the version directory changes.)

Then measure with Pillow instead of trusting an eyeball:

- **No spill outside the element**: sample a ring of pixels 6–10 px around the known rect; assert
  zero pixels above a brightness threshold. `bright ring pixels: 0` is the proof.
- **Text legibility**: report the brightest fill pixel *outside* the glyph rows; a sheen of `#fff3`
  keeps it under ~205 while glyphs hit 255.
- **Is it actually animating?** Screenshot twice and diff the element rect. `0` differing pixels
  across a 4 s loop means `animation` didn't apply (usually a shorthand/variable reset or a
  `:disabled` rule). To *prove* motion in one shot, render N copies of the element with
  `animation-delay:-0.2s|-1s|-1.9s|...` — a single screenshot then shows N sweep positions.
  `--virtual-time-budget` does **not** reliably advance a `@keyframes` animation, so don't use it to
  sample frames.
- **Zoom before visual judgement**: crop the component and `Image.LANCZOS` upscale 4–5×, then ask
  the vision model. Un-zoomed 100 px buttons produce "no sheen visible" false negatives.
- Ignore per-glyph pixel diffs between two headless runs (font rasterization/subsetting varies).
  Restrict diffs to fill rows above/below the text baseline.

Deliver the numbers, not adjectives: "0 bright pixels in the 8 px ring, identical fill across
frames on the disabled button, sheen at 5 distinct offsets, `go test` ok, live bundle marker
`v=20261213i`".

## 4. Deploying the fix through a Go-embedded bundle

Orchestrator-style apps (`/home/ubuntu/projects/orchestrator`, `//go:embed static/*`, served on
`127.0.0.1:8132`, nginx `/etc/nginx/projects/orchestrator-domain.conf` →
`dev-orchestrator.ahsanworks.com`):

1. Edit `internal/httpapi/static/*.css`.
2. Bump the **query string** in `index.html` (`?v=YYYYMMDD<letter>`) — same filename, so any proxy
   or browser cache without the bump serves the old rule. Bump both CSS and JS tags.
3. `go build -o bin/orchestrator ./cmd/orchestrator && sudo systemctl restart orchestrator`
   (embedding means the binary carries the CSS; editing files alone changes nothing).
4. Verify the *served* file, not just the source:
   `curl -s https://host/orchestrator-v5.css | grep -o "@keyframes shimmer{[^}]*}[^}]*}"` and grep a
   marker string unique to the fix. Absence of the old `:after` rule is the cleanest marker.
5. Then screenshot the public URL and run the pixel probes.

Also: `git status -sb` may show a feature branch while the site serves master — push with
`git push origin HEAD:master` and confirm `git log --oneline -1 origin/master` before claiming
deployed.
