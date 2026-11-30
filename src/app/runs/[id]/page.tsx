import Link from "next/link";
import { redirect } from "next/navigation";
import { navFor } from "@/components/app/app-nav";
import { DocSection } from "@/components/app/doc-records";
import {
  ConfirmDone,
  LeftToComplete,
  RunCopySummary,
  RunSummary,
  TaskSection,
  VendorSummary,
} from "@/components/app/run-view";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { AppShell, PageHeader } from "@/components/ui/page";
import { loadDocParsing } from "@/lib/runs/doc-records";
import { loadRunPage } from "@/lib/runs/vendor-reads";
import { createClient } from "@/lib/supabase/server";
import {
  assigneeLabel,
  groupBySection,
  openRequiredTasks,
  RUN_NOT_FOUND,
  tasksVisibleTo,
  type RunStatus,
  type TaskStatus,
} from "@/lib/runs/domain";
import { templateVersionLabel, type Role } from "@/lib/templates/domain";

// Сторінка запуску: прогрес і статус кожної задачі (AC-TASK-05, AC-TASK-08, AC-DSYS-01), задачі за розділами на момент
// запуску (AC-TASK-12, AC-RUN-12), позначка required/optional (AC-TASK-15), email виконавця (AC-TASK-11), «Mark as done»
// лише на задачах, які користувач може позначити (AC-TASK-18), підтвердження останньої обов'язкової (AC-TASK-04,
// AC-TASK-16). Запуск, якого користувач не бачить за RLS, — «Run not found» (AC-TASK-10). Як виглядають частини —
// src/components/app/run-view.tsx.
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
  const groups = groupBySection(tasks);
  const assignee = (userId: string) => assigneeLabel(users ?? [], userId);
  const version = run.template_version ? ` · ${templateVersionLabel(run.template_version.number)}` : "";
  const templateLine = `${run.template_name}${version}`;

  return (
    <AppShell nav={navFor(actor.role)} actions={<SignOutButton />}>
      <Breadcrumbs items={[{ label: "Runs", href: "/runs" }, { label: run.case_name }]} />
      <PageHeader
        title={run.case_name}
        actions={
          isVendor ? null : (
            <RunCopySummary caseName={run.case_name} status={runStatus} templateLine={templateLine} groups={groups} assignee={assignee} />
          )
        }
      />
      {isVendor ? (
        <VendorSummary tasks={tasks} userId={actor.id} />
      ) : (
        <RunSummary
          status={runStatus}
          tasks={tasks}
          groups={groups}
          templateLine={templateLine}
          runManager={assignee(run.run_manager_id)}
          createdAt={run.created_at}
        />
      )}
      {confirmTask ? <ConfirmDone runId={run.id} task={confirmTask} /> : null}
      {/* «Left to complete»: незакриті обов'язкові задачі тримають запуск «in progress» (AC-TASK-04); вендору — ні. */}
      {isVendor || runStatus !== "in_progress" ? null : <LeftToComplete tasks={openRequiredTasks(tasks)} assignee={assignee} />}
      {groups.map((group) => (
        <TaskSection
          key={group.section}
          group={group}
          runId={run.id}
          runManagerId={run.run_manager_id}
          actor={actor}
          assignee={assignee}
        />
      ))}
      <DocSection runId={run.id} docs={docs} />
    </AppShell>
  );
}
