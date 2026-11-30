import Link from "next/link"
import { cn } from "cn"

// Перемикач вигляду списку посиланнями (стан — у URL, працює без JS і зберігається в закладці): «All 3 ·
// In progress 2 · Completed 1». Поточний — `aria-current="page"`, тло card на muted-доріжці.
function FilterTabs({
  label,
  items,
  className,
}: {
  label: string
  items: readonly { href: string; label: string; count: number; current: boolean }[]
  className?: string
}) {
  return (
    <nav aria-label={label} className={cn("min-w-0", className)}>
      <ul className="inline-flex max-w-full flex-wrap gap-1 rounded-lg bg-muted p-1 text-sm">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={item.current ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-1 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                item.current
                  ? "bg-card font-medium text-foreground shadow-sm ring-1 ring-border"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
              <span className="rounded-full bg-background px-1.5 text-xs text-muted-foreground tabular-nums ring-1 ring-border">
                {item.count}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export { FilterTabs }
