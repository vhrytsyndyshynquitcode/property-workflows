import { CircleCheck, Circle } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { navFor } from "@/components/app/app-nav";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/brand-mark";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Card, CardContent } from "@/components/ui/card";
import { AppShell, PageHeader } from "@/components/ui/page";
import { countDone, ProgressBar } from "@/components/ui/progress-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { CopySummary } from "@/components/app/copy-summary";
import { DocSection } from "@/components/app/doc-records";
import { SectionProgress } from "@/components/ui/section-progress";
import { loadDocParsing } from "@/lib/runs/doc-records";
import { loadRunPage } from "@/lib/runs/vendor-reads";
import { createClient } from "@/lib/supabase/server";
import {
  assigneeLabel,
  canMarkDone,
  CONFIRM_NOTICE,
  groupBySection,
  launchedAgo,
  openRequiredTasks,
  progressLabel,
  requiredLabel,
  RUN_NOT_FOUND,
  RUN_STATUS_LABEL,
  RUN_STATUS_TONE,
  runSummaryText,
  TASK_STATUS_LABEL,
  TASK_STATUS_TONE,
  tasksVisibleTo,
  yourTasksLabel,
  type RunStatus,
  type TaskStatus,
} from "@/lib/runs/domain";
import { formatVersionDate, templateVersionLabel, type Role } from "@/lib/templates/domain";
import { markTaskDone } from "../actions";

// Сторінка запуску: прогрес і статус кожної задачі (AC-TASK-05, AC-TASK-08, AC-DSYS-01), задачі за розділами на момент
// запуску (AC-TASK-12, AC-RUN-12), позначка required/optional (AC-TASK-15), email виконавця (AC-TASK-11), «Mark as done»
// лише на задачах, які користувач може позначити (AC-TASK-18), підтвердження останньої обов'язкової (AC-TASK-04,
// AC-TASK-16). Запуск, якого користувач не бачить за RLS, — «Run not found» (AC-TASK-10).
export default async function RunPage({ params, searchParams }: PageProps<"/runs/[id]">) {
  const { id } = await params;
  const { confirm } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", claims.sub).maybeSingle();
  const actor = { id: claims.sub, role: (profile?.role ?? "manager") as Role };
  // AC-VENDOR-04: вендор бачить лише свої задачі — назву, розділ, «required»/«optional», статус і «Your tasks: N of K
  // done»; без шаблону, версії, менеджера запуску, email, статусу й прогресу всього запуску. Таблиці runs і run_tasks
  // для вендора закриті (ADR 0008): дані — лише з функцій vendor_runs() і vendor_tasks(), які віддають тільки ці колонки.
  const isVendor = actor.role === "vendor";

  const run = await loadRunPage(supabase, id, actor.id, isVendor);

  if (!run) {
    return (
      <AppShell nav={navFor(actor.role)} actions={<SignOutButton />}>
        <Alert>
          <AlertTitle>{RUN_NOT_FOUND}</AlertTitle>
        </Alert>
        <Link href="/runs" className="text-sm text-primary underline-offset-4 hover:underline">
          All runs
        </Link>
      </AppShell>
    );
  }

  const { data: users } = isVendor ? { data: [] } : await supabase.rpc("list_assignable_users");
  const docs = await loadDocParsing(supabase, run.id, isVendor);

  const tasks = tasksVisibleTo(
    actor,
    [...run.run_tasks]
      .sort((a, b) => a.position - b.position)
      .map((t) => ({ ...t, assigneeId: t.assignee_id, sectionName: t.section_name, status: t.status as TaskStatus })),
  );
  const confirmTask = typeof confirm === "string" ? tasks.find((t) => t.id === confirm && t.status === "to_do") : undefined;
  const runStatus = run.status as RunStatus;
  // Вендору tasks — лише його задачі (tasksVisibleTo), тож смуга — «Your tasks», а не прогрес усього запуску (AC-VENDOR-04).
  const own = countDone(tasks);
  const groups = groupBySection(tasks);
  const assignee = (id: string) => assigneeLabel(users ?? [], id);
  const templateLine = `${run.template_name}${run.template_version ? ` · ${templateVersionLabel(run.template_version.number)}` : ""}`;
  // «What's left»: незакриті обов'язкові задачі — саме вони тримають запуск «in progress» (AC-TASK-04).
  const left = runStatus === "in_progress" ? openRequiredTasks(tasks) : [];

  return (
    <AppShell nav={navFor(actor.role)} actions={<SignOutButton />}>
      <Breadcrumbs items={[{ label: "Runs", href: "/runs" }, { label: run.case_name }]} />
      <PageHeader
        title={run.case_name}
        actions={
          isVendor ? null : (
            <CopySummary
              text={runSummaryText({
                caseName: run.case_name,
                status: runStatus,
                templateLine,
                sections: groups.map((g) => ({
                  section: g.section,
                  tasks: g.tasks.map((t) => ({
                    name: t.name,
                    status: t.status,
                    isRequired: t.is_required,
                    assignee: assignee(t.assignee_id),
                  })),
                })),
              })}
            />
          )
        }
      />
      {isVendor ? (
        <Card size="sm">
          <CardContent className="flex flex-col gap-2">
            <p data-testid="your-tasks" className="text-sm font-medium tabular-nums">
              {yourTasksLabel(tasks, actor.id)}
            </p>
            <ProgressBar {...own} tone={own.total > 0 && own.done === own.total ? "done" : "progress"} label="Your tasks" />
          </CardContent>
        </Card>
      ) : (
        <Card size="sm">
          <CardContent>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="flex flex-col gap-1.5">
                <dt className="text-muted-foreground">Status</dt>
                <dd data-testid="run-status">
                  <StatusBadge tone={RUN_STATUS_TONE[runStatus]}>{RUN_STATUS_LABEL[runStatus]}</StatusBadge>
                </dd>
              </div>
              <div className="flex flex-col gap-1.5">
                <dt className="text-muted-foreground">Progress</dt>
                <dd className="flex flex-col gap-1.5">
                  <span data-testid="run-progress" className="font-medium tabular-nums">
                    {progressLabel(tasks)}
                  </span>
                  <ProgressBar {...countDone(tasks)} tone={RUN_STATUS_TONE[runStatus]} label="Run progress" />
                </dd>
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <dt className="text-muted-foreground">Template</dt>
                <dd className="break-words">
                  {run.template_name}
                  {run.template_version ? (
                    <span className="text-muted-foreground"> · {templateVersionLabel(run.template_version.number)}</span>
                  ) : null}
                </dd>
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <dt className="text-muted-foreground">Run manager</dt>
                <dd className="break-all">{assignee(run.run_manager_id)}</dd>
              </div>
              {run.created_at ? (
                <div className="flex min-w-0 flex-col gap-1.5">
                  <dt className="text-muted-foreground">Launched</dt>
                  <dd className="tabular-nums">
                    {formatVersionDate(run.created_at)}
                    <span className="text-muted-foreground"> · {launchedAgo(run.created_at)}</span>
                  </dd>
                </div>
              ) : null}
              {groups.length > 1 ? (
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <dt className="text-muted-foreground">By section</dt>
                  <dd>
                    <SectionProgress sections={groups.map((g) => ({ name: g.section, ...countDone(g.tasks) }))} />
                  </dd>
                </div>
              ) : null}
            </dl>
          </CardContent>
        </Card>
      )}
      {confirmTask ? (
        <Alert
          role="alertdialog"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-notice"
          className="border-destructive/40 px-4 py-3"
        >
          <AlertTitle id="confirm-title">{confirmTask.name}</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <p id="confirm-notice">{CONFIRM_NOTICE}</p>
            <div className="flex flex-wrap gap-3">
              <form action={markTaskDone}>
                <input type="hidden" name="runId" value={run.id} />
                <input type="hidden" name="taskId" value={confirmTask.id} />
                <input type="hidden" name="confirmed" value="1" />
                <Button type="submit" variant="destructive">
                  Confirm
                </Button>
              </form>
              <Link href={`/runs/${run.id}`} className={buttonVariants({ variant: "outline" })}>
                Cancel
              </Link>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}
      {!isVendor && left.length > 0 ? (
        <section aria-labelledby="left-title" className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 id="left-title" className="text-base font-semibold">
              Left to complete this run
            </h2>
            <span className="text-sm text-muted-foreground">Optional tasks do not block completion.</span>
          </div>
          <ul className="flex flex-col gap-1 text-sm">
            {left.map((t) => (
              <li key={t.id} className="flex flex-wrap items-baseline gap-x-2">
                <a
                  href={`#task-${t.id}`}
                  className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {t.name}
                </a>
                <span className="break-all text-muted-foreground">{assignee(t.assignee_id)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {groups.map((group) => {
        const sectionCount = countDone(group.tasks);
        return (
        <Card key={group.section}>
          <CardContent className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 className="text-base font-semibold">{group.section}</h2>
              <span className="text-sm text-muted-foreground tabular-nums">
                {sectionCount.done}/{sectionCount.total}
              </span>
            </div>
            <ul className="flex flex-col divide-y divide-border">
              {group.tasks.map((task) => (
                <li
                  key={task.id}
                  id={`task-${task.id}`}
                  className="flex scroll-mt-24 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5 text-sm target:bg-accent"
                  data-testid="task-row"
                >
                  <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
                    {task.status === "done" ? (
                      <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-done-foreground" />
                    ) : (
                      <Circle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    )}
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className={task.status === "done" ? "text-muted-foreground" : "font-medium"}>{task.name}</span>
                      {isVendor ? (
                        <span className="text-muted-foreground">{task.sectionName}</span>
                      ) : (
                        <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                          <Avatar label={assignee(task.assignee_id)} className="size-5 text-[0.65rem]" />
                          <span className="break-all">{assignee(task.assignee_id)}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pl-7 sm:pl-0">
                    <Badge variant="outline" className="font-normal text-muted-foreground">
                      {requiredLabel(task.is_required)}
                    </Badge>
                    <span data-testid="task-status">
                      <StatusBadge tone={TASK_STATUS_TONE[task.status]}>{TASK_STATUS_LABEL[task.status]}</StatusBadge>
                    </span>
                    {task.status === "to_do" &&
                    canMarkDone(actor, { runManagerId: run.run_manager_id }, { assigneeId: task.assignee_id }) ? (
                      <form action={markTaskDone} className="print:hidden">
                        <input type="hidden" name="runId" value={run.id} />
                        <input type="hidden" name="taskId" value={task.id} />
                        <Button type="submit" variant="outline" size="sm">
                          Mark as done
                        </Button>
                      </form>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        );
      })}
      <DocSection runId={run.id} docs={docs} />
    </AppShell>
  );
}
