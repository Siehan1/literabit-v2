import { KeyRound, ShieldAlert, Users } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const PARENT_GUARANTEES = [
  {
    title: "Satu Akun, Banyak Profil Anak Terisolasi",
    description:
      "Orang tua dapat membuat profil terpisah untuk tiap anak (nama, tahun lahir, avatar, dan jenjang rekomendasi) sehingga progres tidak tercampur.",
    icon: Users,
  },
  {
    title: "Proteksi Parent PIN 4-Digit",
    description:
      "Akses ke dasbor orang tua dan penggantian profil dilindungi Parent PIN 4-digit agar anak tetap berada di ruang belajarnya.",
    icon: KeyRound,
  },
  {
    title: "Penanda Otomatis “Perlu Pendampingan”",
    description:
      "Jika skor terbaik anak di bawah 60%, dasbor otomatis menandai materi tersebut agar orang tua tahu persis bacaan mana yang perlu didampingi.",
    icon: ShieldAlert,
  },
] as const;

function ParentControlSection(): React.JSX.Element {
  return (
    <section id="orang-tua" className="scroll-mt-20 py-14 sm:py-20">
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:order-2 lg:col-span-5">
            <div className="space-y-3">
              <p className="text-sm font-bold tracking-wide text-primary uppercase">
                Untuk Orang Tua
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                Pantau Perkembangan Nyata Tanpa Mengganggu Ruang Baca Anak.
              </h2>
            </div>

            <div className="space-y-4">
              {PARENT_GUARANTEES.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3.5">
                    <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-foreground">{item.title}</h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:order-1 lg:col-span-7">
            <Card variant="elevated">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Contoh Tampilan Dasbor Orang Tua
                  </span>
                  <Badge variant="default">Dilindungi Parent PIN</Badge>
                </div>
                <CardTitle as="p" className="mt-1">
                  Ringkasan Belajar: Profil Anak (Ilustrasi)
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-1.5 rounded-xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-foreground">
                    <span>Level 2 → Level 3</span>
                    <span>120 XP (20 / 100 XP menuju Level 3)</span>
                  </div>
                  <Progress
                    value={20}
                    max={100}
                    label="Ilustrasi progres XP 20 persen menuju Level 3"
                    variant="xp"
                    size="lg"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Kelinci Kecil dan Jembatan Kayu
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Percobaan 1: 90% · Terbaik: 90% · 1x kuis
                      </p>
                    </div>
                    <Badge variant="success">Selesai</Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive-border bg-destructive-soft/50 p-3.5">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Mengapa Langit Berwarna Biru?
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Percobaan 1: 50% · Terbaik: 50% · 1x kuis
                      </p>
                    </div>
                    <Badge variant="destructive">Perlu Pendampingan</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </Container>
    </section>
  );
}

export { ParentControlSection };
