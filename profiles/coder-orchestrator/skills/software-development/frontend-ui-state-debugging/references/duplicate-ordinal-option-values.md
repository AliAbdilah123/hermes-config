# Duplicate ordinal option values: allow or normalize?

## Trigger

A single-choice group (criterion levels, score labels, rating scales) either highlights
several options at once, or a user asks for levels that legitimately share one numeric
value ("all five prayer slots are worth 1 point").

## Two opposite product contracts — decide before editing

Do not assume duplicates are a data bug. Ask, or read the requirement:

| Contract | When | Fix |
|---|---|---|
| **Unique values** | Values are ordered ranks / a scale with distinct scores | Normalize or reject at the shared save boundary |
| **Duplicates allowed** | Values are *points*, labels are the real identity | Make selection identity index-based; stop normalizing |

`frontend-ui-state-debugging` was written for the first contract. A later session on the
same product **reversed** it after the user asked for shared point values — the
uniqueness normalization was removed. If the user says "levels can have the same score",
the second row applies and the normalizer is the bug.

## Root cause when multiple options look selected

The renderer compares by value:

```tsx
aria-pressed={selected[criterion.id] === level.value}
```

With duplicate values every matching option highlights. That is a **selection-identity**
bug, not CSS and not state drift.

## Minimal fix for the duplicates-allowed contract

Selection key becomes the array index, not the value:

```tsx
const [selected, setSelected] = useState<Record<string, number>>(...); // criterionId -> levelIndex
aria-pressed={selected[criterion.id] === levelIndex}
```

Three follow-ons, all small:

1. **Default radio.** `defaultValue === level.value` also highlights every duplicate.
   Add an explicit marker on the option (`isDefault?: boolean`) chosen by index, and
   resolve default index as `isDefault` → `value === defaultValue` → `0`.
2. **React keys.** `key={level.value}` collides. Use `key={levelIndex}`.
3. **Log note encoding.** If a log references its option by value only, two duplicate
   options are indistinguishable after reload. Append the index *only when the criterion
   actually has duplicate values*, so legacy notes keep parsing:

   ```ts
   const levelNote = (c, i) =>
     `criterion:${c.id}${c.levels.filter(l => l.value === c.levels[i]?.value).length > 1 ? `:${i}` : ''}`;
   ```

   Parse with `/^criterion:(.+?)(?::(\d+))?$/` and fall back to value lookup.

Keep log payload `value` as the numeric points; the index is presentation identity only.

## Regression checks

- Save five labels all carrying value `1`; read back `1,1,1,1,1` (no renumbering).
- Click the second duplicate option; assert only it has `aria-pressed=true`.
- Click its default radio; assert exactly one radio is checked.
- Log it; assert the note carries the `:index` suffix and the payload still carries `value`.
- Assert no React duplicate-key warning in the console output.
- Keep a test that legacy value-only notes still resolve to the right label.

## Related trap

Over-logging is a separate contract from duplicate values: when a todo has N required
repetitions but more than N logged units, the card may show `5 / 3`. Cap per-todo
contributions when building aggregates, not in the stored logs.
