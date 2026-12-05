import { LandingNav } from "@/components/landing/nav";
import { Hero } from "@/components/landing/hero";
import { Faq, Features, FinalCta, Footer, HowItWorks, IdentityPrivacy, Statement } from "@/components/landing/sections";
import { StatsStrip } from "@/components/stats/stats-strip";

export const metadata = {
  title: "Guard AI — AI-proctored online exams",
  description:
    "Server-side AI proctoring with face, phone and identity checks, live monitoring and analytics. Nothing for students to install.",
};

// The visitor-stats teaser refreshes hourly; the rest of the page is static.
export const revalidate = 3600;

export default function Home() {
  return (
    <div className="ambient">
      <LandingNav />
      <main>
        <Hero />
        <Statement />
        <Features />
        <HowItWorks />
        <IdentityPrivacy />
        <Faq />
        <StatsStrip />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
