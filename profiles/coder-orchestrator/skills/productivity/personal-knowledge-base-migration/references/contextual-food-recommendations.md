# Contextual food recommendations from personal notes

Use this checklist when selecting a meal from a user's Obsidian place/food collection.

## Candidate funnel

1. **Corpus:** Use only the personal vault unless the user asks for web/general suggestions.
2. **Sentiment:** Prefer explicitly liked dishes; use Wishlist only when the user wants something new. Exclude disliked dishes.
3. **Meal fit:** Match the requested course and constraints. For fasting plus late exercise, prefer a substantial but not needlessly heavy main course; do not invent nutrition facts absent from the notes.
4. **Geography:** Compute or verify proximity to the user's current location, home, or route. Default to current location/home, not merely the same city.
5. **Fulfilment:**
   - Dine-in: account for route, opening time, waiting, and post-activity fatigue.
   - Delivery: verify the requested provider explicitly. A restaurant listing alone is insufficient.
6. **Confidence:** Recommend confidently only when dish preference, proximity, and fulfilment all hold. Otherwise label the missing fact and give a conditional option.

## Evidence hierarchy

- Dish annotation (`✅`, positive wording, `❌`, negative wording, Wishlist heading)
- Place note fields (`gofood`, delivery links, area, maps coordinates)
- Saved user locations/current itinerary
- Live provider/maps verification when allowed and relevant
- General world knowledge only when explicitly requested

## Pitfalls learned from corrections

- Do not recommend a liked dish from a far-away place merely because it matches the meal type.
- Do not say “choose GoFood” without evidence that the selected place is available on GoFood.
- Do not substitute generic food advice when the user asks “from my list.”
- Do not confuse a favorite place with a liked dish.
- Do not silently broaden beyond the notes; ask or clearly mark external suggestions.

## Compact response shape

Give one primary recommendation and why it fits the user's location/fulfilment context. Add one fallback only if evidence supports it. Mention uncertainty in one short sentence rather than padding the answer with generic advice.
