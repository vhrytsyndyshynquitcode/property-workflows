"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

// «Copy summary»: стан випадку простим текстом — вставити в лист власнику чи в чат команди. Текст збирає сторінка
// на сервері з тих самих даних, що й показує; тут лише буфер обміну й тихе «Copied» у role="status" (без toast).
export function CopySummary({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="flex items-center gap-2 print:hidden">
      <Button type="button" variant="outline" size="sm" onClick={copy}>
        Copy summary
      </Button>
      <span role="status" className="text-sm text-muted-foreground">
        {state === "copied" ? "Copied" : state === "failed" ? "Copy is not available in this browser" : ""}
      </span>
    </div>
  );
}
