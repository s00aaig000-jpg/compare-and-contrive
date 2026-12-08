import type { IntelligenceReport } from "./intelligence";

export type Side = { name: string; emoji: string; tagline: string };
// A null score means the row is informational only (no bar, not counted in totals).
export type Row = {
  criterion: string;
  aValue: string;
  bValue: string;
  aScore: number | null;
  bScore: number | null;
  // "ai" = an explicit analytical estimate, not a documented fact.
  source?: "fact" | "ai";
  // A short explanation of the criterion; it never replaces the underlying value.
  note?: string;
};
export type Comparison = {
  a: Side;
  b: Side;
  intro: string;
  rows: Row[];
  verdict: string;
  winner: "a" | "b" | "tie";
  funFact: string;
  sources: { title: string; url: string }[];
  // Who wrote the text: "ai" = a free-tier AI model phrased the real facts, "facts" = the plain fact engine.
  writer?: "ai" | "facts";
  intelligence?: IntelligenceReport;
};
