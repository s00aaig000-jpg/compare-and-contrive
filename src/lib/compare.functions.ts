import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Comparison } from "./compare-types";
import { buildComparison } from "./compare-engine";
import { fetchEntity } from "./wiki-source";

const Input = z.object({
  a: z.string().trim().min(1).max(120),
  b: z.string().trim().min(1).max(120),
  mode: z.enum(["logical", "absurd"]),
});

// No AI model is used here: facts come from Wikidata and Wikipedia (free, no API key),
// and the table, scores and verdict are built by src/lib/compare-engine.ts.
export const compareItems = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<{ result: Comparison | null; error: string | null }> => {
    try {
      const [a, b] = await Promise.all([fetchEntity(data.a), fetchEntity(data.b)]);
      if (!a && !b) return { result: null, error: "لم نجد معلومات عن أي من العنصرين، جرّب كتابة الاسم بشكل مختلف." };
      if (!a) return { result: null, error: `لم نجد معلومات عن «${data.a}»، جرّب كتابة الاسم بشكل مختلف.` };
      if (!b) return { result: null, error: `لم نجد معلومات عن «${data.b}»، جرّب كتابة الاسم بشكل مختلف.` };
      return { result: buildComparison(a, b, data.mode), error: null };
    } catch (e) {
      console.error("compare failed", e);
      return { result: null, error: "تعذّر جلب المعلومات من الإنترنت، حاول مرة أخرى." };
    }
  });
