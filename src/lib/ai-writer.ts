// Optional AI "analyst": takes the real facts fetched from Wikidata/Wikipedia and asks a FREE-tier model
// to THINK about the pair (what actually matters when choosing between them), then write lively Arabic
// analytical rounds with estimated scores and short reasons. The boxes are labelled as AI estimates in the UI
// and are kept apart from the documented fact rows. Numbers that are not in the supplied facts are rejected.
// It never uses the Lovable AI gateway (no Lovable credits) and any failure returns null, so the caller falls
// back to the plain fact engine. Keys are read from server secrets; without a key this does nothing.
import type { Comparison, Row } from "./compare-types";
import { countRoundPoints, factRows, type EntityData, type Mode } from "./compare-engine";
import { analyzePair } from "./intelligence";
import { getFacetCandidates } from "./comparison-facets";

type Env = Record<string, string | undefined>;
type Provider = { name: string; baseUrl: string; apiKey: string; model: string };

function defaultEnv(): Env {
  return (globalThis as { process?: { env?: Env } }).process?.env ?? {};
}

/** Providers in the order they are tried. Only the ones with a key are used. */
export function getProviders(env: Env = defaultEnv()): Provider[] {
  const list: Provider[] = [];
  if (env.GROQ_API_KEY)
    list.push({ name: "groq", baseUrl: "https://api.groq.com/openai/v1", apiKey: env.GROQ_API_KEY, model: env.GROQ_MODEL || "openai/gpt-oss-20b" });
  if (env.GEMINI_API_KEY)
    list.push({
      name: "gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    });
  if (env.OPENROUTER_API_KEY)
    list.push({ name: "openrouter", baseUrl: "https://openrouter.ai/api/v1", apiKey: env.OPENROUTER_API_KEY, model: env.OPENROUTER_MODEL || "openai/gpt-oss-20b:free" });
  return list;
}

// After a rate-limit/quota error, skip that provider for a while so users don't wait for a doomed call.
const cooldown = new Map<string, number>();
const COOLDOWN_MS = 5 * 60 * 1000;

export function clean(t: string): string {
  return t
    .replace(/\(?\[[^\]]*\]\([^)]*\)\)?/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/【[^】]*】/g, "")
    .replace(/\[\d+\]/g, "")
    .replace(/[*_`#]+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const EMOJI_RE = /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*/u;
const BANNED = /يشير البحث|تشير المصادر|بحسب المعلومات|حسب المعلومات المتاحة|as an ai|كنموذج لغوي/i;

type Parsed = {
  a: { emoji: string | null; tagline: string };
  b: { emoji: string | null; tagline: string };
  intro: string;
  rows: Row[];
};

export function parseAiText(text: string): unknown {
  const stripped = text.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(stripped.slice(start, end + 1));
  } catch {
    return null;
  }
}

const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const normalize = (s: string) => toLatinDigits(s).replace(/(?<=\d)[,.،٬](?=\d)/g, "");

/** True when every number with 2+ digits in `text` also appears in the supplied facts (no invented figures). */
export function numbersGrounded(text: string, corpus: string): boolean {
  const nums = normalize(text).match(/\d{2,}/g) ?? [];
  if (!nums.length) return true;
  const haystack = normalize(corpus);
  return nums.every((n) => haystack.includes(n));
}

export type ValidateOptions = { corpus?: string; existing?: Set<string> };

export function validate(raw: unknown, opts: ValidateOptions = {}): Parsed | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? clean(v).slice(0, max) : "");
  const side = (v: unknown) => {
    const s = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
    const emoji = typeof s.emoji === "string" ? (EMOJI_RE.exec(s.emoji)?.[0] ?? null) : null;
    return { emoji, tagline: str(s.tagline, 70) };
  };

  const rows: Row[] = [];
  const seen = new Set<string>(opts.existing ?? []);
  for (const r of (Array.isArray(o.rows) ? o.rows : []).slice(0, 20)) {
    if (!r || typeof r !== "object") continue;
    const x = r as Record<string, unknown>;
    const criterion = str(x.criterion, 70);
    const aValue = str(x.aValue, 140);
    const bValue = str(x.bValue, 140);
    const note = str(x.note, 200);
    const sa = Number(x.aScore);
    const sb = Number(x.bScore);
    if (criterion.length < 3 || !aValue || !bValue || !Number.isFinite(sa) || !Number.isFinite(sb)) continue;
    if (seen.has(criterion)) continue;
    const all = `${criterion} ${aValue} ${bValue} ${note}`;
    if (BANNED.test(all)) continue;
    if (opts.corpus !== undefined && !numbersGrounded(`${aValue} ${bValue} ${note}`, opts.corpus)) continue;
    seen.add(criterion);
    rows.push({
      criterion,
      aValue,
      bValue,
      aScore: Math.max(0, Math.min(10, Math.round(sa))),
      bScore: Math.max(0, Math.min(10, Math.round(sb))),
      source: "ai",
      ...(note ? { note } : {}),
    });
  }
  if (rows.length < 10) return null;
  // A table where every box is a draw is useless: ask for another provider/try.
  if (rows.every((r) => r.aScore === r.bScore)) return null;

  const intro = str(o.intro, 400);
  if (intro.length < 10 || BANNED.test(intro)) return null;
  return { a: side(o.a), b: side(o.b), intro, rows: rows.slice(0, 20) };

}

function buildMessages(a: EntityData, b: EntityData, _mode: Mode, nowYear: number, nonce = "") {
  const facts = factRows(a, b, nowYear).map((r) => ({ criterion: r.criterion, a: r.aValue, b: r.bValue }));
  const pair = analyzePair(a, b, []);
  const facets = getFacetCandidates(pair.aKind, pair.bKind);
  const data = {
    a: { name: a.label, description: a.description || a.descriptionEn, about: a.extract.slice(0, 600) },
    b: { name: b.label, description: b.description || b.descriptionEn, about: b.extract.slice(0, 600) },
    facts,
    comparisonFacetBank: facets.map(({ id, title, question, aliases, crossDomainLens, caution }) => ({ id, title, question, aliases, crossDomainLens, caution })),
  };
  const style = "المطلوب بطاقة من 10 إلى 20 جولة حسم بمعايير مختلفة ومخصصة لطبيعة العنصرين؛ لا نكات ولا مقاييس عبثية ولا أحكاماً عامة."; 
  const system = "أنت محلل عربي دقيق. ابدأ من الحقائق المقدمة، ثم ابنِ تقديرات مقارنة معلنة بوضوح. لا تختلق حقائق أو أرقاماً أو جوائز أو إنجازات أو ممتلكات. لا تعتبر كبر الحجم أو الوزن أو السكان أفضلية تلقائية، ولا تمنح نقطة إذا لم يوجد أساس معقول."; 
  const user = [
    "ابنِ بطاقة حسم بين العنصرين التاليين.",
    style,
    "معرّف تنويع الصياغة: " + (nonce || "جولة جديدة"),
    "بنك أوجه المقارنة المرنة (100 وجه) والحقائق المتاحة من ويكيبيديا وويكي داتا:",
    JSON.stringify(data),
    "اختر من بنك أوجه المقارنة المرفق 10 إلى 20 وجهاً مناسباً فقط. البنك يحتوي أسئلة مرنة وصيغاً بديلة؛ طابق المعنى لا الكلمات الحرفية، ويمكن استخدام مؤشر بديل إذا كان يؤدي الغرض نفسه.",
    "إذا كان الطرفان من نوعين مختلفين، فاختر عدسة مشتركة عادلة. مثال: عند مقارنة دولة بشركة، يمكن مقارنة الناتج المحلي الإجمالي للدولة بإيرادات الشركة كمؤشرين لحجم النشاط الاقتصادي، لكن اذكر بوضوح أنهما ليسا مقياساً متماثلاً ولا تقارن رقميهما وكأنهما الشيء نفسه.",
    "لا تستخدم معياراً إلا إذا وجدت قيمة أو دليلاً ذا صلة لكل طرف. إذا كان البديل غير مكافئ تماماً، اشرح الفارق وحدود المقارنة في note. لا تعتبر غياب المعلومة خسارة، ولا تمنح نقطة لمجرد كبر الرقم.",
    "كل معيار مختار يجب أن يتبع أحد عناوين البنك أو يكون إعادة صياغة واضحة له؛ لا تخترع معياراً خارج البنك إلا عند ضرورة واضحة ومسنودة بالحقائق.",
    "أعطِ كل طرف قيمة قصيرة ودرجة تقديرية من 0 إلى 10 لكل معيار. الدرجة تقدير تحليلي وليست حقيقة موثقة.",
    "اشرح سبب الدرجة وحدودها في note، واعترف بالتعادل عندما لا توجد أفضلية واضحة.",
    "لا تضف أرقاماً أو تواريخ أو جوائز غير موجودة في الحقائق. لا تعتبر غياب المعلومة ضعفاً.",
    "لا تكرر وجهين متشابهين حتى لو اختلفت الكلمات. لا تخلط الإيرادات مع الناتج المحلي أو الثروة أو الميزانية دون تسمية المؤشر الصحيح وشرح الفرق.",
    "أرجع JSON فقط بالشكل: {a:{emoji,tagline},b:{emoji,tagline},intro,rows:[{criterion,aValue,bValue,aScore,bScore,note}]}.",
    "يجب أن تضم rows من 10 إلى 20 معياراً صالحاً؛ إن تعذّر ذلك فلا تخترع معايير شكلية.",
    "لا تستخدم الفكاهة أو النكات أو المقاييس العبثية داخل معايير التقييم. اكتب بالعربية الواضحة دون روابط أو markdown."
  ].join("\n\n");
  return {
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    // Only the real facts count as grounding for numbers, never the instructions themselves.
    corpus: JSON.stringify(data),
  };
}

function reasoningExtras(p: Provider): Record<string, unknown> {
  // Ask thinking-capable models to reason. If the chosen model rejects the parameter, the call is retried without it.
  if (p.name === "groq" || p.name === "gemini") return { reasoning_effort: "medium" };
  return {};
}

async function post(p: Provider, messages: unknown[], extra: Record<string, unknown>): Promise<Response> {
  return fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.apiKey}` },
    body: JSON.stringify({
      model: p.model,
      messages,
      temperature: 0.9,
      max_tokens: 4500, // thinking models count reasoning tokens against this budget
      response_format: { type: "json_object" },
      ...extra,
    }),
    signal: AbortSignal.timeout(28000),
  });
}

async function callProvider(p: Provider, messages: unknown[]): Promise<string | null> {
  const extra = reasoningExtras(p);
  let res = await post(p, messages, extra);
  if (res.status === 400 && Object.keys(extra).length) res = await post(p, messages, {});
  // 404 usually means the model name is not available for this key; skip it for a while too.
  if ([402, 403, 404, 429].includes(res.status)) {
    cooldown.set(p.name, Date.now() + COOLDOWN_MS);
    return null;
  }
  if (!res.ok) return null;
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return j.choices?.[0]?.message?.content ?? null;
}

/**
 * Adds the AI insight boxes to the engine's comparison and recomputes the winner from ALL scored boxes.
 * Documented fact rows keep their values and appear first; AI rows are clearly labelled analytical estimates.
 */
export function mergeInsights(base: Comparison, parsed: Parsed, _mode: Mode): Comparison {
  const factualRows = base.rows.map((row) => ({ ...row, source: "fact" as const }));
  const rows = [...factualRows, ...parsed.rows];
  const points = countRoundPoints(rows);
  const winner: "a" | "b" | "tie" = points.a === points.b ? "tie" : points.a > points.b ? "a" : "b";
  return {
    a: { name: base.a.name, emoji: parsed.a.emoji ?? base.a.emoji, tagline: parsed.a.tagline || base.a.tagline },
    b: { name: base.b.name, emoji: parsed.b.emoji ?? base.b.emoji, tagline: parsed.b.tagline || base.b.tagline },
    intro: parsed.intro,
    rows,
    verdict: base.verdict,
    winner,
    funFact: base.funFact,
    sources: base.sources,
    writer: "ai",
    ...(base.intelligence ? { intelligence: base.intelligence } : {}),
  };
}

/** Returns the base comparison enriched with AI insight boxes, or null if AI is not configured / failed / looked wrong. */
export async function writeWithAi(
  a: EntityData,
  b: EntityData,
  mode: Mode,
  base: Comparison,
  env: Env = defaultEnv(),
  nowYear = new Date().getFullYear(),
  nonce = "",
): Promise<Comparison | null> {
  const providers = getProviders(env).filter((p) => (cooldown.get(p.name) ?? 0) < Date.now());
  if (!providers.length) return null;
  const { messages, corpus } = buildMessages(a, b, mode, nowYear, nonce);
  const existing = new Set(base.rows.map((r) => r.criterion));

  for (const p of providers) {
    try {
      const text = await callProvider(p, messages);
      if (!text) continue;
      const parsed = validate(parseAiText(text), { corpus, existing });
      if (!parsed) continue;
      return mergeInsights(base, parsed, mode);
    } catch {
      // timeout / network error: try the next provider
    }
  }
  return null;
}

/** Test helper. */
export function resetCooldowns() {
  cooldown.clear();
}
