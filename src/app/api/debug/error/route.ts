// WS11, трек B: навмисна помилка сервера для перевірки трекера (onRequestError → Telegram) — ЛИШЕ на staging
// (APP_ENV=staging задано тільки для гілки staging у Vercel). На проді й preview — 404, нічого не кидає.
// Шлях НЕ публічний (його немає в PUBLIC_PATHS src/lib/supabase/proxy.ts): без сесії proxy відповідає 307 на /login,
// тож перевіряє людина, що ввійшла на staging. Даних не читає й не пише.
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.APP_ENV !== "staging") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  throw new Error("Deliberate staging error for the error tracker check");
}
