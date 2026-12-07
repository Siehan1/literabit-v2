import { z } from "zod";

const CATEGORY_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const categoryIdSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? "ID kategori wajib diisi." : "ID kategori tidak valid.",
  })
  .min(1, { error: "ID kategori wajib diisi." })
  .pipe(z.uuid({ error: "ID kategori tidak valid." }));

export const categoryIdParamSchema = z.object({
  categoryId: categoryIdSchema,
});

const categoryNameSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? "Nama kategori wajib diisi." : "Nama kategori harus berupa teks.",
  })
  .trim()
  .min(1, { error: "Nama kategori wajib diisi." })
  .pipe(
    z
      .string()
      .min(2, { error: "Nama kategori minimal 2 karakter." })
      .max(100, { error: "Nama kategori maksimal 100 karakter." }),
  );

const categorySlugSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? "Slug kategori wajib diisi." : "Slug kategori harus berupa teks.",
  })
  .trim()
  .toLowerCase()
  .min(1, { error: "Slug kategori wajib diisi." })
  .pipe(
    z
      .string()
      .min(2, { error: "Slug kategori minimal 2 karakter." })
      .max(80, { error: "Slug kategori maksimal 80 karakter." })
      .regex(CATEGORY_SLUG_REGEX, {
        error: "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (-).",
      }),
  );

const categoryDescriptionSchema = z
  .string({ error: "Deskripsi kategori harus berupa teks." })
  .trim()
  .max(500, { error: "Deskripsi kategori maksimal 500 karakter." })
  .transform((value) => (value.length === 0 ? null : value))
  .nullable();

const categoryIsActiveSchema = z.boolean({
  error: "Status aktif kategori harus berupa boolean.",
});

export const createCategorySchema = z.object(
  {
    name: categoryNameSchema,
    slug: categorySlugSchema,
    description: categoryDescriptionSchema.optional(),
    isActive: categoryIsActiveSchema.optional(),
  },
  { error: "Body permintaan harus berupa objek JSON." },
);

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z
  .object(
    {
      name: categoryNameSchema.optional(),
      slug: categorySlugSchema.optional(),
      description: categoryDescriptionSchema.optional(),
      isActive: categoryIsActiveSchema.optional(),
    },
    { error: "Body permintaan harus berupa objek JSON." },
  )
  .refine(
    (data) =>
      data.name !== undefined ||
      data.slug !== undefined ||
      data.description !== undefined ||
      data.isActive !== undefined,
    { error: "Minimal satu data kategori harus diisi untuk diperbarui." },
  );

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export type AdminCategoryDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  materialCount: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminCategoriesListResult = {
  categories: AdminCategoryDto[];
};

export type AdminCategoryMutationResult = {
  category: AdminCategoryDto;
};

export type DeleteCategoryResult = {
  deleted: true;
  categoryId: string;
};
