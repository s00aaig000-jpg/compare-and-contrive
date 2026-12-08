import type { EntityData } from "./compare-engine";

export type EntityKind =
  | "person" | "animal" | "plant" | "food" | "country" | "city"
  | "company" | "software" | "vehicle" | "work" | "sports" | "place" | "object" | "unknown";

export type PairRelation = "same_kind" | "related_kinds" | "cross_domain" | "uncertain";

export type IntelligenceReport = {
  aKind: EntityKind;
  bKind: EntityKind;
  relation: PairRelation;
  relationLabel: string;
  profileCompleteness: number;
  aKindLabel: string;
  bKindLabel: string;
  evidenceCoverage: number;
  recommendedCriteria: string[];
  interpretation: string;
};

const RULES: { kind: EntityKind; pattern: RegExp }[] = [
  { kind: "person", pattern: /human|person|politician|actor|singer|writer|scientist|athlete|footballer|basketball player|personality|إنسان|شخص|سياسي|ممثل|لاعب|كاتب|عالم/ },
  { kind: "plant", pattern: /plant|tree|flower|fruit plant|species of plant|نبات|شجرة|زهرة/ },
  { kind: "food", pattern: /food|fruit|vegetable|dish|food product|beverage|drink|وجبة|طعام|فاكهة|خضار|مشروب|طبق/ },
  { kind: "animal", pattern: /animal|mammal|bird|fish|reptile|amphibian|insect|frog|cat|dog|حيوان|ثديي|طائر|سمكة|زاحف|برمائي|حشرة|ضفدع/ },
  { kind: "country", pattern: /country|sovereign state|nation|دولة|بلد/ },
  { kind: "city", pattern: /city|town|village|municipality|settlement|مدينة|بلدة|قرية/ },
  { kind: "company", pattern: /company|business|corporation|brand|organization|enterprise|شركة|مؤسسة|علامة تجارية/ },
  { kind: "software", pattern: /software|application|mobile app|video game|operating system|program|website|لعبة فيديو|برنامج|تطبيق|نظام تشغيل|موقع إلكتروني/ },
  { kind: "vehicle", pattern: /vehicle|automobile|car|aircraft|ship|motorcycle|train|مركبة|سيارة|طائرة|سفينة|دراجة نارية|قطار/ },
  { kind: "sports", pattern: /sports team|football club|basketball team|sport|فريق رياضي|نادي كرة|رياضة/ },
  { kind: "work", pattern: /film|movie|book|novel|album|song|artwork|television series|فيلم|كتاب|رواية|ألبوم|أغنية|عمل فني|مسلسل/ },
  { kind: "place", pattern: /mountain|river|lake|ocean|desert|island|natural place|planet|celestial body|astronomical body|جبل|نهر|بحيرة|محيط|صحراء|جزيرة|كوكب/ },
  { kind: "object", pattern: /device|tool|instrument|product|جهاز|أداة|آلة|منتج/ },
];

const CRITERIA: Record<EntityKind, string[]> = {
  person: ["الإنجازات والجوائز", "الأثر والتأثير", "المسيرة المهنية", "الأرقام القياسية", "الاستمرارية"],
  animal: ["التصنيف والخصائص البيولوجية", "الموطن والانتشار", "الغذاء والسلوك", "القدرات والتكيف", "حالة الحماية"],
  plant: ["التصنيف والخصائص", "الموطن والانتشار", "الاستخدامات", "القيمة البيئية", "ظروف النمو"],
  food: ["القيمة الغذائية", "المكونات", "الاستخدامات والانتشار", "الأصل والتاريخ", "السلامة والتخزين"],
  country: ["السكان والمساحة", "الاقتصاد", "المؤشرات الاجتماعية", "التاريخ", "الجغرافيا والموارد"],
  city: ["السكان والمساحة", "الاقتصاد", "الخدمات والبنية التحتية", "التاريخ والثقافة", "جودة الحياة"],
  company: ["الإيرادات والحجم", "المنتجات والخدمات", "الحصة السوقية", "الابتكار", "الأثر والسمعة"],
  software: ["الوظائف والقدرات", "سهولة الاستخدام", "الأداء والتوافق", "الأمان والخصوصية", "التكلفة والتحديثات"],
  vehicle: ["الأداء والكفاءة", "السلامة", "السعر والتكلفة", "الاعتمادية", "المواصفات"],
  work: ["الاستقبال والتقييم", "الجوائز", "الأثر الثقافي", "الانتشار", "الخصائص الفنية"],
  sports: ["البطولات والإنجازات", "الأداء والإحصاءات", "الاستمرارية", "الجماهيرية", "التاريخ"],
  place: ["الموقع والمساحة", "الخصائص الطبيعية", "الأهمية البيئية", "السياحة والانتشار", "المخاطر"],
  object: ["الوظيفة والاستخدام", "الأداء", "المواصفات", "السلامة", "السعر والتوافر"],
  unknown: ["الخصائص الأساسية", "الأصل والتاريخ", "الاستخدامات", "الانتشار", "الأثر"],
};

function describe(e: EntityData): string {
  const typeLabels = (e.claims.P31 ?? [])
    .filter((claim) => claim.type === "item")
    .flatMap((claim) => claim.type === "item" ? [claim.labelEn, claim.label] : []);
  return [e.labelEn, e.descriptionEn, e.description, ...typeLabels].filter(Boolean).join(" ").toLowerCase();
}

export function classifyEntity(e: EntityData): EntityKind {
  const text = describe(e);
  for (const rule of RULES) if (rule.pattern.test(text)) return rule.kind;
  return "unknown";
}

function related(a: EntityKind, b: EntityKind): boolean {
  const groups: EntityKind[][] = [
    ["plant", "food"],
    ["person", "sports"],
    ["company", "software"],
    ["city", "country", "place"],
    ["vehicle", "object"],
    ["work", "software"],
  ];
  return groups.some((group) => group.includes(a) && group.includes(b));
}

function profileCompleteness(e: EntityData): number {
  let score = 25;
  if (e.id) score += 20;
  if (e.labelEn || e.label) score += 15;
  if (e.description || e.descriptionEn) score += 15;
  if ((e.claims.P31 ?? []).length) score += 15;
  if (e.extract.length > 100) score += 10;
  return Math.min(100, score);
}

export function analyzePair(a: EntityData, b: EntityData, rows: { aScore: number | null; bScore: number | null }[]): IntelligenceReport {
  const aKind = classifyEntity(a);
  const bKind = classifyEntity(b);
  const relation: PairRelation =
    aKind === "unknown" || bKind === "unknown" ? "uncertain"
      : aKind === bKind ? "same_kind"
      : related(aKind, bKind) ? "related_kinds" : "cross_domain";
  const relationLabel = ({
    same_kind: "من الفئة نفسها",
    related_kinds: "من فئتين مترابطتين",
    cross_domain: "من عالمين مختلفين",
    uncertain: "التصنيف يحتاج إلى تحقق",
  } satisfies Record<PairRelation, string>)[relation];
  const scored = rows.filter((row) => row.aScore !== null && row.bScore !== null).length;
  const evidenceCoverage = rows.length ? Math.round((scored / rows.length) * 100) : 0;
  const completeness = Math.round((profileCompleteness(a) + profileCompleteness(b)) / 2);
  const recommendedCriteria = [...new Set([...CRITERIA[aKind], ...CRITERIA[bKind]])].slice(0, 8);
  const interpretation = relation === "same_kind"
    ? "يمكن بناء مقارنة مباشرة، بشرط توحيد الوحدات ومراعاة اتجاه كل معيار."
    : relation === "related_kinds"
      ? "توجد جوانب مشتركة، لكن ينبغي فصل المعايير الخاصة بكل طرف عن المعايير المشتركة."
      : relation === "cross_domain"
        ? "هذه مواجهة عابرة للتخصصات؛ لا ينبغي تفسير مجموع النقاط كحكم مطلق على قيمة الطرفين."
        : "لا تكفي بيانات التصنيف الحالية لتحديد عدالة المقارنة؛ يلزم التحقق من هوية العنصرين.";
  const kindLabels: Record<EntityKind, string> = { person: "شخص", animal: "حيوان", plant: "نبات", food: "طعام", country: "دولة", city: "مدينة", company: "شركة", software: "برمجيات", vehicle: "مركبة", work: "عمل إبداعي", sports: "رياضة / فريق", place: "مكان", object: "شيء", unknown: "غير محدد" };
  return { aKind, bKind, aKindLabel: kindLabels[aKind], bKindLabel: kindLabels[bKind], relation, relationLabel, profileCompleteness: completeness, evidenceCoverage, recommendedCriteria, interpretation };
}
