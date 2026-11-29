import { cn } from "cn"

// Смуга прогресу «N з K задач» (DESIGN.md, розділ 5). Не замінює текст «N of K done» — лише доповнює його поруч:
// прогрес ніколи не передаємо самим кольором чи довжиною (AC-DSYS-01). Колір заповнення — той самий тон, що й у
// статусу запуску: синій «in progress», зелений «completed». Без анімацій (ADR 0006).
const fill = {
  progress: "bg-status-progress-foreground",
  done: "bg-status-done-foreground",
} as const

function ProgressBar({
  done,
  total,
  tone,
  label,
  className,
}: {
  done: number
  total: number
  tone: keyof typeof fill
  /** Доступна назва смуги, наприклад «Run progress». */
  label: string
  className?: string
}) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={`${done} of ${total}`}
      data-slot="progress-bar"
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted ring-1 ring-border ring-inset", className)}
    >
      <div className={cn("h-full rounded-full", fill[tone])} style={{ width: `${percent}%` }} />
    </div>
  )
}

/** Скільки задач виконано — для смуги поруч із текстом «N of K done». */
function countDone(tasks: readonly { status: string }[]) {
  return { done: tasks.filter((t) => t.status === "done").length, total: tasks.length }
}

export { ProgressBar, countDone }
