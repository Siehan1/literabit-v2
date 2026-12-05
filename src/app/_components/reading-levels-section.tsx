import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const LEVELS = [
  {
    code: "LEVEL 1",
    age: "Usia 6–8 tahun",
    wordRange: "100–250 kata",
    typography: "Minimal 18px · spasi 1.65",
    focus: "Menemukan informasi tersurat (literal) dan kosakata sehari-hari dari cerita pendek.",
    sample: "Sore hari, Raka membantu ibu menyiram pot melati di teras rumah.",
    sampleClass: "text-[1.125rem] leading-[1.65]",
    variant: "tinted" as const,
  },
  {
    code: "LEVEL 2",
    age: "Usia 8–10 tahun",
    wordRange: "250–500 kata",
    typography: "Minimal 16px · spasi 1.6",
    focus: "Menghubungkan sebab-akibat, menyimpulkan pesan cerita, dan memahami konteks kalimat.",
    sample:
      "Karena jembatan kayu itu licin selepas hujan, Bino memilih berjalan pelan sambil memeriksa setiap papan.",
    sampleClass: "text-base leading-[1.6]",
    variant: "default" as const,
  },
  {
    code: "LEVEL 3",
    age: "Usia 10–12 tahun",
    wordRange: "500–800 kata",
    typography: "Minimal 16px · spasi 1.6",
    focus: "Menganalisis gagasan utama, perbandingan informasi, dan bacaan sains atau pengetahuan.",
    sample:
      "Cahaya matahari terdiri atas berbagai warna; molekul udara memantulkan gelombang biru lebih kuat ke segala arah.",
    sampleClass: "text-base leading-[1.6]",
    variant: "default" as const,
  },
] as const;

function ReadingLevelsSection(): React.JSX.Element {
  return (
    <section id="jenjang" className="scroll-mt-20 border-y border-border bg-card py-14 sm:py-20">
      <Container>
        <div className="max-w-2xl space-y-3">
          <p className="text-sm font-bold tracking-wide text-primary uppercase">Jenjang Bacaan</p>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Tiga Tingkat Kesulitan dengan Tipografi yang Menyesuaikan Usia.
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Ukuran huruf, panjang paragraf, dan kedalaman pertanyaan disesuaikan agar anak tidak
            cepat lelah saat membaca mandiri.
          </p>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {LEVELS.map((level) => (
            <Card key={level.code} variant={level.variant}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="outline">{level.code}</Badge>
                  <Badge variant="neutral">{level.wordRange}</Badge>
                </div>
                <CardTitle className="mt-2">{level.age}</CardTitle>
                <CardDescription>{level.focus}</CardDescription>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="rounded-xl border border-border bg-background p-4">
                  <p className="text-xs font-semibold text-muted-foreground">{level.typography}</p>
                  <p className={`mt-2 text-foreground ${level.sampleClass}`}>“{level.sample}”</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}

export { ReadingLevelsSection };
