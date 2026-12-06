import { CheckCircle2, Lock, Star } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const HERO_HIGHLIGHTS = [
  "Untuk anak usia 6–12 tahun yang sudah bisa membaca dasar",
  "4 kategori kognitif: literal, inferensial, kosakata, gagasan utama",
  "XP hanya di percobaan pertama agar anak membaca dengan teliti",
] as const;

function HeroSection(): React.JSX.Element {
  return (
    <section className="py-12 sm:py-16 lg:py-20">
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:col-span-6">
            <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Bantu Anak Membaca dengan Teliti, Bukan Sekadar Cepat Selesai.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Literabit adalah platform pemahaman bacaan berjenjang untuk anak usia 6–12 tahun.
              Dilengkapi bacaan per halaman yang nyaman di mata, kuis pemahaman beserta pembahasan
              langsung, serta dasbor pemantauan terpisah untuk orang tua.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {/* TODO(FE-M1-01): arahkan langsung ke /auth/register saat halaman registrasi siap */}
              <ButtonLink href="#mulai" variant="cta" size="lg">
                Daftar Akun Orang Tua
              </ButtonLink>
              <ButtonLink href="#cara-kerja" variant="outline" size="lg">
                Lihat Alur Membaca
              </ButtonLink>
            </div>

            <ul className="space-y-2.5 pt-2">
              {HERO_HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-foreground">
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-primary"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <Card variant="elevated" className="border-accent-border">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">LEVEL 1</Badge>
                    <Badge variant="default">Fabel &amp; Cerita</Badge>
                    <Badge variant="neutral">4 menit</Badge>
                  </div>
                  <Badge variant="xp">
                    <Star aria-hidden="true" />
                    +50 XP
                  </Badge>
                </div>
                <CardTitle as="p" className="mt-2 text-xl">
                  Kelinci Kecil dan Jembatan Kayu
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="rounded-xl border border-border bg-background p-4">
                  <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                    Contoh Tampilan Ruang Baca (18px, Ramah Mata)
                  </p>
                  <p className="reading-prose mt-2 text-foreground">
                    Pagi itu hujan baru saja reda. Bino si kelinci berhenti di tepi sungai karena
                    papan jembatan terlihat licin. Ia memilih melangkah pelan sambil berpegangan
                    pada tali di sisi kiri.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                    <span>Halaman 3 dari 4</span>
                    <span>75%</span>
                  </div>
                  <Progress
                    value={75}
                    label="Contoh progres bacaan halaman 3 dari 4"
                    variant="default"
                  />
                </div>
              </CardContent>

              <CardFooter className="justify-between border-t border-border pt-4">
                <Button variant="cta" size="default" disabled>
                  <Lock aria-hidden="true" />
                  Mulai Kuis Pemahaman
                </Button>
                <span className="text-xs font-medium text-muted-foreground">
                  Terbuka di halaman terakhir
                </span>
              </CardFooter>
            </Card>
          </div>
        </div>
      </Container>
    </section>
  );
}

export { HeroSection };
