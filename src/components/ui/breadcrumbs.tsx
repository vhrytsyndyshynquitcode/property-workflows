import Link from "next/link"
import { cn } from "cn"

// «Хлібні крихти» над заголовком вкладеної сторінки: шлях назад до розділу одним кліком (як у Linear, Asana,
// Notion). Останній пункт — поточна сторінка: не посилання, `aria-current="page"`. На телефоні довгі назви
// обрізаються, а не розсувають сторінку.
function Breadcrumbs({
  items,
  className,
}: {
  items: readonly { label: string; href?: string }[]
  className?: string
}) {
  return (
    <nav aria-label="Breadcrumb" className={cn("-mb-3 min-w-0", className)}>
      <ol className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
        {items.map((item, i) => {
          const last = i === items.length - 1
          return (
            <li key={`${i}-${item.label}`} className="flex min-w-0 items-center gap-1.5">
              {item.href && !last ? (
                <Link
                  href={item.href}
                  className="max-w-[16rem] truncate rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className="max-w-[16rem] truncate text-foreground">
                  {item.label}
                </span>
              )}
              {last ? null : (
                <span aria-hidden="true" className="text-muted-foreground">
                  /
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export { Breadcrumbs }
