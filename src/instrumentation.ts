// WS11, трек B: трекер помилок сервера — Next.js викликає onRequestError на кожну необроблену помилку сервера.
// Що й куди надсилаємо (і чого ніколи) — src/lib/error-alert.ts.
import type { Instrumentation } from "next";
import { sendErrorAlert } from "@/lib/error-alert";

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  await sendErrorAlert(error, request, context);
};
