import { getProviders } from "./ai-writer";
import { hash, type EntityData, type Mode } from "./compare-engine";
import type { Comparison } from "./compare-types";

function literaryFallback(a: EntityData, b: EntityData, mode: Mode, comparison: Comparison, nonce = ""): string {
  const scored = comparison.rows.filter((r) => r.aScore !== null && r.bScore !== null);
  const totalA = scored.reduce((n, r) => n + (r.aScore ?? 0), 0);
  const totalB = scored.reduce((n, r) => n + (r.bScore ?? 0), 0);
  const seed = hash(`${a.id}|${b.id}|${nonce}`);
  const openers = [
    "انتهت الجولة، ويمكن للجنة التحكيم أن تطفئ الأضواء وتطلب وجبة خفيفة.",
    "بعد جولة جمعت الأرقام بالتعليقات التي تحتاج إلى تصريح كوميدي، ظهرت النتيجة.",
    "رفع الحكم حاجبه، راجع الجدول مرة أخيرة، ثم أعلن ما تقوله المعايير.",
    "يا لها من مواجهة! الحقائق حضرت بأوراقها، والخيال حضر مرتدياً نظارة شمسية.",
  ];
  const closers = [
    "وهذا حكم الجولة لا حكم قيمة مطلقة؛ فلكل طرف مجاله الذي يلمع فيه.",
    "أما ما لم تسجله المصادر فيبقى خارج المنافسة، لأننا لا نمنح الخيال وظيفة محاسب.",
    "الخلاصة: نستمتع بالمواجهة، لكن الأرقام لا تتبدل لمجرد أن النكتة كانت قوية.",
    "انتهت الجولة، ويمكن للطرفين العودة إلى حياتهما الطبيعية دون مؤتمر صحفي.",
  ];
  if (comparison.winner === "tie") {
    return `${openers[seed % openers.length]} لم يفز «${a.label}» ولم يخسر «${b.label}»؛ النتيجة تعادل وفق المعايير التي أمكن تقييمها. تقاسما الأضواء، وليتقاسما أيضاً فاتورة لجنة التحكيم. ${closers[(seed + 1) % closers.length]}`;
  }
  const win = comparison.winner === "a" ? a : b;
  const lose = comparison.winner === "a" ? b : a;
  const winTotal = comparison.winner === "a" ? totalA : totalB;
  const loseTotal = comparison.winner === "a" ? totalB : totalA;
  const advantages = scored.filter((r) => comparison.winner === "a" ? (r.aScore ?? 0) > (r.bScore ?? 0) : (r.bScore ?? 0) > (r.aScore ?? 0)).slice(0, 3).map((r) => r.criterion);
  const rivalWins = scored.filter((r) => comparison.winner === "a" ? (r.bScore ?? 0) > (r.aScore ?? 0) : (r.aScore ?? 0) > (r.bScore ?? 0)).slice(0, 2).map((r) => r.criterion);
  const unknown = comparison.rows.filter((r) => r.aValue === "غير متوفر" || r.bValue === "غير متوفر").slice(0, 2).map((r) => r.criterion);
  const middle = advantages.length ? `أبرز ما رجّح كفة «${win.label}» كان ${advantages.join("، ")}؛ وهي نقاط قوة واضحة في هذه الجولة. ` : "جاء الحسم من المحصلة العامة لا من معيار منفرد. ";
  const fairness = rivalWins.length ? `لكن «${lose.label}» لم يأتِ للمشاهدة؛ فقد سجّل أفضلية في ${rivalWins.join(" و")}، وهذه نقطة تُحسب له. ` : `أما «${lose.label}» فله جوانب لم تلتقطها المعايير المتاحة، فلا نخلط بين نقص البيانات ونقص القيمة. `;
  const missing = unknown.length ? `وتبقى ${unknown.join(" و")} خارج الحكم لأن المصدر لم يقدم قيمة موثوقة. ` : "";
  const scoreLine = `المحصلة: ${winTotal} نقطة لـ«${win.label}» مقابل ${loseTotal} لـ«${lose.label}». `;
  const tone = mode === "absurd" ? "المقاييس العبثية أضافت بهاراتها، لكنها لا تتحول فجأة إلى حقائق علمية." : "والتعليق المرح لا يغيّر ما تقوله البيانات.";
  return `${openers[seed % openers.length]} «${win.label}» يحسم هذه الجولة أمام «${lose.label}». ${scoreLine}${middle}${fairness}${missing}${tone} ${closers[(seed + 2) % closers.length]}`;
}

/** Writes a literary closing judgment using only the comparison's verified rows and computed winner. */
export async function writeLiteraryVerdict(
  a: EntityData,
  b: EntityData,
  mode: Mode,
  comparison: Comparison,
  nonce = "",
): Promise<string> {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  const providers = getProviders(env);
  if (!providers.length) return literaryFallback(a, b, mode, comparison, nonce);

  const scoreRows = comparison.rows.filter((r) => r.aScore !== null && r.bScore !== null);
  const totals = {
    a: scoreRows.reduce((sum, r) => sum + (r.aScore ?? 0), 0),
    b: scoreRows.reduce((sum, r) => sum + (r.bScore ?? 0), 0),
  };
  const evidence = {
    sides: [{ name: a.label, description: a.description || a.descriptionEn }, { name: b.label, description: b.description || b.descriptionEn }],
    rows: comparison.rows.map((r) => ({ criterion: r.criterion, a: r.aValue, b: r.bValue, aScore: r.aScore, bScore: r.bScore })),
    totals,
    winner: comparison.winner === "a" ? a.label : comparison.winner === "b" ? b.label : "تعادل",
    mode,
  };
  const system = "أنت كاتب عربي خفيف الظل، سريع البديهة، وتكتب خاتمة طريفة ومخصصة لهذين العنصرين. حتى الحقائق تُحكى بروح مرحة، لكن لا تغيّر أي حقيقة أو نتيجة ولا تخترع رقماً أو جائزة أو إنجازاً.";
  const user = `اكتب خاتمة ممتعة من 80 إلى 130 كلمة لهذه المقارنة. لا تستخدم نبرة أدبية ثقيلة أو استعارات مكررة؛ اجعل الفكاهة نابعة من طبيعة هذين العنصرين. رقم تنويع الجولة: ${nonce || "جديدة"}. ملف الأدلة:
${JSON.stringify(evidence)}

المطلوب:
- افتتح بعبارة حاسمة ذات إيقاع قوي، ثم فسّر نتيجة المواجهة مستنداً إلى المعايير والأرقام الواردة فقط.
- اكتب بروح مقدم برنامج ذكي ومشاكس، واجعل حتى الأرقام والحقائق تدخل في الحكاية الطريفة دون تحريفها.
- اذكر جوانب تفوق الفائز، ثم أنصف الطرف الآخر بذكر نقطة قوته أو فرصته المحدودة إن وجدت.
- ادمج الجدية والعبث في النتيجة نفسها؛ لا تتعامل معها كنسختين منفصلتين.
- لا تضف جوائز أو إنجازات أو أرقاماً أو أسباباً غير موجودة في الأدلة. لا تعتبر غياب المعلومة دليلاً على الضعف.
- لا تغيّر الفائز المحدد ولا تستنتج تفوقاً عاماً من معيار واحد. إذا كانت النتيجة تعادلاً، اكتب حكماً منصفاً بلا إعلان منتصر.
- أخرج النص العربي فقط، دون عنوان أو نقاط أو علامات اقتباس أو مقدمات عن الذكاء الاصطناعي.`;

  for (const provider of providers) {
    try {
      const response = await fetch(`${provider.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${provider.apiKey}` },
        body: JSON.stringify({
          model: provider.model,
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          temperature: 0.85,
          max_tokens: 650,
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!response.ok) continue;
      const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const text = payload.choices?.[0]?.message?.content?.trim().replace(/^["'«]|["'»]$/g, "") ?? "";
      if (text.length >= 180 && text.length <= 1800 && text.includes(a.label) && text.includes(b.label)) return text;
    } catch {
      // Keep the deterministic verdict if a provider is unavailable.
    }
  }
  return literaryFallback(a, b, mode, comparison, nonce);
}
