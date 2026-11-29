import { describe, expect, it } from "vitest";
import { launchedAgo, openRequiredTasks, runSummaryText } from "@/lib/runs/domain";

// Подання сторінки запуску (вік, «що лишилось», «Copy summary»): зручність інтерфейсу, не AC PM — тести без AC ID.
describe("run page view", () => {
  const now = new Date("2026-11-30T10:00:00Z");

  it("says how long ago the run was launched", () => {
    expect(launchedAgo("2026-11-30T08:00:00Z", now)).toBe("today");
    expect(launchedAgo("2026-11-29T23:00:00Z", now)).toBe("1 day ago");
    expect(launchedAgo("2026-11-18T09:00:00Z", now)).toBe("12 days ago");
    expect(launchedAgo("2026-12-01T09:00:00Z", now)).toBe("today");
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
