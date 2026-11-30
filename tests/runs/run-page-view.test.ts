import { describe, expect, it } from "vitest";
import { launchedAgo, openRequiredTasks, runSummaryText } from "@/lib/runs/domain";

// Подання сторінки запуску (вік, «що лишилось», «Copy summary»): зручність інтерфейсу, не AC PM — тести без AC ID.
describe("run page view", () => {
  const now = new Date("2026-11-30T10:00:00Z");

  it("says how long ago the run was launched", () => {
    expect(launchedAgo("2026-11-30T08:00:00Z", now)).toBe("today");
    expect(launchedAgo("2026-11-29T20:00:00Z", now)).toBe("1 day ago");
    expect(launchedAgo("2026-11-18T09:00:00Z", now)).toBe("12 days ago");
    expect(launchedAgo("2026-12-01T09:00:00Z", now)).toBe("today");
  });

  it("counts calendar days in Kyiv, like the launch date next to it", () => {
    // 22:30 UTC 29.11 — уже 00:30 30.11 у Києві: той самий день, що й 00:30 UTC 30.11.
    expect(launchedAgo("2026-11-29T22:30:00Z", new Date("2026-11-30T00:30:00Z"))).toBe("today");
    expect(launchedAgo("2026-11-29T21:30:00Z", new Date("2026-11-29T22:30:00Z"))).toBe("1 day ago");
  });

  it("lists only required tasks still to do as what is left", () => {
    const tasks = [
      { id: "1", is_required: true, status: "done" as const },
      { id: "2", is_required: true, status: "to_do" as const },
      { id: "3", is_required: false, status: "to_do" as const },
    ];
    expect(openRequiredTasks(tasks).map((t) => t.id)).toEqual(["2"]);
  });

  it("builds a plain-text summary with status, progress and tasks by section", () => {
    const text = runSummaryText({
      caseName: "Apartment 12, move-in",
      status: "in_progress",
      templateLine: "Tenant move-in · Template version 2",
      sections: [
        {
          section: "Before move-in",
          tasks: [
            { name: "Sign the lease", status: "done", isRequired: true, assignee: "manager@example.test" },
            { name: "Order cleaning", status: "to_do", isRequired: false, assignee: "vendor@example.test" },
          ],
        },
      ],
    });
    expect(text).toBe(
      [
        "Apartment 12, move-in — in progress, 1 of 2 done",
        "Tenant move-in · Template version 2",
        "",
        "Before move-in (1/2)",
        "[x] Sign the lease — required, manager@example.test",
        "[ ] Order cleaning — optional, vendor@example.test",
      ].join("\n"),
    );
  });
});

describe("runs list view", async () => {
  const { runsFilterFor, runsSummary, runsTableItems } = await import("@/components/app/runs-table");
  const runs = [
    { id: "a", case_name: "Apartment 12", template_name: "Tenant move-in", status: "completed", created_at: "2026-10-20T09:00:00Z", run_tasks: [{ status: "done", assignee_id: "m" }] },
    { id: "b", case_name: "Apartment 14", template_name: "Tenant move-in", status: "in_progress", created_at: "2026-10-21T09:00:00Z", run_tasks: [{ status: "done", assignee_id: "v" }, { status: "to_do", assignee_id: "m" }] },
  ];

  it("keeps only known status filters", () => {
    expect(runsFilterFor("completed")).toBe("completed");
    expect(runsFilterFor("in_progress")).toBe("in_progress");
    expect(runsFilterFor("anything")).toBe("all");
    expect(runsFilterFor(undefined)).toBe("all");
  });

  it("builds rows newest first with progress counts and a summary", () => {
    const items = runsTableItems(runs, "m", false);
    expect(items.map((i) => [i.id, i.progress, i.done, i.total])).toEqual([
      ["b", "1 of 2 done", 1, 2],
      ["a", "1 of 1 done", 1, 1],
    ]);
    expect(runsSummary(items)).toBe("1 in progress · 1 completed");
    expect(runsSummary([])).toBeUndefined();
  });

  it("counts only the vendor's own tasks and hides the launch date", () => {
    const items = runsTableItems([{ ...runs[1], created_at: "" }], "v", true);
    expect(items[0]).toMatchObject({ progress: "Your tasks: 1 of 1 done", done: 1, total: 1, launchedAt: "—" });
  });
});
