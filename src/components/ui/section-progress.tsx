import { cn } from "cn"

// Прогрес запуску за розділами одною смугою: кожен розділ — сегмент завширшки з кількість його задач, заповнений
// часткою виконаних. Видно, де саме застряг процес («Move-in day» порожній), а не лише загальне «N of K».
// Смуга декоративна (aria-hidden) — те саме словами дає легенда під нею: «Before move-in 2/3». Без анімацій.
function SectionProgress({
  sections,
  className,
}: {
  sections: readonly { name: string; done: number; total: number }[]
  className?: string
}) {
  return (
    <div data-slot="section-progress" className={cn("flex flex-col gap-2", className)}>
      <div aria-hidden="true" className="flex h-2 w-full gap-1">
        {sections.map((s, i) => (
          <div
            key={`${i}-${s.name}`}
            className="h-full overflow-hidden rounded-full bg-muted ring-1 ring-border ring-inset"
            style={{ flexGrow: Math.max(s.total, 1), flexBasis: 0 }}
          >
            <div
              className={cn(
                "h-full rounded-full",
                s.total > 0 && s.done === s.total ? "bg-status-done-foreground" : "bg-status-progress-foreground",
              )}
              style={{ width: `${s.total > 0 ? Math.round((s.done / s.total) * 100) : 0}%` }}
            />
          </div>
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {sections.map((s, i) => (
          <li key={`${i}-${s.name}`} className="tabular-nums">
            <span className="text-foreground">{s.name}</span> {s.done}/{s.total}
          </li>
        ))}
      </ul>
    </div>
  )
}

export { SectionProgress }
