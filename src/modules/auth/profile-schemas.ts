import { z } from "zod";
import { STUDENT_DIFFICULTY_LEVELS } from "./schemas";
import type { StudentDifficultyLevel } from "./schemas";

export { STUDENT_DIFFICULTY_LEVELS };

export const STUDENT_AVATARS = [
  "owl",
  "fox",
  "cat",
  "rabbit",
  "bear",
  "panda",
  "lion",
  "koala",
] as const;

export type StudentAvatar = (typeof STUDENT_AVATARS)[number];

const MIN_STUDENT_AGE = 4;
const MAX_STUDENT_AGE = 18;

export function getBirthYearBounds(referenceYear: number = new Date().getFullYear()): {
  min: number;
  max: number;
} {
  return {
    min: referenceYear - MAX_STUDENT_AGE,
    max: referenceYear - MIN_STUDENT_AGE,
  };
}

export const studentIdSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? "ID profil anak wajib diisi." : "ID profil anak tidak valid.",
  })
  .min(1, { error: "ID profil anak wajib diisi." })
  .pipe(z.uuid({ error: "ID profil anak tidak valid." }));

export const studentIdParamSchema = z.object({
  studentId: studentIdSchema,
});

const displayNameSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined
        ? "Nama panggilan anak wajib diisi."
        : "Nama panggilan anak harus berupa teks.",
  })
  .trim()
  .min(1, { error: "Nama panggilan anak wajib diisi." })
  .max(40, { error: "Nama panggilan anak maksimal 40 karakter." });

const birthYearSchema = z
  .number({
    error: (issue) =>
      issue.input === undefined
        ? "Tahun lahir anak wajib diisi."
        : "Tahun lahir anak harus berupa angka.",
  })
  .int({ error: "Tahun lahir anak harus berupa bilangan bulat." })
  .superRefine((value, ctx) => {
    const { min, max } = getBirthYearBounds();
    if (value < min || value > max) {
      ctx.addIssue({
        code: "custom",
        message: `Tahun lahir anak harus antara ${min} dan ${max}.`,
      });
    }
  });

const avatarSchema = z.enum(STUDENT_AVATARS, {
  error: (issue) =>
    issue.input === undefined ? "Avatar anak wajib dipilih." : "Pilihan avatar tidak valid.",
});

const recommendedLevelSchema = z.enum(STUDENT_DIFFICULTY_LEVELS, {
  error: (issue) =>
    issue.input === undefined
      ? "Tingkat bacaan rekomendasi wajib dipilih."
      : "Tingkat bacaan rekomendasi tidak valid.",
});

export const selectProfileSchema = z.object(
  {
    studentId: studentIdSchema,
  },
  { error: "Body permintaan harus berupa objek JSON." },
);

export type SelectProfileInput = z.infer<typeof selectProfileSchema>;

export const createStudentProfileSchema = z.object(
  {
    displayName: displayNameSchema,
    birthYear: birthYearSchema,
    avatar: avatarSchema,
    recommendedLevel: recommendedLevelSchema,
  },
  { error: "Body permintaan harus berupa objek JSON." },
);

export type CreateStudentProfileInput = z.infer<typeof createStudentProfileSchema>;

export const updateStudentProfileSchema = z
  .object(
    {
      displayName: displayNameSchema.optional(),
      birthYear: birthYearSchema.optional(),
      avatar: avatarSchema.optional(),
      recommendedLevel: recommendedLevelSchema.optional(),
    },
    { error: "Body permintaan harus berupa objek JSON." },
  )
  .refine(
    (data) =>
      data.displayName !== undefined ||
      data.birthYear !== undefined ||
      data.avatar !== undefined ||
      data.recommendedLevel !== undefined,
    { error: "Minimal satu data profil anak harus diisi untuk diperbarui." },
  );

export type UpdateStudentProfileInput = z.infer<typeof updateStudentProfileSchema>;

export type StudentProfileDto = {
  id: string;
  displayName: string;
  birthYear: number;
  avatar: string;
  recommendedLevel: StudentDifficultyLevel;
  totalXp: number;
  level: number;
  createdAt: string;
  updatedAt: string;
};

export type ProfilesListResult = {
  profiles: StudentProfileDto[];
  activeStudentId: string | null;
};

export type SelectProfileResult = {
  activeStudent: StudentProfileDto;
  redirectTo: "/student";
};

export type StudentProfileMutationResult = {
  student: StudentProfileDto;
};

export type DeleteStudentProfileResult = {
  deleted: true;
  studentId: string;
};
