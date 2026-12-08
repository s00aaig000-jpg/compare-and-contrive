import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Award, Copy, Dices, ExternalLink, Loader2, Scale, Shuffle, Sparkles } from "lucide-react";
import { compareItems } from "@/lib/compare.functions";
import type { Comparison } from "@/lib/compare-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "قارِن — مقارنة أي شيء بأي شيء" },
      { name: "description", content: "اكتب أي عنصرين، ونبحث في الإنترنت ونصنع لك مقارنة مفصلة منطقية أو عبثية في جدول أنيق." },
      { property: "og:title", content: "قارِن — مقارنة أي شيء بأي شيء" },
      { property: "og:description", content: "مقارنات منطقية أو مضحكة بين أي شيئين، مبنية على معلومات من الإنترنت." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const IDEAS: [string, string][] = [
  ["القهوة", "الشاي"],
  ["القطط", "الكلاب"],
  ["آيفون", "سامسونج"],
  ["البطريق", "الثلاجة"],
  ["ميسي", "رونالدو"],
  ["الكبسة", "البيتزا"],
  ["يوم الاثنين", "الثقب الأسود"],
  ["الصحراء", "القمر"],
];

type Mode = "logical" | "absurd";

function Index() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [mode, setMode] = useState<Mode>("logical");
  const [result, setResult] = useState<Comparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const compare = useServerFn(compareItems);
  const m = useMutation({
    mutationFn: (v: { a: string; b: string; mode: Mode }) => compare({ data: v }),
    onSuccess: (r) => {
      setError(r.error);
      setResult(r.result);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: () => setError("تعذّر الاتصال، حاول مرة أخرى."),
  });

  const run = (x = a, y = b, md = mode) => {
    if (!x.trim() || !y.trim()) return;
    setError(null);
    m.mutate({ a: x.trim(), b: y.trim(), mode: md });
  };

  const random = () => {
    const pick = IDEAS[Math.floor(Math.random() * IDEAS.length)];
    if (!pick) return;
    setA(pick[0]);
    setB(pick[1]);
  };

  return (
    <div dir="rtl" className="app-bg min-h-screen font-sans text-foreground">
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-8">
        <header className="mb-8 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <div className="glass flex size-11 items-center justify-center rounded-2xl">
            <Scale className="size-5 text-primary" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl font-extrabold tracking-tight">قارِن</h1>
            <p className="text-sm text-muted-foreground">أي شيء ضد أي شيء — بمنطق أو بجنون</p>
          </div>
          {result ? (
            <button aria-label="مقارنة جديدة" onClick={() => setResult(null)} className="glass flex size-11 items-center justify-center rounded-2xl">
              <ArrowLeft className="size-5" />
            </button>
          ) : (
            <button aria-label="فكرة عشوائية" onClick={random} className="glass flex size-11 items-center justify-center rounded-2xl">
              <Dices className="size-5" />
            </button>
          )}
        </header>

        {result ? (
          <Result r={result} onRedo={() => run(result.a.name, result.b.name, mode === "logical" ? "absurd" : "logical")} mode={mode} setMode={setMode} loading={m.isPending} />
        ) : (
          <section className="glass rounded-[2rem] p-5 sm:p-7">
            <h2 className="mb-2 text-center text-xl font-bold">ما الشيئان اللذان تريد مقارنتهما؟</h2>
            <p className="mb-5 text-center text-sm leading-relaxed text-muted-foreground">اكتب اسمين واضحين، ويمكنك المقارنة بين أشياء من عوالم مختلفة تماماً.</p>
            <Field label="الأول: ماذا تريد أن تقارن؟" value={a} onChange={setA} placeholder="مثلاً: سيارة تويوتا كورولا 2024" />
            <div className="relative my-4 flex items-center justify-center">
              <div className="absolute inset-x-6 h-px bg-linear-to-l from-transparent via-primary/40 to-transparent" />
              <button aria-label="تبديل" onClick={() => { setA(b); setB(a); }} className="vs-orb relative">VS</button>
            </div>
            <Field label="الثاني: ما الطرف المقابل؟" value={b} onChange={setB} placeholder="مثلاً: هوندا سيفيك 2024" />

            <div className="mt-5 rounded-2xl border border-border/70 bg-card/50 p-3">
              <p className="text-sm font-bold">اختر أسلوب المقارنة</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                المنطقية تعرض الحقائق المتاحة دون افتراض أن الأكبر أفضل دائماً. غير المنطقية تضيف معايير فكاهية للتسلية.
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-muted/60 p-1.5">
              {(["logical", "absurd"] as const).map((md) => (
                <button
                  key={md}
                  onClick={() => setMode(md)}
                  className={`rounded-xl py-2.5 text-sm font-semibold transition ${mode === md ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}
                >
                  {md === "logical" ? "🧠 منطقية" : "🤪 غير منطقية"}
                </button>
              ))}
            </div>

            <div className="mt-5 rounded-2xl bg-muted/40 p-3">
              <p className="mb-2 text-xs font-bold text-muted-foreground">نصائح لسؤال أدق</p>
              <ul className="space-y-1 text-xs leading-relaxed text-muted-foreground">
                <li>• حدّد الطراز والسنة عند مقارنة المنتجات.</li>
                <li>• استخدم الاسم الكامل عند مقارنة الأشخاص أو الأعمال.</li>
                <li>• لا بأس بمقارنة أشياء مختلفة؛ سنعرض الحقائق المتاحة لكل طرف.</li>
              </ul>
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {IDEAS.slice(0, 5).map(([x, y]) => (
                <button key={x + y} onClick={() => { setA(x); setB(y); }} className="rounded-full border border-border bg-card/70 px-3 py-1 text-xs text-muted-foreground hover:text-foreground">
                  {x} ضد {y}
                </button>
              ))}
            </div>
          </section>
        )}

        {!result && (
          <button
            onClick={() => run()}
            disabled={m.isPending || !a.trim() || !b.trim()}
            className="cta mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-lg font-bold disabled:opacity-60"
          >
            {m.isPending ? (<><Loader2 className="size-5 animate-spin" /> نبحث في الإنترنت ونجهّز المقارنة…</>) : (<>قارن <ArrowLeft className="size-5" /></>)}
          </button>
        )}
        {error && <p className="mt-4 rounded-xl bg-destructive/10 p-3 text-center text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}

function Field(p: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="glass-soft block rounded-2xl p-4">
      <span className="mb-2 block text-base font-bold">{p.label}</span>
      <input
        value={p.value}
        maxLength={120}
        onChange={(e) => p.onChange(e.target.value)}
        placeholder={p.placeholder}
        className="w-full rounded-xl border border-border bg-card/80 px-4 py-3 outline-hidden focus:border-primary"
      />
    </label>
  );
}

function Bar({ v, tone }: { v: number; tone: "a" | "b" }) {
  return (
    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={`h-full rounded-full ${tone === "a" ? "bg-side-a" : "bg-side-b"}`} style={{ width: `${v * 10}%` }} />
    </div>
  );
}

function Result({ r, onRedo, mode, loading }: { r: Comparison; onRedo: () => void; mode: Mode; setMode: (m: Mode) => void; loading: boolean }) {
  const totalA = r.rows.reduce((s, x) => s + (x.aScore ?? 0), 0);
  const totalB = r.rows.reduce((s, x) => s + (x.bScore ?? 0), 0);
  const winnerName = r.winner === "a" ? r.a.name : r.winner === "b" ? r.b.name : "تعادل!";
  const copy = () => {
    const t = `${r.a.name} ضد ${r.b.name}\n` + r.rows.map((x) => `• ${x.criterion}: ${x.aValue} | ${x.bValue}`).join("\n") + `\n🏆 ${winnerName}\n${r.verdict}`;
    void navigator.clipboard.writeText(t);
  };
  return (
    <div className="space-y-5">
      <section className="glass grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-[2rem] p-5">
        <SideCard s={r.a} total={totalA} tone="a" />
        <div className="vs-orb">VS</div>
        <SideCard s={r.b} total={totalB} tone="b" />
      </section>
      <p className="px-2 text-center leading-relaxed text-muted-foreground">{r.intro}</p>

      <section className="rounded-2xl border border-border/70 bg-card/50 p-4 text-sm leading-relaxed">
        <h3 className="mb-1 font-bold">كيف تقرأ هذه المقارنة؟</h3>
        <p className="text-muted-foreground">كل صف يعرض معلومة متاحة عن الطرفين. ظهور «غير متوفر» يعني أن المصدر لم يقدم قيمة موثوقة لهذا الحقل، وليس أن القيمة تساوي صفراً. بعض الصفوف معلومات وصفية بلا نقاط لأنها لا تثبت التفوق وحدها.</p>
      </section>

      <section className="glass overflow-hidden rounded-[2rem]">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)] border-b border-border bg-muted/50 text-sm font-bold">
          <div className="p-3">المعيار</div>
          <div className="truncate border-x border-border p-3 text-center">{r.a.name}</div>
          <div className="truncate p-3 text-center">{r.b.name}</div>
        </div>
        {r.rows.map((x) => (
          <div key={x.criterion} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)] border-b border-border/70 text-sm last:border-0">
            <div className="flex items-center p-3 font-semibold">{x.criterion}</div>
            <Cell text={x.aValue} score={x.aScore} win={x.aScore !== null && x.bScore !== null && x.aScore > x.bScore} tone="a" />
            <Cell text={x.bValue} score={x.bScore} win={x.aScore !== null && x.bScore !== null && x.bScore > x.aScore} tone="b" last />
          </div>
        ))}
      </section>

      <section className="glass grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-[2rem] p-5">
        <Award className="size-10 text-primary" />
        <div>
          <h3 className="text-lg font-extrabold">الفائز: {winnerName}</h3>
          <p className="mt-1 leading-relaxed">{r.verdict}</p>
          <p className="mt-3 rounded-xl bg-accent p-3 text-sm"><Sparkles className="ml-1 inline size-4 text-primary" />{r.funFact}</p>
        </div>
      </section>

      {r.sources.length > 0 && (
        <section className="glass-soft rounded-2xl p-4 text-sm">
          <h4 className="mb-2 font-bold">المصادر</h4>
          <ul className="space-y-1">
            {r.sources.map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><ExternalLink className="size-3" />{s.title}</a></li>
            ))}
          </ul>
          {r.writer === "ai" && <p className="mt-3 text-xs text-muted-foreground">✨ صيغت النصوص بمساعدة الذكاء الاصطناعي اعتماداً على حقائق ويكيبيديا وويكي داتا.</p>}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button onClick={copy} className="glass flex items-center justify-center gap-2 rounded-2xl py-3 font-bold"><Copy className="size-4" /> نسخ المقارنة</button>
        <button onClick={onRedo} disabled={loading} className="cta flex items-center justify-center gap-2 rounded-2xl py-3 font-bold disabled:opacity-60">
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Shuffle className="size-4" />}
          {mode === "logical" ? "نسخة غير منطقية" : "نسخة منطقية"}
        </button>
      </div>
    </div>
  );
}

function SideCard({ s, total, tone }: { s: Comparison["a"]; total: number; tone: "a" | "b" }) {
  return (
    <div className="glass-soft min-w-0 rounded-2xl p-3 text-center">
      <div className="text-4xl">{s.emoji}</div>
      <div className="mt-1 truncate font-extrabold">{s.name}</div>
      <div className="line-clamp-2 text-xs text-muted-foreground">{s.tagline}</div>
      <div className={`mt-2 text-sm font-bold ${tone === "a" ? "text-side-a" : "text-side-b"}`}>{total} نقطة</div>
    </div>
  );
}

function Cell({ text, score, win, tone, last }: { text: string; score: number | null; win: boolean; tone: "a" | "b"; last?: boolean }) {
  return (
    <div className={`p-3 text-center ${last ? "" : "border-x border-border/70"} ${win ? "bg-primary/5" : ""}`}>
      <div className="leading-snug">{text}</div>
      {score !== null && (
        <>
          <Bar v={score} tone={tone} />
          <div className="mt-1 text-[11px] text-muted-foreground">{score}/10 {win ? "✓" : ""}</div>
        </>
      )}
    </div>
  );
}
