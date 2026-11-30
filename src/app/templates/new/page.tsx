import { navFor } from "@/components/app/app-nav";
import { NotEnoughRights, RUNS_BACK } from "@/components/app/not-enough-rights";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppShell, PageHeader } from "@/components/ui/page";
import { adminPageAccess, templateMessageFor } from "@/lib/templates/domain";
import { currentUser } from "@/lib/templates/server";
import { createTemplate } from "../actions";

// Новий шаблон — лише admin; новий шаблон одразу має «Unpublished changes» і не видимий менеджерам (AC-EDITOR-04).
// Порожня назва — «Enter a template name» (AC-EDITOR-19), наявна — «A template with this name already exists»
// (AC-EDITOR-23); тому поле без атрибута required: повідомлення показує сервер, а не браузер.
export default async function NewTemplatePage({ searchParams }: PageProps<"/templates/new">) {
  const { error } = await searchParams;
  const message = templateMessageFor(error);
  const { role } = await currentUser();
  const access = adminPageAccess(role);

  return (
    <AppShell nav={navFor(role)} actions={<SignOutButton />}>
      {access.kind === "allowed" ? (
        <Breadcrumbs items={[{ label: "Templates", href: "/templates" }, { label: "New template" }]} />
      ) : null}
      <PageHeader title="New template" />
      {access.kind !== "allowed" ? (
        <NotEnoughRights back={role === "vendor" ? RUNS_BACK : undefined} />
      ) : (
        <Card>
          <CardContent>
            <form action={createTemplate} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="name">Template name</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder="Repair"
                  aria-invalid={message ? true : undefined}
                  aria-describedby={message ? "name-hint name-error" : "name-hint"}
                />
                <p id="name-hint" className="text-sm text-muted-foreground">
                  You add sections and tasks on the next page.
                </p>
              </div>
              {message ? (
                <Alert variant="destructive" id="name-error">
                  <AlertDescription>{message}</AlertDescription>
                </Alert>
              ) : null}
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit">Create</Button>
                <Link href="/templates" className={buttonVariants({ variant: "ghost" })}>
                  Cancel
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </AppShell>
  );
}
