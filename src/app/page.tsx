import { FaqAndCtaSection } from "@/app/_components/faq-and-cta-section";
import { HeroSection } from "@/app/_components/hero-section";
import { LearningFlowSection } from "@/app/_components/learning-flow-section";
import { ParentControlSection } from "@/app/_components/parent-control-section";
import { ReadingLevelsSection } from "@/app/_components/reading-levels-section";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";

export default function Home(): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <HeroSection />
        <LearningFlowSection />
        <ReadingLevelsSection />
        <ParentControlSection />
        <FaqAndCtaSection />
      </main>
      <Footer />
    </div>
  );
}
