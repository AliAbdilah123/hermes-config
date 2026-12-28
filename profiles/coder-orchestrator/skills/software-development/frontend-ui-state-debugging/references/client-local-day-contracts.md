# Client-local day contracts ("it should already be Monday")

## Trigger

A user in a non-server timezone (e.g. WITA, UTC+8) reports that the app's "today" is still
the previous day, or that a day-based page is showing yesterday's content.

## Three distinct values, often conflated

1. the tenant/project timezone stored in the database,
2. the **browser's** IANA zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`),
3. the date the user explicitly selected in the UI.

"Today" must come from (2), never from (1). An explicit selection (3) must win over both
and survive navigation.

## Client shape

```ts
const localDate = (date: Date, timezone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

const [timezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
const [today] = useState(() => localDate(new Date(), timezone));
const [date, setDate] = useState<string | null>(today); // null = follow today
// request: ?date=${activeDate}&timezone=${encodeURIComponent(timezone)}
```

`en-CA` yields `YYYY-MM-DD` directly; do not build it from `toISOString()`, which is UTC
and reintroduces the bug the user reported.

## Server shape

Validate before trusting — a crafted zone string must not throw or 500:

```ts
export function resolveTimezone(candidate: string | undefined, fallback: string) {
  if (!candidate) return fallback;
  try { new Intl.DateTimeFormat('en', { timeZone: candidate }).format(); return candidate; }
  catch { return fallback; }
}
```

## The part that gets missed

Thread the **single resolved zone** through every date-derived path in that request, not
just the header:

- the `today` value used to decide "is this the live day",
- the local clock string fed to time-range priority,
- due-date / recurrence evaluation,
- same-day auto-logging schedulers (a scheduler still reading the stored project zone
  writes rows into the previous day).

## Regression checks

- A UTC instant that is already the next calendar day in the requested zone resolves to
  the next day.
- An invalid zone falls back to the project zone instead of throwing.
- An explicitly selected date is still requested verbatim with the zone appended.
- Header/aggregate tests assert both the accessible label and the visible text.
