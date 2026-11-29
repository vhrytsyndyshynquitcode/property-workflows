import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorAlertText, resetErrorAlertPause, sendErrorAlert, stackFrames } from "@/lib/error-alert";
import { GET } from "@/app/api/debug/error/route";

// Сесія й роль для маршруту навмисної помилки: роль — з profiles.role після getClaims().
const session = { claims: null as null | { sub: string }, role: null as null | string };
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: async () => ({ data: session.claims ? { claims: session.claims } : null }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: session.role ? { role: session.role } : null }) }) }) }),
  }),
}));

// WS11, трек B: трекер помилок сервера (onRequestError → Telegram). Технічна перевірка, не AC (назви без AC ID).

const SECRET_TEXT = "lena.test@example.test asked about apartment 12";
const request = { method: "POST" };
const context = { routePath: "/runs/[id]", routeType: "action", routerKind: "App Router" };
const ENV = {
  TELEGRAM_BOT_TOKEN: "test-token",
  TELEGRAM_CHAT_ID: "-100",
  APP_ENV: "staging",
  VERCEL_GIT_COMMIT_REF: "staging",
  VERCEL_GIT_COMMIT_SHA: "7dc09ab1234567",
  VERCEL_DEPLOYMENT_ID: "dpl_test",
};

function failing() {
  const error = new Error(SECRET_TEXT) as Error & { digest?: string };
  error.digest = "1234567890";
  error.stack = [
    `Error: ${SECRET_TEXT}`,
    "    at saveDocValues (C:\\Users\\Someone\\project\\src\\app\\runs\\[id]\\doc-actions.ts:42:11)",
    "    at /home/someone/app/.next/server/chunks/123.js:1:200",
    "    not a frame line",
  ].join("\n");
  return error;
}

describe("трекер помилок сервера", () => {
  beforeEach(() => resetErrorAlertPause());

  it("текст має середовище, маршрут-шаблон, назву, digest і стек, але не текст помилки й не локальні шляхи", () => {
    const text = errorAlertText(failing(), request, context, ENV);
    expect(text).toContain("Середовище: staging (гілка staging)");
    expect(text).toContain("Маршрут: POST /runs/[id] (action, App Router)");
    expect(text).toContain("Помилка: Error, digest 1234567890");
    expect(text).toContain("коміт 7dc09ab");
    expect(text).toContain("at saveDocValues (src/app");
    expect(text).toContain("doc-actions.ts:42:11)");
    expect(text).toContain("at .next/server/chunks/123.js:1:200");
    expect(text).not.toContain("example.test");
    expect(text).not.toContain("apartment");
    expect(text).not.toContain("Someone");
    expect(text).not.toContain("someone");
  });

  it("без стеку — лише рядки «at …»; не Error — порожньо", () => {
    expect(stackFrames("boom")).toEqual([]);
  });

  it("без TELEGRAM_* нічого не надсилає", async () => {
    const fetchImpl = vi.fn();
    expect(await sendErrorAlert(failing(), request, context, { env: {}, fetchImpl })).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("надсилає один раз на хвилину для тієї самої помилки на тому самому маршруті", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}"));
    expect(await sendErrorAlert(failing(), request, context, { env: ENV, now: 1_000_000, fetchImpl })).toBe(true);
    expect(await sendErrorAlert(failing(), request, context, { env: ENV, now: 1_030_000, fetchImpl })).toBe(false);
    expect(await sendErrorAlert(failing(), request, context, { env: ENV, now: 1_062_000, fetchImpl })).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.telegram.org/bottest-token/sendMessage");
    expect(JSON.parse(String(init.body))).toMatchObject({ chat_id: "-100" });
  });

  it("недоступний Telegram не ламає відповідь", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network");
    });
    expect(await sendErrorAlert(failing(), request, context, { env: ENV, fetchImpl })).toBe(false);
  });
});

describe("маршрут навмисної помилки", () => {
  afterEach(() => vi.unstubAllEnvs());
  const as = (role: string | null) => {
    session.claims = role ? { sub: "user-1" } : null;
    session.role = role;
  };

  it("поза staging — 404 навіть для адміністратора", async () => {
    vi.stubEnv("APP_ENV", "");
    as("admin");
    expect((await GET()).status).toBe(404);
  });

  it("на staging без входу, для менеджера чи вендора — 404, нічого не кидає", async () => {
    vi.stubEnv("APP_ENV", "staging");
    for (const role of [null, "manager", "vendor"]) {
      as(role);
      expect((await GET()).status).toBe(404);
    }
  });

  it("на staging адміністратор отримує помилку (її ловить onRequestError)", async () => {
    vi.stubEnv("APP_ENV", "staging");
    as("admin");
    await expect(GET()).rejects.toThrow("Deliberate staging error");
  });
});
