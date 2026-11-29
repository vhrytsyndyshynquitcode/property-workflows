import { Circle, CircleCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MochiPuff } from "@/components/ui/mochi-puff";
import { AppShell } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress-bar";
import { PropertySkyline } from "@/components/ui/property-skyline";
import { StatusBadge } from "@/components/ui/status-badge";
import { safeNextPath } from "@/lib/auth/safe-next";
import { login } from "./actions";

const ERRORS: Record<string, string> = {
  missing: "Enter your email and password.",
  invalid: "Email or password is incorrect.",
};

// Що робить застосунок — три кроки мовою агенції, без маркетингу («Вигляд і тон» PM: спокійно й по-діловому).
const STEPS = [
  { title: "Pick a template", text: "Tenant move-in, repair, move-out — the same steps every time." },
  { title: "Assign the tasks", text: "To managers, administrators and vendors, by email." },
  { title: "Track each case", text: "See what is done and what is left for every apartment." },
];

// Зразок запуску на картці ліворуч (вигаданий, лише для ілюстрації).
const EXAMPLE = [
  { name: "Sign the lease", done: true },
  { name: "Read the meters", done: true },
  { name: "Order cleaning", done: false },
  { name: "Hand over the keys", done: false },
];

// Сторінка входу в тому самому макеті, що й решта застосунку (AC-DSYS-03, AC-EDITOR-09). Композиція з трьох частин:
// ліворуч — що це за продукт і зразок картки запуску, по центру — талісман Mochi-Puff (ADR 0004: стежить за
// курсором, заплющує очі на полі пароля), праворуч — форма. Під ними — три кроки й лінійна ілюстрація будинків.
// На телефоні: талісман, форма, далі решта.
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;
  const nextPath = safeNextPath(next);

  return (
    <AppShell className="max-w-6xl items-center justify-center">
      <div className="relative grid w-full gap-8 overflow-hidden rounded-3xl bg-linear-to-br from-status-draft/70 via-background to-primary/10 px-6 pt-6 ring-1 ring-border sm:px-10 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_minmax(0,22rem)] lg:items-center lg:gap-6">
        {/* Талісман — у центрі композиції (на телефоні — першим, над формою), між розповіддю й формою входу. */}
        <div className="order-first mx-auto flex w-44 flex-col items-center sm:w-56 lg:order-none lg:col-start-2 lg:row-start-1 lg:w-full">
          <MochiPuff hero />
        </div>

        <div className="order-1 flex flex-col gap-5 text-center lg:order-none lg:col-start-1 lg:row-start-1 lg:text-left">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium tracking-wide text-primary uppercase">Move-ins · Repairs · Move-outs</p>
            <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Every case, step by step.
            </p>
            <p className="text-sm text-muted-foreground">
              Launch a template for an apartment, assign the tasks and see what is left at a glance.
            </p>
          </div>
          {/* Зразок картки запуску: ті самі StatusBadge і ProgressBar, що й на робочих сторінках. */}
          <div
            aria-hidden="true"
            className="mx-auto hidden w-full max-w-sm flex-col gap-3 rounded-xl bg-card p-4 text-left text-sm shadow-sm ring-1 ring-border sm:flex lg:mx-0"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="flex flex-col">
                <span className="font-medium">Apartment 12, move-in</span>
                <span className="text-muted-foreground">Tenant move-in</span>
              </span>
              <StatusBadge tone="progress">in progress</StatusBadge>
            </div>
            <ul className="flex flex-col gap-1.5">
              {EXAMPLE.map((t) => (
                <li key={t.name} className="flex items-center gap-2">
                  {t.done ? (
                    <CircleCheck className="size-4 shrink-0 text-status-done-foreground" />
                  ) : (
                    <Circle className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className={t.done ? "text-muted-foreground" : ""}>{t.name}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-3">
              <ProgressBar done={2} total={4} tone="progress" label="Example run" />
              <span className="shrink-0 text-muted-foreground tabular-nums">2 of 4 done</span>
            </div>
          </div>
        </div>

        <Card className="w-full shadow-md lg:col-start-3 lg:row-start-1">
          <CardHeader>
            <CardTitle>
              <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
            </CardTitle>
            <CardDescription>Use the work email your agency gave you.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={login} className="flex flex-col gap-5">
              {nextPath === "/" ? null : <input type="hidden" name="next" value={nextPath} />}
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@agency.example.test"
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" name="password" type="password" autoComplete="current-password" required />
              </div>
              {message ? (
                <Alert variant="destructive">
                  <AlertDescription>{message}</AlertDescription>
                </Alert>
              ) : null}
              <Button type="submit" size="lg">
                Sign in
              </Button>
            </form>
          </CardContent>
        </Card>

        <ol className="order-2 grid gap-4 text-sm sm:grid-cols-3 lg:order-none lg:col-span-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/12 font-semibold text-primary tabular-nums"
              >
                {i + 1}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="font-medium text-foreground">{step.title}</span>
                <span className="text-muted-foreground">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <PropertySkyline className="order-3 lg:order-none lg:col-span-3" />
      </div>
    </AppShell>
  );
}
