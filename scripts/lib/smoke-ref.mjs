// Дія з postmortem docs/incidents/2026-11-29-staging-wrong-supabase-url.md: smoke звіряє supabaseRef з /api/health
// з очікуваною базою середовища (змінні репо SUPABASE_STAGING_REF для preview і staging, SUPABASE_PROD_REF для проду).
// Ловить і «база не відповідає, бо адреса хибна» (дріл 29.11), і тихіший клас: деплой здоровий, але ходить не в ту
// базу (preview на прод-базі). Ref — не секрет: він є в публічній адресі NEXT_PUBLIC_SUPABASE_URL.

/**
 * @param {{ supabaseRef?: string | null } | null} health — відповідь /api/health (або null, якщо її немає)
 * @param {string} expected — очікуваний ref; порожній — перевірку вимкнено
 * @param {string} where — назва середовища для повідомлення
 * @returns {string | null} текст збою або null
 */
export function supabaseRefMismatch(health, expected, where) {
  const want = (expected ?? "").trim();
  if (!want || !health) return null;
  const got = health.supabaseRef ?? null;
  if (got === want) return null;
  if (!got) {
    return `"/api/health": немає поля supabaseRef (NEXT_PUBLIC_SUPABASE_URL не задано чи не схожий на https://<ref>.supabase.co), а для ${where} очікувався проєкт ${want}`;
  }
  return `"/api/health": NEXT_PUBLIC_SUPABASE_URL веде в проєкт ${got}, а для ${where} очікувався ${want} — звірте змінні Vercel цього середовища (зокрема перевизначення для гілки) і зробіть Redeploy`;
}
