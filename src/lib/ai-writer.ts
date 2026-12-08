// Optional AI "analyst": takes the real facts fetched from Wikidata/Wikipedia and asks a FREE-tier model
// to THINK about the pair (what actually matters when choosing between them), then write lively Arabic
// "insight" boxes with scores and a one-line reason each. The boxes are labelled as AI estimates in the UI
// and are kept apart from the documented fact rows. Numbers that are not in the supplied facts are rejected.
// It never uses the Lovable AI gateway (no Lovable credits) and any failure returns null, so the caller falls
// back to the plain fact engine. Keys are read from server secrets; without a key this does nothing.
import type { Comparison, Row } from "./compare-types";
import { ABSURD_CRITERIA, factRows, type EntityData, type Mode } from "./compare-engine";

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
  factNotes: { criterion: string; note: string }[];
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

export type ValidateOptions = { corpus?: string; existing?: Set<string>; factCriteria?: string[] };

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
  for (const r of (Array.isArray(o.rows) ? o.rows : []).slice(0, 10)) {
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
  if (rows.length < 4) return null;
  // A table where every box is a draw is useless: ask for another provider/try.
  if (rows.every((r) => r.aScore === r.bScore)) return null;

  const intro = str(o.intro, 400);
  if (intro.length < 10 || BANNED.test(intro)) return null;
  const factCriteria = new Set(opts.factCriteria ?? []);
  const factNotes = (Array.isArray(o.factNotes) ? o.factNotes : [])
    .slice(0, 16)
    .flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const x = item as Record<string, unknown>;
      const criterion = str(x.criterion, 90);
      const note = str(x.note, 180);
      if (!factCriteria.has(criterion) || note.length < 12 || BANNED.test(note)) return [];
      if (opts.corpus !== undefined && !numbersGrounded(note, opts.corpus)) return [];
      return [{ criterion, note }];
    });
  return { a: side(o.a), b: side(o.b), intro, rows: rows.slice(0, 8), factNotes };
}

function buildMessages(a: EntityData, b: EntityData, mode: Mode, nowYear: number, nonce = "") {
  const facts = factRows(a, b, nowYear).map((r) => ({ criterion: r.criterion, a: r.aValue, b: r.bValue }));
  const data = {
    a: { name: a.label, description: a.description || a.descriptionEn, about: a.extract.slice(0, 600) },
    b: { name: b.label, description: b.description || b.descriptionEn, about: b.extract.slice(0, 600) },
    facts,
  };
  const style =
    mode === "logical"
      ? `المطلوب: تحليل منطقي ذكي ومفيد. اختر معايير يهتم بها شخص حقيقي يوازن بين هذين العنصرين فعلاً (مثلاً لسيارتين: "التكلفة على المدى الطويل" و"الراحة في الرحلات الطويلة"؛ لمشروبين: "الطقس المناسب" و"أثر الكافيين"؛ للاعبين: "الحسم في اللحظات الكبرى")، لا معايير عامة مثل "الجودة" أو "الشهرة".`
      : `المطلوب: مقارنة ساخرة ومضحكة وعبثية بعبقرية. اخترع معايير طريفة مفصّلة على هذين العنصرين تحديداً، وتخيّل مواقف وسيناريوهات مضحكة (مثل: "من يتعامل مع طابور لا ينتهي؟" أو "من يحافظ على هدوئه وسط فوضى مفاجئة؟")، واجعل القيم نكات قصيرة ذكية، مع الاستفادة من حقائق حقيقية من المعطيات حيث تعطي الطرفة قوة.`;
  const system =
    "أنت كاتب ومحلل عربي كوميدي ذكي. لا توجد عندك نبرة جادة جافة: حتى الحقيقة الموثقة ترويها بخفة دم وتشبيه مناسب للعنصرين، من دون تغيير معناها. ابتكر في كل مرة زوايا وصياغات جديدة ولا تستخدم نكاتاً محفوظة أو افتتاحيات عامة. افصل الحقائق عن التقييمات وعن المقاييس الخيالية بوضوح. لا تختلق أرقاماً أو تواريخ أو جوائز أو ممتلكات أو أسماء غير موجودة في البيانات. أخرج JSON فقط.";
  const user = `قارن بين العنصرين التاليين.

${style}

رقم تنويع هذه الجولة: ${nonce || "جولة جديدة"}. تجنب الصياغة النمطية وغيّر زاوية السرد والتشبيهات كل مرة.

المعطيات (حقائق موثّقة من ويكيبيديا وويكي داتا):
${JSON.stringify(data)}

فكّر خطوة بخطوة قبل الكتابة:
1) ما فئة هذه المقارنة؟ وما الذي يهم فعلاً من يختار بينهما؟ وما أذكى زاوية وأطرفها؟
2) اختر 5 إلى 7 معايير مختلفة تماماً عن بعضها ومتنوعة (لا تكرر الفكرة نفسها بصيغ مختلفة).
3) لكل معيار قيّم كل طرف بدرجة من 0 إلى 10 بصدق، واجعل الفروق مفسَّرة وممتعة.
4) أضف factNotes: تعليقاً خفيفاً ومخصصاً لكل حقيقة من قائمة الحقائق، مستخدماً اسم المعيار حرفياً. اجعل التعليق نكتة على المعلومة المعروضة فقط، ولا تضف حقيقة أو سبباً أو أثراً جديداً.

أرجع JSON بهذا الشكل بالضبط:
{"analysis":"ملاحظاتك التحليلية (لن تُعرض)","a":{"emoji":"🐱","tagline":"وصف قصير طريف"},"b":{"emoji":"🐶","tagline":"..."},"intro":"افتتاحية خاصة بالعنصرين","factNotes":[{"criterion":"اسم معيار موجود حرفياً في البيانات","note":"تعليق طريف لا يغيّر الحقيقة"}],"rows":[{"criterion":"معيار ذكي خاص بهذه المواجهة","aValue":"حكم قصير فيه شخصية","bValue":"...","aScore":7,"bScore":5,"note":"تعليق يفسر الفارق"}]}

القواعد:
- قيمة كل طرف من 4 إلى 14 كلمة، فيها شخصية وطرافة مرتبطة بطبيعة العنصر، وليست وصفاً جافاً.
- علّق على الحقائق نفسها بخفة دم في factNotes، لكن لا تسخر من الضحايا أو المآسي أو الفئات الحساسة.
- لكل طرف نقطة قوة واحدة على الأقل، ولا يفوز أحدهما في كل المعايير. الدرجات المتساوية في أكثر من معيارين ممنوعة.
- لا تذكر رقماً من خانتين فأكثر إلا إذا كان موجوداً في المعطيات. استخدم أوصافاً مثل "أكثر" و"أقل" و"أسرع" بدل الأرقام المخترعة.
- ممنوع عبارات مثل "يشير البحث" و"تشير المصادر" و"بحسب المعلومات". اكتب كأنك إنسان خبير يعرف الموضوع.
- لا روابط ولا markdown. كل النصوص بالعربية.`;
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

const total = (rows: Row[], k: "aScore" | "bScore") => rows.reduce((s, r) => s + (r[k] ?? 0), 0);

/**
 * Adds the AI insight boxes to the engine's comparison and recomputes the winner from ALL scored boxes.
 * Documented fact rows keep their values and receive pair-specific humorous notes; in hybrid mode the built-in
 * playful rows are replaced by AI-generated pair-specific criteria.
 */
export function mergeInsights(base: Comparison, parsed: Parsed, mode: Mode): Comparison {
  const notes = new Map(parsed.factNotes.map((item) => [item.criterion, item.note]));
  const baseRows = (mode === "absurd" ? base.rows.filter((r) => r.source !== "playful" && !ABSURD_CRITERIA.has(r.criterion)) : base.rows)
    .map((r) => ({ ...r, source: "fact" as const, note: notes.get(r.criterion) ?? r.note }));
  const rows = [...parsed.rows, ...baseRows];
  const ta = total(rows, "aScore");
  const tb = total(rows, "bScore");
  const winner: "a" | "b" | "tie" = ta === tb ? "tie" : ta > tb ? "a" : "b";
  return {
    a: { name: base.a.name, emoji: parsed.a.emoji ?? base.a.emoji, tagline: parsed.a.tagline || base.a.tagline },
    b: { name: base.b.name, emoji: parsed.b.emoji ?? base.b.emoji, tagline: parsed.b.tagline || base.b.tagline },
    intro: parsed.intro,
    rows,
    verdict: base.verdict, // replaced afterwards by the literary verdict writer
    winner,
    funFact: base.funFact, // always a real sentence from Wikipedia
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
      const parsed = validate(parseAiText(text), { corpus, existing, factCriteria: base.rows.filter((row) => row.source !== "playful").map((row) => row.criterion) });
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
