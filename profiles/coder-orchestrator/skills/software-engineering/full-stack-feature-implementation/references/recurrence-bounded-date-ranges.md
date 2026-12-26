# Recurrence bounded by an inclusive date range

Use this pattern when a recurring or one-off item should appear only during a configured calendar interval.

## Domain rule

Apply bounds before recurrence evaluation:

1. Resolve optional `startDate` and `endDate`.
2. Return false when the selected local `YYYY-MM-DD` is before start or after end.
3. Otherwise apply the existing recurrence rule (daily, selected weekdays, etc.).
4. Treat blank bounds as unbounded.
5. Keep legacy one-off `date` compatible by using it as both bounds only when explicit bounds are absent.

ISO calendar strings in `YYYY-MM-DD` format compare lexicographically. Validate real dates and reject `startDate > endDate` at the store/API trust boundary.

## UI

Use native optional `<input type="date">` controls for both recurrent and non-recurrent records. Do not make one-off bounds required if blank bounds are defined as unbounded. Preserve recurrence fields when editing either bound.

## Minimal test matrix

- Before start: excluded.
- Exactly start: included when recurrence matches.
- Exactly end: included when recurrence matches.
- After end: excluded.
- Start-only and end-only ranges.
- Weekday inside range still obeys weekday selection.
- Invalid calendar date and reversed range rejected.
- Legacy one-off date still works.
- UI exposes optional native date inputs for both recurrence modes.

## Delivery verification

After focused and full automated checks, deploy the actual built artifact/restart the service, then perform public E2E with a uniquely named item: create it for one date, verify it appears on that date, select an adjacent out-of-range date, and verify it disappears. This proves storage, API, filtering, deployment, and selected-date UI behavior together.
