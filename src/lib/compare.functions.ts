import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Comparison } from "./compare-types";
import { buildComparison } from "./compare-engine";
import { fetchEntity } from "./wiki-source";
import { writeWithAi } from "./ai-writer";
import { writeLiteraryVerdict } from "./verdict-writer";

const Input = z.object({
  a: z.string().trim().min(1).max(120),
  b: z.string().trim().min(1).max(120),
  mode: z.enum(["logical", "absurd"]),
  nonce: z.string().trim().max(80).optional(),
});

// Facts come from Wikidata and Wikipedia (free). src/lib/compare-engine.ts always builds a complete
// comparison from them. If a FREE-tier AI key is configured (see ai-writer.ts), a model re-phrases those
// facts in a livelier voice; if it is missing, rate-limited or answers badly, the engine's result is used,
// so users never see a "credits ran out" error. The Lovable AI gateway is intentionally not used.
export const compareItems = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<{ result: Comparison | null; error: string | null }> => {
    try {
      const [a, b] = await Promise.all([fetchEntity(data.a), fetchEntity(data.b)]);
      if (!a && !b) return { result: null, error: "لم نجد معلومات عن أي من العنصرين، جرّب كتابة الاسم بشكل مختلف." };
      if (!a) return { result: null, error: `لم نجد معلومات عن «${data.a}»، جرّب كتابة الاسم بشكل مختلف.` };
      if (!b) return { result: null, error: `لم نجد معلومات عن «${data.b}»، جرّب كتابة الاسم بشكل مختلف.` };
      const nonce = data.nonce ?? String(Date.now());
      const nowYear = new Date().getFullYear();
      const base = buildComparison(a, b, data.mode, nowYear, nonce);
      const written = await writeWithAi(a, b, data.mode, base, undefined, nowYear, nonce);
      const result = written ?? base;
      result.verdict = await writeLiteraryVerdict(a, b, data.mode, result, nonce);
      return { result, error: null };
    } catch (e) {
      console.error("compare failed", e);
      return { result: null, error: "تعذّر جلب المعلومات من الإنترنت، حاول مرة أخرى." };
    }
  });
