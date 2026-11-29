import { navFor } from "@/components/app/app-nav";
import { NotEnoughRights, RUNS_BACK } from "@/components/app/not-enough-rights";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/ui/empty-state";
import { AppShell, PageHeader } from "@/components/ui/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { adminPageAccess, TEMPLATE_MESSAGES, versionListRows } from "@/lib/templates/domain";
import { currentUser } from "@/lib/templates/server";

// Список версій (AC-EDITOR-05): номер, «DD.MM.YYYY HH:MM» за Києвом, email адміністратора, новіші першими.
// Менеджер за прямим посиланням — «Not enough rights» і жодної версії (AC-EDITOR-07): запит версій не виконуємо.
export default async function VersionsPage({ params }: PageProps<"/templates/[id]/versions">) {
  const { id } = await params;
  const { supabase, role } = await currentUser();
  const access = adminPageAccess(role);

  if (access.kind !== "allowed") {
    return (
      <AppShell nav={navFor(role)} actions={<SignOutButton />}>
        <PageHeader title="Versions" />
        <NotEnoughRights back={role === "vendor" ? RUNS_BACK : undefined} />
      </AppShell>
    );
  }

  const [{ data: template }, { data: versions }] = await Promise.all([
    supabase.from("templates").select("name").eq("id", id).maybeSingle(),
    supabase
      .from("template_versions")
      .select("number, created_at, author:profiles!template_versions_created_by_fkey(email)")
      .eq("template_id", id),
  ]);
  const rows = versionListRows(
    (versions ?? []).map((v) => ({ number: v.number, createdAt: v.created_at, authorEmail: v.author?.email ?? null })),
  );

  return (
    <AppShell nav={navFor(role)} actions={<SignOutButton />}>
      {template ? (
        <Breadcrumbs
          items={[{ label: "Templates", href: "/templates" }, { label: template.name, href: `/templates/${id}` }, { label: "Versions" }]}
        />
      ) : null}
      <PageHeader title="Versions" description={template?.name} />
      {rows.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-card ring-1 ring-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs tracking-wide text-muted-foreground uppercase first:pl-4">Version</TableHead>
              <TableHead className="text-xs tracking-wide text-muted-foreground uppercase first:pl-4">Saved</TableHead>
              <TableHead className="text-xs tracking-wide text-muted-foreground uppercase first:pl-4">By</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.number} data-testid="version-row">
                <TableCell className="pl-4 tabular-nums">{r.number}</TableCell>
                <TableCell className="tabular-nums">{r.savedAt}</TableCell>
                <TableCell>{r.author}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      ) : (
        // AC-EDITOR-18: шаблон ще не збережено як версію.
        <EmptyState message={TEMPLATE_MESSAGES.noVersions} />
      )}
    </AppShell>
  );
}
