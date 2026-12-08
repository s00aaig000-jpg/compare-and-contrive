import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Award, Copy, Dices, ExternalLink, FileText, Gauge, Globe2, Loader2, Ruler, Scale, Settings2, Sparkles } from "lucide-react";
import { compareItems } from "@/lib/compare.functions";
import type { Comparison } from "@/lib/compare-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "قارِن — مقارنة أي شيء بأي شيء" },
      { name: "description", content: "قارن أي شيئين: حقائق موثقة، زوايا ذكية، ومقاييس عبثية بروح مرحة." },
      { property: "og:title", content: "قارِن — مقارنة أي شيء بأي شيء" },
      { property: "og:description", content: "حقائق ومقارنات مرحة ومخصصة بين أي شيئين، مع مصادر واضحة." },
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

function Index() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [result, setResult] = useState<Comparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const compare = useServerFn(compareItems);
  const m = useMutation({
    mutationFn: (v: { a: string; b: string; nonce: string }) => compare({ data: { ...v, mode: "absurd" } }),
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
            <p className="text-sm text-muted-foreground">حقائق حقيقية… وتعليقات لا تعرف الهدوء</p>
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
            <p className="mb-5 text-center text-sm leading-relaxed text-muted-foreground">اختر أي شيئين من أي عالمين. سنجمع ما نعرفه عنهما، ثم نقدمه لك بمعلومات موثقة وروح مرحة ومفاجآت خاصة بهذه المواجهة.</p>
            <Field label="الأول: ماذا تريد أن تقارن؟" value={a} onChange={setA} placeholder="مثلاً: سيارة تويوتا كورولا 2024" />
            <div className="relative my-4 flex items-center justify-center">
              <div className="absolute inset-x-6 h-px bg-linear-to-l from-transparent via-primary/40 to-transparent" />
              <button aria-label="تبديل" onClick={() => { setA(b); setB(a); }} className="vs-orb swap-orb relative">VS</button>
            </div>
            <Field label="الثاني: ما الطرف المقابل؟" value={b} onChange={setB} placeholder="مثلاً: هوندا سيفيك 2024" />

            <div className="mt-5 rounded-2xl border border-primary/15 bg-primary/5 p-4">
              <p className="text-sm font-extrabold">🎭 خلطة قارِن الخاصة</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                لا تختَر بين الجدية والضحك: ستحصل على الحقائق والجوائز والأرقام المتاحة، مشروحة بخفة دم، مع زوايا ذكية ومقاييس عبثية تتغير من مواجهة لأخرى.
              </p>
            </div>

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

function Result({ r, onRedo, loading }: { r: Comparison; onRedo: () => void; loading: boolean }) {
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
  const playfulRows = r.rows.filter((row) => row.source === "playful");
  const factRows = r.rows.filter((row) => row.source !== "ai" && row.source !== "playful");
  const sections = [
    { title: "زوايا ذكية ومشاكسات خاصة", icon: Sparkles, match: /^$/, rows: aiRows, ai: true, playful: false },
    { title: "مقاييس لا يعترف بها العلماء", icon: Dices, match: /^$/, rows: playfulRows, ai: false, playful: true },
    ...groups.map((g) => {
      const rows = factRows.filter((row) => !used.has(row.criterion) && g.match.test(row.criterion));
      rows.forEach((row) => used.add(row.criterion));
      return { ...g, rows, ai: false, playful: false };
    }),
  ].filter((g) => g.rows.length > 0);
  const copy = () => {
    const t = `${r.a.name} ضد ${r.b.name}\n` + r.rows.map((x) => `• ${x.criterion}: ${x.aValue} | ${x.bValue}${x.note ? `\n  ↳ ${x.note}` : ""}`).join("\n") + `\n🏆 ${winnerName}\n${r.verdict}`;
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
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">زوايا مرحة وتقديرية · ليست حقائق موثقة</span>
                ) : section.playful ? (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">خيال للضحك فقط</span>
                ) : (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-800">معلومة من المصدر</span>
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
            <p className="text-xs font-bold tracking-wide text-primary">صافرة النهاية · حكم الجولة</p>
            <h3 className="mt-1 text-lg font-extrabold">{r.winner === "tie" ? "لا غالب ولا مغلوب… اطلبوا إعادة!" : `فائز هذه الجولة: ${winnerName}`}</h3>
            <p className="mt-3 border-r-2 border-primary/50 pr-3 text-[15px] leading-8 text-foreground/90">{r.verdict}</p>
            <p className="mt-3 rounded-2xl bg-white/45 p-3 text-sm leading-relaxed"><Sparkles className="ml-1 inline size-4 text-primary" />معلومة حقيقية تستحق أن ترفع حاجبك: {r.funFact}</p>
          </div>
        </div>
      </section>

      <section className="glass-soft rounded-2xl p-4 text-xs leading-relaxed text-muted-foreground">
        <h3 className="mb-1 font-bold text-foreground">دليل فكّ الشفرة</h3>
        الحقائق مأخوذة من المصادر وتُعرض بتعليقات مرحة لا تغيّر معناها. و«غير متوفر» تعني أن المصدر لم يقدم قيمة موثوقة، لا أن القيمة صفر. المقاييس العبثية خيال للتسلية، ودرجات التحليل الذكي تقديرات وليست أرقاماً موثقة. لا نحكم على قيمة شيئين مختلفين من مجموع النقاط وحده.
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
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Dices className="size-4" />}
          جولة جديدة بزاوية مختلفة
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
