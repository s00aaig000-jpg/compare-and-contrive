export type Side = { name: string; emoji: string; tagline: string };
export type Row = { criterion: string; aValue: string; bValue: string; aScore: number; bScore: number };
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
