import { getProviders } from "./ai-writer";
import type { EntityData, Mode } from "./compare-engine";
import type { Comparison } from "./compare-types";

function literaryFallback(a: EntityData, b: EntityData, mode: Mode, comparison: Comparison): string {
  const scored = comparison.rows.filter((r) => r.aScore !== null && r.bScore !== null);
  const totalA = scored.reduce((n, r) => n + (r.aScore ?? 0), 0);
  const totalB = scored.reduce((n, r) => n + (r.bScore ?? 0), 0);
  if (comparison.winner === 'tie') return 'لم تُسدل الستارة على منتصر؛ فقد انتهت المواجهة بين «' + a.label + '» و«' + b.label + '» بتعادل تفرضه حصيلة المعايير المقاسة. لم يستطع أيّ الطرفين حسم الميزان لصالحه، فتواجهت الحجج دون راية نصر. وما لم تتوافر له بيانات كافية يظل خارج الحكم؛ فالصمت في السجلات ليس هزيمة، والبلاغة لا تصنع دليلاً من فراغ. هذا فصلٌ ينتهي بالمصافحة، لا برفع راية نصرٍ زائفة.';
  const win = comparison.winner === 'a' ? a : b;
  const lose = comparison.winner === 'a' ? b : a;
  const winTotal = comparison.winner === 'a' ? totalA : totalB;
  const loseTotal = comparison.winner === 'a' ? totalB : totalA;
  const advantages = scored.filter((r) => comparison.winner === 'a' ? (r.aScore ?? 0) > (r.bScore ?? 0) : (r.bScore ?? 0) > (r.aScore ?? 0)).slice(0, 3).map((r) => r.criterion);
  const rivalWins = scored.filter((r) => comparison.winner === 'a' ? (r.bScore ?? 0) > (r.aScore ?? 0) : (r.aScore ?? 0) > (r.bScore ?? 0)).slice(0, 2).map((r) => r.criterion);
  const unknown = comparison.rows.filter((r) => r.aValue === 'غير متوفر' || r.bValue === 'غير متوفر').slice(0, 2).map((r) => r.criterion);
  const tone = mode === 'absurd' ? 'وفي هذه الملحمة العبثية، بدا الميزان كأنه قاضٍ استيقظ بعد ثلاث فناجين قهوة؛ ومع ذلك أعلن حكمه وفق الأرقام الموضوعة أمامه.' : 'وهذا حكمٌ على هذه الجولة ومعاييرها، لا على القيمة المطلقة لأيٍّ منهما.';
  return 'انتهى السجال، وارتفعت راية «' + win.label + '» في هذه الجولة! لم يكن الانتصار انطباعاً عابراً؛ فقد حسمت المؤشرات القابلة للتقييم النتيجة بمجموع ' + winTotal + ' نقطة، مقابل ' + loseTotal + ' لـ«' + lose.label + '». ' + (advantages.length ? 'وكانت أبرز مواطن التفوق في ' + advantages.join('، ') + '، حيث مالت الكفة بوضوح إلى المنتصر. ' : 'وجاء الحسم من المحصلة الإجمالية، لا من معيار منفرد. ') + (rivalWins.length ? 'ومع ذلك، لم يكن الطرف الآخر ظلاً في ساحة النزال؛ فقد سجّل أفضلية في ' + rivalWins.join(' و') + '، وهي نقطة تُحسب له. ' : 'أما الطرف الآخر، فلم تظهر له أفضلية رقمية ضمن المعايير المقاسة، لكن ذلك لا ينتقص من جوانب لم تشملها البيانات. ') + (unknown.length ? 'وتبقى ' + unknown.join(' و') + ' خارج ميزان الحكم لغياب قيمة موثوقة. ' : '') + tone + ' وهكذا يُطوى هذا الفصل بفوزٍ تحدده الأدلة، لا بادعاءٍ يتجاوزها.';
}

/** Writes a literary closing judgment using only the comparison's verified rows and computed winner. */
export async function writeLiteraryVerdict(
  a: EntityData,
  b: EntityData,
  mode: Mode,
  comparison: Comparison,
): Promise<string> {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  const providers = getProviders(env);
  if (!providers.length) return literaryFallback(a, b, mode, comparison);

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
  const system = "أنت محرر عربي بليغ يجيد كتابة خواتيم المقارنات بأسلوب أدبي أصيل. لا تخترع حقائق ولا تنسب معلومات غير موجودة في ملف الأدلة.";
  const user = `اكتب حكماً ختامياً أدبياً من 90 إلى 150 كلمة لهذه المقارنة. ملف الأدلة:
${JSON.stringify(evidence)}

المطلوب:
- افتتح بعبارة حاسمة ذات إيقاع قوي، ثم فسّر نتيجة المواجهة مستنداً إلى المعايير والأرقام الواردة فقط.
- استخدم بلاغة رفيعة وصوراً سردية متجددة مستلهمة من أجواء كتب الفلسفة والروايات الحربية والخيال الملحمي: مرافعة، ميزان، ساحة، فصل أخير، حجة ودليل. نوّع الأسلوب ولا تكدّس الاستعارات.
- اذكر جوانب تفوق الفائز، ثم أنصف الطرف الآخر بذكر نقطة قوته أو فرصته المحدودة إن وجدت.
- في المقارنة المنطقية كن دقيقاً ومتزناً. في العبثية اسمح بالمبالغة الكوميدية الواضحة بوصفها مزاحاً.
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
  return literaryFallback(a, b, mode, comparison);
}
