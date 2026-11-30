import { cn } from "cn"

// Знак продукту: будинок, усередині якого — галочка виконаної задачі (процес агенції доведено до кінця).
// Плитка primary — фірмовий фіолетовий, той самий, що в хутрі Mochi-Puff. Декоративний: назву поруч дає текст.
function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9v11h14V9" />
        <path d="m9 14.5 2 2 4-4" />
      </svg>
    </span>
  )
}

// Аватар-ініціал (виконавець, той, хто увійшов): лише літера на тлі primary/12, без фото й кольорів «на людину».
function Avatar({ label, className }: { label: string; className?: string }) {
  const initial = label.trim().charAt(0).toUpperCase() || "?"
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-primary",
        className,
      )}
    >
      {initial}
    </span>
  )
}

export { Avatar, BrandMark }
