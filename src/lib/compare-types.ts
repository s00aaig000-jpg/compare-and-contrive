import type { IntelligenceReport } from "./intelligence";

export type Side = { name: string; emoji: string; tagline: string };
// A null score means the row is informational only (no bar, not counted in totals).
export type Row = {
  criterion: string;
  aValue: string;
  bValue: string;
  aScore: number | null;
  bScore: number | null;
  // "ai" = analytic judgment written by an AI model (an estimate, not a documented figure).
  source?: "fact" | "ai" | "playful";
  // One short line of context or playful commentary; it never replaces the underlying value.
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
