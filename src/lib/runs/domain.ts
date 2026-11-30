// Правила зрізу workflow-runs як чисті функції (openspec/specs/run-launch, openspec/specs/task-completion).
// Ті самі правила база перевіряє у функціях public.launch_run і public.mark_task_done (міграція зрізу):
// тут вони — для повідомлень користувачу й тестів з AC ID.

import type { Role } from "@/lib/templates/domain";

export type TaskStatus = "to_do" | "done";
export type RunStatus = "in_progress" | "completed";

export const MESSAGES = {
  caseNameEmpty: "Enter a case name",
  caseNameTooLong: "Case name must be at most 100 characters",
  notAllowedToMark: "Only the task's assignee, the run manager, or an administrator can mark a task as done",
} as const;

export const CASE_NAME_MAX = 100;

/** Коди помилок (у searchParams сторінок) → тексти PM дослівно. */
export const ERROR_MESSAGES = {
  case_name_empty: MESSAGES.caseNameEmpty,
  case_name_too_long: MESSAGES.caseNameTooLong,
  not_allowed: MESSAGES.notAllowedToMark,
  template_not_found: "Pick a template",
  invalid_assignee: "An assignee must be a manager, an administrator or a vendor",
  failed: "Something went wrong. Try again.",
} as const;
export type ErrorCode = keyof typeof ERROR_MESSAGES;

export function messageFor(code: unknown): string | undefined {
  return typeof code === "string" && code in ERROR_MESSAGES ? ERROR_MESSAGES[code as ErrorCode] : undefined;
}

export type CaseNameCheck =
  | { ok: true; value: string }
  | { ok: false; code: "case_name_empty" | "case_name_too_long"; message: string };

/** AC-RUN-03, AC-RUN-07: назва випадку — 1–100 символів; лише пробіли — порожня. */
export function validateCaseName(raw: string): CaseNameCheck {
  const value = raw.trim();
  // Символи (code points), як length() у Postgres, а не UTF-16 code units: емодзі — один символ.
  const length = [...value].length;
  if (length === 0) return { ok: false, code: "case_name_empty", message: MESSAGES.caseNameEmpty };
  if (length > CASE_NAME_MAX) return { ok: false, code: "case_name_too_long", message: MESSAGES.caseNameTooLong };
  return { ok: true, value };
}

export type TemplateTask = { id: string; name: string; sectionName: string; isRequired: boolean };
export type RunTask = {
  id: string;
  name: string;
  sectionName: string;
  isRequired: boolean;
  assigneeId: string;
  status: TaskStatus;
};
export type Run = {
  id: string;
  caseName: string;
  templateName: string;
  runManagerId: string;
  status: RunStatus;
  tasks: RunTask[];
};

/**
 * AC-RUN-01, AC-RUN-02, AC-RUN-04..06, AC-RUN-08, AC-RUN-09: запуск — знімок задач шаблону на момент запуску,
 * усі «to do», менеджер запуску — той, хто запускає, задачі без призначення — менеджеру запуску.
 */
export function buildRun(input: {
  id: string;
  templateName: string;
  templateTasks: readonly TemplateTask[];
  caseName: string;
  launchedBy: string;
  assignments?: Readonly<Record<string, string>>;
}): Run {
  return {
    id: input.id,
    caseName: input.caseName,
    templateName: input.templateName,
    runManagerId: input.launchedBy,
    status: "in_progress",
    tasks: input.templateTasks.map((t) => ({
      id: `${input.id}:${t.id}`,
      name: t.name,
      sectionName: t.sectionName,
      isRequired: t.isRequired,
      assigneeId: input.assignments?.[t.id] ?? input.launchedBy,
      status: "to_do",
    })),
  };
}

export type Actor = { id: string; role: Role };

/** AC-TASK-01, AC-TASK-02, AC-TASK-03, AC-TASK-07: хто може позначити задачу виконаною. */
export function canMarkDone(actor: Actor, run: Pick<Run, "runManagerId">, task: Pick<RunTask, "assigneeId">): boolean {
  return actor.role === "admin" || task.assigneeId === actor.id || run.runManagerId === actor.id;
}

export type MarkResult =
  | { ok: true; run: Run }
  | { ok: false; needsConfirmation: true; run: Run }
  | { ok: false; needsConfirmation?: false; message: string; run: Run };

/** AC-TASK-04, AC-TASK-16: позначка останньої обов'язкової задачі «to do» просить підтвердження. */
export function needsConfirmation(tasks: readonly Pick<RunTask, "id" | "isRequired" | "status">[], taskId: string): boolean {
  const task = tasks.find((t) => t.id === taskId);
  if (!task || !task.isRequired || task.status === "done") return false;
  return tasks.filter((t) => t.isRequired && t.status !== "done").length === 1;
}

export const CONFIRM_NOTICE = "This cannot be undone";

/**
 * AC-TASK-01..04, AC-TASK-07, AC-TASK-16: позначка «done»; остання обов'язкова — лише з підтвердженням;
 * запуск «completed», коли виконано всі обов'язкові задачі.
 */
export function markTaskDone(run: Run, taskId: string, actor: Actor, options: { confirmed?: boolean } = {}): MarkResult {
  const task = run.tasks.find((t) => t.id === taskId);
  if (!task || !canMarkDone(actor, run, task)) {
    return { ok: false, message: MESSAGES.notAllowedToMark, run };
  }
  if (task.status === "done") return { ok: true, run };
  if (needsConfirmation(run.tasks, taskId) && !options.confirmed) {
    return { ok: false, needsConfirmation: true, run };
  }
  const tasks = run.tasks.map((t) => (t.id === taskId ? { ...t, status: "done" as const } : t));
  return { ok: true, run: { ...run, tasks, status: runStatusFor(tasks, run.status) } };
}

/** AC-TASK-04: статус запуску за обов'язковими задачами; необов'язкові не впливають. */
export function runStatusFor(tasks: readonly Pick<RunTask, "isRequired" | "status">[], current: RunStatus = "in_progress"): RunStatus {
  if (current === "completed") return "completed";
  return tasks.filter((t) => t.isRequired).every((t) => t.status === "done") ? "completed" : "in_progress";
}

/** AC-TASK-05, AC-TASK-09: прогрес «N of M done» — усі задачі запуску, обов'язкові й ні. */
export function progressLabel(tasks: readonly Pick<RunTask, "status">[]): string {
  const done = tasks.filter((t) => t.status === "done").length;
  return `${done} of ${tasks.length} done`;
}

/** AC-TASK-06: менеджер бачить запуски, де він менеджер запуску або виконавець хоча б однієї задачі; адміністратор — усі. */
export function canSeeRun(actor: Actor, run: Pick<Run, "runManagerId" | "tasks">): boolean {
  return actor.role === "admin" || run.runManagerId === actor.id || run.tasks.some((t) => t.assigneeId === actor.id);
}

export function visibleRuns<T extends Pick<Run, "runManagerId" | "tasks">>(actor: Actor, runs: readonly T[]): T[] {
  return runs.filter((r) => canSeeRun(actor, r));
}

/** AC-TASK-10: сторінка запуску, якого користувач не бачить. */
export const RUN_NOT_FOUND = "Run not found";

/** AC-RUN-10, AC-TASK-11: виконавця показуємо лише за email — без імен і ролей. */
export type AssignableUser = { id: string; email: string | null };
export function assigneeLabel(users: readonly AssignableUser[], userId: string): string {
  return users.find((u) => u.id === userId)?.email ?? "—";
}
export function assigneeOptions(users: readonly AssignableUser[], selfId: string): { value: string; label: string }[] {
  return users.filter((u) => u.id !== selfId).map((u) => ({ value: u.id, label: u.email ?? "—" }));
}

/** AC-TASK-15: позначка обов'язковості біля статусу. */
export function requiredLabel(isRequired: boolean): "required" | "optional" {
  return isRequired ? "required" : "optional";
}

/** AC-TASK-13, AC-TASK-14, AC-TASK-17: рядок списку — випадок, шаблон, статус, прогрес; новіші першими. */
export type RunListItem = Pick<Run, "id" | "caseName" | "templateName" | "status"> & {
  createdAt: string;
  tasks: readonly Pick<RunTask, "status">[];
};
export function runListRows(runs: readonly RunListItem[]) {
  return [...runs]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({
      id: r.id,
      caseName: r.caseName,
      templateName: r.templateName,
      status: RUN_STATUS_LABEL[r.status],
      progress: progressLabel(r.tasks),
    }));
}

/** Тексти статусів дослівно, як у PM. */
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = { to_do: "to do", done: "done" };
export const RUN_STATUS_LABEL: Record<RunStatus, string> = { in_progress: "in progress", completed: "completed" };

/** AC-DSYS-01: той самий тон для того самого статусу на кожній сторінці («Вигляд і тон» PM). */
export const TASK_STATUS_TONE = { to_do: "todo", done: "done" } as const satisfies Record<TaskStatus, string>;
export const RUN_STATUS_TONE = { in_progress: "progress", completed: "done" } as const satisfies Record<RunStatus, string>;

/** AC-DSYS-04: порожній список запусків — дослівно з AC. */
export const NO_RUNS = "No runs yet. Launch a template to start one.";

/** AC-DSYS-04: без запусків — повідомлення й посилання «Launch a template», без порожньої таблиці. */
export function runsListView(rowCount: number):
  | { kind: "empty"; message: typeof NO_RUNS; actionLabel: "Launch a template"; actionHref: "/runs/new" }
  | { kind: "table" } {
  return rowCount === 0
    ? { kind: "empty", message: NO_RUNS, actionLabel: "Launch a template", actionHref: "/runs/new" }
    : { kind: "table" };
}

// ── Зріз 3: вендор (openspec/specs/vendor-access) ─────────────────────────────────────────────────────────────
// Що бачить вендор, вирішує RLS бази (міграція 20261109083715_vendor_access.sql); ці функції — для сторінок і тестів.

/** AC-VENDOR-10: вендор без жодної задачі — дослівно з AC. */
export const NO_VENDOR_TASKS = "No tasks assigned to you yet.";

/** AC-VENDOR-03, AC-VENDOR-05: «Your tasks: N of K done» — лише задачі цього користувача в цьому запуску. */
export function yourTasksLabel(tasks: readonly Pick<RunTask, "assigneeId" | "status">[], userId: string): string {
  const own = tasks.filter((t) => t.assigneeId === userId);
  return `Your tasks: ${own.filter((t) => t.status === "done").length} of ${own.length} done`;
}

/** AC-VENDOR-04: вендор бачить у запуску лише свої задачі (другий рубіж після RLS). */
export function tasksVisibleTo<T extends Pick<RunTask, "assigneeId">>(actor: Actor, tasks: readonly T[]): T[] {
  return actor.role === "vendor" ? tasks.filter((t) => t.assigneeId === actor.id) : [...tasks];
}

/** AC-VENDOR-10, AC-DSYS-04: порожній список запусків — для вендора без дії запуску (він не запускає шаблони). */
export function runsListViewFor(role: Role | null | undefined, rowCount: number):
  | ReturnType<typeof runsListView>
  | { kind: "empty"; message: typeof NO_VENDOR_TASKS } {
  if (role === "vendor") return rowCount === 0 ? { kind: "empty", message: NO_VENDOR_TASKS } : { kind: "table" };
  return runsListView(rowCount);
}

/** Помилка функції бази (raise exception 'CASE_NAME_EMPTY' тощо) → код для searchParams. */
export function errorCodeForDb(message: string | undefined): ErrorCode {
  if (message?.includes("CASE_NAME_EMPTY")) return "case_name_empty";
  if (message?.includes("CASE_NAME_TOO_LONG")) return "case_name_too_long";
  if (message?.includes("NOT_ALLOWED")) return "not_allowed";
  if (message?.includes("TEMPLATE_NOT_FOUND")) return "template_not_found";
  if (message?.includes("INVALID_ASSIGNEE")) return "invalid_assignee";
  return "failed";
}

/** AC-TASK-08, AC-TASK-12, AC-RUN-12: задачі сторінки запуску за розділами в порядку задач на момент запуску. */
export function groupBySection<T extends { sectionName: string }>(tasks: readonly T[]): { section: string; tasks: T[] }[] {
  const groups: { section: string; tasks: T[] }[] = [];
  for (const t of tasks) {
    const last = groups.at(-1);
    if (last && last.section === t.sectionName) last.tasks.push(t);
    else groups.push({ section: t.sectionName, tasks: [t] });
  }
  return groups;
}

// ── Подання сторінки запуску (не AC PM, а зручність: вік запуску, що лишилось, текст для листа) ─────────────────

/** Календарна дата в Києві як номер доби — той самий пояс, що й у formatVersionDate (дата запуску поруч). */
function kyivDayNumber(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  return Math.floor(Date.parse(`${parts}T00:00:00Z`) / 86_400_000);
}

/** «today», «1 day ago», «12 days ago» — скільки календарних днів за Києвом минуло від запуску. */
export function launchedAgo(iso: string, now: Date = new Date()): string {
  const days = Math.max(0, kyivDayNumber(now) - kyivDayNumber(new Date(iso)));
  if (days === 0) return "today";
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

/** Що лишилось до «completed»: обов'язкові задачі «to do» (необов'язкові завершення не блокують — AC-TASK-04). */
export function openRequiredTasks<T extends { is_required: boolean; status: TaskStatus }>(tasks: readonly T[]): T[] {
  return tasks.filter((t) => t.is_required && t.status === "to_do");
}

/** Стан випадку простим текстом для «Copy summary»: назва, статус і прогрес, далі задачі за розділами. */
export function runSummaryText(input: {
  caseName: string;
  status: RunStatus;
  templateLine: string;
  sections: readonly { section: string; tasks: readonly { name: string; status: TaskStatus; isRequired: boolean; assignee: string }[] }[];
}): string {
  const all = input.sections.flatMap((s) => s.tasks);
  const lines = [
    `${input.caseName} — ${RUN_STATUS_LABEL[input.status]}, ${progressLabel(all)}`,
    input.templateLine,
  ];
  for (const s of input.sections) {
    lines.push("", `${s.section} (${s.tasks.filter((t) => t.status === "done").length}/${s.tasks.length})`);
    for (const t of s.tasks) {
      lines.push(`[${t.status === "done" ? "x" : " "}] ${t.name} — ${requiredLabel(t.isRequired)}, ${t.assignee}`);
    }
  }
  return lines.join("\n");
}
