import { describe, expect, it } from "vitest";
import { buildComparison, countRoundPoints, scorePair, type EntityData } from "@/lib/compare-engine";

const base = (over: Partial<EntityData>): EntityData => ({
  input: "x",
  id: "Q1",
  label: "x",
  labelEn: "x",
  description: "",
  descriptionEn: "",
  extract: "",
  articleUrl: null,
  wikidataUrl: "https://www.wikidata.org/wiki/Q1",
  langCount: 10,
  articleLength: 1000,
  views30d: 1000,
  claims: {},
  ...over,
});

const cat = base({
  id: "Q146",
  label: "القطة",
  labelEn: "cat",
  description: "حيوان أليف",
  langCount: 300,
  views30d: 900000,
  articleLength: 90000,
  extract: "القطة حيوان أليف. تعيش القطط مع البشر منذ آلاف السنين وتشتهر باستقلاليتها الكبيرة بين الحيوانات.",
  claims: {
    P31: [{ type: "item", id: "Q1", label: "نوع حيواني", labelEn: "species" }],
    P2067: [{ type: "quantity", amount: 4, unit: "كيلوغرام" }],
    P166: [{ type: "item", id: "Q1", label: "جائزة عالمية", labelEn: "award" }],
  },
});
const dog = base({
  id: "Q144",
  label: "الكلب",
  labelEn: "dog",
  description: "حيوان أليف",
  langCount: 280,
  views30d: 700000,
  articleLength: 80000,
  claims: {
    P31: [{ type: "item", id: "Q1", label: "نوع حيواني", labelEn: "species" }],
    P2067: [{ type: "quantity", amount: 20, unit: "كيلوغرام" }],
  },
});

describe("scorePair", () => {
  it("gives the larger value 10 and compresses big gaps", () => {
    expect(scorePair(100, 10)).toEqual([10, 7]);
    expect(scorePair(5, 5)).toEqual([10, 10]);
    expect(scorePair(null, 5)).toBeNull();
    expect(scorePair(0, 0)).toBeNull();
  });
});

describe("buildComparison", () => {
  it("builds a logical comparison from facts only", () => {
    const r = buildComparison(cat, dog, "logical", 2026);
    expect(r.rows.length).toBeGreaterThanOrEqual(5);
    expect(r.winner).toBe("tie"); // descriptive facts are not judgement points.
    expect(r.a.emoji).toBe("🐱");
    expect(r.b.emoji).toBe("🐶");
    const articleLength = r.rows.find((x) => x.criterion.includes("حجم المحتوى"));
    expect(articleLength?.aScore).toBeNull(); // More text about an entity does not make it better.
    const weight = r.rows.find((x) => x.criterion === "الكتلة");
    expect(weight?.aValue).toContain("كيلوغرام");
    expect(weight?.aScore).toBeNull(); // Weight is descriptive, not universally better when larger.
    expect(r.rows.some((x) => x.criterion === "الجوائز والتكريمات")).toBe(true);
    expect(r.rows.every((x) => x.aScore === null && x.bScore === null)).toBe(true); // factual rows are not scored.
    expect(r.sources.some((s) => s.url.includes("wikidata.org"))).toBe(true);
  });

  it("never adds fictional criteria in either mode", () => {
    const logical = buildComparison(cat, dog, "logical", 2026);
    const hybrid = buildComparison(cat, dog, "absurd", 2026, "new-round");
    expect(hybrid.rows).toEqual(logical.rows);
    expect(hybrid.rows.every((row) => row.source === "fact")).toBe(true);
  });

  it("awards one point per won round and half a point for a draw", () => {
    const points = countRoundPoints([
      { criterion: "one", aValue: "a", bValue: "b", aScore: 9, bScore: 4 },
      { criterion: "two", aValue: "a", bValue: "b", aScore: 3, bScore: 7 },
      { criterion: "three", aValue: "a", bValue: "b", aScore: 5, bScore: 5 },
      { criterion: "info", aValue: "a", bValue: "b", aScore: null, bScore: null },
    ]);
    expect(points).toEqual({ a: 1.5, b: 1.5, rounds: 3 });
  });
  it("declares a tie when totals match", () => {
    const r = buildComparison(cat, { ...cat, id: "Q999", label: "نسخة" }, "logical", 2026);
    expect(r.winner).toBe("tie");
  });
});
