export type Side = { name: string; emoji: string; tagline: string };
// A null score means the row is informational only (no bar, not counted in totals).
export type Row = {
  criterion: string;
  aValue: string;
  bValue: string;
  aScore: number | null;
  bScore: number | null;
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
};
