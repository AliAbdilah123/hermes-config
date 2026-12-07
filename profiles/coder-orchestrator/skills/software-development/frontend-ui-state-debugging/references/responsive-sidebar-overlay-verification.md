# Responsive sidebar overlay verification

Use when a sidebar toggle changes React state/ARIA but the sidebar remains hidden on narrow screens.

## Trace

1. Confirm the click changes the owning shell class and `aria-expanded`.
2. Inspect all narrow-viewport CSS affecting the rail: grid track width, positioning, overflow, pointer events, width, z-index, and parent clipping.
3. Remember that an off-screen or zero-width rail's internal collapse button may exist in the DOM but is not the user-visible opener. Identify and click the visible topbar/toolbar toggle in browser verification.
4. Compare selector specificity. A new media-query rule can appear correct in source and pass a text-based CSS test while losing to a more specific base selector. Prefer a narrowly scoped selector with sufficient specificity rather than `!important`.

## Minimal overlay contract

At the mobile breakpoint, keep the content track full width and make the open rail an overlay with:

- nonzero capped width;
- absolute or fixed positioning against a deliberate containing block;
- usable height and elevated z-index;
- visible overflow where menus/previews need it;
- `pointer-events: auto`.

Do not change React state ownership when the click and class toggle already work.

## Verification ladder

1. Add a focused source regression test for the media-query declarations.
2. Run the focused test, typecheck, and project guard.
3. Perform a fresh production build before restarting a production service; restarting alone may continue serving the old compiled CSS.
4. In a real mobile viewport, click the visible opener and assert computed style and geometry after opening: width > 0, intended position, pointer events enabled, and a visible bounding rectangle.
5. Check browser runtime errors and exercise one sidebar destination.
6. Verify the public route with cache-busting or a clean browser context when a CDN/browser cache is present.

## Pitfall: source assertions are not rendering proof

A test that parses CSS declarations proves only that text exists. It does not prove the rule wins the cascade, that the production bundle contains it, or that the test clicked the visible control. Treat computed browser style/geometry as the release witness for responsive visibility fixes.
