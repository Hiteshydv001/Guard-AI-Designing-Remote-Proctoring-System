"use client";

import { Eye, Gauge, Globe2, MousePointerClick } from "lucide-react";
import type { Row, SiteStats } from "@/lib/site-stats";
import { BarList, TrendChart } from "@/components/app/charts";
import { Section, StatCard } from "@/components/app/kit";
import { cn } from "@/lib/utils";

// Fixed locale/time zone: the page renders on the server and in the browser, and both must produce identical text.
const nf = (n: number) => n.toLocaleString("en-US");
const stamp = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(iso)) + " UTC";

function Breakdown({ title, rows, empty, label }: { title: string; rows: Row[]; empty: string; label?: (s: string) => string }) {
  return (
    <Section title={title}>
      <BarList items={rows.map((r) => ({ label: label ? label(r.label) : r.label, value: r.value }))} format={nf} empty={empty} />
    </Section>
  );
}

/** Core Web Vitals at the 75th percentile, rated with Google's thresholds. */
function Vital({ name, value, unit, good, poor, hint }: { name: string; value: number | null; unit: "ms" | "s" | ""; good: number; poor: number; hint: string }) {
  const rating = value === null ? null : value <= good ? "Good" : value <= poor ? "Needs work" : "Poor";
  const shown = value === null ? "—" : unit === "s" ? `${(value / 1000).toFixed(2)} s` : unit === "ms" ? `${Math.round(value)} ms` : value.toFixed(3);
  return (
    <div className="rounded-2xl bg-muted/50 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{name}</p>
        {rating && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-medium",
              rating === "Good" && "bg-success/10 text-success",
              rating === "Needs work" && "bg-warning/10 text-warning",
              rating === "Poor" && "bg-destructive/10 text-destructive"
            )}
          >
            {rating}
          </span>
        )}
      </div>
      <p className="tabular mt-2 text-2xl font-semibold tracking-tight">{shown}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export function StatsView({ stats }: { stats: SiteStats }) {
  const { totals, days } = stats;
  const perVisit = totals.visits ? (totals.pageViews / totals.visits).toFixed(1) : "—";
  const updated = stamp(stats.updatedAt);

  if (!stats.configured) {
    return (
      <div className="surface p-8 text-center text-sm text-muted-foreground">
        Visitor statistics are being set up. Check back soon.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Visits" value={nf(totals.visits)} hint="Last 30 days" icon={MousePointerClick} tone="ink" />
        <StatCard label="Page views" value={nf(totals.pageViews)} hint="Last 30 days" icon={Eye} />
        <StatCard label="Pages per visit" value={perVisit} hint="Average" icon={Gauge} />
        <StatCard label="Countries" value={nf(stats.countries.length)} hint="Top countries shown below" icon={Globe2} />
      </div>

      <Section title="Visits and page views" description="Per day, last 30 days">
        {days.length ? (
          <TrendChart
            data={days}
            series={[
              { key: "visits", name: "Visits", total: totals.visits },
              { key: "pageViews", name: "Page views", total: totals.pageViews },
            ]}
          />
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">No visits recorded yet.</p>
        )}
      </Section>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Breakdown title="Top pages" rows={stats.pages} empty="No page data yet" />
        <Breakdown title="Where visitors come from" rows={stats.referrers} empty="No referrers yet" label={(l) => (l === "(unknown)" || !l ? "Direct / unknown" : l)} />
        <Breakdown title="Countries" rows={stats.countries} empty="No country data yet" />
        <Breakdown title="Browsers" rows={stats.browsers} empty="No browser data yet" />
        <Breakdown title="Operating systems" rows={stats.os} empty="No OS data yet" />
        <Breakdown title="Devices" rows={stats.devices} empty="No device data yet" label={(l) => l.charAt(0).toUpperCase() + l.slice(1)} />
      </div>

      {stats.vitals && (
        <Section title="Page speed" description="Core Web Vitals measured in real visitors' browsers (75th percentile)">
          <div className="grid gap-3 sm:grid-cols-3">
            <Vital name="Largest Contentful Paint" value={stats.vitals.lcp} unit="s" good={2500} poor={4000} hint="How fast the main content appears" />
            <Vital name="Interaction to Next Paint" value={stats.vitals.inp} unit="ms" good={200} poor={500} hint="How quickly the page responds to input" />
            <Vital name="Cumulative Layout Shift" value={stats.vitals.cls} unit="" good={0.1} poor={0.25} hint="How much the layout jumps while loading" />
          </div>
        </Section>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Data from Cloudflare Web Analytics for {stats.host}: cookie-free, no personal data. Updated hourly · last refreshed {updated}.
        {stats.missing.length > 0 && ` Some sections are unavailable right now (${stats.missing.join(", ")}).`}
      </p>
    </div>
  );
}
