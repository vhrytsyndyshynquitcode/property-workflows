import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { navFor } from "@/components/app/app-nav";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { AppShell, PageHeader } from "@/components/ui/page";
import { countDone, ProgressBar } from "@/components/ui/progress-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  messageFor,
  RUN_STATUS_LABEL,
  RUN_STATUS_TONE,
  runListRows,
  runsListViewFor,
  yourTasksLabel,
  type RunStatus,
  type TaskStatus,
} from "@/lib/runs/domain";
import { formatVersionDate, type Role } from "@/lib/templates/domain";
import { loadRunsList } from "@/lib/runs/vendor-reads";
import { createClient } from "@/lib/supabase/server";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "in_progress", label: "In progress" },
  { key: "completed", label: "Completed" },
] as const;

// Список запусків (AC-TASK-06, AC-TASK-09, AC-TASK-13, AC-TASK-14, AC-TASK-17, AC-DSYS-01, AC-DSYS-04). Які запуски
// видно, вирішує RLS (private.can_see_run): менеджер — свої й ті, де він виконавець; адміністратор — усі.
// Вендор (AC-VENDOR-03, AC-VENDOR-10): лише запуски, де він виконавець, — випадок, статус і «Your tasks: N of K done»
// з функцій vendor_runs() і vendor_tasks(), які самі віддають лише ці колонки (база, а не сторінка, ховає шаблон і
// менеджера); без «Launch a template»; без задач — «No tasks assigned to you yet.».
export default async function RunsPage({ searchParams }: PageProps<"/runs">) {
  const { error, status } = await searchParams;
  // Вигляд списку за статусом (?status=) — лише фільтр показу; які запуски видно взагалі, вирішує RLS.
  const filter = status === "in_progress" || status === "completed" ? status : "all";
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

  const rows = runListRows(
    (runs ?? []).map((r) => ({
      id: r.id,
      caseName: r.case_name,
      templateName: r.template_name,
      status: r.status as RunStatus,
      createdAt: r.created_at,
      tasks: r.run_tasks.map((t) => ({ status: t.status as TaskStatus })),
    })),
  );
  const yourTasks = new Map(
    (runs ?? []).map((r) => [
      r.id,
      yourTasksLabel(r.run_tasks.map((t) => ({ assigneeId: t.assignee_id, status: t.status as TaskStatus })), userId),
    ]),
  );
  const view = runsListViewFor(role, rows.length);
  const statusOf = new Map((runs ?? []).map((r) => [r.id, r.status as RunStatus]));
  // Смуга поруч із текстом прогресу: вендору — лише його задачі (AC-VENDOR-03), іншим — усі задачі запуску.
  const counts = new Map(
    (runs ?? []).map((r) => [r.id, countDone(isVendor ? r.run_tasks.filter((t) => t.assignee_id === userId) : r.run_tasks)]),
  );
  // Вендору дату запуску функція vendor_runs() не віддає (created_at порожній), і колонки «Launched» він не бачить.
  const launchedAt = new Map((runs ?? []).map((r) => [r.id, r.created_at ? formatVersionDate(r.created_at) : "—"]));
  const inProgress = [...statusOf.values()].filter((s) => s === "in_progress").length;
  const shown = filter === "all" ? rows : rows.filter((r) => statusOf.get(r.id) === filter);
  const summary =
    rows.length > 0 ? `${inProgress} ${RUN_STATUS_LABEL.in_progress} · ${rows.length - inProgress} ${RUN_STATUS_LABEL.completed}` : undefined;

  return (
    <AppShell nav={navFor(role)} actions={<SignOutButton />}>
      <PageHeader
        title="Runs"
        description={summary}
        actions={
          view.kind === "table" && !isVendor ? (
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
        <div className="flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-3 py-2.5">
            <FilterTabs
              label="Filter runs by status"
              items={FILTERS.map((f) => ({
                href: f.key === "all" ? "/runs" : `/runs?status=${f.key}`,
                label: f.label,
                count: f.key === "all" ? rows.length : rows.filter((r) => statusOf.get(r.id) === f.key).length,
                current: f.key === filter,
              }))}
            />
          </div>
          {shown.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4 text-xs tracking-wide text-muted-foreground uppercase">Case</TableHead>
                  <TableHead className="text-xs tracking-wide text-muted-foreground uppercase">Status</TableHead>
                  <TableHead className="w-44 text-xs tracking-wide text-muted-foreground uppercase">
                    {isVendor ? "Your tasks" : "Progress"}
                  </TableHead>
                  {isVendor ? null : (
                    <TableHead className="hidden text-xs tracking-wide text-muted-foreground uppercase lg:table-cell">Launched</TableHead>
                  )}
                  <TableHead className="w-8">
                    <span className="sr-only">Open</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((row) => (
                  <TableRow key={row.id} data-testid="run-row" className="group/row relative">
                    <TableCell className="max-w-72 py-3 pl-4 whitespace-normal">
                      {/* Посилання розтягнуто на весь рядок (after:inset-0): клік будь-де в рядку відкриває запуск. */}
                      <Link
                        href={`/runs/${row.id}`}
                        className="rounded-sm font-medium text-foreground underline-offset-4 outline-none after:absolute after:inset-0 group-hover/row:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        {row.caseName}
                      </Link>
                      {isVendor ? null : <span className="block text-muted-foreground">{row.templateName}</span>}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={RUN_STATUS_TONE[statusOf.get(row.id) ?? "in_progress"]}>{row.status}</StatusBadge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1.5">
                        <span data-testid="run-progress" className="tabular-nums">
                          {isVendor ? yourTasks.get(row.id) : row.progress}
                        </span>
                        <ProgressBar
                          {...(counts.get(row.id) ?? { done: 0, total: 0 })}
                          tone={RUN_STATUS_TONE[statusOf.get(row.id) ?? "in_progress"]}
                          label={isVendor ? "Your tasks" : "Run progress"}
                          className="max-w-36"
                        />
                      </div>
                    </TableCell>
                    {isVendor ? null : (
                      <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell">{launchedAt.get(row.id)}</TableCell>
                    )}
                    <TableCell className="pr-3 text-muted-foreground group-hover/row:text-primary">
                      <ChevronRight aria-hidden="true" className="size-4" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No runs with this status.</p>
          )}
        </div>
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
