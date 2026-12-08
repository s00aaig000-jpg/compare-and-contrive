import { getProviders, numbersGrounded } from "./ai-writer";
import { countRoundPoints, type EntityData, type Mode } from "./compare-engine";
import type { Comparison } from "./compare-types";

const formatPoints = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(1);

function literaryFallback(a: EntityData, b: EntityData, _mode: Mode, comparison: Comparison, nonce = ""): string {
  const points = countRoundPoints(comparison.rows);
  const scoreLine = `النتيجة ${formatPoints(points.a)} مقابل ${formatPoints(points.b)} من ${points.rounds} جولة.`;
  const facts = comparison.rows
    .filter((row) => row.aScore === null && row.bScore === null && row.aValue !== "غير متوفر" && row.bValue !== "غير متوفر")
    .slice(0, 2)
    .map((row) => `${row.criterion}: ${a.label} ${row.aValue}، و${b.label} ${row.bValue}`)
    .join("؛ ");
  if (points.rounds === 0) {
    return `سجّلت المصادر حقائق الطرفين، لكن جولات التحكيم لم تبدأ بعد. لا نقاط ولا فائز في هذه الجولة؛ لا تُرفع راية قبل أن تتوفر معايير عادلة.${facts ? ` ومن سجل الوقائع: ${facts}.` : ""}`;
  }
  if (comparison.winner === "tie") {
    return `ارتفع الغبار في ميدان ${a.label} ضد ${b.label}، وتبادلت الكفتان التقدم حتى آخر جولة. ${scoreLine} لكن الرايتين بقيتا على الارتفاع نفسه؛ لا منتصر اليوم، والحقائق لا تمنح التاج بالمجاملة.${facts ? ` ومن سجل المواجهة: ${facts}.` : ""}`;
  }
  const win = comparison.winner === "a" ? a : b;
  const lose = comparison.winner === "a" ? b : a;
  const decisive = comparison.rows
    .filter((row) => row.aScore !== null && row.bScore !== null)
    .filter((row) => comparison.winner === "a" ? row.aScore! > row.bScore! : row.bScore! > row.aScore!)
    .slice(0, 3)
    .map((row) => row.criterion);
  const rivalWins = comparison.rows
    .filter((row) => row.aScore !== null && row.bScore !== null)
    .filter((row) => comparison.winner === "a" ? row.bScore! > row.aScore! : row.aScore! > row.bScore!)
    .slice(0, 2)
    .map((row) => row.criterion);
  const scenes = [
    `في الحكاية المتخيلة، تحولت ساحة ${a.label} و${b.label} إلى ميدان حصين`,
    `في ملحمة هذه الجولة، ارتفعت رايتا ${a.label} و${b.label} فوق ساحة المواجهة`,
    `بدأت الحكاية على أرض ${a.label} و${b.label}، حيث اصطدمت الخطط قبل الرايات`,
    `في فصل المواجهة الأخير، ضاق الميدان بين ${a.label} و${b.label}`
  ];
  const endings = [
    `ثم اندفع ${win.label} في اللحظة الحاسمة، وانتزع الراية أمام ${lose.label}.`,
    `لكن ${win.label} جمع زمام الجولات الأخيرة، فارتفعت رايته وبقي ${lose.label} خصماً لا يُستهان به.`,
    `وعندما خفت الغبار، كان ${win.label} آخر من بقي واقفاً في سجل النقاط، بينما حفظ ${lose.label} شرف المقاومة.`,
    `ومع الضربة الأخيرة في جولات التقييم، حسم ${win.label} المشهد، وانحنى الميدان لنتيجة النقاط لا للضجيج.`
  ];
  const seed = (a.id.charCodeAt(0) + b.id.charCodeAt(0) + points.rounds + nonce.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)) % scenes.length;
  return `${facts ? `بدأ السجل بحقيقة واضحة: ${facts}. ` : ""}${scenes[seed]}. ${scoreLine} تقدّم ${win.label} في ${decisive.join("، ") || "المعايير الحاسمة"}، بينما قاوم ${lose.label} في ${rivalWins.join(" و") || "بقية الجولات"}. ${endings[seed]} هذا نصر في هذه المواجهة وحدها، لا حكم مطلق على قيمة الطرفين.`;
}

export async function writeLiteraryVerdict(
  a: EntityData,
  b: EntityData,
  mode: Mode,
  comparison: Comparison,
  nonce = "",
): Promise<string> {
  const points = countRoundPoints(comparison.rows);
  if (points.rounds === 0) return literaryFallback(a, b, mode, comparison, nonce);

  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  const providers = getProviders(env);
  if (!providers.length) return literaryFallback(a, b, mode, comparison, nonce);
  const evidence = {
    sides: [{ name: a.label, description: a.description || a.descriptionEn }, { name: b.label, description: b.description || b.descriptionEn }],
    verifiedFacts: comparison.rows
      .filter((row) => row.aScore === null && row.bScore === null)
      .map((row) => ({ criterion: row.criterion, a: row.aValue, b: row.bValue })),
    scoredRounds: comparison.rows
      .filter((row) => row.aScore !== null && row.bScore !== null)
      .map((row) => ({ criterion: row.criterion, a: row.aValue, b: row.bValue, aScore: row.aScore, bScore: row.bScore })),
    points,
    winner: comparison.winner === "a" ? a.label : comparison.winner === "b" ? b.label : "تعادل",
    nonce,
  };
  const system = "أنت راوٍ عربي يكتب خاتمة ملحمية قصيرة لمواجهة خيالية. النبرة حماسية وذكية وبها لمسة مفارقة خفيفة، لا نكات منفصلة ولا تهريج. الحقائق تبقى صحيحة، والملحمة استعارة معلنة وليست حدثاً تاريخياً.";
  const user = `اكتب سيناريو ملحمياً واحداً من 55 إلى 85 كلمة، مدمجاً مع ملخص الحقائق، لهذه المقارنة.
ابدأ بالوقائع المتاحة ثم حوّل نتيجة النقاط إلى مشهد معركة خيالية قصيرة؛ اجعل الطرف صاحب النقاط الأعلى ينتصر في النهاية، واجعل تفاصيل المعركة مستوحاة من طبيعة الطرفين ومن المعايير التي فازا بها. الخيال القصصي مسموح ومطلوب: اخترع تحولاً أو مصيراً رمزياً طريفاً للطرف الخاسر، مثل أن يتحول إلى وسادة أو راية أو حصن، لكن اجعل ذلك واضحاً كخيال لا كخبر تاريخي.
البيانات التالية هي المرجع الوحيد:
${JSON.stringify(evidence)}

قواعد لا تتجاوزها:
- النتيجة المحسوبة نهائية: لا تغيّر الفائز ولا النقاط.
- اذكر نقطتين أو ثلاثاً من الحقائق أو معايير الحسم الواردة أعلاه فقط.
- لا تخترع جوائز أو ممتلكات أو أرقاماً أو أحداثاً واقعية، ولا تنسب السيناريو الخيالي إلى التاريخ.
- أنصف الطرف الخاسر بذكر موضع مقاومته إذا ورد في الجولات.
- إذا تعادل الطرفان، اكتب نهاية ملحمية معلّقة بلا منتصر.
- لا تستخدم نكاتاً عامة ولا مقاييس عبثية ولا عبارات افتتاحية محفوظة.
- أخرج النص العربي فقط، دون عنوان أو نقاط أو علامات اقتباس.`;

  for (const provider of providers) {
    try {
      const response = await fetch(`${provider.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${provider.apiKey}` },
        body: JSON.stringify({
          model: provider.model,
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          temperature: 0.8,
          max_tokens: 450,
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!response.ok) continue;
      const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const text = payload.choices?.[0]?.message?.content?.trim().replace(/^[\"'«]|[\"'»]$/g, "") ?? "";
      if (text.length >= 120 && text.length <= 1100 && text.includes(a.label) && text.includes(b.label) && numbersGrounded(text, JSON.stringify(evidence))) return text;
    } catch {
      // The deterministic epic fallback is used when the provider is unavailable.
    }
  }
  return literaryFallback(a, b, mode, comparison, nonce);
}
