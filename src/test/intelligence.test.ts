import { describe, expect, it } from "vitest";
import { analyzePair, classifyEntity } from "@/lib/intelligence";
import type { EntityData } from "@/lib/compare-engine";

const entity = (over: Partial<EntityData> = {}): EntityData => ({
  input: "test", id: "Q1", label: "عنصر", labelEn: "thing",
  description: "", descriptionEn: "",
  extract: "A sufficiently detailed encyclopedic extract about this subject.",
  articleUrl: null, wikidataUrl: "https://www.wikidata.org/wiki/Q1",
  langCount: 10, articleLength: 1000, views30d: 100, claims: {}, ...over,
});

describe("entity intelligence", () => {
  it("recognizes animals from English type and description signals", () => {
    expect(classifyEntity(entity({
      labelEn: "frog", descriptionEn: "amphibian animal",
      claims: { P31: [{ type: "item", id: "Q1", label: "برمائي", labelEn: "amphibian" }] },
    }))).toBe("animal");
  });

  it("classifies frog versus mango as cross-domain and recommends criteria", () => {
    const frog = entity({ labelEn: "frog", descriptionEn: "amphibian animal" });
    const mango = entity({ id: "Q2", labelEn: "mango", descriptionEn: "tropical fruit food" });
    const report = analyzePair(frog, mango, [{ aScore: 8, bScore: 4 }, { aScore: null, bScore: null }]);
    expect(report.aKind).toBe("animal");
    expect(report.bKind).toBe("food");
    expect(report.relation).toBe("cross_domain");
    expect(report.evidenceCoverage).toBe(50);
    expect(report.recommendedCriteria.length).toBeGreaterThan(0);
  });

  it("does not call cross-domain totals an absolute judgment", () => {
    const person = entity({ labelEn: "scientist", descriptionEn: "human person" });
    const planet = entity({ id: "Q3", labelEn: "Mars", descriptionEn: "planet in the Solar System" });
    const report = analyzePair(person, planet, [{ aScore: 10, bScore: 3 }]);
    expect(report.relation).toBe("cross_domain");
    expect(report.interpretation).toContain("حكم مطلق");
  });

  it("reports sparse profile data without calling it confidence", () => {
    const sparse = entity({ labelEn: "", description: "", descriptionEn: "", extract: "", claims: {} });
    const rich = entity({ labelEn: "cat", descriptionEn: "domestic animal", claims: { P31: [{ type: "item", id: "Q1", label: "نوع", labelEn: "species" }] } });
    expect(analyzePair(sparse, rich, []).profileCompleteness).toBeLessThan(85);
  });
});
