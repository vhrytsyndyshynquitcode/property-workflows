import Link from "next/link"
import { cn } from "cn"
import { BrandMark } from "./brand-mark"
import { NavLinks } from "./nav-links"
import { ThemeSelect } from "./theme-select"

const BRAND_CLASS =
  "flex items-center gap-2.5 rounded-md text-sm font-semibold tracking-tight text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"

// Перше, на що потрапляє Tab: «Skip to content» минає навігацію (WCAG 2.4.1); видиме лише у фокусі.
function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only rounded-lg bg-card px-3 py-2 text-sm font-medium text-foreground ring-3 ring-ring/50 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
    >
      Skip to content
    </a>
  )
}

// Спільний макет сторінок (AC-DSYS-02, AC-DSYS-03): та сама навігація, ширина й місце для повідомлень на кожній
// сторінці. Робочі сторінки (є nav) — бічна панель зліва від md, на телефоні — верхня смуга (ADR 0005, 0006).
// Вхід і 404 (без nav) — проста шапка з назвою.
function AppShell({
  nav,
  actions,
  className,
  children,
}: {
  nav?: { href: string; label: string }[]
  actions?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const content = (
    <main
      id="main"
      tabIndex={-1}
      className={cn("mx-auto flex w-full min-w-0 max-w-4xl flex-1 flex-col gap-6 px-4 py-8 outline-none sm:px-6", className)}
    >
      {children}
    </main>
  )

  if (!nav || nav.length === 0) {
    return (
      <div className="flex min-h-full flex-1 flex-col">
        <SkipLink />
        <header className="sticky top-0 z-10 border-b border-border bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70">
          <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link href="/" className={BRAND_CLASS}>
              <BrandMark />
              Property workflows
            </Link>
            <div className="flex items-center gap-3">
              <ThemeSelect />
              {actions}
            </div>
          </div>
        </header>
        {content}
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <SkipLink />
      <aside className="sticky top-0 z-10 print:hidden border-b border-border bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70 md:h-svh md:w-60 md:shrink-0 md:overflow-x-hidden md:border-r md:border-b-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:h-full md:flex-col md:flex-nowrap md:items-stretch md:justify-start md:gap-6 md:px-3 md:py-5">
          <Link href="/" className={cn(BRAND_CLASS, "md:px-2 md:text-base")}>
            <BrandMark />
            Property workflows
          </Link>
          <nav aria-label="Main" className="order-last w-full md:order-none md:flex md:flex-1 md:flex-col md:gap-2">
            <p className="hidden px-3 text-xs font-medium tracking-wide text-muted-foreground uppercase md:block">Workspace</p>
            <NavLinks items={nav} orientation="horizontal" className="md:hidden" />
            <NavLinks items={nav} orientation="vertical" className="hidden md:flex" />
          </nav>
          <div className="flex flex-wrap items-center gap-3 md:flex-col md:items-stretch md:px-3">
            <ThemeSelect />
            {actions}
          </div>
        </div>
      </aside>
      {content}
    </div>
  )
}

function PageHeader({
  title,
  description,
  actions,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight break-words text-foreground sm:text-3xl">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions}
    </div>
  )
}

export { AppShell, PageHeader }
