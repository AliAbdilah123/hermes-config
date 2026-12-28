# POS payment-completion hierarchy

Use this pattern when a payment-success dialog contains receipt details plus continuation, print, save, or reprint actions.

## Operational hierarchy

Order the surface by what the cashier must do next, not by receipt chronology:

1. Confirm success compactly.
2. For cash payments, make **Change due** the strongest value because it is the immediate physical task.
3. Show total and tendered amount, then itemization and transaction metadata.
4. Put the core continuation action (for example **Start next order**) first in the action area, full-width and visually primary.
5. Keep print/save/reprint controls secondary. Stack them at narrow widths rather than forcing long labels into one row.

Do not rely on accent color alone to establish priority. Position, width, and grouping must all reinforce the primary action.

## Compact structure

- Group success icon, order/reference ID, date, service type, and table into one compact header.
- Use a two-column receipt layout with wrapping description text and a non-shrinking, right-aligned amount column.
- Use tabular numerals for money.
- Give Total a stronger separator or type treatment; do not give every row equal emphasis.
- Keep the receipt body scrollable if necessary, but keep the action area reachable on short mobile viewports.
- Maintain at least 44px touch targets; use a 48px primary action where practical.
- Avoid an ambiguous close action if closing and starting the next order have meaningfully different state effects.

## Minimal implementation pattern

Prefer a small semantic restructure plus scoped CSS over a new component system:

- add one dialog-specific class;
- introduce success, change-due, and action-group wrappers;
- reuse existing button and modal components;
- add one narrow breakpoint that stacks secondary actions;
- preserve existing print/save handlers.

## Verification

1. Add a focused test that the primary continuation action is the first child of the action group.
2. Build and run the existing payment/printing workflow test.
3. At the reported mobile viewport, assert:
   - no document or dialog horizontal overflow;
   - change due is visible without scrolling when cash change exists;
   - the primary action precedes secondary actions;
   - secondary actions are stacked and at least 44px high;
   - long item names wrap without colliding with amounts.
4. After deployment, run the canonical public POS E2E against the exact public host.
5. Treat build, source assertions, public E2E, and visual inspection as separate evidence; do not call the result visually verified without inspecting the rendered dialog.

## Pitfalls

- Putting receipt utilities before the next-order action because they appear first in the old markup.
- Making the primary action colored but narrower or less prominent than the combined secondary controls.
- Keeping Change as an ordinary ledger row when returning cash is the cashier's immediate task.
- Using a desktop three-button row on phones, where localization and long labels make it brittle.
- Increasing modal size or whitespace instead of tightening semantic groups.
- Claiming mobile visual quality from public E2E alone when the E2E does not actually complete a payment and inspect the dialog.
