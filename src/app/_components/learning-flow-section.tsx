import { BookOpenText, CheckCheck, LockOpen, Sparkles } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const FLOW_STEPS = [
  {
    step: "01",
    title: "Baca Per Halaman Tanpa Kewalahan",
    description:
      "Materi dipecah menjadi bagian pendek berurutan dengan panjang baris terjaga (maks. 65 karakter) agar anak fokus memahami kalimat demi kalimat.",
    icon: BookOpenText,
  },
  {
    step: "02",
    title: "Kuis Terbuka Setelah Selesai Baca",
    description:
      "Tombol kuis baru aktif saat anak mencapai halaman terakhir. Selama kuis berlangsung, panel “Lihat Bacaan” tetap bisa dibuka tanpa menghapus jawaban.",
    icon: LockOpen,
  },
  {
    step: "03",
    title: "Pembahasan Instan per Butir Soal",
    description:
      "Setiap soal mengevaluasi aspek literal, inferensial, kosakata, atau gagasan utama, lalu langsung menampilkan kunci dan penjelasan ramah anak.",
    icon: CheckCheck,
  },
  {
    step: "04",
    title: "XP Adil Hanya pada Percobaan Pertama",
    description:
      "XP dihitung proporsional dari akurasi percobaan pertama. Mengulang kuis tetap dianjurkan untuk belajar, namun menghasilkan 0 XP agar anak tidak asal menebak.",
    icon: Sparkles,
  },
] as const;

function LearningFlowSection(): React.JSX.Element {
  return (
    <section id="cara-kerja" className="scroll-mt-20 py-14 sm:py-20">
      <Container>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-4 lg:col-span-4">
            <p className="text-sm font-bold tracking-wide text-primary uppercase">Cara Kerja</p>
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Alur Belajar yang Melatih Ketelitian, Bukan Keberuntungan.
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Setiap aturan di Literabit dirancang agar anak menikmati proses membaca sekaligus
              benar-benar memahami isi teks yang dibacanya.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {FLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} variant="default">
                  <CardHeader>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="font-heading text-sm font-extrabold text-muted-foreground">
                        {item.step}
                      </span>
                    </div>
                    <CardTitle className="text-base sm:text-lg">{item.title}</CardTitle>
                    <CardDescription>{item.description}</CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}

export { LearningFlowSection };
