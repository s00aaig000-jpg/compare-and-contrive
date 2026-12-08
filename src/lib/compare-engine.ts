// Pure comparison engine: turns facts fetched from Wikidata/Wikipedia into a comparison table.
// No AI, no network, no runtime imports, so it is easy to test.
import type { Comparison, Row } from "./compare-types";
import { analyzePair } from "./intelligence";

export type Claim =
  | { type: "item"; id: string; label: string; labelEn: string }
  | { type: "quantity"; amount: number; unit: string }
  | { type: "time"; year: number; month: number; day: number; precision: number }
  | { type: "string"; text: string };

export type EntityData = {
  input: string;
  id: string;
  label: string;
  labelEn: string;
  description: string;
  descriptionEn: string;
  extract: string;
  articleUrl: string | null;
  wikidataUrl: string;
  langCount: number;
  articleLength: number | null;
  views30d: number | null;
  claims: Record<string, Claim[]>;
};

export type Mode = "logical" | "absurd";

export const NUMERIC_PROPS: { id: string; label: string }[] = [
  { id: "P1082", label: "عدد السكان" },
  { id: "P2046", label: "المساحة" },
  { id: "P2142", label: "إيرادات شباك التذاكر" },
  { id: "P2139", label: "الإيرادات" },
  { id: "P2218", label: "صافي الثروة" },
  { id: "P1128", label: "عدد الموظفين" },
  { id: "P2130", label: "التكلفة" },
  { id: "P2067", label: "الكتلة" },
  { id: "P2048", label: "الارتفاع" },
  { id: "P2043", label: "الطول" },
  { id: "P2049", label: "العرض" },
  { id: "P2044", label: "الارتفاع عن سطح البحر" },
  { id: "P2052", label: "السرعة" },
];

export const ITEM_PROPS: { id: string; label: string }[] = [
  { id: "P495", label: "بلد المنشأ" },
  { id: "P17", label: "الدولة" },
  { id: "P27", label: "الجنسية" },
  { id: "P106", label: "المهنة" },
  { id: "P136", label: "النوع الفني" },
  { id: "P176", label: "الشركة المصنّعة" },
  { id: "P178", label: "المطوّر" },
  { id: "P50", label: "المؤلف" },
  { id: "P57", label: "المخرج" },
  { id: "P36", label: "العاصمة" },
  { id: "P30", label: "القارة" },
  { id: "P462", label: "اللون" },
  { id: "P166", label: "الجوائز والتكريمات" },
  { id: "P1411", label: "الترشيحات" },
  { id: "P800", label: "الأعمال البارزة" },
  { id: "P112", label: "المؤسسون" },
  { id: "P127", label: "المالك" },
  { id: "P170", label: "المبدع" },
];

export const DATE_PROPS = ["P571", "P569", "P577"];
export const TYPE_PROP = "P31";

/** Every Wikidata property the fetcher needs to keep. */
export const ALL_PROPS = [
  TYPE_PROP,
  ...NUMERIC_PROPS.map((p) => p.id),
  ...ITEM_PROPS.map((p) => p.id),
  ...DATE_PROPS,
];

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function fmtNumber(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e12) return `${(n / 1e12).toFixed(1)} تريليون`;
  if (abs >= 1e9) return `${(n / 1e9).toFixed(1)} مليار`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(1)} مليون`;
  if (abs >= 1e4) return Math.round(n).toLocaleString("en-US");
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

/** Score two numbers on a 0-10 scale: the larger gets 10, the smaller loses 3 points per power of ten (at most 9, so a different value never ties). */
export function scorePair(a: number | null, b: number | null): [number, number] | null {
  if (a === null || b === null || a < 0 || b < 0) return null;
  if (a === 0 && b === 0) return null;
  if (a === b) return [10, 10];
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  const smallScore = small === 0 ? 0 : clamp(Math.round(10 - 3 * Math.log10(big / small)), 1, 9);
  return a > b ? [10, smallScore] : [smallScore, 10];
}

/** Deterministic hash (FNV-1a) so the "absurd" scores are stable for the same pair of names. */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function fmtTime(c: Extract<Claim, { type: "time" }>, nowYear: number): string {
  const mm = String(c.month).padStart(2, "0");
  const dd = String(c.day).padStart(2, "0");
  let base: string;
  if (c.year < 0) base = `${-c.year} ق.م`;
  else if (c.precision <= 9 || c.month === 0) base = String(c.year);
  else if (c.precision === 10 || c.day === 0) base = `${c.year}-${mm}`;
  else base = `${c.year}-${mm}-${dd}`;
  const age = nowYear - c.year;
  return c.year > 0 && age >= 1 ? `${base} (منذ ${age} سنة)` : base;
}

function itemsText(list: Claim[] | undefined): string | null {
  const labels = (list ?? [])
    .filter((c): c is Extract<Claim, { type: "item" }> => c.type === "item")
    .map((c) => c.label)
    .filter(Boolean)
    .slice(0, 2);
  return labels.length ? labels.join("، ") : null;
}

function quantityOf(list: Claim[] | undefined): Extract<Claim, { type: "quantity" }> | null {
  const q = (list ?? []).find((c): c is Extract<Claim, { type: "quantity" }> => c.type === "quantity");
  return q ?? null;
}

function dateOf(e: EntityData): Extract<Claim, { type: "time" }> | null {
  for (const p of DATE_PROPS) {
    const t = (e.claims[p] ?? []).find((c): c is Extract<Claim, { type: "time" }> => c.type === "time");
    if (t) return t;
  }
  return null;
}

const NA = "غير متوفر";

function shortDescription(e: EntityData): string {
  return e.description || e.descriptionEn || itemsText(e.claims[TYPE_PROP]) || "";
}

function typeText(e: EntityData): string {
  return itemsText(e.claims[TYPE_PROP]) ?? (e.description || e.descriptionEn || NA);
}

const EMOJIS: [RegExp, string][] = [
  [/penguin/, "🐧"],
  [/\bcat\b|felis|feline/, "🐱"],
  [/\bdog\b|canis/, "🐶"],
  [/football|soccer/, "⚽"],
  [/basketball/, "🏀"],
  [/film|movie/, "🎬"],
  [/television|tv series/, "📺"],
  [/album|song|single|musical|band/, "🎵"],
  [/video game/, "🎮"],
  [/smartphone|mobile phone|iphone|android/, "📱"],
  [/computer|laptop|software|application|operating system|programming|website/, "💻"],
  [/automobile|\bcar\b|vehicle|motorcycle|truck/, "🚗"],
  [/aircraft|airplane|airline/, "✈️"],
  [/planet|star\b|galaxy|astronomical|moon\b|black hole|solar system/, "🪐"],
  [/coffee|tea\b|drink|beverage|juice|soft drink/, "☕"],
  [/pizza|dish|food|meal|cuisine|bread|rice|dessert|snack/, "🍽️"],
  [/fruit|vegetable/, "🍎"],
  [/bird/, "🐦"],
  [/fish/, "🐟"],
  [/insect/, "🐞"],
  [/animal|mammal|species|taxon|genus|reptile/, "🐾"],
  [/plant|tree|flower/, "🌿"],
  [/desert/, "🏜️"],
  [/mountain|volcano/, "⛰️"],
  [/river|sea\b|ocean|lake/, "🌊"],
  [/day of the week|day of week/, "📅"],
  [/country|sovereign state/, "🌍"],
  [/city|town|municipality|capital/, "🏙️"],
  [/company|business|brand|enterprise|corporation|manufacturer/, "🏢"],
  [/human|person|footballer|actor|singer|politician|writer|scientist/, "🧑"],
];
const FALLBACK_EMOJIS = ["✨", "🎯", "🧩", "🎲", "🔮"];

export function pickEmoji(e: EntityData): string {
  const types = (e.claims[TYPE_PROP] ?? []).map((c) => (c.type === "item" ? c.labelEn : "")).join(" ");
  const hay = `${e.labelEn} ${types} ${e.descriptionEn}`.toLowerCase();
  for (const [re, em] of EMOJIS) if (re.test(hay)) return em;
  return FALLBACK_EMOJIS[hash(e.id) % FALLBACK_EMOJIS.length] ?? "✨";
}

function scoredRow(criterion: string, av: string, bv: string, s: [number, number] | null): Row {
  return { criterion, aValue: av, bValue: bv, aScore: s ? s[0] : null, bScore: s ? s[1] : null };
}

/** Rows built only from real, fetched facts. */
export function factRows(a: EntityData, b: EntityData, nowYear: number): Row[] {
  const rows: Row[] = [];

  rows.push(scoredRow("النوع", typeText(a), typeText(b), null));
  rows.push(
    scoredRow("الانتشار العالمي (عدد لغات ويكيبيديا)", String(a.langCount), String(b.langCount), scorePair(a.langCount, b.langCount)),
  );
  rows.push(
    scoredRow(
      "الاهتمام الحالي (مشاهدات ويكيبيديا آخر 30 يوماً)",
      a.views30d === null ? NA : fmtNumber(a.views30d),
      b.views30d === null ? NA : fmtNumber(b.views30d),
      scorePair(a.views30d, b.views30d),
    ),
  );
  rows.push(
    scoredRow(
      "حجم المحتوى المكتوب عنه (حرف في المقال)",
      a.articleLength === null ? NA : fmtNumber(a.articleLength),
      b.articleLength === null ? NA : fmtNumber(b.articleLength),
      null, // Article length measures documentation volume, not the entity's merit.
    ),
  );

  const extra: Row[] = [];
  const used = new Set<string>();

  // Pass 1: properties both sides have. Pass 2: properties only one side has.
  for (const pass of [1, 2] as const) {
    for (const p of NUMERIC_PROPS) {
      if (used.has(p.id) || extra.length >= 6) continue;
      const qa = quantityOf(a.claims[p.id]);
      const qb = quantityOf(b.claims[p.id]);
      if (pass === 1 && !(qa && qb)) continue;
      if (pass === 2 && !(qa || qb)) continue;
      const show = (q: typeof qa) => (q ? `${fmtNumber(q.amount)}${q.unit ? ` ${q.unit}` : ""}` : NA);
      used.add(p.id);
      extra.push(scoredRow(p.label, show(qa), show(qb), null));
    }
    for (const p of ITEM_PROPS) {
      if (used.has(p.id) || extra.length >= 6) continue;
      const ta = itemsText(a.claims[p.id]);
      const tb = itemsText(b.claims[p.id]);
      if (pass === 1 && !(ta && tb)) continue;
      if (pass === 2 && !(ta || tb)) continue;
      used.add(p.id);
      extra.push(scoredRow(p.label, ta ?? NA, tb ?? NA, null));
    }
    if (!used.has("date") && extra.length < 6) {
      const da = dateOf(a);
      const db = dateOf(b);
      if ((pass === 1 && da && db) || (pass === 2 && (da || db))) {
        used.add("date");
        extra.push(scoredRow("تاريخ البداية (ميلاد / تأسيس / إصدار)", da ? fmtTime(da, nowYear) : NA, db ? fmtTime(db, nowYear) : NA, null));
      }
    }
  }
  return [...rows, ...extra];
}

const ABSURD: { criterion: string; tiers: [string, string, string, string] }[] = [
  { criterion: "القدرة على النجاة من يوم الاثنين", tiers: ["ينهار قبل الإفطار", "يصمد حتى القهوة الثانية", "ينجو بصعوبة وبدون ابتسامة", "يعامل الاثنين كأنه سبت"] },
  { criterion: "مستوى الدراما", tiers: ["هادئ كقطعة جبن", "دراما خفيفة عند الضرورة", "يبكي في الإعلانات", "مسلسل تركي من 90 حلقة"] },
  { criterion: "فرصة الفوز في معركة وسائد", tiers: ["يستسلم من الوسادة الأولى", "يقاتل ثم ينام", "خصم محترم ومزعج", "بطل العالم بلا منازع"] },
  { criterion: "احتمال أن يتحول إلى ميم", tiers: ["لا أحد سيتذكره", "ميم داخل العائلة فقط", "ينتشر في المجموعات", "جاهز للانتشار العالمي"] },
  { criterion: "مدى إقناعه لجدتك بتناول طعام إضافي", tiers: ["جدتك تتجاهله", "تبتسم ولا تأكل", "تأكل نصف صحن", "تطبخ له وليمة كاملة"] },
];

/** Names of the built-in joke criteria, so an AI-written set can replace them. */
export const ABSURD_CRITERIA = new Set(ABSURD.map((c) => c.criterion));

export function absurdRows(a: EntityData, b: EntityData, nowYear: number): Row[] {
  const real = factRows(a, b, nowYear).slice(0, 3);
  const fun = ABSURD.map((c) => {
    const sa = hash(`${a.id}|${c.criterion}`) % 11;
    let sb = hash(`${b.id}|${c.criterion}`) % 11;
    // Avoid constant ties so the table stays fun.
    if (sb === sa) sb = (sb + 3) % 11;
    const tier = (s: number) => c.tiers[Math.min(3, Math.floor(s / 2.5))] ?? "";
    return { criterion: c.criterion, aValue: tier(sa), bValue: tier(sb), aScore: sa, bScore: sb } satisfies Row;
  });
  return [...real, ...fun];
}

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!؟?۔])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const VAGUE = /(قد\s+)?(يشير|تشير|يُشير|تُشير|يعني|تعني|يقصد|قد يقصد)\s+(هذا\s+)?(المصطلح|الاسم|اللفظ)?|may refer to|can refer to|disambiguation/i;

export function pickFunFact(e: EntityData): string {
  const ss = sentences(e.extract).filter((s) => !VAGUE.test(s));
  const good = ss.find((s, i) => i > 0 && s.length >= 40 && s.length <= 220) ?? ss[0] ?? "";
  const text = good.length > 220 ? `${good.slice(0, 217)}…` : good;
  return text || shortDescription(e) || `لا توجد معلومة طريفة عن ${e.label} في المصادر المتاحة.`;
}

function totals(rows: Row[]): [number, number] {
  return [
    rows.reduce((s, r) => s + (r.aScore ?? 0), 0),
    rows.reduce((s, r) => s + (r.bScore ?? 0), 0),
  ];
}

export function buildComparison(a: EntityData, b: EntityData, mode: Mode, nowYear = new Date().getFullYear()): Comparison {
  const rows = mode === "absurd" ? absurdRows(a, b, nowYear) : factRows(a, b, nowYear);
  const [ta, tb] = totals(rows);
  const winner: "a" | "b" | "tie" = ta === tb ? "tie" : ta > tb ? "a" : "b";
  const win = winner === "a" ? a : b;
  const lose = winner === "a" ? b : a;
  const [wt, lt] = winner === "a" ? [ta, tb] : [tb, ta];

  // Criterion where the winner leads by the widest margin.
  let best = "";
  let bestDiff = 0;
  for (const r of rows) {
    if (r.aScore === null || r.bScore === null) continue;
    const d = winner === "a" ? r.aScore - r.bScore : r.bScore - r.aScore;
    if (d > bestDiff) {
      bestDiff = d;
      best = r.criterion;
    }
  }

  const seed = hash(`${a.id}|${b.id}`);
  let verdict: string;
  if (winner === "tie") {
    verdict =
      mode === "absurd"
        ? `تعادل تاريخي بين «${a.label}» و«${b.label}»! لجنة التحكيم ما زالت تبحث عن قطعة حلوى لفضّ الاشتباك.`
        : `تعادل بين «${a.label}» و«${b.label}» بمجموع ${ta} نقطة لكل منهما حسب البيانات المتاحة.`;
  } else if (mode === "absurd") {
    const t = [
      `بعد تحليل علمي مشكوك فيه، يحصل «${win.label}» على لقب بطل العالم${best ? ` في «${best}»` : ""}، بينما يكتفي «${lose.label}» بالتصفيق من بعيد.`,
      `أعلنت لجنة التحكيم، بعد مداولات بين وجبتين، فوز «${win.label}» بـ${wt} نقطة مقابل ${lt} لـ«${lose.label}».`,
      `«${win.label}» يفوز${best ? ` بفضل «${best}»` : ""}، و«${lose.label}» يعدكم بالثأر يوم الأربعاء.`,
    ];
    verdict = t[seed % t.length] ?? t[0] ?? "";
  } else {
    verdict = `يتفوق «${win.label}» بمجموع ${wt} نقطة مقابل ${lt} لـ«${lose.label}»${best ? `، وأوضح تفوق له في «${best}»` : ""}. النتيجة مبنية على بيانات ويكي داتا وإحصاءات ويكيبيديا، وقد تختلف حسب المعيار الذي يهمك.`;
  }

  const da = shortDescription(a);
  const db = shortDescription(b);
  const intro = `مواجهة بين «${a.label}»${da ? ` (${da})` : ""} و«${b.label}»${db ? ` (${db})` : ""}.`;

  const sources: { title: string; url: string }[] = [];
  for (const e of [a, b]) {
    if (e.articleUrl) sources.push({ title: `ويكيبيديا: ${e.label}`, url: e.articleUrl });
    sources.push({ title: `ويكي داتا: ${e.label}`, url: e.wikidataUrl });
  }

  return {
    a: { name: a.label, emoji: pickEmoji(a), tagline: shortDescription(a) || typeText(a) },
    b: { name: b.label, emoji: pickEmoji(b), tagline: shortDescription(b) || typeText(b) },
    intro,
    rows,
    verdict,
    winner,
    funFact: pickFunFact(winner === "tie" ? a : win),
    sources,
    writer: "facts",
    intelligence: analyzePair(a, b, rows),
  };
}
