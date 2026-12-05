import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getSiteStats } from "@/lib/site-stats";

/**
 * Landing-page teaser for /stats. Hidden until the last 30 days pass STATS_LANDING_MIN_VISITS (default 50),
 * so the page never advertises a near-empty graph.
 */
export async function StatsStrip() {
  const stats = await getSiteStats();
  const min = Number(process.env.STATS_LANDING_MIN_VISITS ?? 50);
  if (!stats.configured || stats.totals.visits < min || !stats.days.length) return null;
  const countries = stats.countries.length;
  return (
    <section className="px-4 pb-4 sm:px-6">
      <Link
        href="/stats"
        className="surface group mx-auto grid max-w-7xl items-center gap-6 p-6 transition-shadow hover:shadow-[0_18px_50px_-30px_rgba(23,19,17,0.35)] sm:p-8 md:grid-cols-[1fr_1.2fr_auto]"
      >
        <div>
          <p className="eyebrow mb-2">[ open stats ]</p>
          <p className="text-2xl font-semibold tracking-tight">
            <span className="tabular">{stats.totals.visits.toLocaleString("en-US")}</span> visits
            <span className="font-normal text-muted-foreground"> in the last 30 days</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {stats.totals.pageViews.toLocaleString("en-US")} page views{countries ? ` from ${countries}+ countries` : ""}
          </p>
        </div>
        <Sparkline values={stats.days.map((d) => d.visits)} />
        <span className="flex items-center gap-1.5 text-sm font-medium">
          See all stats <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
    </section>
  );
}

/** Server-rendered SVG trend line: no charting library on the landing page. */
function Sparkline({ values }: { values: number[] }) {
  const w = 320;
  const h = 56;
  const max = Math.max(...values, 1);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 4 - (v / max) * (h - 8)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-14 w-full" aria-hidden>
      <polyline points={points} fill="none" stroke="var(--viz-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
