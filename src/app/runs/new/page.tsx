import { cn } from "cn";
import Link from "next/link";
import { redirect } from "next/navigation";
import { navFor } from "@/components/app/app-nav";
import { NotEnoughRights, RUNS_BACK } from "@/components/app/not-enough-rights";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { AppShell, PageHeader } from "@/components/ui/page";
import { assigneeOptions, CASE_NAME_MAX, groupBySection, messageFor } from "@/lib/runs/domain";
import { createClient } from "@/lib/supabase/server";
import { launchOption, type Role } from "@/lib/templates/domain";
import { launchRun } from "../actions";

// Запуск шаблону: шаблон → назва випадку → виконавець кожної задачі (AC-RUN-01, AC-RUN-03..11).
// Виконавець за замовчуванням — менеджер запуску (той, хто запускає); інших показуємо лише за email (AC-RUN-10).
// Два кроки з номерами (1. Template, 2. Case and assignees), виконавці згруповані за розділами шаблону.
export default async function NewRunPage({ searchParams }: PageProps<"/runs/new">) {
  const { template, error } = await searchParams;
  const templateId = typeof template === "string" ? template : undefined;
  const message = messageFor(error);

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", claims.sub).maybeSingle();
  const role = (profile?.role ?? null) as Role | null;

  // AC-VENDOR-09: вендор не запускає шаблони — «Not enough rights» без форми й шаблонів (рішення до відповіді PM,
  // solomchaak/property-workflows-spec#47); запит напряму відхиляє функція бази launch_run.
  if (role === "vendor") {
    return (
      <AppShell nav={navFor(role)} actions={<SignOutButton />}>
        <PageHeader title="Launch a template" />
        <NotEnoughRights back={RUNS_BACK} />
      </AppShell>
    );
  }

  // Запускаємо лише збережену поточну версію (AC-EDITOR-06). Незбережений шаблон адміністратор бачить недоступним з
  // приміткою «Save the template to launch it», менеджерові RLS його не віддає (AC-EDITOR-10); запуск напряму
  // відхиляє функція бази launch_run (AC-EDITOR-11).
  const { data: templates } = await supabase.from("templates").select("id, name, current_version_id").order("name");
  const selected = templates?.find((t) => t.id === templateId && t.current_version_id);

  const { data: tasks } = selected?.current_version_id
    ? await supabase
        .from("version_tasks")
        .select("id, name, is_required, position, template_sections:version_sections(name, position)")
        .eq("version_id", selected.current_version_id)
    : { data: null };
  const sortedTasks = [...(tasks ?? [])].sort(
    (a, b) =>
      (a.template_sections?.position ?? 0) - (b.template_sections?.position ?? 0) || a.position - b.position,
  );
  const sections = groupBySection(sortedTasks.map((t) => ({ ...t, sectionName: t.template_sections?.name ?? "" })));

  const { data: users } = selected ? await supabase.rpc("list_assignable_users") : { data: null };
  const others = assigneeOptions(users ?? [], claims.sub);
  // Помилка назви випадку пов'язана з полем (DESIGN.md, розділ 7); інші помилки — лише над кнопкою.
  const caseNameError = error === "case_name_empty" || error === "case_name_too_long";

  return (
    <AppShell nav={navFor(role)} actions={<SignOutButton />}>
      <PageHeader title="Launch a template" description="Pick a template, name the case and assign tasks." />
      <section aria-labelledby="step-template" className="flex flex-col gap-3">
        <h2 id="step-template" className="text-base font-semibold">
          1. Template
        </h2>
        <nav aria-label="Templates" className="flex flex-wrap gap-2">
          {(templates ?? []).map((t) => {
            const option = launchOption({ hasVersion: Boolean(t.current_version_id) });
            if (!option.available) {
              return (
                <span
                  key={t.id}
                  aria-disabled="true"
                  data-testid="unavailable-template"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "pointer-events-none h-auto min-h-7 flex-wrap gap-x-2 py-1 whitespace-normal opacity-60",
                  )}
                >
                  {t.name}
                  <span className="font-normal text-muted-foreground">{option.note}</span>
                </span>
              );
            }
            return (
              <Link
                key={t.id}
                href={`/runs/new?template=${t.id}`}
                aria-current={t.id === selected?.id ? "page" : undefined}
                // Усі шаблони — outline; вибраний — ще й тло secondary, рамка й текст primary. Самого secondary замало: у
                // темній темі outline з рамкою виглядав помітнішим за вибраний.
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  t.id === selected?.id &&
                    "border-primary bg-secondary text-primary hover:bg-secondary hover:text-primary dark:border-primary dark:bg-secondary dark:hover:bg-secondary",
                )}
              >
                {t.name}
              </Link>
            );
          })}
        </nav>
      </section>
      {selected ? (
        <section aria-labelledby="step-case" className="flex flex-col gap-3">
          <h2 id="step-case" className="text-base font-semibold">
            2. Case and assignees
          </h2>
          <Card>
            <CardContent>
              <form action={launchRun} className="flex flex-col gap-6">
                <input type="hidden" name="templateId" value={selected.id} />
                <div className="flex flex-col gap-2">
                  <Label htmlFor="caseName">Case name</Label>
                  <Input
                    id="caseName"
                    name="caseName"
                    placeholder="Apartment 12, move-in"
                    maxLength={CASE_NAME_MAX + 50}
                    aria-invalid={caseNameError || undefined}
                    aria-describedby={caseNameError ? "caseName-hint launch-error" : "caseName-hint"}
                  />
                  <p id="caseName-hint" className="text-sm text-muted-foreground">
                    Up to {CASE_NAME_MAX} characters, for example the address and the occasion.
                  </p>
                </div>
                <fieldset className="flex flex-col gap-4">
                  <legend className="mb-1 text-sm font-medium">Assignees</legend>
                  <p className="text-sm text-muted-foreground">Tasks you do not assign stay with you as the run manager.</p>
                  {sections.map((group) => (
                    <div key={group.section} className="flex flex-col gap-1">
                      <h3 className="text-sm font-medium text-muted-foreground">{group.section}</h3>
                      <ul className="flex flex-col divide-y divide-border">
                        {group.tasks.map((task) => (
                          <li
                            key={task.id}
                            className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                          >
                            <Label htmlFor={`assignee-${task.id}`} className="font-normal">
                              {task.name}
                              <span className="text-muted-foreground">
                                {" "}
                                ({task.is_required ? "required" : "optional"})
                              </span>
                            </Label>
                            <NativeSelect
                              id={`assignee-${task.id}`}
                              name={`assignee:${task.id}`}
                              defaultValue=""
                              className="w-full sm:w-64 sm:shrink-0"
                            >
                              <option value="">Me (run manager)</option>
                              {others.map((u) => (
                                <option key={u.value} value={u.value}>
                                  {u.label}
                                </option>
                              ))}
                            </NativeSelect>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </fieldset>
                {message ? (
                  <Alert variant="destructive" id="launch-error">
                    <AlertDescription>{message}</AlertDescription>
                  </Alert>
                ) : null}
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" size="lg">
                    Launch
                  </Button>
                  <Link href="/runs" className={buttonVariants({ variant: "ghost", size: "lg" })}>
                    Cancel
                  </Link>
                </div>
              </form>
            </CardContent>
          </Card>
        </section>
      ) : (
        <>
          {/* Шаблон зник або ще не збережений («Pick a template», template_not_found): помилка видна й без форми. */}
          {message ? (
            <Alert variant="destructive">
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          ) : null}
          <EmptyState message="Pick a template." />
        </>
      )}
    </AppShell>
  );
}
