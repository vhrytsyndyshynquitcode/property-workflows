# Журнал дрілу 2026-11-29: хибна адреса бази на staging

Час — UTC. Записи — у момент подій (до й під час дрілу), без значень секретів. Postmortem — [2026-11-29-staging-wrong-supabase-url.md](2026-11-29-staging-wrong-supabase-url.md).

- 18:19:49 Передбачення: хибний NEXT_PUBLIC_SUPABASE_URL лише для гілки staging (ref з одним зміненим символом) → новий деплой staging → /api/health 503 (status-0) → smoke deploy червоний → Telegram «ЧЕРВОНИЙ SMOKE» за ~2–4 хв після Ready. Прод і база не зачіпаються.
- 18:20:52 Додано перевизначення NEXT_PUBLIC_SUPABASE_URL (Preview → гілка staging, хибний ref). Пуш staging → 99cd66f.
- 18:23:21 smoke (repository_dispatch) стартував на деплой https://property-workflows-c1nub0s9d-quit-code1.vercel.app (коміт 99cd66f).
- 18:23:35 smoke червоний: /api/health HTTP 503, db=down, reason=status-0, supabaseRef=sqmwwkmretnvqwyztwfx (≠ staging). Крок алерту: «Алерт надіслано в Telegram.» (18:23:35.69)
- 18:23:48 ручна перевірка staging /api/health — той самий 503.
- 18:30:21 Рішення людини: відновити staging зараз, розбір агентом — після скидання ліміту Claude (окрема сесія не стартувала: monthly spend limit).
- 18:30:44 Видалено перевизначення NEXT_PUBLIC_SUPABASE_URL (Preview → staging). Далі Redeploy staging.
- 18:31:11 Redeploy staging (Vercel UI, деплой c1nub0s9d → новий).
- 18:41:57 Друга спроба Redeploy (перша, 18:31, не створила деплою — помічено за відсутністю нового деплою за 10 хв). Друга теж не створила деплою — з'ясувалося о 19:46.
- 19:46:51 Причина невдалих Redeploy: Vercel вимагав підтвердження особи кодом на пошту (вікно «Verify Your Identity» зникало без помилки). Людина ввела код, Redeploy запущено.
- 19:48:25 staging /api/health знову 200 db=ok, supabaseRef=staging.
- 19:48:28 smoke `deploy` зелений на новий деплой property-workflows-nvsjtj52b (прогін 46302923199).
