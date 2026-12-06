import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Container } from "@/components/layout/container";
import { MobileNavMenu, type NavItem } from "@/components/layout/mobile-nav-menu";
import { ButtonLink } from "@/components/ui/button-link";

export const DEFAULT_LANDING_NAV_ITEMS: readonly NavItem[] = [
  { href: "#cara-kerja", label: "Cara Kerja" },
  { href: "#jenjang", label: "Jenjang Bacaan" },
  { href: "#orang-tua", label: "Untuk Orang Tua" },
  { href: "#faq", label: "Pertanyaan" },
] as const;

export type NavbarProps = {
  items?: readonly NavItem[];
};

function Navbar({ items = DEFAULT_LANDING_NAV_ITEMS }: NavbarProps): React.JSX.Element {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-sm">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <BrandLogo />
        </Link>

        <nav aria-label="Utama" className="flex items-center gap-4">
          <ul className="hidden items-center gap-1 md:flex">
            {items.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="hidden items-center gap-2.5 md:flex">
            {/* TODO(FE-M1-01): ganti href ke /auth/login dan /auth/register saat halaman auth tersedia */}
            <ButtonLink href="#mulai" variant="ghost" size="sm">
              Masuk
            </ButtonLink>
            <ButtonLink href="#mulai" variant="cta" size="sm">
              Daftar Akun Orang Tua
            </ButtonLink>
          </div>

          <MobileNavMenu items={items} />
        </nav>
      </Container>
    </header>
  );
}

export { Navbar };
