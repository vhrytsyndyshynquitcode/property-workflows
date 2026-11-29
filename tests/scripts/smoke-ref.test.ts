import { describe, expect, it } from "vitest";
import { supabaseRefMismatch } from "../../scripts/lib/smoke-ref.mjs";

// Дія з postmortem docs/incidents/2026-11-29-staging-wrong-supabase-url.md: smoke звіряє supabaseRef. Не AC.
const STAGING = "sqmwwkmretnvqwyztwfs";
const PROD = "jtuokbexjwqngsrrblhx";

describe("smoke: supabaseRef середовища", () => {
  it("та сама база — збою немає", () => {
    expect(supabaseRefMismatch({ supabaseRef: STAGING }, STAGING, "preview і staging")).toBeNull();
  });

  it("дріл 29.11: хибний ref на staging — збій з обома ref і підказкою про перевизначення для гілки", () => {
    const msg = supabaseRefMismatch({ supabaseRef: "sqmwwkmretnvqwyztwfx" }, STAGING, "preview і staging");
    expect(msg).toContain("sqmwwkmretnvqwyztwfx");
    expect(msg).toContain(STAGING);
    expect(msg).toContain("перевизначення для гілки");
  });

  it("preview здоровий, але на прод-базі — теж збій", () => {
    expect(supabaseRefMismatch({ supabaseRef: PROD }, STAGING, "preview і staging")).toContain(PROD);
  });

  it("немає supabaseRef — збій з поясненням", () => {
    expect(supabaseRefMismatch({ supabaseRef: null }, PROD, "проду")).toContain("немає поля supabaseRef");
  });

  it("очікуваний ref не задано чи health немає — перевірку вимкнено", () => {
    expect(supabaseRefMismatch({ supabaseRef: PROD }, "", "проду")).toBeNull();
    expect(supabaseRefMismatch(null, PROD, "проду")).toBeNull();
  });
});
