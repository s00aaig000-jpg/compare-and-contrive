// Optional AI "writer": takes the real facts fetched from Wikidata/Wikipedia and asks a FREE-tier model
// to write a lively Arabic comparison. It never searches the web itself (cheap, few tokens), it never
// uses the Lovable AI gateway (no Lovable credits), and any failure returns null so the caller falls
// back to the plain fact engine. Keys are read from server secrets; without a key this does nothing.
import type { Comparison, Row } from "./compare-types";
import { factRows, type EntityData, type Mode } from "./compare-engine";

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

type Parsed = {
  a: { emoji: string | null; tagline: string };
  b: { emoji: string | null; tagline: string };
  intro: string;
  rows: Row[];
  verdict: string;
  funFact: string;
  winner: "a" | "b" | "tie";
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

export function validate(raw: unknown): Parsed | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? clean(v).slice(0, max) : "");
  const side = (v: unknown) => {
    const s = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
    const emoji = typeof s.emoji === "string" ? (EMOJI_RE.exec(s.emoji)?.[0] ?? null) : null;
    return { emoji, tagline: str(s.tagline, 70) };
  };

  const rows: Row[] = [];
  for (const r of (Array.isArray(o.rows) ? o.rows : []).slice(0, 10)) {
    if (!r || typeof r !== "object") continue;
    const x = r as Record<string, unknown>;
    const criterion = str(x.criterion, 70);
    const aValue = str(x.aValue, 140);
    const bValue = str(x.bValue, 140);
    const sa = Number(x.aScore);
    const sb = Number(x.bScore);
    if (!criterion || !aValue || !bValue || !Number.isFinite(sa) || !Number.isFinite(sb)) continue;
    rows.push({ criterion, aValue, bValue, aScore: Math.max(0, Math.min(10, Math.round(sa))), bScore: Math.max(0, Math.min(10, Math.round(sb))) });
  }
  if (rows.length < 5) return null;

  const intro = str(o.intro, 400);
  const verdict = str(o.verdict, 500);
  const funFact = str(o.funFact, 300);
  if (intro.length < 10 || verdict.length < 10 || funFact.length < 10) return null;

  const winner = o.winner === "a" || o.winner === "b" || o.winner === "tie" ? o.winner : null;
  if (!winner) return null;
  return { a: side(o.a), b: side(o.b), intro, rows, verdict, funFact, winner };
}

function buildMessages(a: EntityData, b: EntityData, mode: Mode, nowYear: number) {
  const facts = factRows(a, b, nowYear).map((r) => ({ criterion: r.criterion, a: r.aValue, b: r.bValue }));
  const data = {
    a: { name: a.label, description: a.description || a.descriptionEn, about: a.extract.slice(0, 450) },
    b: { name: b.label, description: b.description || b.descriptionEn, about: b.extract.slice(0, 450) },
    facts,
  };
  const style =
    mode === "logical"
      ? "مقارنة منطقية ومفيدة وممتعة القراءة: معايير حقيقية يهتم بها الناس، وقيم مبنية على الحقائق المعطاة."
      : "مقارنة ساخرة وغير منطقية ومضحكة: اخترع معايير عبثية ذكية (مثل النجاة من يوم الاثنين أو مستوى الدراما) وقيماً طريفة، مع إدخال حقائق حقيقية من المعطيات حيث تناسب.";
  const system =
    "أنت كاتب عربي خفيف الظل متخصص في المقارنات الطريفة. تكتب بلهجة بيضاء حيوية وجمل قصيرة. تعتمد على الحقائق المعطاة فقط ولا تخترع أرقاماً أو تواريخ. ترد بكائن JSON واحد فقط بلا أي نص خارجه.";
  const user = `قارن بين العنصرين التاليين. ${style}

المعطيات (حقائق حقيقية من ويكيبيديا وويكي داتا):
${JSON.stringify(data)}

أرجع JSON بهذا الشكل بالضبط:
{"a":{"emoji":"🐱","tagline":"وصف قصير جذاب"},"b":{"emoji":"🐶","tagline":"..."},"intro":"جملتان تقدمان المواجهة بحماس","rows":[{"criterion":"اسم المعيار","aValue":"قيمة قصيرة فيها شخصية","bValue":"...","aScore":7,"bScore":5}],"verdict":"حكم نهائي من 2-3 جمل","winner":"a","funFact":"معلومة طريفة حقيقية من المعطيات"}

القواعد:
- من 6 إلى 9 صفوف. القيمة أقل من 12 كلمة ومميزة، ولا تكرر نفس الصياغة بين الصفوف.
- الدرجات أعداد صحيحة من 0 إلى 10 تعكس الحقائق (أو تعكس الطرافة في النمط الساخر).
- winner هو الطرف الذي مجموع درجاته أكبر ("tie" عند التساوي). اجمع الدرجات وتأكد أن verdict يطابقها.
- ممنوع عبارات مثل "يشير البحث" و"تشير المصادر" و"بحسب المعلومات". اكتب كأنك إنسان يعرف الموضوع.
- لا روابط ولا تنسيق markdown داخل النصوص. كل النصوص بالعربية.`;
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

async function callProvider(p: Provider, messages: unknown[]): Promise<string | null> {
  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.apiKey}` },
    body: JSON.stringify({
      model: p.model,
      messages,
      temperature: 0.85,
      max_tokens: 3000, // thinking models count reasoning tokens against this budget
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(25000),
  });
  // 404 usually means the model name is not available for this key; skip it for a while too.
  if ([402, 403, 404, 429].includes(res.status)) {
    cooldown.set(p.name, Date.now() + COOLDOWN_MS);
    return null;
  }
  if (!res.ok) return null;
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return j.choices?.[0]?.message?.content ?? null;
}

/** Returns the AI-written comparison merged onto `base`, or null if AI is not configured / failed / looked wrong. */
export async function writeWithAi(
  a: EntityData,
  b: EntityData,
  mode: Mode,
  base: Comparison,
  env: Env = defaultEnv(),
  nowYear = new Date().getFullYear(),
): Promise<Comparison | null> {
  const providers = getProviders(env).filter((p) => (cooldown.get(p.name) ?? 0) < Date.now());
  if (!providers.length) return null;
  const messages = buildMessages(a, b, mode, nowYear);

  for (const p of providers) {
    try {
      const text = await callProvider(p, messages);
      if (!text) continue;
      const parsed = validate(parseAiText(text));
      if (!parsed) continue;

      const ta = parsed.rows.reduce((s, r) => s + (r.aScore ?? 0), 0);
      const tb = parsed.rows.reduce((s, r) => s + (r.bScore ?? 0), 0);
      const computed: "a" | "b" | "tie" = ta === tb ? "tie" : ta > tb ? "a" : "b";
      // The verdict must agree with the scores shown, otherwise the page would contradict itself.
      if (computed !== parsed.winner) continue;

      return {
        a: { name: base.a.name, emoji: parsed.a.emoji ?? base.a.emoji, tagline: parsed.a.tagline || base.a.tagline },
        b: { name: base.b.name, emoji: parsed.b.emoji ?? base.b.emoji, tagline: parsed.b.tagline || base.b.tagline },
        intro: parsed.intro,
        // Keep evidence, scores and factual claims from the deterministic engine.
        // The language model may improve presentation, but must not invent comparison data.
        rows: base.rows,
        verdict: base.verdict,
        winner: base.winner,
        funFact: base.funFact,
        sources: base.sources,
        writer: "ai",
      };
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
