// D0: чи відповіла база на запит /api/health. Чиста функція — щоб перевірити всі гілки тестом без мережі.
// Запит — публічним ключем до таблиці без доступу для anon: «немає прав» (42501) теж означає, що Postgres живий.

/** Код SQLSTATE Postgres, напр. 42501 «permission denied»: запит дійшов до бази. */
const SQLSTATE = /^[0-9A-Z]{5}$/;
/** PostgREST не може під'єднатися до бази. */
const PGRST_DB_DOWN = /^PGRST00[0-3]$/;
/** Supabase відповідає 540, коли безкоштовний проєкт призупинено (Dashboard → Resume project). */
const SUPABASE_PAUSED = 540;

export type DbProbe = { status: number; error: { code?: string; message?: string } | null };
export type DbHealth = { db: "ok" | "down"; reason: string };

export function classifyDbProbe({ status, error }: DbProbe): DbHealth {
  if (status === SUPABASE_PAUSED) return { db: "down", reason: "paused" };
  const code = error?.code ?? "";
  if (!error || SQLSTATE.test(code) || (code.startsWith("PGRST") && !PGRST_DB_DOWN.test(code))) {
    return { db: "ok", reason: "" };
  }
  if (/api key/i.test(error.message ?? "")) return { db: "down", reason: "invalid-api-key" };
  // 0 — мережа (Supabase недоступний або хибний URL), 5xx, PGRST000–003.
  return { db: "down", reason: `status-${status}${code ? `-${code}` : ""}` };
}

// WS11: /api/health показує, в якому середовищі й з якою базою працює деплой (staging ≠ прод).
const SUPABASE_HOST = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/;
const APP_ENV = /^[a-z][a-z0-9-]{0,19}$/;

/** Ref проєкту Supabase з NEXT_PUBLIC_SUPABASE_URL (не секрет: адреса є в браузері). Невідомий формат — null. */
export function supabaseRefFrom(url: string | undefined): string | null {
  return url?.trim().match(SUPABASE_HOST)?.[1] ?? null;
}

/** Значення змінної APP_ENV для health (напр. «staging»): лише коротке слово, інакше «unset». */
export function appEnvFrom(value: string | undefined): string {
  const v = value?.trim() ?? "";
  return APP_ENV.test(v) ? v : "unset";
}
