Social Notes supports Reels and ordered carousels. Webhooks store only original media URL+ID, never fetch media. Note Details lazily fetches/caches missing data, degrades gracefully, retries later.
§
Project URLs: https://dev-{slug}.ahsanworks.com at `/`; exceptions selfflow.ahsanworks.com, shareexpense.ahsanworks.com. Kaspilot: systemd/nginx dev-kaspilot.ahsanworks.com :8144, isolated Test kaspilot Supabase; no Cloudflare deploy.
§
Non-project links (PRDs, docs, etc.) use https://dev.ahsanworks.com. PRD/docs files: /usr/share/nginx/html/prds/, mode 644.
§
New projects start from a clean boilerplate unless the user specifies otherwise; do not retrofit unrelated projects.
§
Discord #p-selfflow deploy path: https://selfflow.ahsanworks.com is served by nginx from /var/www/html/projects/self-flow behind Cloudflare cache; pushing git does not update live site. Build packages/fe, copy from a clean dist/ to that directory, and if cache-busting, rename/rewrite all JS chunks together before rsync.
§
Paragentix: ~/projects/paragentix; link https://app-dev.paragentix.com. Inspect first, propose for approval (moves job to todo). Revisit "session missing" jobs after restarts; omit "Done definition" from prompts.
§
Komuna Sessions: Admin attendance separate; answers stay in Attendant disclosure. Simple product defaults None; owned vouchers save without checkout. If none owned, show ≤3 packages default None; Buy preserves draft/returns to edit; Checkout and save persists after payment.
§
Light POS: rsync dist/ to /usr/share/nginx/html/projects/light-pos, restart light-pos.service (:8103); public E2E needs POS_E2E_URL. Backend owns receipt OCR; frontend same-origin prefill. Prefer archive. Aux forms use modals except New Order. Tables multi-select, unavailable visible/disabled. Expenses: required lines, computed total, expandable rows.
§
SocialZen Project = container for scheduled posts + project-scoped batch AI image/video generation.
§
Projects: #p-sproutly-learning=Sproutly Learning; #p-general-agent=general-agent; #p-kaspilot=fintrack-ai-lite.
§
designs.ahsanworks.com = self-hosted OpenDesign (nginx basic-auth, :7461); repo /home/ubuntu/projects/open-design.