import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildComparison, type EntityData } from "@/lib/compare-engine";
import { getProviders, parseAiText, resetCooldowns, validate, writeWithAi } from "@/lib/ai-writer";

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
  langCount: 100,
  articleLength: 5000,
  views30d: 1000,
  claims: {},
  ...over,
});
const a = ent({ id: "Q146", label: "القهوة", langCount: 200 });
const b = ent({ id: "Q6", label: "الشاي", langCount: 100 });

const rows = (sa: number, sb: number) =>
  Array.from({ length: 6 }, (_, i) => ({ criterion: `معيار ${i}`, aValue: "قيمة أ", bValue: "قيمة ب", aScore: sa, bScore: sb }));
const good = (over: Record<string, unknown> = {}) => ({
  a: { emoji: "☕ قهوة", tagline: "وقود الصباح" },
  b: { emoji: "🍵", tagline: "هدوء في كوب" },
  intro: "مواجهة ساخنة بين مشروبين يحكمان الصباح.",
  rows: rows(8, 5),
  verdict: "القهوة تفوز بالضربة القاضية في الصباح الباكر.",
  winner: "a",
  funFact: "تُزرع القهوة في أكثر من سبعين دولة حول العالم.",
  ...over,
});

const realFetch = globalThis.fetch;
let calls: string[] = [];
const mockFetch = (handler: (url: string) => Response) => {
  calls = [];
  globalThis.fetch = (async (url: string) => {
    calls.push(url);
    return handler(url);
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
    expect(getProviders({ GROQ_API_KEY: "k" }).map((p) => p.name)).toEqual(["groq"]);
    expect(getProviders({ GROQ_API_KEY: "k", GEMINI_API_KEY: "g", OPENROUTER_API_KEY: "o" }).map((p) => p.name)).toEqual(["groq", "gemini", "openrouter"]);
  });
});

describe("parsing and validation", () => {
  it("accepts fenced JSON and cleans links/markdown", () => {
    const text = "```json\n" + JSON.stringify(good({ intro: "مواجهة **ساخنة** [المصدر](https://x.com) بين مشروبين." })) + "\n```";
    const v = validate(parseAiText(text));
    expect(v).not.toBeNull();
    expect(v?.intro).not.toContain("http");
    expect(v?.intro).not.toContain("*");
    expect(v?.a.emoji).toBe("☕");
  });
  it("rejects too few rows, bad winner or garbage", () => {
    expect(validate(parseAiText("not json"))).toBeNull();
    expect(validate(good({ rows: rows(8, 5).slice(0, 3) }))).toBeNull();
    expect(validate(good({ winner: "x" }))).toBeNull();
  });
});

describe("writeWithAi", () => {
  const base = buildComparison(a, b, "logical", 2026);

  it("returns null without any key and never calls the network", async () => {
    mockFetch(() => chat(good()));
    expect(await writeWithAi(a, b, "logical", base, {}, 2026)).toBeNull();
    expect(calls.length).toBe(0);
  });

  it("merges AI text onto the engine result and keeps real sources", async () => {
    mockFetch(() => chat(good()));
    const r = await writeWithAi(a, b, "logical", base, { GROQ_API_KEY: "k" }, 2026);
    expect(r?.writer).toBe("ai");
    expect(r?.winner).toBe("a");
    expect(r?.intro).toContain("مواجهة ساخنة");
    expect(r?.sources).toEqual(base.sources);
    expect(calls[0]).toContain("api.groq.com");
  });

  it("rejects an answer whose winner contradicts the scores", async () => {
    mockFetch(() => chat(good({ winner: "b" })));
    expect(await writeWithAi(a, b, "logical", base, { GROQ_API_KEY: "k" }, 2026)).toBeNull();
  });

  it("falls over to the next provider on 429 and remembers the cooldown", async () => {
    mockFetch((url) => (url.includes("groq") ? new Response("limit", { status: 429 }) : chat(good())));
    const env = { GROQ_API_KEY: "k", OPENROUTER_API_KEY: "o" };
    const r = await writeWithAi(a, b, "logical", base, env, 2026);
    expect(r?.writer).toBe("ai");
    expect(calls.filter((u) => u.includes("groq")).length).toBe(1);
    await writeWithAi(a, b, "logical", base, env, 2026);
    expect(calls.filter((u) => u.includes("groq")).length).toBe(1); // skipped while cooling down
  });

  it("returns null when every provider fails", async () => {
    mockFetch(() => new Response("boom", { status: 500 }));
    expect(await writeWithAi(a, b, "logical", base, { GROQ_API_KEY: "k" }, 2026)).toBeNull();
  });
});
