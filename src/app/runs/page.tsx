import Link from "next/link";
import { redirect } from "next/navigation";
import { navFor } from "@/components/app/app-nav";
import { RunsTable, runsFilterFor, runsSummary, runsTableItems } from "@/components/app/runs-table";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { AppShell, PageHeader } from "@/components/ui/page";
import { messageFor, runsListViewFor } from "@/lib/runs/domain";
import type { Role } from "@/lib/templates/domain";
import { loadRunsList } from "@/lib/runs/vendor-reads";
import { createClient } from "@/lib/supabase/server";

// Список запусків (AC-TASK-06, AC-TASK-09, AC-TASK-13, AC-TASK-14, AC-TASK-17, AC-DSYS-01, AC-DSYS-04). Які запуски
// видно, вирішує RLS (private.can_see_run): менеджер — свої й ті, де він виконавець; адміністратор — усі.
// Вендор (AC-VENDOR-03, AC-VENDOR-10): лише запуски, де він виконавець, — випадок, статус і «Your tasks: N of K done»
// з функцій vendor_runs() і vendor_tasks(), які самі віддають лише ці колонки (база, а не сторінка, ховає шаблон і
// менеджера); без «Launch a template»; без задач — «No tasks assigned to you yet.».
export default async function RunsPage({ searchParams }: PageProps<"/runs">) {
  const { error, status } = await searchParams;
  const message = messageFor(error);

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const userId = data.claims.sub;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  const role = (profile?.role ?? null) as Role | null;
  const isVendor = role === "vendor";

  // Вендор таблиць runs і run_tasks не читає (RLS їх закриває, ADR 0008): лише функції з білим списком колонок.
  const runs = await loadRunsList(supabase, userId, isVendor);
  const items = runsTableItems(runs ?? [], userId, isVendor);
  const view = runsListViewFor(role, items.length);
  const canLaunch = view.kind === "table" && !isVendor;

  return (
    <AppShell nav={navFor(role)} actions={<SignOutButton />}>
      <PageHeader
        title="Runs"
        description={runsSummary(items)}
        actions={
          canLaunch ? (
            <Link href="/runs/new" className={buttonVariants()}>
              Launch a template
            </Link>
          ) : null
        }
      />
      {message ? (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}
      {view.kind === "table" ? (
        <RunsTable items={items} filter={runsFilterFor(status)} isVendor={isVendor} />
      ) : (
        <EmptyState
          message={view.message}
          action={
            "actionHref" in view ? (
              <Link href={view.actionHref} className={buttonVariants()}>
                {view.actionLabel}
              </Link>
            ) : null
          }
        />
      )}
    </AppShell>
  );
}
