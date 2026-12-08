import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildComparison, type EntityData } from "@/lib/compare-engine";
import { getProviders, mergeInsights, numbersGrounded, parseAiText, resetCooldowns, validate, writeWithAi } from "@/lib/ai-writer";

const ent = (over: Partial<EntityData>): EntityData => ({
  input: "x",
  id: "Q1",
  label: "x",
  labelEn: "x",
  description: "وصف",
  descriptionEn: "",
  extract: "جملة أولى. جملة ثانية طويلة بما يكفي لتكون معلومة طريفة عن الموضوع الرائع.",
  articleUrl: "https://ar.wikipedia.org/wiki/x",
  wikidataUrl: "https://www.wikidata.org/wiki/Q1",
  langCount: 200,
  articleLength: 5000,
  views30d: 1000,
  claims: {},
  ...over,
});
const a = ent({ id: "Q146", label: "القهوة", langCount: 200 });
const b = ent({ id: "Q6", label: "الشاي", langCount: 100 });

const insight = (i: number, sa: number, sb: number, extra: Record<string, unknown> = {}) => ({
  criterion: `معيار ذكي ${i}`,
  aValue: "حكم قصير فيه شخصية",
  bValue: "حكم مقابل فيه نبرة",
  aScore: sa,
  bScore: sb,
  note: "لأن الفارق واضح في الاستخدام اليومي",
  ...extra,
});
const rows = () => [insight(1, 9, 4), insight(2, 5, 8), insight(3, 7, 6), insight(4, 8, 3), insight(5, 4, 7)];
const good = (over: Record<string, unknown> = {}) => ({
  analysis: "ملاحظات داخلية",
  a: { emoji: "☕ قهوة", tagline: "وقود الصباح" },
  b: { emoji: "🍵", tagline: "هدوء في كوب" },
  intro: "مواجهة ساخنة بين مشروبين يحكمان الصباح.",
  rows: rows(),
  ...over,
});

const realFetch = globalThis.fetch;
let calls: { url: string; body: Record<string, unknown> }[] = [];
const mockFetch = (handler: (url: string, body: Record<string, unknown>) => Response) => {
  calls = [];
  globalThis.fetch = (async (url: string, init?: { body?: string }) => {
    const body = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    calls.push({ url, body });
    return handler(url, body);
  }) as unknown as typeof fetch;
};
const chat = (content: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }] }), { status: 200 });

beforeEach(() => resetCooldowns());
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("providers", () => {
  it("only uses providers that have a key", () => {
    expect(getProviders({})).toEqual([]);
    expect(getProviders({ GROQ_API_KEY: "k", GEMINI_API_KEY: "g", OPENROUTER_API_KEY: "o" }).map((p) => p.name)).toEqual(["groq", "gemini", "openrouter"]);
  });
});

describe("numbersGrounded", () => {
  it("allows small numbers and numbers present in the facts, rejects invented ones", () => {
    const corpus = JSON.stringify({ facts: [{ a: "27", b: "84", c: "1٬200" }] });
    expect(numbersGrounded("أسرع بثلاث مرات", corpus)).toBe(true);
    expect(numbersGrounded("لغات: 84", corpus)).toBe(true);
    expect(numbersGrounded("١٢٠٠ مشاهدة", corpus)).toBe(true);
    expect(numbersGrounded("فاز بـ 17 جائزة", corpus)).toBe(false);
    expect(numbersGrounded("منذ 1923", corpus)).toBe(false);
  });
});

describe("validate", () => {
  it("accepts fenced JSON, cleans markdown and marks rows as AI", () => {
    const text = "```json\n" + JSON.stringify(good({ intro: "مواجهة **ساخنة** [المصدر](https://x.com) بين مشروبين." })) + "\n```";
    const v = validate(parseAiText(text));
    expect(v?.rows.length).toBe(5);
    expect(v?.rows.every((r) => r.source === "ai" && r.note)).toBe(true);
    expect(v?.intro).not.toContain("http");
    expect(v?.a.emoji).toBe("☕");
  });
  it("drops rows with invented numbers, banned phrases or duplicate criteria, and needs 4 good rows", () => {
    const bad = [insight(1, 9, 4, { aValue: "فاز بـ 17 جائزة عالمية" }), insight(2, 5, 8, { note: "يشير البحث إلى ذلك" })];
    expect(validate(good({ rows: [...bad, insight(3, 7, 6), insight(4, 8, 3), insight(5, 4, 7)] }), { corpus: "{}" })).toBeNull();
    expect(validate(good({ rows: [...bad, ...rows()] }), { corpus: "{}" })?.rows.length).toBe(5);
    expect(validate(good({ rows: rows() }), { existing: new Set(["معيار ذكي 1", "معيار ذكي 2"]) })).toBeNull();
  });
  it("accepts witty notes only for known factual criteria and rejects invented numbers", () => {
    const criterion = "الانتشار العالمي (عدد لغات ويكيبيديا)";
    const parsed = validate(good({
      factNotes: [
        { criterion, note: "هنا دخل الطرفان سباق الانتشار، وأحدهما يلوّح بخريطة أكبر." },
        { criterion: "جائزة غير موجودة", note: "فاز بجائزة خيالية." },
        { criterion, note: "حصد 99 مشاهدة إضافية." },
      ],
    }), { factCriteria: [criterion], corpus: JSON.stringify({ views: "200" }) });
    expect(parsed?.factNotes).toHaveLength(1);
    expect(parsed?.factNotes[0]?.criterion).toBe(criterion);
  });

  it("rejects a table where every box is a draw, garbage, or a missing intro", () => {
    expect(validate(good({ rows: [1, 2, 3, 4].map((i) => insight(i, 6, 6)) }))).toBeNull();
    expect(validate(parseAiText("not json"))).toBeNull();
    expect(validate(good({ intro: "" }))).toBeNull();
  });
});

describe("mergeInsights", () => {
  it("keeps fact rows, puts AI rows first and recomputes the winner from all scored rows", () => {
    const base = buildComparison(a, b, "logical", 2026);
    const parsed = validate(good())!;
    const r = mergeInsights(base, parsed, "logical");
    expect(r.rows.slice(0, 5).every((x) => x.source === "ai")).toBe(true);
    expect(r.rows.slice(5).every((x) => x.source === "fact")).toBe(true);
    expect(r.rows.length).toBe(5 + base.rows.length);
    const ta = r.rows.reduce((s, x) => s + (x.aScore ?? 0), 0);
    const tb = r.rows.reduce((s, x) => s + (x.bScore ?? 0), 0);
    expect(r.winner).toBe(ta === tb ? "tie" : ta > tb ? "a" : "b");
    expect(r.funFact).toBe(base.funFact);
    expect(r.sources).toEqual(base.sources);
  });
  it("replaces the fixed joke rows in absurd mode but keeps real fact rows", () => {
    const base = buildComparison(a, b, "absurd", 2026);
    const r = mergeInsights(base, validate(good())!, "absurd");
    expect(r.rows.some((x) => x.source === "playful")).toBe(false);
    expect(r.rows.filter((x) => x.source === "fact").length).toBe(base.rows.filter((x) => x.source !== "playful").length);
  });
});

describe("writeWithAi", () => {
  const base = buildComparison(a, b, "logical", 2026);

  it("returns null without any key and never calls the network", async () => {
    mockFetch(() => chat(good()));
    expect(await writeWithAi(a, b, "logical", base, {}, 2026)).toBeNull();
    expect(calls.length).toBe(0);
  });

  it("asks a thinking model to reason and merges the insight boxes", async () => {
    mockFetch(() => chat(good()));
    const r = await writeWithAi(a, b, "logical", base, { GROQ_API_KEY: "k" }, 2026);
    expect(r?.writer).toBe("ai");
    expect(r?.rows.filter((x) => x.source === "ai").length).toBe(5);
    expect(r?.intro).toContain("مواجهة ساخنة");
    expect(calls[0]?.url).toContain("api.groq.com");
    expect(calls[0]?.body.reasoning_effort).toBe("medium");
  });

  it("retries without the reasoning parameter when the model rejects it", async () => {
    mockFetch((_u, body) => (body.reasoning_effort ? new Response("bad param", { status: 400 }) : chat(good())));
    const r = await writeWithAi(a, b, "logical", base, { GEMINI_API_KEY: "g" }, 2026);
    expect(r?.writer).toBe("ai");
    expect(calls.length).toBe(2);
    expect(calls[1]?.body.reasoning_effort).toBeUndefined();
  });

  it("falls over to the next provider on 429 and remembers the cooldown", async () => {
    mockFetch((url) => (url.includes("groq") ? new Response("limit", { status: 429 }) : chat(good())));
    const env = { GROQ_API_KEY: "k", OPENROUTER_API_KEY: "o" };
    expect((await writeWithAi(a, b, "logical", base, env, 2026))?.writer).toBe("ai");
    expect(calls.filter((c) => c.url.includes("groq")).length).toBe(1);
    await writeWithAi(a, b, "logical", base, env, 2026);
    expect(calls.filter((c) => c.url.includes("groq")).length).toBe(1);
  });

  it("returns null when every provider fails or answers badly", async () => {
    mockFetch(() => new Response("boom", { status: 500 }));
    expect(await writeWithAi(a, b, "logical", base, { GROQ_API_KEY: "k" }, 2026)).toBeNull();
    mockFetch(() => chat({ intro: "قصير" }));
    expect(await writeWithAi(a, b, "logical", base, { GROQ_API_KEY: "k" }, 2026)).toBeNull();
  });
});
