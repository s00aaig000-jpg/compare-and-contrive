import { describe, expect, it } from "vitest";
import { COMPARISON_FACETS, getFacetCandidates } from "@/lib/comparison-facets";

describe("flexible comparison facet bank", () => {
  it("contains exactly 100 reusable question facets", () => {
    expect(COMPARISON_FACETS).toHaveLength(100);
    expect(new Set(COMPARISON_FACETS.map((facet) => facet.id)).size).toBe(100);
  });

  it("provides flexible economic and scale lenses for country-company comparisons", () => {
    const facets = getFacetCandidates("country", "company");
    expect(facets.some((facet) => facet.title === "الإيرادات أو الناتج الاقتصادي")).toBe(true);
    expect(facets.some((facet) => facet.title === "الحجم العام")).toBe(true);
  });

  it("returns only facets applicable to at least one side", () => {
    const facets = getFacetCandidates("animal", "plant");
    expect(facets.length).toBeGreaterThan(0);
    expect(facets.every((facet) => facet.kinds.includes("animal") || facet.kinds.includes("plant"))).toBe(true);
  });
});
