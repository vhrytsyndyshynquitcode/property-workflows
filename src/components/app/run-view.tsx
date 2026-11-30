import { Circle, CircleCheck } from "lucide-react";
import Link from "next/link";
import { markTaskDone } from "@/app/runs/actions";
import { CopySummary } from "@/components/app/copy-summary";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/brand-mark";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { countDone, ProgressBar } from "@/components/ui/progress-bar";
import { SectionProgress } from "@/components/ui/section-progress";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  canMarkDone,
  CONFIRM_NOTICE,
  launchedAgo,
  progressLabel,
  requiredLabel,
  RUN_STATUS_LABEL,
  RUN_STATUS_TONE,
  runSummaryText,
  TASK_STATUS_LABEL,
  TASK_STATUS_TONE,
  yourTasksLabel,
  type Actor,
  type RunStatus,
  type TaskStatus,
} from "@/lib/runs/domain";
import { formatVersionDate } from "@/lib/templates/domain";

// Частини сторінки запуску (src/app/runs/[id]/page.tsx): сторінка вирішує, що показати ролі, ці компоненти — як.

export type RunViewTask = {
  id: string;
  name: string;
  status: TaskStatus;
  is_required: boolean;
  assignee_id: string;
  sectionName: string;
};
type Group = { section: string; tasks: RunViewTask[] };

/** AC-VENDOR-03..05: вендор бачить лише «Your tasks: N of K done» і смугу з власних задач. */
export function VendorSummary({ tasks, userId }: { tasks: readonly RunViewTask[]; userId: string }) {
  const own = countDone(tasks);
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-2">
        <p data-testid="your-tasks" className="text-sm font-medium tabular-nums">
          {yourTasksLabel(tasks.map((t) => ({ assigneeId: t.assignee_id, status: t.status })), userId)}
        </p>
        <ProgressBar {...own} tone={own.total > 0 && own.done === own.total ? "done" : "progress"} label="Your tasks" />
      </CardContent>
    </Card>
  );
}

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "flex flex-col gap-1.5 sm:col-span-2" : "flex min-w-0 flex-col gap-1.5"}>
      <dt className="text-muted-foreground">{label}</dt>
      {children}
    </div>
  );
}

/** Зведення запуску (AC-TASK-05, AC-DSYS-01): статус, «N of K done» зі смугою, шаблон, менеджер, дата, розділи. */
export function RunSummary({
  status,
  tasks,
  groups,
  templateLine,
  runManager,
  createdAt,
}: {
  status: RunStatus;
  tasks: readonly RunViewTask[];
  groups: readonly Group[];
  templateLine: string;
  runManager: string;
  createdAt: string;
}) {
  return (
    <Card size="sm">
      <CardContent>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
          <Field label="Status">
            <dd data-testid="run-status">
              <StatusBadge tone={RUN_STATUS_TONE[status]}>{RUN_STATUS_LABEL[status]}</StatusBadge>
            </dd>
          </Field>
          <Field label="Progress">
            <dd className="flex flex-col gap-1.5">
              <span data-testid="run-progress" className="font-medium tabular-nums">
                {progressLabel(tasks)}
              </span>
              <ProgressBar {...countDone(tasks)} tone={RUN_STATUS_TONE[status]} label="Run progress" />
            </dd>
          </Field>
          <Field label="Template">
            <dd className="break-words">{templateLine}</dd>
          </Field>
          <Field label="Run manager">
            <dd className="break-all">{runManager}</dd>
          </Field>
          {createdAt ? (
            <Field label="Launched">
              <dd className="tabular-nums">
                {formatVersionDate(createdAt)}
                <span className="text-muted-foreground"> · {launchedAgo(createdAt)}</span>
              </dd>
            </Field>
          ) : null}
          {groups.length > 1 ? (
            <Field label="By section" wide>
              <dd>
                <SectionProgress sections={groups.map((g) => ({ name: g.section, ...countDone(g.tasks) }))} />
              </dd>
            </Field>
          ) : null}
        </dl>
      </CardContent>
    </Card>
  );
}

/** «Copy summary» — стан випадку простим текстом для листа власнику. */
export function RunCopySummary(props: {
  caseName: string;
  status: RunStatus;
  templateLine: string;
  groups: readonly Group[];
  assignee: (id: string) => string;
}) {
  const sections = props.groups.map((g) => ({
    section: g.section,
    tasks: g.tasks.map((t) => ({ name: t.name, status: t.status, isRequired: t.is_required, assignee: props.assignee(t.assignee_id) })),
  }));
  return (
    <CopySummary
      text={runSummaryText({ caseName: props.caseName, status: props.status, templateLine: props.templateLine, sections })}
    />
  );
}

/** AC-TASK-04, AC-TASK-16: остання обов'язкова задача — лише з підтвердженням «This cannot be undone». */
export function ConfirmDone({ runId, task }: { runId: string; task: { id: string; name: string } }) {
  return (
    <Alert role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-notice" className="border-destructive/40 px-4 py-3">
      <AlertTitle id="confirm-title">{task.name}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p id="confirm-notice">{CONFIRM_NOTICE}</p>
        <div className="flex flex-wrap gap-3">
          <form action={markTaskDone}>
            <input type="hidden" name="runId" value={runId} />
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="confirmed" value="1" />
            <Button type="submit" variant="destructive">
              Confirm
            </Button>
          </form>
          <Link href={`/runs/${runId}`} className={buttonVariants({ variant: "outline" })}>
            Cancel
          </Link>
        </div>
      </AlertDescription>
    </Alert>
  );
}

/** Що лишилось до «completed»: незакриті обов'язкові задачі з виконавцем і якорем до рядка (AC-TASK-04). */
export function LeftToComplete({ tasks, assignee }: { tasks: readonly RunViewTask[]; assignee: (id: string) => string }) {
  if (tasks.length === 0) return null;
  return (
    <section aria-labelledby="left-title" className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="left-title" className="text-base font-semibold">
          Left to complete this run
        </h2>
        <span className="text-sm text-muted-foreground">Optional tasks do not block completion.</span>
      </div>
      <ul className="flex flex-col gap-1 text-sm">
        {tasks.map((t) => (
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
  );
}

/** Розділ із задачами (AC-TASK-08, AC-TASK-11, AC-TASK-12, AC-TASK-15, AC-TASK-18). */
export function TaskSection({
  group,
  runId,
  runManagerId,
  actor,
  assignee,
}: {
  group: Group;
  runId: string;
  runManagerId: string;
  actor: Actor;
  assignee: (id: string) => string;
}) {
  const count = countDone(group.tasks);
  return (
    <Card>
      <CardContent className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="text-base font-semibold">{group.section}</h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            {count.done}/{count.total}
          </span>
        </div>
        <ul className="flex flex-col divide-y divide-border">
          {group.tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              runId={runId}
              canMark={task.status === "to_do" && canMarkDone(actor, { runManagerId }, { assigneeId: task.assignee_id })}
              meta={actor.role === "vendor" ? task.sectionName : null}
              assignee={assignee}
            />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function TaskRow({
  task,
  runId,
  canMark,
  meta,
  assignee,
}: {
  task: RunViewTask;
  runId: string;
  canMark: boolean;
  /** Вендору — назва розділу замість виконавця (AC-VENDOR-04: без email). */
  meta: string | null;
  assignee: (id: string) => string;
}) {
  const done = task.status === "done";
  const StatusIcon = done ? CircleCheck : Circle;
  return (
    <li
      id={`task-${task.id}`}
      className="flex scroll-mt-24 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5 text-sm target:bg-accent"
      data-testid="task-row"
    >
      <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
        <StatusIcon
          aria-hidden="true"
          className={done ? "mt-0.5 size-4 shrink-0 text-status-done-foreground" : "mt-0.5 size-4 shrink-0 text-muted-foreground"}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <span className={done ? "text-muted-foreground" : "font-medium"}>{task.name}</span>
          {meta !== null ? (
            <span className="text-muted-foreground">{meta}</span>
          ) : (
            <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
              <Avatar label={assignee(task.assignee_id)} className="size-5 text-xs" />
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
        {canMark ? (
          <form action={markTaskDone} className="print:hidden">
            <input type="hidden" name="runId" value={runId} />
            <input type="hidden" name="taskId" value={task.id} />
            <Button type="submit" variant="outline" size="sm">
              Mark as done
            </Button>
          </form>
        ) : null}
      </div>
    </li>
  );
}
