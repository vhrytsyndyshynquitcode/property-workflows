import { cn } from "cn";
import Link from "next/link";
import { launchRun } from "@/app/runs/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { CASE_NAME_MAX } from "@/lib/runs/domain";
import { launchOption } from "@/lib/templates/domain";

// Частини сторінки запуску шаблону (src/app/runs/new/page.tsx): крок 1 — вибір шаблону, крок 2 — назва й виконавці.

/** Крок 1 (AC-EDITOR-10): незбережений шаблон — недоступний з приміткою «Save the template to launch it». */
export function TemplatePicker({
  templates,
  selectedId,
}: {
  templates: readonly { id: string; name: string; current_version_id: string | null }[];
  selectedId: string | undefined;
}) {
  return (
    <section aria-labelledby="step-template" className="flex flex-col gap-3">
      <h2 id="step-template" className="text-base font-semibold">
        1. Template
      </h2>
      <nav aria-label="Templates" className="flex flex-wrap gap-2">
        {templates.map((t) => (
          <TemplateChip key={t.id} template={t} selected={t.id === selectedId} />
        ))}
      </nav>
    </section>
  );
}

function TemplateChip({
  template,
  selected,
}: {
  template: { id: string; name: string; current_version_id: string | null };
  selected: boolean;
}) {
  const option = launchOption({ hasVersion: Boolean(template.current_version_id) });
  if (!option.available) {
    return (
      <span
        aria-disabled="true"
        data-testid="unavailable-template"
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "pointer-events-none h-auto min-h-7 flex-wrap gap-x-2 py-1 whitespace-normal opacity-60",
        )}
      >
        {template.name}
        <span className="font-normal text-muted-foreground">{option.note}</span>
      </span>
    );
  }
  return (
    <Link
      href={`/runs/new?template=${template.id}`}
      aria-current={selected ? "page" : undefined}
      // Усі шаблони — outline; вибраний — ще й тло secondary, рамка й текст primary. Самого secondary замало: у
      // темній темі outline з рамкою виглядав помітнішим за вибраний.
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        selected &&
          "border-primary bg-secondary text-primary hover:bg-secondary hover:text-primary dark:border-primary dark:bg-secondary dark:hover:bg-secondary",
      )}
    >
      {template.name}
    </Link>
  );
}

type Section = { section: string; tasks: { id: string; name: string; is_required: boolean }[] };

/**
 * Крок 2 (AC-RUN-01, AC-RUN-03..11): назва випадку й виконавець кожної задачі; за замовчуванням — менеджер запуску,
 * інших показуємо лише за email (AC-RUN-10). Помилку назви пов'язано з полем через aria-describedby.
 */
export function LaunchForm({
  templateId,
  sections,
  others,
  message,
  caseNameError,
}: {
  templateId: string;
  sections: readonly Section[];
  others: readonly { value: string; label: string }[];
  message: string | undefined;
  caseNameError: boolean;
}) {
  return (
    <section aria-labelledby="step-case" className="flex flex-col gap-3">
      <h2 id="step-case" className="text-base font-semibold">
        2. Case and assignees
      </h2>
      <Card>
        <CardContent>
          <form action={launchRun} className="flex flex-col gap-6">
            <input type="hidden" name="templateId" value={templateId} />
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
                <AssigneeGroup key={group.section} group={group} others={others} />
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
  );
}

function AssigneeGroup({ group, others }: { group: Section; others: readonly { value: string; label: string }[] }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-sm font-medium text-muted-foreground">{group.section}</h3>
      <ul className="flex flex-col divide-y divide-border">
        {group.tasks.map((task) => (
          <li key={task.id} className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <Label htmlFor={`assignee-${task.id}`} className="font-normal">
              {task.name}
              <span className="text-muted-foreground"> ({task.is_required ? "required" : "optional"})</span>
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
  );
}
