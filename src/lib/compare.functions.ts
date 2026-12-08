import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";
import type { Comparison } from "./compare-types";

const Input = z.object({
  a: z.string().trim().min(1).max(120),
  b: z.string().trim().min(1).max(120),
  mode: z.enum(["logical", "absurd"]),
});

const side = {
  type: "object",
  additionalProperties: false,
  required: ["name", "emoji", "tagline"],
  properties: { name: { type: "string" }, emoji: { type: "string" }, tagline: { type: "string" } },
} as const;

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["a", "b", "intro", "rows", "verdict", "winner", "funFact", "sources"],
  properties: {
    a: side,
    b: side,
    intro: { type: "string" },
    rows: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["criterion", "aValue", "bValue", "aScore", "bScore"],
        properties: {
          criterion: { type: "string" },
          aValue: { type: "string" },
          bValue: { type: "string" },
          aScore: { type: "integer" },
          bScore: { type: "integer" },
        },
      },
    },
    verdict: { type: "string" },
    winner: { type: "string", enum: ["a", "b", "tie"] },
    funFact: { type: "string" },
    sources: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "url"],
        properties: { title: { type: "string" }, url: { type: "string" } },
      },
    },
  },
};

export const compareItems = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<{ result: Comparison | null; error: string | null }> => {
    const style =
      data.mode === "logical"
        ? "مقارنة منطقية وجادة ودقيقة، بمعايير حقيقية ومفيدة."
        : "مقارنة ساخرة وغير منطقية ومضحكة: اخترع معايير عبثية ذكية (مثل: قدرته على النجاة من يوم الاثنين، مستوى الدراما) مع الحفاظ على حقائق حقيقية حيث أمكن.";
    const prompt = `قارن بين "${data.a}" و "${data.b}". ${style}
ابحث في الإنترنت أولاً لجلب معلومات حديثة وحقيقية عن العنصرين.
- كل النصوص بالعربية.
- من 6 إلى 9 معايير، لكل معيار قيمة مختصرة (أقل من 12 كلمة) ودرجة من 0 إلى 10 لكل عنصر.
- intro: جملتان تقدمان المواجهة. verdict: حكم نهائي من 2-3 جمل. funFact: معلومة طريفة حقيقية.
- emoji: إيموجي واحد يمثل العنصر. tagline: وصف قصير.
- لا تضع أي روابط أو استشهادات داخل النصوص؛ الروابط فقط في sources.
- sources: حتى 5 روابط استخدمتها فعلاً.`;
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        input: prompt,
        tools: [{ type: "web_search" }],
        text: { format: { type: "json_schema", name: "comparison", schema, strict: true } },
      });
      let text = "";
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta") text += ev.delta;
      }
      const parsed = JSON.parse(text) as Comparison;
      const clean = (t: string) =>
        t
          .replace(/\(?\[[^\]]*\]\([^)]*\)\)?/g, "")
          .replace(/https?:\/\/\S+/g, "")
          .replace(/\s{2,}/g, " ")
          .trim();
      parsed.intro = clean(parsed.intro);
      parsed.verdict = clean(parsed.verdict);
      parsed.funFact = clean(parsed.funFact);
      parsed.rows = parsed.rows.map((r) => ({
        ...r,
        criterion: clean(r.criterion),
        aValue: clean(r.aValue),
        bValue: clean(r.bValue),
        aScore: Math.max(0, Math.min(10, r.aScore)),
        bScore: Math.max(0, Math.min(10, r.bScore)),
      }));
      return { result: parsed, error: null };
    } catch (e) {
      console.error("compare failed", e);
      if (e instanceof GatewayError && e.httpStatus === 429)
        return { result: null, error: "الطلبات كثيرة الآن، حاول بعد قليل." };
      if (e instanceof GatewayError && e.httpStatus === 402)
        return { result: null, error: "نفد رصيد الذكاء الاصطناعي لهذا التطبيق." };
      return { result: null, error: "تعذّر إنشاء المقارنة، حاول مرة أخرى." };
    }
  });
