import type { EntityKind } from "./intelligence";

export type ComparisonFacet = {
  id: string;
  title: string;
  question: string;
  aliases: string[];
  kinds: EntityKind[];
  crossDomainLens: string;
  caution: string;
};

// A reusable question bank, not a fact database. The model must retrieve evidence
// for each side and may use a clearly-labelled proxy when exact measures differ.
const groups: { prefix: string; kinds: EntityKind[]; lens: string; caution: string; items: [string, string, string[]][] }[] = [
  { prefix: "scale", kinds: ["country","city","company","sports","person","place","object","software","vehicle"], lens: "overall scale, reach or capacity", caution: "State exactly what is being measured; scale is not quality.", items: [
    ["الحجم العام","ما حجم كل طرف من حيث المقياس الأنسب لطبيعته؟",["الحجم","الضخامة","scale","size"]],
    ["الانتشار الجغرافي","إلى أي مدى يمتد حضور كل طرف جغرافيًا؟",["الانتشار","المناطق","countries served","geographic reach"]],
    ["عدد المستفيدين","كم شخصًا أو جهة يصل إليهم كل طرف؟",["المستخدمون","العملاء","السكان","audience","users"]],
    ["السعة الاستيعابية","ما أقصى سعة أو قدرة تشغيلية موثقة؟",["الطاقة","capacity","throughput"]],
    ["حجم العمليات","ما حجم النشاط أو العمليات السنوية؟",["العمليات","production volume","activity"]],
    ["الحضور العالمي","ما مدى الحضور الدولي أو الاعتراف العالمي؟",["العالمي","international presence","global reach"]],
    ["التغطية","ما نطاق التغطية أو الخدمات التي يوفرها؟",["coverage","الخدمات","availability"]],
    ["النمو","كيف تغير حجمه أو نطاقه عبر الزمن؟",["النمو","growth","expansion"]],
    ["الاستمرارية","إلى أي مدى حافظ على نشاطه عبر الزمن؟",["الاستمرارية","longevity","continuity"]],
    ["الانتشار الرقمي","ما حجم حضوره الرقمي أو استخدامه عبر المنصات؟",["digital reach","online presence","التفاعل الرقمي"]]
  ]},
  { prefix: "economy", kinds: ["country","city","company","person","sports","software","vehicle"], lens: "economic scale or financial performance", caution: "Use the closest defensible economic indicator, name it precisely, and disclose that GDP, revenue, income and valuation are not equivalent.", items: [
    ["الإيرادات أو الناتج الاقتصادي","ما حجم التدفقات الاقتصادية السنوية؟",["الإيرادات","الدخل","المبيعات","الناتج المحلي الإجمالي","GDP","revenue","sales"]],
    ["النمو المالي","كيف تطورت الإيرادات أو القيمة الاقتصادية؟",["financial growth","revenue growth","نمو الإيرادات"]],
    ["القيمة السوقية أو الاقتصادية","ما القيمة السوقية أو التقدير الاقتصادي الموثق؟",["market cap","valuation","القيمة السوقية"]],
    ["الربحية أو الفائض","ما مقدار الربح أو الفائض المالي؟",["profit","net income","surplus","صافي الربح"]],
    ["الميزانية أو الموارد المالية","ما حجم الميزانية أو الموارد المتاحة؟",["budget","financial resources","الميزانية"]],
    ["الاستثمار والإنفاق","ما حجم الاستثمار أو الإنفاق التطويري؟",["investment","R&D spending","الإنفاق"]],
    ["التجارة والصادرات","ما حجم التجارة أو الصادرات المرتبطة به؟",["exports","trade","الصادرات"]],
    ["الوظائف وفرص العمل","كم وظيفة أو فرصة عمل يدعمها؟",["employees","jobs","employment","الموظفون"]],
    ["الإنتاجية","ما الناتج مقارنة بالموارد أو الوقت؟",["productivity","الإنتاجية"]],
    ["الكفاءة الاقتصادية","ما مقدار المخرجات مقابل التكلفة؟",["cost efficiency","economic efficiency","الكفاءة"]]
  ]},
  { prefix: "impact", kinds: ["country","city","company","person","animal","plant","place","software","sports","work"], lens: "documented influence or outcomes", caution: "Separate measured outcomes from reputation or claims of causation.", items: [
    ["الأثر الاجتماعي","ما التغيير الاجتماعي الموثق الذي أحدثه؟",["social impact","التأثير الاجتماعي"]],
    ["الأثر الاقتصادي","ما أثره الموثق على الاقتصاد أو السوق؟",["economic impact","التأثير الاقتصادي"]],
    ["الأثر العلمي","ما إسهامه في المعرفة أو الاكتشافات؟",["scientific impact","الأثر العلمي"]],
    ["الأثر الثقافي","كيف أثر في الثقافة أو السلوك أو الأعمال اللاحقة؟",["cultural impact","التأثير الثقافي"]],
    ["الأثر البيئي","ما أثره على البيئة أو النظم البيئية؟",["environmental impact","الأثر البيئي"]],
    ["الأثر التعليمي","ما إسهامه في التعليم أو نشر المعرفة؟",["educational impact","التعليم"]],
    ["الأثر التقني","ما أثره في تطوير التكنولوجيا أو تبنيها؟",["technology impact","الأثر التقني"]],
    ["الأثر طويل المدى","ما النتائج التي استمرت بعد ظهوره؟",["long-term impact","الأثر المستدام"]],
    ["الاعتماد عليه","إلى أي مدى تعتمد عليه جهات أو مجتمعات؟",["reliance","dependency","الاعتماد"]],
    ["التغيير الذي أحدثه","ما أبرز تغيير يمكن نسبته إليه بأدلة؟",["change","transformation","التغيير"]]
  ]},
  { prefix: "achievement", kinds: ["person","company","country","city","sports","work","software","vehicle","animal","plant"], lens: "verified achievements, awards and records", caution: "Only count independently documented achievements; do not infer merit from the number of mentions.", items: [
    ["الإنجازات الكبرى","ما أهم الإنجازات الموثقة؟",["achievements","الإنجازات"]],
    ["الجوائز والتكريمات","ما الجوائز أو أوجه التكريم التي حصل عليها؟",["awards","honors","الجوائز"]],
    ["الأرقام القياسية","ما الأرقام القياسية المعترف بها؟",["records","الأرقام القياسية"]],
    ["الابتكارات","ما الابتكارات أو الاختراعات المنسوبة إليه؟",["innovations","inventions","الابتكار"]],
    ["الاعتمادات والاعتراف","ما الاعتمادات أو الاعترافات الرسمية؟",["certifications","recognition","اعتماد"]],
    ["الإنجازات التاريخية","ما الإنجازات التي شكلت سابقة تاريخية؟",["historic firsts","first","سابقة"]],
    ["التأثير في المجال","ما مدى إسهامه في دفع مجاله إلى الأمام؟",["field contribution","الإسهام"]],
    ["النجاح التنافسي","كيف كانت نتائجه في المنافسات ذات الصلة؟",["competitive success","النجاح"]],
    ["التطور والتحسن","ما التحسن المثبت مقارنة بمراحله السابقة؟",["improvement","progress","التطور"]],
    ["الاستثنائية","ما الذي يجعله متميزًا وفق أدلة قابلة للتحقق؟",["distinctiveness","uniqueness","التميز"]]
  ]},
  { prefix: "quality", kinds: ["software","vehicle","object","company","work","sports","person","animal","plant","food"], lens: "quality, capability and performance", caution: "Choose domain-specific measures; do not assume that bigger or more features means better.", items: [
    ["الأداء","كيف يقارن أداؤه في المهام الأساسية؟",["performance","الأداء"]],
    ["الجودة","ما مستوى الجودة وفق اختبارات أو تقييمات موثوقة؟",["quality","الجودة"]],
    ["الكفاءة","ما كفاءته في استخدام الوقت أو الطاقة أو الموارد؟",["efficiency","الكفاءة"]],
    ["الاعتمادية","ما مدى ثباته وقلة أعطاله أو إخفاقاته؟",["reliability","اعتمادية"]],
    ["السلامة","ما مستوى السلامة والمخاطر المرتبطة به؟",["safety","السلامة"]],
    ["المتانة","ما مدى تحمله واستمراره في الاستخدام؟",["durability","المتانة"]],
    ["سهولة الاستخدام","ما مدى سهولة تعلمه واستخدامه؟",["usability","سهولة الاستخدام"]],
    ["التنوع","ما تنوع الوظائف أو الاستخدامات المتاحة؟",["versatility","التنوع"]],
    ["الدقة","ما مستوى الدقة في النتائج أو الوظائف؟",["accuracy","الدقة"]],
    ["التوافق","مع كم نظامًا أو معيارًا أو بيئة يتوافق؟",["compatibility","التوافق"]]
  ]},
  { prefix: "resources", kinds: ["country","city","company","place","animal","plant","vehicle","object","software"], lens: "resources, assets or natural and technical capacity", caution: "Compare like-for-like resources and distinguish ownership, access and potential.", items: [
    ["الموارد المتاحة","ما الموارد الأساسية المتاحة لكل طرف؟",["resources","الموارد"]],
    ["الأصول والممتلكات","ما الأصول أو الممتلكات الموثقة؟",["assets","holdings","الممتلكات"]],
    ["البنية التحتية","ما البنية التحتية التي يمتلكها أو يعتمد عليها؟",["infrastructure","البنية التحتية"]],
    ["المرافق","ما المرافق أو المنشآت المتاحة؟",["facilities","المرافق"]],
    ["الموارد البشرية","ما حجم الخبرات أو الكفاءات البشرية؟",["human capital","workforce","الموارد البشرية"]],
    ["المعرفة والبيانات","ما حجم المعرفة أو البيانات المتاحة؟",["knowledge base","data","المعرفة"]],
    ["الموارد الطبيعية","ما الموارد الطبيعية المرتبطة به؟",["natural resources","الموارد الطبيعية"]],
    ["القدرات التقنية","ما القدرات التقنية أو الحوسبية المتاحة؟",["technical capacity","computing power","القدرات"]],
    ["القدرة الإنتاجية","ما قدرته على إنتاج السلع أو تقديم الخدمات؟",["production capacity","القدرة الإنتاجية"]],
    ["سلاسل الإمداد","ما مدى قوة واستقرار سلاسل الإمداد؟",["supply chain","سلاسل الإمداد"]]
  ]},
  { prefix: "history", kinds: ["person","country","city","company","work","sports","software","vehicle","place","animal","plant"], lens: "history, origins and longevity", caution: "Use comparable time spans and distinguish founding, discovery, release and first documentation.", items: [
    ["تاريخ النشأة","متى وكيف نشأ أو تأسس؟",["founded","origin","تأسيس","النشأة"]],
    ["العمر والاستمرارية","كم استمر وجوده أو نشاطه؟",["age","longevity","العمر"]],
    ["المحطات التاريخية","ما أهم المحطات في تاريخه؟",["milestones","محطات"]],
    ["التحولات الكبرى","ما أبرز التحولات التي مر بها؟",["turning points","التحولات"]],
    ["الريادة الزمنية","هل كان من الأوائل في مجاله؟",["pioneer","first mover","الريادة"]],
    ["التطور عبر الزمن","كيف تغيرت خصائصه أو أدواره؟",["evolution","تطور"]],
    ["الاستمرارية المؤسسية","هل حافظ على هويته أو مؤسساته؟",["institutional continuity","الاستمرارية"]],
    ["الانتشار التاريخي","كيف اتسع انتشاره عبر الفترات؟",["historical spread","الانتشار التاريخي"]],
    ["الأحداث المرتبطة به","ما الأحداث الكبرى المرتبطة به؟",["associated events","الأحداث"]],
    ["الإرث","ما الإرث الذي تركه؟",["legacy","الإرث"]]
  ]},
  { prefix: "reputation", kinds: ["person","company","country","city","work","software","sports","vehicle","food"], lens: "public recognition and reputation", caution: "Popularity and media coverage are not proof of quality; use dated, independent indicators.", items: [
    ["الشهرة والاعتراف","ما مدى شهرته أو الاعتراف به؟",["fame","recognition","الشهرة"]],
    ["رضا الجمهور","ما مستوى رضا المستخدمين أو الجمهور؟",["customer satisfaction","audience satisfaction","الرضا"]],
    ["التقييمات المستقلة","كيف تقيمه جهات مستقلة موثوقة؟",["reviews","ratings","التقييم"]],
    ["الحضور الإعلامي","ما حجم حضوره الإعلامي الموثق؟",["media presence","الإعلام"]],
    ["الثقة والسمعة","ما مستوى الثقة والسمعة وفق مؤشرات موثوقة؟",["trust","reputation","الثقة"]],
    ["الولاء","ما مدى استمرار ارتباط الجمهور أو العملاء به؟",["loyalty","الولاء"]],
    ["الانتشار بين المختصين","ما مدى اعتماده أو تقديره لدى المختصين؟",["expert adoption","اعتماد الخبراء"]],
    ["التأثير في الرأي العام","ما مدى تأثيره في النقاش العام؟",["public opinion","الرأي العام"]],
    ["الانتشار المجتمعي","ما مدى حضوره في الحياة اليومية؟",["mainstream adoption","الانتشار"]],
    ["الاستجابة والنقد","كيف تعامل مع النقد والتحديات؟",["criticism","response","النقد"]]
  ]},
  { prefix: "future", kinds: ["country","city","company","person","software","vehicle","sports","animal","plant","place"], lens: "future readiness and resilience", caution: "Frame forecasts as scenarios, not facts; rely on documented plans and measurable indicators.", items: [
    ["القدرة على التكيف","كيف يتكيف مع التغيرات؟",["adaptability","التكيف"]],
    ["المرونة أمام الأزمات","كيف يصمد أمام الأزمات والاضطرابات؟",["resilience","المرونة"]],
    ["الاستعداد للمستقبل","ما مدى استعداده للتحديات القادمة؟",["future readiness","الاستعداد"]],
    ["إمكانات التطور","ما فرص التطور المدعومة بخطط أو أدلة؟",["potential","إمكانات"]],
    ["الاستدامة","هل يمكن استمرار أدائه دون استنزاف الموارد؟",["sustainability","الاستدامة"]],
    ["إدارة المخاطر","ما مدى قدرته على تحديد المخاطر وإدارتها؟",["risk management","إدارة المخاطر"]],
    ["الابتكار المستقبلي","ما خططه أو مساراته الابتكارية القادمة؟",["innovation pipeline","الابتكار المستقبلي"]],
    ["الاستقلالية","ما مدى استقلاله عن أطراف أو موارد خارجية؟",["independence","الاستقلالية"]],
    ["قابلية التوسع","هل يمكن توسيع نشاطه أو قدراته؟",["scalability","قابلية التوسع"]],
    ["الجاهزية التقنية","ما مدى جاهزيته للتقنيات الجديدة؟",["technology readiness","الجاهزية التقنية"]]
  ]},
  { prefix: "domain", kinds: ["person","animal","plant","food","country","city","company","software","vehicle","work","sports","place","object","unknown"], lens: "the most meaningful domain-specific capability", caution: "Select only when the evidence directly supports the criterion for both entities.", items: [
    ["القدرات الأساسية","ما القدرات الجوهرية التي تميز كل طرف؟",["core capabilities","القدرات"]],
    ["الوظيفة الرئيسية","ما الوظيفة أو الدور الأساسي لكل طرف؟",["main function","الوظيفة"]],
    ["التنوع الوظيفي","ما تنوع الأدوار أو الوظائف؟",["functional range","تنوع الوظائف"]],
    ["التخصص","في أي مجال يتفوق تخصص كل طرف؟",["specialization","التخصص"]],
    ["النتائج الملموسة","ما النتائج الفعلية التي حققها؟",["outcomes","النتائج"]],
    ["القيود والتحديات","ما أبرز القيود والتحديات المثبتة؟",["limitations","challenges","التحديات"]],
    ["الميزة النسبية","ما الميزة النسبية لكل طرف في سياقه؟",["comparative advantage","الميزة"]],
    ["الفرص المتاحة","ما الفرص الواقعية المتاحة لكل طرف؟",["opportunities","الفرص"]],
    ["الأهمية الاستراتيجية","ما أهميته الاستراتيجية في مجاله؟",["strategic importance","الأهمية"]],
    ["التأثير الكلي","ما مجمل أثره وفق الأدلة المتاحة؟",["overall impact","التأثير الكلي"]]
  ]}
];

export const COMPARISON_FACETS: ComparisonFacet[] = groups.flatMap((group) =>
  group.items.map(([title, question, aliases], index) => ({
    id: `${group.prefix}-${String(index + 1).padStart(2, "0")}`,
    title,
    question,
    aliases,
    kinds: group.kinds,
    crossDomainLens: group.lens,
    caution: group.caution,
  })),
);

export function getFacetCandidates(aKind: EntityKind, bKind: EntityKind, limit = 100): ComparisonFacet[] {
  const score = (facet: ComparisonFacet) =>
    Number(facet.kinds.includes(aKind)) + Number(facet.kinds.includes(bKind));
  return [...COMPARISON_FACETS]
    .map((facet) => ({ facet, score: score(facet) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.facet.id.localeCompare(b.facet.id))
    .slice(0, limit)
    .map(({ facet }) => facet);
}
