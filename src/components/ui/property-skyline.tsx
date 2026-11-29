import { cn } from "cn"

// Тематична лінійна ілюстрація для неробочих екранів (вхід): ряд житлових будинків, де працюють процеси агенції.
// Статична (без анімацій), декоративна (aria-hidden), лише токени через currentColor: колір задає клас батька,
// типово — приглушений primary. На робочих екранах не вживаємо (ADR 0006).
function PropertySkyline({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 480 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      preserveAspectRatio="xMidYMax meet"
      className={cn("h-20 w-full text-primary/35 sm:h-24", className)}
    >
      {/* земля */}
      <path d="M4 116h472" />
      {/* малоповерховий будинок з дахом */}
      <path d="M20 116V70l34-26 34 26v46" />
      <path d="M46 116V92h16v24" />
      <path d="M28 78h12v10H28zM68 78h12v10H68z" />
      {/* багатоквартирний будинок */}
      <path d="M106 116V30h64v86" />
      <path d="M118 42h12v10h-12zM146 42h12v10h-12zM118 62h12v10h-12zM146 62h12v10h-12zM118 82h12v10h-12zM146 82h12v10h-12z" />
      <path d="M132 116v-14h12v14" />
      {/* таунхауси */}
      <path d="M188 116V62l22-18 22 18v54M232 116V62l22-18 22 18v54" />
      <path d="M202 74h16v12h-16zM246 74h16v12h-16z" />
      <path d="M204 116v-16h12v16M248 116v-16h12v16" />
      {/* вежа */}
      <path d="M296 116V14h52v102" />
      <path d="M306 24h32M306 36h32M306 48h32M306 60h32M306 72h32M306 84h32M306 96h32" />
      {/* будинок з ключем-табличкою «здається» */}
      <path d="M366 116V64l40-30 40 30v52" />
      <path d="M392 116V90h28v26" />
      <path d="M454 116V84M454 84h18v14h-18" />
      {/* дерево */}
      <path d="M90 116v-12" />
      <path d="M90 104c-8 0-12-6-12-12s6-12 12-12 12 6 12 12-4 12-12 12z" />
    </svg>
  )
}

export { PropertySkyline }
