import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Container } from "@/components/layout/container";

const FOOTER_LINKS = [
  { href: "#cara-kerja", label: "Cara Kerja" },
  { href: "#jenjang", label: "Jenjang Bacaan" },
  { href: "#orang-tua", label: "Untuk Orang Tua" },
  { href: "#faq", label: "Pertanyaan" },
] as const;

function Footer(): React.JSX.Element {
  return (
    <footer className="border-t border-border bg-card">
      <Container className="py-10">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <Link href="/" className="inline-block">
              <BrandLogo />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Platform pemahaman bacaan berjenjang untuk anak usia 6–12 tahun dengan evaluasi
              kognitif dan pemantauan orang tua.
            </p>
          </div>

          <nav aria-label="Navigasi footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {FOOTER_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
            <a
              href="/api/v1/health"
              className="text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              Status API
            </a>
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
