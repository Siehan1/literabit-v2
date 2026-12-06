"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";

export type NavItem = {
  readonly href: string;
  readonly label: string;
};

export type MobileNavMenuProps = {
  items: readonly NavItem[];
};

function MobileNavMenu({ items }: MobileNavMenuProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handlePointerDown(event: PointerEvent): void {
      const target = event.target;
      if (target instanceof Node && !containerRef.current?.contains(target)) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  function closeMenu(): void {
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative md:hidden">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm font-semibold text-foreground shadow-[0_2px_0_#ccd1d9] transition-colors hover:bg-background active:translate-y-[2px] active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
      >
        {open ? (
          <X className="size-4" aria-hidden="true" />
        ) : (
          <Menu className="size-4" aria-hidden="true" />
        )}
        <span>Menu</span>
      </button>

      {open ? (
        <div
          id="mobile-nav-panel"
          className="absolute right-0 mt-2 w-64 rounded-2xl border border-input bg-card p-3 shadow-lg"
        >
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={closeMenu}
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
            {/* TODO(FE-M1-01): ganti href ke /auth/login dan /auth/register saat halaman auth tersedia */}
            <ButtonLink href="#mulai" onClick={closeMenu} variant="outline" size="default">
              Masuk
            </ButtonLink>
            <ButtonLink href="#mulai" onClick={closeMenu} variant="cta" size="default">
              Daftar Akun Orang Tua
            </ButtonLink>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export { MobileNavMenu };
