// WS11, трек B: трекер помилок сервера без Sentry. src/instrumentation.ts (onRequestError) викликає sendErrorAlert на
// кожну необроблену помилку сервера — сторінка, маршрут API, Server Action, proxy — і надсилає КОРОТКЕ повідомлення в
// той самий Telegram-чат, що й алерт smoke. Основа — materials/ops-kit/src/instrumentation.ts.example курсу.
// Змінні середовища Vercel (Production і Preview, без NEXT_PUBLIC_): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID. Немає — нічого.
//
// Ніколи не надсилаємо: заголовки (cookie сесії), тіло запиту, рядок запиту й error.message (може містити дані
// користувача). Зі стеку — лише рядки «at …» зі скороченими шляхами. Повний стек — у Runtime Logs Vercel за digest.

const TIMEOUT_MS = 2_500; // не тримаємо відповідь користувачу довше: Telegram недоступний — повідомлення пропадає
const SAME_ERROR_PAUSE_MS = 60_000; // та сама помилка на тому самому маршруті — не частіше разу на хвилину
const STACK_FRAMES = 5;
const lastSent = new Map<string, number>();

export type ErrorAlertRequest = { method: string };
export type ErrorAlertContext = { routePath: string; routeType: string; routerKind: string };
type Env = Record<string, string | undefined>;

/** Лише рядки «at … файл:рядок:колонка»; заголовок «Назва: текст» відрізаємо цілим, абсолютні шляхи скорочуємо. */
export function stackFrames(error: unknown): string[] {
  if (!(error instanceof Error) || typeof error.stack !== "string") return [];
  const header = error.message ? `${error.name}: ${error.message}` : error.name;
  const body = error.stack.startsWith(header)
    ? error.stack.slice(header.length)
    : error.stack.split("\n").slice(header.split("\n").length).join("\n");
  return body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("at ") && /:\d+:\d+\)?$/.test(line))
    .map((line) => line.replace(/(?:[A-Za-z]:)?[\\/][^\s()]*?[\\/](\.next|src|node_modules)[\\/]/g, "$1/"))
    .slice(0, STACK_FRAMES)
    .map((line) => line.slice(0, 160));
}

/** Текст повідомлення: середовище, маршрут-шаблон (без id і ?query), назва помилки, digest, деплой, стек. */
export function errorAlertText(error: unknown, request: ErrorAlertRequest, context: ErrorAlertContext, env: Env): string {
  const name = error instanceof Error ? error.name : typeof error;
  const rawDigest = (error as { digest?: unknown } | null)?.digest;
  const digest = typeof rawDigest === "string" ? rawDigest.slice(0, 40) : "";
  const where = env.APP_ENV ?? env.VERCEL_ENV ?? "local";
  const branch = env.VERCEL_GIT_COMMIT_REF;
  const frames = stackFrames(error);
  return [
    "ПОМИЛКА СЕРВЕРА",
    `Середовище: ${where}${branch ? ` (гілка ${branch})` : ""}`,
    `Маршрут: ${request.method} ${context.routePath} (${context.routeType}, ${context.routerKind})`,
    `Помилка: ${name}${digest ? `, digest ${digest}` : ""}`,
    `Деплой: ${env.VERCEL_DEPLOYMENT_ID ?? "?"}, коміт ${(env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7)}`,
    ...(frames.length ? ["Стек (верхні рядки):", ...frames] : []),
  ].join("\n");
}

export async function sendErrorAlert(
  error: unknown,
  request: ErrorAlertRequest,
  context: ErrorAlertContext,
  { env = process.env as Env, now = Date.now(), fetchImpl = fetch }: { env?: Env; now?: number; fetchImpl?: typeof fetch } = {},
): Promise<boolean> {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;

  const name = error instanceof Error ? error.name : typeof error;
  const rawDigest = (error as { digest?: unknown } | null)?.digest;
  const key = `${context.routePath}|${typeof rawDigest === "string" ? rawDigest : name}`;
  if (now - (lastSent.get(key) ?? 0) < SAME_ERROR_PAUSE_MS) return false;
  lastSent.set(key, now);

  try {
    await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: errorAlertText(error, request, context, env) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return true;
  } catch {
    // Навмисно нічого не пишемо: помилка fetch містить адресу запиту, а в ній — токен бота.
    return false;
  }
}

/** Лише для тестів: скинути паузу між однаковими повідомленнями. */
export function resetErrorAlertPause() {
  lastSent.clear();
}
