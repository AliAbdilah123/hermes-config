Social Notes: Reels + ordered carousels; webhooks store only original media URL+ID; Note Details lazily caches.
§
URLs: https://dev-{slug}.ahsanworks.com at `/`; exceptions selfflow. and shareexpense.ahsanworks.com. Kaspilot: dev-kaspilot.ahsanworks.com :8144 systemd/nginx, isolated Test Supabase, no Cloudflare.
§
PRD/docs → https://dev.ahsanworks.com; files /usr/share/nginx/html/prds/ mode 644.
§
New projects start from a clean boilerplate unless the user specifies otherwise; do not retrofit unrelated projects.
§
selfflow (#p-selfflow): nginx serves /var/www/html/projects/self-flow behind Cloudflare; git push does NOT deploy. Build packages/fe, copy clean dist/, rename all JS chunks together when cache-busting.
§
Paragentix: ~/projects/paragentix, app-dev.paragentix.com. Inspect first, propose for approval (job→todo). Revisit "session missing" jobs after restarts; omit "Done definition" from prompts.
§
Komuna Sessions: admin attendance separate; answers in Attendant disclosure; if no owned vouchers show ≤3 packages default None; Buy preserves draft; checkout persists after payment.
§
Light POS: rsync dist/ → /usr/share/nginx/html/projects/light-pos, restart light-pos.service (:8103); public E2E needs POS_E2E_URL; backend owns receipt OCR; aux forms modal except New Order; expenses required computed lines.
§
SocialZen Project = scheduled posts + scoped batch AI image/video generation.
§
Projects: #p-sproutly-learning=Sproutly Learning; #p-general-agent=general-agent; #p-kaspilot=fintrack-ai-lite.
§
designs.ahsanworks.com = self-hosted OpenDesign (nginx basic-auth, :7461); repo /home/ubuntu/projects/open-design.
§
Magic UI (magicui.design) = DEFAULT UI stack, not a reference: vendor real registry files (curl magicui.design/r/<name>.json) into src/components/magicui; hand-rolled MagicCard/DotPattern lookalikes are the mistake. A plan naming a framework → install it or say why not.
§
Goal-guide (BranchLog): ~/projects/goal-guide, dev-goal-guide.ahsanworks.com, goal-guide.service :8145, nginx serves dist/. No git remote: commit only; deploy = build + sudo -n systemctl restart goal-guide.service (plain systemctl needs interactive auth).