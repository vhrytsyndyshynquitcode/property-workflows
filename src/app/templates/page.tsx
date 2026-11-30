import Link from "next/link";
import { navFor } from "@/components/app/app-nav";
import { NotEnoughRights, RUNS_BACK } from "@/components/app/not-enough-rights";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { AppShell, PageHeader } from "@/components/ui/page";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { showUnpublishedNotice, TEMPLATE_MESSAGES, templateMessageFor, templatesEmptyState, templatesPageAccess } from "@/lib/templates/domain";
import { currentUser } from "@/lib/templates/server";

// Список шаблонів (AC-EDITOR-01, AC-EDITOR-02): admin бачить усі, з позначкою «Unpublished changes»; manager — лише
// збережені як версія (RLS templates_select_admin_or_published) і без позначки.
export default async function TemplatesPage({ searchParams }: PageProps<"/templates">) {
  const { error } = await searchParams;
  const message = templateMessageFor(error);
  const { supabase, role } = await currentUser();
  // AC-VENDOR-08: вендор — «Not enough rights» і жодного шаблону (RLS бази шаблонів вендору теж не віддає).
  if (templatesPageAccess(role).kind === "denied") {
    return (
      <AppShell nav={navFor(role)} actions={<SignOutButton />}>
        <PageHeader title="Templates" />
        <NotEnoughRights back={RUNS_BACK} />
      </AppShell>
    );
  }
  const isAdmin = role === "admin";
  const empty = templatesEmptyState(isAdmin ? "admin" : "manager");

  const { data: templates } = await supabase
    .from("templates")
    .select("id, name, has_unpublished_changes, current_version:template_versions!templates_current_version_id_fkey(number)")
    .order("name");

  return (
    <AppShell nav={navFor(role)} actions={<SignOutButton />}>
      <PageHeader
        title="Templates"
        actions={
          isAdmin ? (
            <Link href="/templates/new" className={buttonVariants()}>
              New template
            </Link>
          ) : null
        }
      />
      {message ? (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}
      {templates && templates.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-card ring-1 ring-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs tracking-wide text-muted-foreground uppercase first:pl-4">Template</TableHead>
              <TableHead className="text-xs tracking-wide text-muted-foreground uppercase first:pl-4">Current version</TableHead>
              {isAdmin ? <TableHead className="text-xs tracking-wide text-muted-foreground uppercase first:pl-4">Changes</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {templates.map((t) => (
              <TableRow key={t.id} data-testid="template-row">
                <TableCell className="py-3 pl-4">
                  <Link
                    href={`/templates/${t.id}`}
                    className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {t.name}
                  </Link>
                </TableCell>
                <TableCell className="pl-4 tabular-nums">{t.current_version ? t.current_version.number : "—"}</TableCell>
                {isAdmin ? (
                  <TableCell>
                    {showUnpublishedNotice("admin", t.has_unpublished_changes) ? (
                      <StatusBadge tone="draft">{TEMPLATE_MESSAGES.unpublished}</StatusBadge>
                    ) : null}
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      ) : (
        // AC-EDITOR-17: порожній список — повідомлення замість порожньої таблиці; адміністратору — і дія.
        <EmptyState
          message={empty.message}
          action={
            empty.actionHref ? (
              <Link href={empty.actionHref} className={buttonVariants()}>
                {empty.actionLabel}
              </Link>
            ) : null
          }
        />
      )}
    </AppShell>
  );
}
