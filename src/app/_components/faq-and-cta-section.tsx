import { Container } from "@/components/layout/container";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";

const FAQ_ITEMS = [
  {
    question: "Apakah anak harus sudah bisa membaca sebelum memakai Literabit?",
    answer: (
      <>
        Ya. Literabit difokuskan secara khusus untuk melatih pemahaman bacaan (
        <span lang="en">reading comprehension</span>) bagi anak usia 6–12 tahun yang sudah memiliki
        kemampuan membaca teknis dasar.
      </>
    ),
  },
  {
    question: "Kenapa mengulang kuis pada materi yang sama menghasilkan 0 XP?",
    answer:
      "Aturan ini mencegah perilaku asal menebak demi menumpuk poin. Anak tetap bebas mengulang kuis untuk belajar dari pembahasan dan memperbaiki skor terbaiknya, tetapi XP hanya dihitung pada percobaan pertama.",
  },
  {
    question: "Bolehkah anak melihat kembali isi bacaan saat sedang mengerjakan kuis?",
    answer:
      "Boleh. Tersedia tombol “Lihat Bacaan” yang membuka panel bacaan langsung di layar kuis agar anak bisa memeriksa detail teks tanpa menghapus jawaban yang sudah dipilih.",
  },
  {
    question: "Bagaimana cara orang tua mencegah anak masuk ke dasbor orang tua?",
    answer:
      "Setiap kali berpindah dari profil anak ke dasbor orang tua atau mengubah profil anak, sistem meminta verifikasi Parent PIN 4-digit yang ditetapkan orang tua saat mendaftar.",
  },
] as const;

function FaqAndCtaSection(): React.JSX.Element {
  return (
    <>
      <section id="faq" className="scroll-mt-20 border-t border-border bg-card py-14 sm:py-20">
        <Container>
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-3 lg:col-span-4">
              <p className="text-sm font-bold tracking-wide text-primary uppercase">
                Pertanyaan Umum
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                Hal yang Sering Ditanyakan Orang Tua.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Semua aturan belajar di Literabit dibuat transparan agar orang tua dan anak
                sama-sama nyaman menggunakannya.
              </p>
            </div>

            <div className="lg:col-span-8">
              <Accordion>
                {FAQ_ITEMS.map((item, index) => (
                  <AccordionItem key={item.question} title={item.question} open={index === 0}>
                    {item.answer}
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </Container>
      </section>

      <section id="mulai" className="scroll-mt-20 py-14 sm:py-20">
        <Container>
          <div className="rounded-3xl bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-14">
            <div className="mx-auto max-w-2xl space-y-5 text-center">
              <div className="flex justify-center">
                <Badge variant="default" size="lg">
                  Pendaftaran Akun Segera Dibuka
                </Badge>
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Siap Mulai Kebiasaan Membaca yang Lebih Teliti di Rumah?
              </h2>
              <p className="text-sm leading-relaxed text-primary-foreground sm:text-base">
                Halaman pendaftaran akun orang tua dan masuk sedang dalam tahap persiapan akhir agar
                seluruh profil keluarga tersimpan aman sejak hari pertama.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {/* TODO(FE-M1-01): ganti tombol sementara ini dengan tautan ke /auth/register */}
                <Button variant="xp" size="lg" disabled className="focus-visible:outline-xp">
                  Daftar Akun Orang Tua (Segera Dibuka)
                </Button>
                <ButtonLink
                  href="#jenjang"
                  variant="outline"
                  size="lg"
                  className="focus-visible:outline-xp"
                >
                  Lihat Jenjang Bacaan
                </ButtonLink>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

export { FaqAndCtaSection };
