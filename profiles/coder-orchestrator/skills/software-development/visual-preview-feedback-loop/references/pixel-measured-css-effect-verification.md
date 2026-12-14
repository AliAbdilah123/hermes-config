# Pixel-measured CSS effect verification

Companion to the "Pixel-level proof for decorative CSS effects" subsection. Run
`scripts/screenshot-pixel-probe.py` for the numbers; this file holds the reasoning and recipes.

## The defect class: decorative overlays painted above content

Report shape: "the sliding shine / glow / grain / gradient sweep disrupts the UI and appears on top
instead of the background", label looks washed out, band bleeds past a rounded border.

```css
/* before — :after is a child of the element box, so it paints over the label */
.primary{position:relative;overflow:hidden;background:linear-gradient(135deg,#4f46e5,#6366f1)}
.primary:after{content:"";position:absolute;inset:-100% auto -100% -40%;width:25%;
               background:#fff4;transform:rotate(20deg);animation:shimmer 4s infinite}
@keyframes shimmer{0%,65%{left:-40%}100%{left:140%}}
```

`overflow:hidden` + `position:relative` were there only to stop the pseudo-element escaping — they
also clip focus rings and box-shadows, and the rotated band still crosses glyphs.

## Fix: effect as a background layer

Backgrounds paint behind content by definition. No z-index, no pseudo-element, no clipping.

```css
.primary{background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;border-color:transparent}
.primary:disabled{background:var(--panel);color:var(--muted);border-color:var(--line);opacity:1;animation:none}
@media(prefers-reduced-motion:no-preference){
  .primary{
    background:linear-gradient(120deg,#fff0 38%,#fff3 50%,#fff0 62%) 120% 0/250% 100% no-repeat,
               linear-gradient(135deg,#4f46e5,#6366f1);
    animation:shimmer 4s infinite;
  }
  @keyframes shimmer{0%,65%{background-position:120% 0,0 0}100%{background-position:-20% 0,0 0}}
}
```

Traps:
- Base gradient must be the **last** layer, and its `background-position` pinned (`0 0`) in *every*
  keyframe step, or the fill drifts with the sheen.
- Multi-layer `background-position` needs one value per layer — `a,b`, not a single `left`.
- A `background:` shorthand in the animation rule silently resets `background-color`; if a theme
  relies on the color underneath, keep it as an explicit gradient layer instead.
- `animation:none` on `:disabled`. Otherwise a disabled primary keeps sweeping and reads as the
  most-active control on the page.
- Leave the `@media (prefers-reduced-motion: no-preference)` wrapper outside the base rule so
  reduced-motion users get the plain gradient, not a frozen half-swept band.
- Delete `position:relative;overflow:hidden` if nothing else needs them, or future focus outlines
  get clipped.

## Static harness before the real build

Extract the shipped rules from the bundle and render them in a throwaway page with two buttons
(animated + `disabled`) and the referenced `:root` variables. Seconds per iteration, no deploy.

```python
css = open(bundle).read()
i = css.find('.primary{background:linear-gradient'); j = css.find('}.work-item{transition')
rules = css[i:j+1]        # the whole .primary / :disabled / @media / @keyframes block
```

## Measuring

- **Containment:** bright pixels in a 6–10 px ring outside the rect must be `0`.
- **Legibility:** brightest fill pixel in text-free rows. `#fff3` sheen peaks ~205; glyphs hit 255.
- **Motion:** `--virtual-time-budget` does **not** advance `@keyframes` — capture N copies with
  `animation-delay:-0.2s|-1s|-1.9s|-2.6s|-3.4s` and require N distinct sweep offsets in one shot.
- **Zoom:** crop + LANCZOS 4–5× before any vision-model judgement. Full-page screenshots of small
  buttons yield confident "no sheen visible" false negatives, and per-glyph rasterization differs
  between headless runs (a `live1`↔`live2` diff confined to glyph rows is noise, not a regression).
- Report numbers, not adjectives.

## Ship-it sequence for same-filename assets

1. Edit the CSS.
2. Bump `?v=YYYYMMDD<letter>` in the HTML for **every** modified asset — same filename means any
   proxy/browser cache serves the old bytes without this.
3. `go build` + service restart when the CSS is `//go:embed`-ed; editing files alone changes nothing.
4. `curl` the **served** URL and grep a marker unique to the fix — absence of the old `:after` rule
   is the cleanest. A 200 on the versioned URL proves nothing about its bytes.
5. Screenshot the public URL and run the probes.
6. Check the branch: a feature-branch checkout can sit behind the deployed master;
   `git push origin HEAD:master` then confirm `git log --oneline -1 origin/master`.
