import { cn } from "cn"

// Порожній стан (DESIGN.md, розділ 6): рамка на картці, текст дослівно з AC і, якщо є, одна корисна дія — замість
// порожньої таблиці (AC-DSYS-04, AC-EDITOR-17, AC-EDITOR-18).
function EmptyState({
  message,
  action,
  className,
  ...props
}: React.ComponentProps<"div"> & { message: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border border-dashed border-border bg-card p-6 sm:items-center sm:py-10 sm:text-center",
        className,
      )}
      {...props}
    >
      <p className="text-sm text-muted-foreground">{message}</p>
      {action}
    </div>
  )
}

export { EmptyState }
