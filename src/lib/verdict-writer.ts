import { getProviders } from "./ai-writer";
import type { EntityData, Mode } from "./compare-engine";
import type { Comparison } from "./compare-types";

/** Writes a literary closing judgment using only the comparison's verified rows and computed winner. */
export async function writeLiteraryVerdict(
  a: EntityData,
  b: EntityData,
  mode: Mode,
  comparison: Comparison,
): Promise<string> {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  const providers = getProviders(env);
  if (!providers.length) return comparison.verdict;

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
  return comparison.verdict;
}
