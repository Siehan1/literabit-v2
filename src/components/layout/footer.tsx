import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Container } from "@/components/layout/container";
import { DEFAULT_LANDING_NAV_ITEMS } from "@/components/layout/navbar";
import type { NavItem } from "@/components/layout/mobile-nav-menu";

export type FooterProps = {
  items?: readonly NavItem[];
};

function Footer({ items = DEFAULT_LANDING_NAV_ITEMS }: FooterProps): React.JSX.Element {
  return (
    <footer className="border-t border-border bg-card">
      <Container className="py-10">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <BrandLogo />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Platform pemahaman bacaan berjenjang untuk anak usia 6–12 tahun dengan evaluasi
              kognitif dan pemantauan orang tua.
            </p>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {items.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="mt-8 border-t border-border pt-6 text-xs text-muted-foreground">
          © 2026 Literabit. Dirancang untuk membangun kebiasaan membaca yang teliti sejak dini.
        </div>
      </Container>
    </footer>
  );
}

export { Footer };
