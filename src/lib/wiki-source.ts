/* eslint-disable @typescript-eslint/no-explicit-any */
// Fetches facts from Wikidata and Wikipedia (free, no API key, no AI credits).
import { ALL_PROPS, type Claim, type EntityData } from "./compare-engine";

const UA = "compare-and-contrive/1.0 (https://compare-and-contrive.lovable.app)";
const WD = "https://www.wikidata.org/w/api.php";
const enc = encodeURIComponent;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

type WdSnak = {
  snaktype: string;
  datavalue?: { type: string; value: any };
};
type WdClaim = { mainsnak: WdSnak; rank?: string };
type WdEntity = {
  id: string;
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  claims?: Record<string, WdClaim[]>;
  sitelinks?: Record<string, { title: string }>;
};

const NOT_LANG_SITES = new Set(["commonswiki", "specieswiki", "metawiki", "mediawikiwiki", "wikidatawiki", "wikimaniawiki"]);

function isDisambiguation(desc?: string) {
  const d = (desc ?? "").toLowerCase();
  return d.includes("disambiguation") || d.includes("صفحة توضيح");
}

async function resolveId(name: string): Promise<string | null> {
  for (const lang of ["ar", "en"]) {
    try {
      const j = await getJson<{ search?: { id: string; description?: string }[] }>(
        `${WD}?action=wbsearchentities&search=${enc(name)}&language=${lang}&uselang=ar&type=item&limit=5&format=json`,
      );
      const hit = j.search?.find((s) => !isDisambiguation(s.description));
      if (hit) return hit.id;
    } catch {
      // try the next language
    }
  }
  for (const lang of ["ar", "en"]) {
    try {
      const j = await getJson<{ query?: { pages?: { pageprops?: { wikibase_item?: string } }[] } }>(
        `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${enc(name)}&gsrlimit=1&prop=pageprops&ppprop=wikibase_item&format=json&formatversion=2`,
      );
      const id = j.query?.pages?.[0]?.pageprops?.wikibase_item;
      if (id) return id;
    } catch {
      // give up on this language
    }
  }
  return null;
}

async function getEntities(ids: string[], props: string): Promise<Record<string, WdEntity>> {
  const out: Record<string, WdEntity> = {};
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const j = await getJson<{ entities?: Record<string, WdEntity> }>(
      `${WD}?action=wbgetentities&ids=${chunk.join("|")}&props=${props}&languages=ar|en&format=json`,
    );
    Object.assign(out, j.entities ?? {});
  }
  return out;
}

function parseTime(v: { time: string; precision: number }): Claim | null {
  const m = /^([+-]\d+)-(\d\d)-(\d\d)/.exec(v.time);
  if (!m) return null;
  return { type: "time", year: parseInt(m[1] ?? "0", 10), month: parseInt(m[2] ?? "0", 10), day: parseInt(m[3] ?? "0", 10), precision: v.precision };
}

type RawClaim =
  | { kind: "item"; id: string }
  | { kind: "quantity"; amount: number; unitId: string }
  | { kind: "done"; claim: Claim };

function rawClaims(entity: WdEntity): Record<string, RawClaim[]> {
  const out: Record<string, RawClaim[]> = {};
  for (const pid of ALL_PROPS) {
    const list = entity.claims?.[pid];
    if (!list?.length) continue;
    const preferred = list.filter((c) => c.rank === "preferred");
    const pool = preferred.length ? preferred : list.filter((c) => c.rank !== "deprecated");
    const raws: RawClaim[] = [];
    for (const c of pool) {
      const dv = c.mainsnak.snaktype === "value" ? c.mainsnak.datavalue : undefined;
      if (!dv) continue;
      if (dv.type === "wikibase-entityid" && typeof dv.value?.id === "string") raws.push({ kind: "item", id: dv.value.id });
      else if (dv.type === "quantity") {
        const amount = parseFloat(dv.value.amount);
        const unitId = typeof dv.value.unit === "string" ? (dv.value.unit.split("/").pop() ?? "") : "";
        if (Number.isFinite(amount)) raws.push({ kind: "quantity", amount, unitId: unitId.startsWith("Q") ? unitId : "" });
      } else if (dv.type === "time") {
        const t = parseTime(dv.value);
        if (t) raws.push({ kind: "done", claim: t });
      } else if (dv.type === "string" && typeof dv.value === "string") raws.push({ kind: "done", claim: { type: "string", text: dv.value } });
    }
    if (!raws.length) continue;
    // Quantities usually list history oldest-first, so keep the latest; items keep the first few.
    const quantities = raws.filter((r) => r.kind === "quantity");
    out[pid] = quantities.length ? [quantities[quantities.length - 1] as RawClaim] : raws.slice(0, 3);
  }
  return out;
}

type PageInfo = { extract?: string; length?: number; fullurl?: string; missing?: boolean };

async function getPage(lang: string, title: string): Promise<PageInfo | null> {
  try {
    const j = await getJson<{ query?: { pages?: PageInfo[] } }>(
      `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts|info&inprop=url&exintro=1&explaintext=1&redirects=1&titles=${enc(title)}&format=json&formatversion=2`,
    );
    const p = j.query?.pages?.[0];
    return p && !p.missing ? p : null;
  } catch {
    return null;
  }
}

function ymd(d: Date) {
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}

async function getViews30d(lang: string, title: string): Promise<number | null> {
  try {
    const end = new Date(Date.now() - 86400000);
    const start = new Date(Date.now() - 31 * 86400000);
    const j = await getJson<{ items?: { views: number }[] }>(
      `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${lang}.wikipedia/all-access/user/${enc(title.replace(/ /g, "_"))}/daily/${ymd(start)}/${ymd(end)}`,
    );
    if (!j.items?.length) return null;
    return j.items.reduce((s, x) => s + x.views, 0);
  } catch {
    return null;
  }
}

async function loadEntity(input: string): Promise<EntityData | null> {
  const id = await resolveId(input);
  if (!id) return null;
  const entity = (await getEntities([id], "labels|descriptions|claims|sitelinks"))[id];
  if (!entity) return null;

  const raws = rawClaims(entity);
  const needLabels = new Set<string>();
  for (const list of Object.values(raws))
    for (const r of list) {
      if (r.kind === "item") needLabels.add(r.id);
      if (r.kind === "quantity" && r.unitId) needLabels.add(r.unitId);
    }
  let labels: Record<string, WdEntity> = {};
  if (needLabels.size) {
    try {
      labels = await getEntities([...needLabels], "labels");
    } catch {
      labels = {};
    }
  }
  const ar = (qid: string) => labels[qid]?.labels?.ar?.value ?? labels[qid]?.labels?.en?.value ?? "";
  const en = (qid: string) => labels[qid]?.labels?.en?.value ?? "";

  const claims: Record<string, Claim[]> = {};
  for (const [pid, list] of Object.entries(raws)) {
    claims[pid] = list.map((r): Claim => {
      if (r.kind === "item") return { type: "item", id: r.id, label: ar(r.id), labelEn: en(r.id) };
      if (r.kind === "quantity") return { type: "quantity", amount: r.amount, unit: r.unitId ? ar(r.unitId) : "" };
      return r.claim;
    });
  }

  const sitelinks = entity.sitelinks ?? {};
  const langCount = Object.keys(sitelinks).filter((k) => k.endsWith("wiki") && !NOT_LANG_SITES.has(k)).length;
  const arTitle = sitelinks.arwiki?.title;
  const enTitle = sitelinks.enwiki?.title;

  const [arPage, enPage, views] = await Promise.all([
    arTitle ? getPage("ar", arTitle) : Promise.resolve(null),
    enTitle ? getPage("en", enTitle) : Promise.resolve(null),
    enTitle ? getViews30d("en", enTitle) : arTitle ? getViews30d("ar", arTitle) : Promise.resolve(null),
  ]);

  const page = arPage ?? enPage;
  const label = entity.labels?.ar?.value ?? entity.labels?.en?.value ?? input;
  return {
    input,
    id,
    label,
    labelEn: entity.labels?.en?.value ?? "",
    description: entity.descriptions?.ar?.value ?? "",
    descriptionEn: entity.descriptions?.en?.value ?? "",
    extract: page?.extract ?? "",
    articleUrl: page?.fullurl ?? null,
    wikidataUrl: `https://www.wikidata.org/wiki/${id}`,
    langCount,
    articleLength: (enPage ?? arPage)?.length ?? null,
    views30d: views,
    claims,
  };
}

const cache = new Map<string, { at: number; value: EntityData | null }>();
const TTL = 30 * 60 * 1000;

export async function fetchEntity(input: string): Promise<EntityData | null> {
  const key = input.trim().toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = await loadEntity(input.trim());
  if (cache.size > 200) cache.clear();
  // Only cache successes so a temporary network failure is retried.
  if (value) cache.set(key, { at: Date.now(), value });
  return value;
}
