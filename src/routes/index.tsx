import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Award, Copy, Dices, ExternalLink, FileText, Gauge, Globe2, Loader2, Ruler, Scale } from "lucide-react";
import { compareItems } from "@/lib/compare.functions";
import type { Comparison } from "@/lib/compare-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "قارِن — مقارنة أي شيء بأي شيء" },
      { name: "description", content: "قارن أي شيئين: ابدأ بالحقائق، ثم نقاط الحسم، ثم ملحمة الفائز." },
      { property: "og:title", content: "قارِن — مقارنة أي شيء بأي شيء" },
      { property: "og:description", content: "حقائق موثقة وجولات تحليلية وملحمة حسم بين أي شيئين." },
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
  ["الصين", "الهند"],
  ["ميسي", "رونالدو"],
  ["الكبسة", "البيتزا"],
  ["تسلا", "بي واي دي"],
  ["الأسد", "النمر"],
];

function Index() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [result, setResult] = useState<Comparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const compare = useServerFn(compareItems);
  const m = useMutation({
    mutationFn: (v: { a: string; b: string; nonce: string }) => compare({ data: { ...v, mode: "logical" } }),
    onSuccess: (r) => {
      setError(r.error);
      setResult(r.result);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: () => setError("تعذّر الاتصال، حاول مرة أخرى."),
  });

  const run = (x = a, y = b) => {
    if (!x.trim() || !y.trim()) return;
    setError(null);
    const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    m.mutate({ a: x.trim(), b: y.trim(), nonce });
  };

  const random = () => {
    const pick = IDEAS[Math.floor(Math.random() * IDEAS.length)];
    if (!pick) return;
    setA(pick[0]);
    setB(pick[1]);
  };

  return (
    <div dir="rtl" className="app-bg app-shell min-h-screen font-sans text-foreground">
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-8">
        <header className="app-header mb-8 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <div className="glass flex size-11 items-center justify-center rounded-2xl">
            <Scale className="size-5 text-primary" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl font-extrabold tracking-tight">قارِن</h1>
            <p className="text-sm text-muted-foreground">الحقائق أولاً… ثم تبدأ المعركة</p>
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
          <Result r={result} onRedo={() => run(result.a.name, result.b.name)} loading={m.isPending} />
        ) : (
          <section className="glass home-panel rounded-[2rem] p-5 sm:p-7">
            <h2 className="mb-2 text-center text-xl font-bold">ما الشيئان اللذان تريد مقارنتهما؟</h2>
            <p className="mb-5 text-center text-sm leading-relaxed text-muted-foreground">اكتب الطرفين. ستظهر الحقائق أولاً، ثم 10–20 جولة حسم عند توافر أدلة كافية، وتنتهي المواجهة بملحمة قصيرة يكتبها صاحب النقاط الأعلى.</p>
            <Field label="الأول: ماذا تريد أن تقارن؟" value={a} onChange={setA} placeholder="مثلاً: سيارة تويوتا كورولا 2024" />
            <div className="my-3 flex items-center justify-center">
              <span className="rounded-full border border-primary/15 bg-primary/5 px-4 py-1 text-xs font-black tracking-widest text-primary">VS</span>
            </div>
            <Field label="الثاني: ما الطرف المقابل؟" value={b} onChange={setB} placeholder="مثلاً: هوندا سيفيك 2024" />

            <button
              onClick={() => run()}
              disabled={m.isPending || !a.trim() || !b.trim()}
              className={"cta cta-button compare-vs-button mt-5 flex w-full items-center justify-center gap-3 rounded-2xl py-4 text-lg font-extrabold disabled:cursor-not-allowed disabled:opacity-55 " + (m.isPending ? "is-thinking" : "")}
            >
              {m.isPending ? <><Loader2 className="size-5 animate-spin" /> جارٍ إعداد المقارنة…</> : <><span className="text-xl tracking-wider">VS</span><span>قارن الآن</span><ArrowLeft className="size-5" /></>}
            </button>

            <div className="mt-5 rounded-2xl bg-muted/40 p-3">
              <p className="mb-2 text-xs font-bold text-muted-foreground">كيف تحصل على مقارنة أغنى؟</p>
              <ul className="space-y-1 text-xs leading-relaxed text-muted-foreground">
                <li>• اكتب الاسم الكامل للشخص أو الشركة أو العمل.</li>
                <li>• أضف السنة أو الطراز عند مقارنة السيارات والمنتجات.</li>
                <li>• يمكنك مقارنة شيئين مختلفين تماماً؛ سنوضح ما يمكن مقارنته وما لا يصح قياسه.</li>
                <li>• سنبحث عن الإنجازات والجوائز والملكية والتأثير والأرقام متى توفرت في المصادر.</li>
              </ul>
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {IDEAS.slice(0, 5).map(([x, y]) => (
                <button key={x + y} onClick={() => { setA(x); setB(y); }} className="idea-chip rounded-full border border-border bg-card/70 px-3 py-1 text-xs text-muted-foreground hover:text-foreground">
                  {x} ضد {y}
                </button>
              ))}
            </div>
          </section>
        )}

        {error && <p className="mt-4 rounded-xl bg-destructive/10 p-3 text-center text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}

function Field(p: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="field-shell glass-soft block rounded-2xl p-4">
      <span className="mb-2 block text-base font-bold">{p.label}</span>
      <input
        value={p.value}
        maxLength={120}
        onChange={(e) => p.onChange(e.target.value)}
        placeholder={p.placeholder}
        className="interactive-input w-full rounded-xl border border-border bg-card/80 px-4 py-3 outline-hidden focus:border-primary"
      />
    </label>
  );
}

function Bar({ v, tone }: { v: number; tone: "a" | "b" }) {
  return (
    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={`score-fill h-full rounded-full ${tone === "a" ? "bg-side-a" : "bg-side-b"}`} style={{ width: `${v * 10}%` }} />
    </div>
  );
}

function Result({ r, onRedo, loading }: { r: Comparison; onRedo: () => void; loading: boolean }) {
  const winnerName = r.winner === "a" ? r.a.name : r.winner === "b" ? r.b.name : "تعادل!";
  // A scored row is a round even when an older/API response omits its optional source tag.
  // The presence of two finite scores is the canonical signal; descriptive facts have null scores.
  const isScoredRound = (row: Comparison["rows"][number]) =>
    typeof row.aScore === "number" && Number.isFinite(row.aScore) &&
    typeof row.bScore === "number" && Number.isFinite(row.bScore);
  const factRows = r.rows.filter((row) => !isScoredRound(row));
  const analysisRows = r.rows.filter(isScoredRound);
  const used = new Set<string>();
  const groups = [
    { title: "الأرقام والانتشار", icon: Globe2, match: /الانتشار|الاهتمام|مشاهدات|لغات ويكيبيديا|عدد السكان/ },
    { title: "المواصفات والخصائص", icon: Ruler, match: /المساحة|الكتلة|الارتفاع|الطول|العرض|الحجم|النوع|اللون|السرعة/ },
    { title: "الإنجازات والملكية والتأثير", icon: Award, match: /الجوائز|الترشيحات|الأعمال البارزة|المالك|الجهة الأم|الشركات التابعة|المنتجات|العضويات|المشاركات|الأحداث|المؤسسون|الرئيس التنفيذي|المؤلف|المخرج|المهنة|الجنسية|الدولة|القارة|العاصمة/ },
    { title: "معلومات أخرى", icon: FileText, match: /.*/ },
  ];
  const factSections = groups.map((group) => {
    const rows = factRows.filter((row) => !used.has(row.criterion) && group.match.test(row.criterion));
    rows.forEach((row) => used.add(row.criterion));
    return { ...group, rows };
  }).filter((group) => group.rows.length > 0);
  const scoredRows = analysisRows.slice(0, 20);
  const points = scoredRows.reduce((sum, row) => {
    if (row.aScore! > row.bScore!) sum.a += 1;
    else if (row.bScore! > row.aScore!) sum.b += 1;
    else { sum.a += 0.5; sum.b += 0.5; }
    return sum;
  }, { a: 0, b: 0 });
  const formatPoints = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(1);
  const copy = () => {
    const lines = r.rows.map((x) => "• " + x.criterion + ": " + x.aValue + " | " + x.bValue + (x.note ? "\\n  ↳ " + x.note : ""));
    const t = r.a.name + " ضد " + r.b.name + "\\n" + lines.join("\\n") + "\\nالنتيجة: " + formatPoints(points.a) + " - " + formatPoints(points.b) + "\\n" + r.verdict;
    void navigator.clipboard.writeText(t);
  };
  return (
    <div className="result-flow space-y-5">
      <section className="result-hero glass rounded-[2rem] p-4 sm:p-5">
        <div className="mb-3 text-center">
          <p className="text-xs font-bold tracking-widest text-primary">أولاً · الحقائق</p>
          <h2 className="mt-1 text-xl font-extrabold">ملف المواجهة</h2>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
          <SideCard s={r.a} tone="a" />
          <div className="vs-orb arena-orb !size-12 text-base">VS</div>
          <SideCard s={r.b} tone="b" />
        </div>
        <p className="mt-4 text-center text-sm leading-relaxed text-muted-foreground">{r.intro}</p>
        <div className="mt-4 rounded-2xl border border-primary/10 bg-primary/5 p-3">
          <p className="text-xs font-extrabold text-primary">معلومة من السجل</p>
          <p className="mt-1 text-sm leading-7">{r.funFact}</p>
        </div>

      </section>

      {factSections.map((section) => {
        const Icon = section.icon;
        return (
          <section key={section.title} className="result-group glass overflow-hidden rounded-[1.7rem]">
            <div className="flex items-center justify-between gap-3 border-b border-white/60 bg-white/35 px-4 py-3">
              <h3 className="flex items-center gap-2 font-extrabold"><Icon className="size-5 text-primary" />{section.title}</h3>
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-800">حقائق من المصدر</span>
            </div>
            <div className="space-y-3 p-3 sm:p-4">
              {section.rows.map((row) => <ComparisonMetric key={row.criterion} row={row} aName={r.a.name} bName={r.b.name} />)}
            </div>
          </section>
        );
      })}

      {r.intelligence && (
        <div className="mt-4 rounded-2xl border border-primary/15 bg-primary/5 p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-primary">قراءة طبيعة المقارنة</span>
            <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] font-semibold">{r.intelligence.relationLabel}</span>
          </div>
          <p className="mt-2 leading-relaxed text-muted-foreground">{r.intelligence.interpretation}</p>
          <p className="mt-2 text-xs text-muted-foreground">{r.a.name}: <strong className="text-foreground">{r.intelligence.aKindLabel}</strong> · {r.b.name}: <strong className="text-foreground">{r.intelligence.bKindLabel}</strong></p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-background/70 p-2">اكتمال ملف العنصرين <strong className="block text-base text-foreground">{r.intelligence.profileCompleteness}%</strong></div>
            <div className="rounded-xl bg-background/70 p-2">تغطية الأدلة <strong className="block text-base text-foreground">{r.intelligence.evidenceCoverage}%</strong></div>
          </div>
          <p className="mt-3 text-xs font-bold">محاور تستحق الفحص</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {r.intelligence.recommendedCriteria.slice(0, 6).map((criterion) => <span key={criterion} className="rounded-full border border-primary/15 bg-background/70 px-2.5 py-1 text-[11px]">{criterion}</span>)}
          </div>
        </div>
      )}

      {analysisRows.length > 0 && (
        <section className="result-group glass overflow-hidden rounded-[1.7rem]">
          <div className="border-b border-white/60 bg-white/35 px-4 py-3">
            <h3 className="flex items-center gap-2 font-extrabold"><Gauge className="size-5 text-primary" />جولات الحسم التحليلية</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">10–20 معياراً خاصاً بهذه المواجهة. كل جولة تمنح نقطة للفائز، والتعادل يمنح نصف نقطة لكل طرف. الدرجات تقديرية وليست حقائق موثقة.</p>
          </div>
          <div className="space-y-3 p-3 sm:p-4">
            {analysisRows.map((row) => <ComparisonMetric key={row.criterion} row={row} aName={r.a.name} bName={r.b.name} />)}
          </div>
        </section>
      )}

      <section className="glass rounded-[1.8rem] p-5">
        <div className="mb-4 text-center">
          <p className="text-xs font-bold tracking-wide text-primary">لوحة النقاط</p>
          <h3 className="mt-1 text-xl font-extrabold">{scoredRows.length === 0 ? "لا توجد جولات حسم كافية" : r.winner === "tie" ? "تعادل في النتيجة" : "الفائز: " + winnerName}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{scoredRows.length} جولة قابلة للتقييم · نقطة لكل جولة فائزة</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-violet-500/10 p-4 text-center">
            <p className="text-sm font-bold">{r.a.name}</p>
            <p className="mt-1 text-3xl font-black tabular-nums">{formatPoints(points.a)}</p>
            <p className="text-xs text-muted-foreground">نقطة</p>
          </div>
          <div className="rounded-2xl bg-cyan-500/10 p-4 text-center">
            <p className="text-sm font-bold">{r.b.name}</p>
            <p className="mt-1 text-3xl font-black tabular-nums">{formatPoints(points.b)}</p>
            <p className="text-xs text-muted-foreground">نقطة</p>
          </div>
        </div>
        {scoredRows.length < 10 && <p className="mt-3 rounded-xl bg-muted/50 p-3 text-center text-xs leading-relaxed text-muted-foreground">لم تتوفر خدمة تحليل أو أدلة كافية لبناء 10 جولات عادلة هذه المرة؛ لذلك لا نعلن فائزاً ولا نخترع نقاطاً.</p>}
      </section>

      <section className="glass rounded-[1.8rem] p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-primary/10 p-2.5"><Award className="size-7 text-primary" /></div>
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-wide text-primary">الملحمة · الحكم النهائي</p>
            <h3 className="mt-1 text-lg font-extrabold">{r.winner === "tie" ? "لم تُرفع راية النصر" : "راية النصر لـ" + winnerName}</h3>
            <p className="mt-3 border-r-2 border-primary/50 pr-3 text-[15px] leading-8 text-foreground/90">{r.verdict}</p>
          </div>
        </div>
      </section>

      <section className="glass-soft rounded-2xl p-4 text-xs leading-relaxed text-muted-foreground">
        <h3 className="mb-1 font-bold text-foreground">كيف نقرأ النتيجة؟</h3>
        الحقائق مأخوذة من المصادر وتسبق التقييم. الجولات التحليلية تقديرات منفصلة وواضحة، ولا تعني تفوقاً مطلقاً خارج معايير هذه المواجهة. «غير متوفر» تعني أن المصدر لم يقدم قيمة موثوقة، ولا تعني أن القيمة صفر.
      </section>

      {r.sources.length > 0 && (
        <section className="glass-soft rounded-2xl p-4 text-sm">
          <h4 className="mb-2 font-bold">المصادر</h4>
          <ul className="space-y-2">
            {r.sources.map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><ExternalLink className="size-3" />{s.title}</a></li>
            ))}
          </ul>
          {r.writer === "ai" && <p className="mt-3 text-xs text-muted-foreground">أُنشئت جولات التقييم بمساعدة نموذج تحليلي اعتماداً على الحقائق المعروضة.</p>}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button onClick={copy} className="glass flex items-center justify-center gap-2 rounded-2xl py-3 font-bold"><Copy className="size-4" /> نسخ المقارنة</button>
        <button onClick={onRedo} disabled={loading} className="cta flex items-center justify-center gap-2 rounded-2xl py-3 font-bold disabled:opacity-60">
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Dices className="size-4" />}
          جولة جديدة
        </button>
      </div>
    </div>
  );
}
function SideCard({ s, tone }: { s: Comparison["a"]; tone: "a" | "b" }) {
  return (
    <div className="side-card glass-soft min-w-0 rounded-2xl p-3 text-center">
      <div className={`mx-auto flex size-11 items-center justify-center rounded-2xl text-2xl shadow-sm ${tone === "a" ? "bg-violet-100/80" : "bg-cyan-100/80"}`}>{s.emoji}</div>
      <div className="mt-2 break-words text-sm font-extrabold leading-snug">{s.name}</div>
      <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{s.tagline}</div>
    </div>
  );
}

function ComparisonMetric({ row, aName, bName }: { row: Comparison["rows"][number]; aName: string; bName: string }) {
  const scored = row.aScore !== null && row.bScore !== null;
  const aWins = scored && row.aScore! > row.bScore!;
  const bWins = scored && row.bScore! > row.aScore!;
  return (
    <div className="metric-card rounded-2xl border border-white/70 bg-white/45 p-3 shadow-sm">
      <h4 className="mb-3 text-center text-sm font-extrabold">{row.criterion}</h4>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <MetricValue name={aName} value={row.aValue} score={row.aScore} win={aWins} tone="a" />
        <span className="text-[10px] font-black text-muted-foreground">VS</span>
        <MetricValue name={bName} value={row.bValue} score={row.bScore} win={bWins} tone="b" />
      </div>
      {row.note && <p className="mt-3 rounded-xl bg-primary/5 px-3 py-2 text-center text-xs leading-relaxed text-muted-foreground">💡 {row.note}</p>}
    </div>
  );
}

function MetricValue({ name, value, score, win, tone }: { name: string; value: string; score: number | null; win: boolean; tone: "a" | "b" }) {
  return (
    <div className={`min-w-0 rounded-xl p-2.5 text-center ${win ? "bg-white/85 ring-1 ring-primary/20" : "bg-white/45"}`}>
      <p className="truncate text-[10px] font-bold text-muted-foreground">{name}</p>
      <p className="mt-1 break-words text-sm font-semibold leading-relaxed">{value}</p>
      {score !== null && (
        <>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/80">
            <div className={`score-fill h-full rounded-full ${tone === "a" ? "bg-gradient-to-l from-indigo-500 to-violet-500" : "bg-gradient-to-l from-cyan-500 to-emerald-400"}`} style={{ width: `${score * 10}%` }} />
          </div>
          <p className="mt-1 text-[10px] font-bold text-muted-foreground">{score}/10 {win ? "✓" : ""}</p>
        </>
      )}
    </div>
  );
}
