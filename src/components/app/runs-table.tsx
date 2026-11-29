import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { countDone, ProgressBar } from "@/components/ui/progress-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  RUN_STATUS_LABEL,
  RUN_STATUS_TONE,
  runListRows,
  yourTasksLabel,
  type RunStatus,
  type TaskStatus,
} from "@/lib/runs/domain";
import { formatVersionDate } from "@/lib/templates/domain";

export type RunsFilter = "all" | RunStatus;

const FILTERS: readonly { key: RunsFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "in_progress", label: "In progress" },
  { key: "completed", label: "Completed" },
];

/** ?status= → фільтр показу; інше значення — «All». Які запуски видно взагалі, вирішує RLS. */
export function runsFilterFor(value: unknown): RunsFilter {
  return value === "in_progress" || value === "completed" ? value : "all";
}

type LoadedRun = {
  id: string;
  case_name: string;
  template_name: string;
  status: string;
  created_at: string;
  run_tasks: { status: string; assignee_id: string }[];
};

export type RunsTableItem = {
  id: string;
  caseName: string;
  templateName: string;
  status: RunStatus;
  statusLabel: string;
  progress: string;
  done: number;
  total: number;
  launchedAt: string;
};

/**
 * Рядки списку (AC-TASK-13, AC-TASK-14, AC-TASK-17): новіші першими, «N of K done». Вендору (AC-VENDOR-03) — «Your
 * tasks: N of K done» і смуга лише з його задач; дату запуску vendor_runs() не віддає — «—».
 */
export function runsTableItems(runs: readonly LoadedRun[], userId: string, isVendor: boolean): RunsTableItem[] {
  const byId = new Map(runs.map((r) => [r.id, r]));
  const rows = runListRows(
    runs.map((r) => ({
      id: r.id,
      caseName: r.case_name,
      templateName: r.template_name,
      status: r.status as RunStatus,
      createdAt: r.created_at,
      tasks: r.run_tasks.map((t) => ({ status: t.status as TaskStatus })),
    })),
  );
  return rows.map((row) => {
    const run = byId.get(row.id)!;
    const tasks = run.run_tasks.map((t) => ({ assigneeId: t.assignee_id, status: t.status as TaskStatus }));
    const counted = isVendor ? tasks.filter((t) => t.assigneeId === userId) : tasks;
    return {
      id: row.id,
      caseName: row.caseName,
      templateName: row.templateName,
      status: run.status as RunStatus,
      statusLabel: row.status,
      progress: isVendor ? yourTasksLabel(tasks, userId) : row.progress,
      ...countDone(counted),
      launchedAt: run.created_at ? formatVersionDate(run.created_at) : "—",
    };
  });
}

/** «1 in progress · 0 completed» під заголовком списку. */
export function runsSummary(items: readonly RunsTableItem[]): string | undefined {
  if (items.length === 0) return undefined;
  const inProgress = items.filter((i) => i.status === "in_progress").length;
  return `${inProgress} ${RUN_STATUS_LABEL.in_progress} · ${items.length - inProgress} ${RUN_STATUS_LABEL.completed}`;
}

const HEAD = "text-xs tracking-wide text-muted-foreground uppercase";

// Таблиця запусків у картці: вкладки статусу з лічильниками (стан у URL), рядок клікабельний цілком. Вендор не бачить
// шаблону й дати запуску (AC-VENDOR-03) — їх немає й у даних з vendor_runs().
export function RunsTable({ items, filter, isVendor }: { items: readonly RunsTableItem[]; filter: RunsFilter; isVendor: boolean }) {
  const shown = filter === "all" ? items : items.filter((i) => i.status === filter);
  return (
    <div className="flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-3 py-2.5">
        <FilterTabs
          label="Filter runs by status"
          items={FILTERS.map((f) => ({
            href: f.key === "all" ? "/runs" : `/runs?status=${f.key}`,
            label: f.label,
            count: f.key === "all" ? items.length : items.filter((i) => i.status === f.key).length,
            current: f.key === filter,
          }))}
        />
      </div>
      {shown.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className={`pl-4 ${HEAD}`}>Case</TableHead>
              <TableHead className={HEAD}>Status</TableHead>
              <TableHead className={`w-44 ${HEAD}`}>{isVendor ? "Your tasks" : "Progress"}</TableHead>
              {isVendor ? null : <TableHead className={`hidden lg:table-cell ${HEAD}`}>Launched</TableHead>}
              <TableHead className="w-8">
                <span className="sr-only">Open</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((item) => (
              <RunsTableRow key={item.id} item={item} isVendor={isVendor} />
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No runs with this status.</p>
      )}
    </div>
  );
}

function RunsTableRow({ item, isVendor }: { item: RunsTableItem; isVendor: boolean }) {
  return (
    <TableRow data-testid="run-row" className="group/row relative">
      <TableCell className="max-w-72 py-3 pl-4 whitespace-normal">
        {/* Посилання розтягнуто на весь рядок (after:inset-0): клік будь-де в рядку відкриває запуск. */}
        <Link
          href={`/runs/${item.id}`}
          className="rounded-sm font-medium text-foreground underline-offset-4 outline-none after:absolute after:inset-0 group-hover/row:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {item.caseName}
        </Link>
        {isVendor ? null : <span className="block text-muted-foreground">{item.templateName}</span>}
      </TableCell>
      <TableCell>
        <StatusBadge tone={RUN_STATUS_TONE[item.status]}>{item.statusLabel}</StatusBadge>
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-1.5">
          <span data-testid="run-progress" className="tabular-nums">
            {item.progress}
          </span>
          <ProgressBar
            done={item.done}
            total={item.total}
            tone={RUN_STATUS_TONE[item.status]}
            label={isVendor ? "Your tasks" : "Run progress"}
            className="max-w-36"
          />
        </div>
      </TableCell>
      {isVendor ? null : (
        <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell">{item.launchedAt}</TableCell>
      )}
      <TableCell className="pr-3 text-muted-foreground group-hover/row:text-primary">
        <ChevronRight aria-hidden="true" className="size-4" />
      </TableCell>
    </TableRow>
  );
}
