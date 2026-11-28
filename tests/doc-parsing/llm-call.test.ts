import { APICallError } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proposeDraft } from "@/lib/ai/draft";

// WS11, трек B: виклик моделі зрізу 4 пише один рядок llm.call — без тексту документа, промпту й відповіді моделі.
// Технічна перевірка, не AC (назви без AC ID).

const DOCUMENT = "Subject: Dripping tap. Kitchen tap in apartment 12 drips. My phone is 555-0101. Lena Test, lena.test@example.test";
const MARKERS = ["Dripping", "apartment 12", "555-0101", "Lena", "lena.test", "@example.test", "<document>", "kitchen tap"];
const LOG = { requestId: "3f0c2a9e-1b7d-4c55-9a3e-2f6d8e1c0b4a", route: "/runs/[id]", primaryModel: "google/gemma-4-31b-it:free" };
const usage = {
  inputTokens: { total: 612, noCache: 612, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 144, text: 144, reasoning: undefined },
};
const answer = (draft: object, modelId = "google/gemma-4-31b-it:free") =>
  new MockLanguageModelV4({
    modelId,
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify(draft) }],
      finishReason: { unified: "stop", raw: undefined },
      usage,
      warnings: [],
      response: { modelId },
    }),
  });
const REQUEST = {
  status: "ok",
  documentType: "maintenance_request",
  phone: "555-0101",
  description: "The kitchen tap in apartment 12 drips.",
  category: "plumbing",
  urgency: "not urgent",
  items: null,
  total: null,
  twoProblems: false,
  ignoredInstructions: false,
  possibleGasLeak: false,
};

describe("llm.call у розборі документа", () => {
  let info: ReturnType<typeof vi.spyOn>;
  let error: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    info = vi.spyOn(console, "info").mockImplementation(() => {});
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("успішний виклик — один рядок ok з моделлю, токенами й версією промпту, без тексту документа", async () => {
    await proposeDraft({ text: DOCUMENT }, answer(REQUEST), { log: LOG });
    expect(info).toHaveBeenCalledTimes(1);
    const line = String(info.mock.calls[0][0]);
    for (const m of MARKERS) expect(line).not.toContain(m);
    expect(JSON.parse(line)).toMatchObject({
      event: "llm.call",
      requestId: LOG.requestId,
      route: "/runs/[id]",
      model: "google/gemma-4-31b-it:free",
      fallbackUsed: false,
      state: "ok",
      inputTokens: 612,
      outputTokens: 144,
      promptVersion: "docai-v1",
    });
  });

  it("відмова (не заявка й не кошторис) — стан refused; відповіла резервна модель — fallbackUsed", async () => {
    await proposeDraft({ text: DOCUMENT }, answer({ ...REQUEST, status: "not_a_document", documentType: null }, "nvidia/nemotron-3.5-super-vl:free"), { log: LOG });
    const parsed = JSON.parse(String(info.mock.calls[0][0]));
    expect(parsed).toMatchObject({ state: "refused", fallbackUsed: true, model: "nvidia/nemotron-3.5-super-vl:free" });
  });

  it("помилка постачальника — стан unavailable рівнем error, лише код причини, без тексту помилки", async () => {
    const failing = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new APICallError({ message: `upstream failed on: ${DOCUMENT}`, url: "u", requestBodyValues: {}, statusCode: 429 });
      },
    });
    await proposeDraft({ text: DOCUMENT }, failing, { log: LOG, maxRetries: 0 });
    expect(info).not.toHaveBeenCalled();
    const line = String(error.mock.calls[0][0]);
    for (const m of MARKERS) expect(line).not.toContain(m);
    expect(JSON.parse(line)).toMatchObject({ state: "unavailable", errorKind: "rate_limited", model: LOG.primaryModel });
  });

  it("без опції log журналу немає (golden-тести WS10 лишаються тихими)", async () => {
    await proposeDraft({ text: DOCUMENT }, answer(REQUEST));
    expect(info).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});
