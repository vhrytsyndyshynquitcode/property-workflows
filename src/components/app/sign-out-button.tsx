import { LogOut } from "lucide-react";
import { cache } from "react";
import { signOut } from "@/app/login/actions";
import { Avatar } from "@/components/ui/brand-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

// Хто увійшов — з profiles після getClaims() (не з user_metadata). cache: один запит на рендер. Лише для показу:
// права перевіряють сторінки, дії й RLS.
const currentProfile = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;
  const { data: profile } = await supabase.from("profiles").select("role, email").eq("id", data.claims.sub).maybeSingle();
  return profile ?? null;
});

// Низ бічної панелі: аватар, email і роль того, хто увійшов, і «Sign out». Вендору email не показуємо: на його
// сторінках email не має бути взагалі (AC-VENDOR-04, перевіряє e2e). На телефоні — лише «Sign out».
export async function SignOutButton() {
  const profile = await currentProfile();
  const showEmail = profile?.role !== "vendor" && Boolean(profile?.email);
  return (
    // min-w-0 + overflow-hidden: довгий email не розсуває блок за межі бічної панелі (інакше він перекривав кнопки сторінки).
    <div className="flex min-w-0 items-center gap-3 md:w-full md:flex-col md:items-stretch md:gap-3 md:overflow-hidden md:rounded-xl md:bg-background md:p-3 md:ring-1 md:ring-border">
      {profile?.role ? (
        <div className="hidden min-w-0 items-center gap-2.5 md:flex">
          <Avatar label={showEmail ? (profile.email ?? profile.role) : profile.role} className="size-8 text-sm" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {showEmail ? <span className="truncate text-sm font-medium text-foreground">{profile.email}</span> : null}
            <Badge variant="secondary" className="capitalize">
              {profile.role}
            </Badge>
          </div>
        </div>
      ) : null}
      <form action={signOut}>
        <Button type="submit" variant="outline" size="sm" className="md:w-full">
          <LogOut aria-hidden="true" />
          Sign out
        </Button>
      </form>
    </div>
  );
}
