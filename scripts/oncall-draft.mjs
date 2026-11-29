#!/usr/bin/env node
// Бонус WS11 «асистент чергового» (.github/workflows/oncall-assistant.yml, job triage).
// Читає incident/smoke-failed.log, incident/run.json і docs/runbook.md, просить безкоштовну модель OpenRouter написати
// чернетку розбору й кладе її в incident/draft.json. Модель без інструментів; issue створює окремий job publish.
// Секрет (лише назва): OPENROUTER_ONCALL_API_KEY — ОКРЕМИЙ ключ OpenRouter для CI, не прод-ключ OPENROUTER_API_KEY.
// Значення ключа скрипт не друкує. Код виходу: 0 — чернетка є, 3 — модель не дала придатної відповіді.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { buildMessages, parseDraft } from "./lib/oncall.mjs";

// Безкоштовні моделі на 29.11.2026 (GET /api/v1/models, :free). Gemma часто віддає 429 від постачальника — тому ланцюжок довгий.
const MODELS = (
  process.env.ONCALL_MODELS ??
  "google/gemma-4-31b-it:free,nvidia/nemotron-3.5-super-vl:free,baidu/ernie-5.5-flash-preview:free,nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-26b-a4b-it:free"
)
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const key = process.env.OPENROUTER_ONCALL_API_KEY ?? "";
const read = (f) => (existsSync(f) ? readFileSync(f, "utf8") : "");

if (!key) {
  console.log("::warning title=oncall::Немає OPENROUTER_ONCALL_API_KEY — асистента пропущено.");
  process.exitCode = 0;
} else {
  const messages = buildMessages({ log: read("incident/smoke-failed.log"), run: read("incident/run.json"), runbook: read("docs/runbook.md") });
  const started = Date.now();
  let draft = null;
  let usedModel = "";
  let usage = null;
  for (const model of MODELS) {
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "x-title": "property-workflows on-call (WS11)" },
        // reasoning.exclude: «міркування» моделі не потрапляють у content і не з'їдають відповідь; max_tokens — із запасом.
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.2,
          max_tokens: 4000,
          response_format: { type: "json_object" },
          reasoning: { effort: "low", exclude: true },
        }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!r.ok) {
        console.log(`Модель ${model}: HTTP ${r.status}`);
        continue;
      }
      const j = await r.json();
      draft = parseDraft(j?.choices?.[0]?.message?.content);
      if (draft) {
        usedModel = j?.model ?? model;
        usage = j?.usage ?? null;
        break;
      }
      // Лише форма відповіді, без її тексту: finish_reason і довжина.
      const choice = j?.choices?.[0];
      console.log(`Модель ${model}: відповідь не схожа на {title, body} (finish_reason=${choice?.finish_reason ?? "?"}, content=${String(choice?.message?.content ?? "").length} симв.)`);
    } catch (e) {
      console.log(`Модель ${model}: ${e?.name ?? "помилка"}`); // без тексту помилки: там може бути адреса запиту
    }
  }
  if (!draft) {
    console.log("::warning title=oncall::Жодна модель не дала придатної чернетки — issue не створено.");
    process.exitCode = 3;
  } else {
    const meta = { model: usedModel, ms: Date.now() - started, inputTokens: usage?.prompt_tokens ?? null, outputTokens: usage?.completion_tokens ?? null };
    writeFileSync("incident/draft.json", JSON.stringify({ ...draft, meta }));
    console.log(JSON.stringify({ event: "oncall.draft", ...meta }));
  }
}
