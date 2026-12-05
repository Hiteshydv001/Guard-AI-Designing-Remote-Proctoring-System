import "server-only";
import { unstable_cache } from "next/cache";

/*
 * Public site statistics from Cloudflare Web Analytics (the same data as the Cloudflare dashboard), read through
 * Cloudflare's GraphQL Analytics API on the server and cached for an hour. The API token never reaches the browser.
 *
 * Every section is its own small query: if Cloudflare rejects one field, only that section is missing.
 *
 * Env (Vercel, server-only): CLOUDFLARE_ANALYTICS_TOKEN (Account Analytics: Read), CLOUDFLARE_ACCOUNT_ID,
 * optional STATS_HOST (defaults to the production hostname).
 */

const ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";
const DAYS = 30;

export type Row = { label: string; value: number };
export type DayRow = { date: string; visits: number; pageViews: number };
export type Vitals = { lcp: number | null; inp: number | null; cls: number | null };
export type SiteStats = {
  configured: boolean;
  host: string;
  days: DayRow[];
  totals: { visits: number; pageViews: number };
  pages: Row[];
  referrers: Row[];
  countries: Row[];
  browsers: Row[];
  os: Row[];
  devices: Row[];
  vitals: Vitals | null;
  updatedAt: string;
  missing: string[]; // sections Cloudflare didn't return
};

type Group = { count?: number; sum?: { visits?: number }; dimensions?: Record<string, string>; quantiles?: Record<string, number> };

function window(days = DAYS) {
  const end = new Date();
  const start = new Date(end.getTime() - days * 86_400_000);
  return { start: start.toISOString(), end: end.toISOString() };
}

async function query(groupField: string, selection: string, args: string): Promise<Group[]> {
  const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN;
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const q = `query { viewer { accounts(filter: { accountTag: ${JSON.stringify(account)} }) { ${groupField}(${args}) { ${selection} } } } }`;
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: q }),
    cache: "no-store", // caching happens one level up (unstable_cache)
  });
  const body = (await res.json().catch(() => null)) as {
    data?: { viewer?: { accounts?: Record<string, Group[]>[] } };
    errors?: { message: string }[];
  } | null;
  if (!res.ok || !body || body.errors?.length) {
    throw new Error(body?.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`);
  }
  return body.data?.viewer?.accounts?.[0]?.[groupField] ?? [];
}

function filter(host: string, days = DAYS) {
  const { start, end } = window(days);
  return `{ AND: [{ datetime_geq: ${JSON.stringify(start)}, datetime_leq: ${JSON.stringify(end)} }, { requestHost: ${JSON.stringify(host)} }] }`;
}

async function breakdown(host: string, dimension: string, limit = 8): Promise<Row[]> {
  const groups = await query(
    "rumPageloadEventsAdaptiveGroups",
    `count sum { visits } dimensions { ${dimension} }`,
    `filter: ${filter(host)}, limit: ${limit}, orderBy: [sum_visits_DESC]`
  );
  return groups
    .map((g) => ({ label: g.dimensions?.[dimension] || "(unknown)", value: g.sum?.visits ?? g.count ?? 0 }))
    .filter((r) => r.value > 0);
}

/** Local development only (STATS_DEMO=1): plausible sample numbers to design against. */
function demo(host: string): SiteStats {
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(Date.now() - (DAYS - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    const visits = Math.round(40 + i * 3 + 18 * Math.sin(i / 2.3));
    return { date, visits, pageViews: Math.round(visits * 2.4) };
  });
  const sum = days.reduce((t, d) => ({ visits: t.visits + d.visits, pageViews: t.pageViews + d.pageViews }), { visits: 0, pageViews: 0 });
  const rows = (pairs: [string, number][]) => pairs.map(([label, value]) => ({ label, value }));
  return {
    configured: true,
    host,
    days,
    totals: sum,
    pages: rows([["/", 1210], ["/sign-up", 388], ["/stats", 214], ["/sign-in", 190], ["/candidate", 121]]),
    referrers: rows([["(unknown)", 980], ["linkedin.com", 412], ["github.com", 233], ["google.com", 118]]),
    countries: rows([["India", 1180], ["United States", 260], ["Germany", 84], ["United Kingdom", 61], ["Canada", 40]]),
    browsers: rows([["Chrome", 1290], ["Safari", 240], ["Edge", 120], ["Firefox", 61]]),
    os: rows([["Windows", 820], ["Android", 470], ["iOS", 250], ["MacOSX", 140]]),
    devices: rows([["desktop", 1020], ["mobile", 690], ["tablet", 32]]),
    vitals: { lcp: 1840, inp: 160, cls: 0.04 },
    updatedAt: new Date().toISOString(),
    missing: [],
  };
}

async function load(): Promise<SiteStats> {
  const host = process.env.STATS_HOST || "guard-ai-proctor.vercel.app";
  if (process.env.STATS_DEMO === "1" && process.env.NODE_ENV !== "production") return demo(host);
  const base: SiteStats = {
    configured: Boolean(process.env.CLOUDFLARE_ANALYTICS_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID),
    host,
    days: [],
    totals: { visits: 0, pageViews: 0 },
    pages: [],
    referrers: [],
    countries: [],
    browsers: [],
    os: [],
    devices: [],
    vitals: null,
    updatedAt: new Date().toISOString(),
    missing: [],
  };
  if (!base.configured) return base;

  const tasks = {
    days: query(
      "rumPageloadEventsAdaptiveGroups",
      "count sum { visits } dimensions { date }",
      `filter: ${filter(host)}, limit: ${DAYS + 2}, orderBy: [date_ASC]`
    ),
    pages: breakdown(host, "requestPath"),
    referrers: breakdown(host, "refererHost"),
    countries: breakdown(host, "countryName"),
    browsers: breakdown(host, "userAgentBrowser", 6),
    os: breakdown(host, "userAgentOS", 6),
    devices: breakdown(host, "deviceType", 4),
    vitals: query(
      "rumWebVitalsEventsAdaptiveGroups",
      "quantiles { largestContentfulPaintP75 interactionToNextPaintP75 cumulativeLayoutShiftP75 }",
      `filter: ${filter(host)}, limit: 1`
    ),
  };
  const keys = Object.keys(tasks) as (keyof typeof tasks)[];
  const settled = await Promise.allSettled(keys.map((k) => tasks[k]));

  settled.forEach((r, i) => {
    const key = keys[i];
    if (r.status === "rejected") {
      base.missing.push(key);
      console.warn(`[site-stats] ${key}: ${(r.reason as Error).message}`);
      return;
    }
    if (key === "days") {
      const byDate = new Map((r.value as Group[]).map((g) => [g.dimensions?.date ?? "", g]));
      // Fill gaps so the chart has one point per day.
      for (let d = DAYS - 1; d >= 0; d--) {
        const date = new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10);
        const g = byDate.get(date);
        base.days.push({ date, visits: g?.sum?.visits ?? 0, pageViews: g?.count ?? 0 });
      }
      base.totals = base.days.reduce(
        (t, d) => ({ visits: t.visits + d.visits, pageViews: t.pageViews + d.pageViews }),
        { visits: 0, pageViews: 0 }
      );
    } else if (key === "vitals") {
      const q = (r.value as Group[])[0]?.quantiles;
      base.vitals = q
        ? {
            lcp: q.largestContentfulPaintP75 ?? null,
            inp: q.interactionToNextPaintP75 ?? null,
            cls: q.cumulativeLayoutShiftP75 ?? null,
          }
        : null;
    } else {
      base[key] = r.value as Row[];
    }
  });
  return base;
}

/** Cached for an hour across all visitors (one Cloudflare round trip per hour, not per page view). */
export const getSiteStats = unstable_cache(load, ["site-stats-v1"], { revalidate: 3600 });
