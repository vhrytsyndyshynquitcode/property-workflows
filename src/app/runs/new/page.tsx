import { redirect } from "next/navigation";
import { navFor } from "@/components/app/app-nav";
import { NotEnoughRights, RUNS_BACK } from "@/components/app/not-enough-rights";
import { LaunchForm, TemplatePicker } from "@/components/app/launch-form";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { AppShell, PageHeader } from "@/components/ui/page";
import { assigneeOptions, groupBySection, messageFor } from "@/lib/runs/domain";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/templates/domain";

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
      <TemplatePicker templates={templates ?? []} selectedId={selected?.id} />
      {selected ? (
        <LaunchForm
          templateId={selected.id}
          sections={sections}
          others={others}
          message={message}
          caseNameError={caseNameError}
        />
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
