import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Award, Copy, Dices, ExternalLink, FileText, Gauge, Globe2, Loader2, Ruler, Scale, Settings2, Shuffle, Sparkles } from "lucide-react";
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
    <div dir="rtl" className="app-bg app-shell min-h-screen font-sans text-foreground">
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-8">
        <header className="app-header mb-8 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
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
          <section className="glass home-panel rounded-[2rem] p-5 sm:p-7">
            <h2 className="mb-2 text-center text-xl font-bold">ما الشيئان اللذان تريد مقارنتهما؟</h2>
            <p className="mb-5 text-center text-sm leading-relaxed text-muted-foreground">اكتب اسمين واضحين، ويمكنك المقارنة بين أشياء من عوالم مختلفة تماماً.</p>
            <Field label="الأول: ماذا تريد أن تقارن؟" value={a} onChange={setA} placeholder="مثلاً: سيارة تويوتا كورولا 2024" />
            <div className="relative my-4 flex items-center justify-center">
              <div className="absolute inset-x-6 h-px bg-linear-to-l from-transparent via-primary/40 to-transparent" />
              <button aria-label="تبديل" onClick={() => { setA(b); setB(a); }} className="vs-orb swap-orb relative">VS</button>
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
                  className={`mode-option rounded-xl py-2.5 text-sm font-semibold transition ${mode === md ? "is-selected bg-card text-primary shadow-sm" : "text-muted-foreground"}`}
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
                <button key={x + y} onClick={() => { setA(x); setB(y); }} className="idea-chip rounded-full border border-border bg-card/70 px-3 py-1 text-xs text-muted-foreground hover:text-foreground">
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
            className={`cta cta-button mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-lg font-bold disabled:opacity-60 ${m.isPending ? "is-thinking" : ""}`}
          >
            {m.isPending ? (<><Loader2 className="size-5 animate-spin" /> نبحث ونفكّر ونجهّز المقارنة…</>) : (<>قارن <ArrowLeft className="size-5" /></>)}
          </button>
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

function Result({ r, onRedo, mode, loading }: { r: Comparison; onRedo: () => void; mode: Mode; setMode: (m: Mode) => void; loading: boolean }) {
  const winnerName = r.winner === "a" ? r.a.name : r.winner === "b" ? r.b.name : "تعادل!";
  const groups = [
    { title: "الحجم والأبعاد", icon: Ruler, match: /المساحة|الكتلة|الارتفاع|الطول|العرض|الحجم|عدد السكان/ },
    { title: "الانتشار والشعبية", icon: Globe2, match: /الانتشار|الاهتمام|مشاهدات|لغات ويكيبيديا/ },
    { title: "الخصائص والوظيفة", icon: Settings2, match: /النوع|الجنسية|المهنة|بلد المنشأ|الدولة|الشركة المصنّعة|المطوّر|اللون|النوع الفني|المؤلف|المخرج|القارة|العاصمة/ },
    { title: "الكفاءة والأداء", icon: Gauge, match: /السرعة|الإيرادات|التكلفة|صافي الثروة|عدد الموظفين|شباك التذاكر/ },
    { title: "المواصفات العامة", icon: FileText, match: /.*/ },
  ];
  const used = new Set<string>();
  const aiRows = r.rows.filter((row) => row.source === "ai");
  const factRows = r.rows.filter((row) => row.source !== "ai");
  const sections = [
    { title: "التحليل الذكي", icon: Sparkles, match: /^$/, rows: aiRows, ai: true },
    ...groups.map((g) => {
      const rows = factRows.filter((row) => !used.has(row.criterion) && g.match.test(row.criterion));
      rows.forEach((row) => used.add(row.criterion));
      return { ...g, rows, ai: false };
    }),
  ].filter((g) => g.rows.length > 0);
  const copy = () => {
    const t = `${r.a.name} ضد ${r.b.name}\n` + r.rows.map((x) => `• ${x.criterion}: ${x.aValue} | ${x.bValue}`).join("\n") + `\n🏆 ${winnerName}\n${r.verdict}`;
    void navigator.clipboard.writeText(t);
  };
  return (
    <div className="result-flow space-y-5">
      <div className="text-center">
        <p className="text-xs font-bold tracking-widest text-primary">نتيجة المقارنة</p>
        <h2 className="mt-1 text-xl font-extrabold">من يتفوّق؟</h2>
      </div>
      <section className="result-hero glass rounded-[2rem] p-4 sm:p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
          <SideCard s={r.a} tone="a" />
          <div className="vs-orb arena-orb !size-12 text-base">VS</div>
          <SideCard s={r.b} tone="b" />
        </div>
        <p className="mt-4 text-center text-sm leading-relaxed text-muted-foreground">{r.intro}</p>
        {r.intelligence && (
          <div className="mt-4 rounded-2xl border border-primary/15 bg-primary/5 p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-primary">تحليل طبيعة المواجهة</span>
              <span className="rounded-full bg-background/70 px-2 py-1 text-[11px] font-semibold">{r.intelligence.relationLabel}</span>
            </div>
            <p className="mt-2 leading-relaxed text-muted-foreground">{r.intelligence.interpretation}</p>
            <p className="mt-2 text-xs text-muted-foreground">{r.a.name}: <strong className="text-foreground">{r.intelligence.aKindLabel}</strong> · {r.b.name}: <strong className="text-foreground">{r.intelligence.bKindLabel}</strong></p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-background/70 p-2">اكتمال ملف العنصرين <strong className="block text-base text-foreground">{r.intelligence.profileCompleteness}%</strong></div>
              <div className="rounded-xl bg-background/70 p-2">المعايير ذات الدرجات <strong className="block text-base text-foreground">{r.intelligence.evidenceCoverage}%</strong></div>
            </div>
            <p className="mt-3 text-xs font-bold">معايير مقترحة لهذه المواجهة</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {r.intelligence.recommendedCriteria.slice(0, 6).map((criterion) => <span key={criterion} className="rounded-full border border-primary/15 bg-background/70 px-2.5 py-1 text-[11px]">{criterion}</span>)}
            </div>
          </div>
        )}
      </section>

      <div className="space-y-4">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <section key={section.title} className="result-group glass overflow-hidden rounded-[1.7rem]">
              <div className="flex items-center justify-between gap-3 border-b border-white/60 bg-white/35 px-4 py-3">
                <h3 className="flex items-center gap-2 font-extrabold"><Icon className="size-5 text-primary" />{section.title}</h3>
                {section.ai ? (
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">تقدير ذكي · ليس رقماً موثّقاً</span>
                ) : (
                  <span className="h-2 w-16 rounded-full bg-gradient-to-l from-cyan-400 via-violet-500 to-indigo-500 opacity-80" />
                )}
              </div>
              <div className="space-y-3 p-3 sm:p-4">
                {section.rows.map((row) => (
                  <ComparisonMetric key={row.criterion} row={row} aName={r.a.name} bName={r.b.name} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <section className="glass rounded-[1.8rem] p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-primary/10 p-2.5"><Award className="size-7 text-primary" /></div>
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-wide text-primary">الحُكم الختامي · مرافعة الأدلة</p>
            <h3 className="mt-1 text-lg font-extrabold">{r.winner === "tie" ? "انتهت المواجهة بالتعادل" : `الحكم لصالح: ${winnerName}`}</h3>
            <p className="mt-3 border-r-2 border-primary/50 pr-3 text-[15px] leading-8 text-foreground/90">{r.verdict}</p>
            <p className="mt-3 rounded-2xl bg-white/45 p-3 text-sm leading-relaxed"><Sparkles className="ml-1 inline size-4 text-primary" />{r.funFact}</p>
          </div>
        </div>
      </section>

      <section className="glass-soft rounded-2xl p-4 text-xs leading-relaxed text-muted-foreground">
        <h3 className="mb-1 font-bold text-foreground">ملاحظة حول الدرجات</h3>
        الصفوف التي لا تحتوي على شريط تقييم تعرض حقائق وصفية فقط. و«غير متوفر» تعني أن المصدر لم يقدم قيمة موثوقة، ولا تعني أن القيمة تساوي صفرًا.
        {aiRows.length > 0 && " درجات «التحليل الذكي» أحكام تقديرية كتبها نموذج ذكاء اصطناعي استناداً إلى الحقائق الموثّقة، وهي مفتوحة للنقاش."}
      </section>

      {r.sources.length > 0 && (
        <section className="glass-soft rounded-2xl p-4 text-sm">
          <h4 className="mb-2 font-bold">المصادر</h4>
          <ul className="space-y-2">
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
