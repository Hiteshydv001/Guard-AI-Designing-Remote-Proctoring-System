import { LandingNav } from "@/components/landing/nav";
import { Footer } from "@/components/landing/sections";
import { StatsView } from "@/components/stats/stats-view";
import { getSiteStats } from "@/lib/site-stats";

export const metadata = {
  title: "Open stats",
  description: "Guard AI's visitor statistics, published openly: visits, top pages, countries, devices and page speed.",
};

// Rebuilt at most once an hour; the data itself is cached for an hour too.
export const revalidate = 3600;

export default async function StatsPage() {
  const stats = await getSiteStats();
  return (
    <div className="ambient min-h-screen">
      <LandingNav />
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6">
        <p className="eyebrow mb-3">[ open stats ]</p>
        <h1 className="display mb-2 text-4xl leading-[1.05] sm:text-5xl">
          Guard AI, <b>in numbers.</b>
        </h1>
        <p className="mb-10 max-w-2xl text-[15px] text-muted-foreground">
          Who visits the project, from where and on what, published as it happens. The same numbers the maintainers see.
        </p>
        <StatsView stats={stats} />
      </main>
      <Footer />
    </div>
  );
}
