// WS11, трек B: навмисна помилка сервера для перевірки трекера (onRequestError → Telegram). Закрито двома умовами:
//   1) лише staging (APP_ENV=staging задано тільки для гілки staging у Vercel) — на проді й preview 404;
//   2) лише адміністратор: роль — з profiles.role після getClaims() (не з user_metadata); інакше теж 404.
// Без сесії proxy відповідає 307 на /login (шляху немає в PUBLIC_PATHS). Даних не пише.
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

export async function GET() {
  if (process.env.APP_ENV !== "staging") return notFound();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return notFound();
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.claims.sub).maybeSingle();
  if (profile?.role !== "admin") return notFound();
  throw new Error("Deliberate staging error for the error tracker check");
}
