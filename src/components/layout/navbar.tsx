import Link from "next/link";
import { Menu } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "#cara-kerja", label: "Cara Kerja" },
  { href: "#jenjang", label: "Jenjang Bacaan" },
  { href: "#orang-tua", label: "Untuk Orang Tua" },
  { href: "#faq", label: "Pertanyaan" },
] as const;

function Navbar(): React.JSX.Element {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-sm">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/"
          className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:ring-offset-2"
        >
          <BrandLogo />
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Button render={<a href="#mulai" />} nativeButton={false} variant="ghost" size="sm">
            Masuk
          </Button>
          <Button render={<a href="#mulai" />} nativeButton={false} variant="cta" size="sm">
            Daftar Akun Orang Tua
          </Button>
        </div>

        <details className="relative md:hidden">
          <summary
            aria-label="Buka menu navigasi"
            className="inline-flex size-11 cursor-pointer list-none items-center justify-center rounded-xl border border-input bg-card text-foreground shadow-[0_2px_0_#ccd1d9] focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none [&::-webkit-details-marker]:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </summary>
          <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-border bg-card p-3 shadow-lg">
            <nav aria-label="Navigasi mobile" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
              <Button render={<a href="#mulai" />} nativeButton={false} variant="outline" size="sm">
                Masuk
              </Button>
              <Button render={<a href="#mulai" />} nativeButton={false} variant="cta" size="sm">
                Daftar Akun Orang Tua
              </Button>
            </div>
          </div>
        </details>
      </Container>
    </header>
  );
}

export { Navbar };
