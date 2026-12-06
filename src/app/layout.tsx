import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const nunito = localFont({
  src: "./fonts/nunito-latin-wght-normal.woff2",
  weight: "700 800",
  variable: "--font-nunito",
  display: "swap",
});

const plusJakartaSans = localFont({
  src: "./fonts/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Literabit: Platform Pemahaman Bacaan Anak",
  description:
    "Platform pembelajaran membaca mandiri berjenjang, kuis pemahaman kognitif, dan pemantauan perkembangan anak usia 6–12 tahun.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html
      lang="id"
      className={`${nunito.variable} ${plusJakartaSans.variable} h-full motion-safe:scroll-smooth antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:outline-2 focus:outline-offset-2 focus:outline-xp"
        >
          Lewati ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
