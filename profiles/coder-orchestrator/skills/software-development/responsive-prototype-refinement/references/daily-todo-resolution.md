# Daily todo resolution without changing the recurring todo

Use this pattern when a dated todo occurrence needs a **Not performed** outcome and the product already persists per-day logs/occurrences.

## Minimal model

Represent the outcome as one explicit sentinel occurrence through the existing persistence path rather than adding a global todo status or schema column. The marker must be machine-readable and unambiguous (for example, a neutral value plus an exact sentinel note/type). This resolves only that date; it must not mark the recurring todo globally done.

Guard duplicate activation twice:

1. an in-flight UI/ref guard for rapid clicks;
2. a persisted-data check before writing.

## UI contract

Derive two lists from canonical fetched data:

- **Active:** neither performed to requirement nor marked not performed;
- **Completed:** performed to requirement or marked not performed.

Render Completed at the bottom in native `<details>`, collapsed by default, with the item count in `<summary>`. Keep cards inspectable. Distinguish skipped items with a clear **Not performed** badge, hide actions that would create contradictory activity, and preserve history plus Undo when available.

## Progress and analytics

A skipped occurrence may count as fully resolved in a “handled today” gauge. It must not contribute a positive performed score or be labeled as performed in history/analytics. Keep resolved-progress arithmetic separate from score aggregation.

## Focused verification

Assert all of the following:

- exact sentinel payload through the existing endpoint;
- rapid double activation writes once;
- gauge advances to the resolved requirement;
- card leaves the active list;
- Completed disclosure exists and has no `open` attribute initially;
- skipped and normally completed cards have distinct badges;
- skipped card stays inspectable and can be undone;
- recurring todo remains active for future dates.
