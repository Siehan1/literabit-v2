import { describe, expect, test } from "bun:test";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { handleCmsRouteError } from "../../src/app/api/v1/_lib/cms-error-response";
import type { LiterabitSchema } from "../../src/db";
import { GuardError } from "../../src/lib/guards";
import {
  categoryIdParamSchema,
  createCategorySchema,
  updateCategorySchema,
} from "../../src/modules/cms/schemas";
import {
  CmsError,
  createAdminCategory,
  deleteAdminCategory,
  listAdminCategories,
  updateAdminCategory,
} from "../../src/modules/cms/service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const CATEGORY_A_ID = "22222222-2222-4222-8222-222222222222";
const CATEGORY_B_ID = "33333333-3333-4333-8333-333333333333";

const CREATED_AT = new Date("2026-11-01T08:00:00.000Z");
const UPDATED_AT = new Date("2026-11-02T09:30:00.000Z");

type StubCategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  materialCount?: number;
};

function makeCategoryRow(overrides?: Partial<StubCategoryRow>): StubCategoryRow {
  return {
    id: CATEGORY_A_ID,
    name: "Cerita Rakyat",
    slug: "cerita-rakyat",
    description: "Kisah Nusantara untuk anak.",
    isActive: true,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

function createFakeCmsDb(options: {
  selectQueue?: unknown[][];
  insertReturning?: unknown[];
  insertError?: unknown;
  updateReturning?: unknown[];
  updateError?: unknown;
  deleteReturning?: unknown[];
  deleteError?: unknown;
}): {
  db: PostgresJsDatabase<LiterabitSchema>;
  selectCount: () => number;
  insertedValues: Record<string, unknown>[];
  updatedValues: Record<string, unknown>[];
} {
  let selectIndex = 0;
  const selectQueue = options.selectQueue ?? [];
  const insertedValues: Record<string, unknown>[] = [];
  const updatedValues: Record<string, unknown>[] = [];

  const nextSelectRows = (): unknown[] => {
    const rows = selectQueue[selectIndex] ?? [];
    selectIndex += 1;
    return rows;
  };

  const fakeDb = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => nextSelectRows(),
          orderBy: async () => nextSelectRows(),
        }),
        leftJoin: () => ({
          groupBy: () => ({
            orderBy: async () => nextSelectRows(),
          }),
        }),
      }),
    }),
    insert: () => ({
      values: (value: Record<string, unknown>) => {
        insertedValues.push(value);
        return {
          returning: async () => {
            if (options.insertError !== undefined) {
              throw options.insertError;
            }
            return options.insertReturning ?? [];
          },
        };
      },
    }),
    update: () => ({
      set: (value: Record<string, unknown>) => {
        updatedValues.push(value);
        return {
          where: () => ({
            returning: async () => {
              if (options.updateError !== undefined) {
                throw options.updateError;
              }
              return options.updateReturning ?? [];
            },
          }),
        };
      },
    }),
    delete: () => ({
      where: () => ({
        returning: async () => {
          if (options.deleteError !== undefined) {
            throw options.deleteError;
          }
          return options.deleteReturning ?? [];
        },
      }),
    }),
  };

  return {
    db: fakeDb as unknown as PostgresJsDatabase<LiterabitSchema>,
    selectCount: () => selectIndex,
    insertedValues,
    updatedValues,
  };
}

describe("admin category Zod schemas", () => {
  test("validates categoryIdParamSchema UUID constraints", () => {
    expect(categoryIdParamSchema.safeParse({ categoryId: CATEGORY_A_ID })).toEqual({
      success: true,
      data: { categoryId: CATEGORY_A_ID },
    });

    const missing = categoryIdParamSchema.safeParse({});
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.issues[0]?.message).toBe("ID kategori wajib diisi.");
    }

    for (const invalidId of ["", "not-a-uuid", ` ${CATEGORY_A_ID} `, 123, null]) {
      const parsed = categoryIdParamSchema.safeParse({ categoryId: invalidId });
      expect(parsed.success).toBe(false);
    }
  });

  test("validates createCategorySchema, normalizes fields, and strips unknown keys", () => {
    const parsed = createCategorySchema.safeParse({
      name: "  Sains & Alam  ",
      slug: "  Sains-Dan-Alam  ",
      description: "  Bacaan tentang hewan dan tumbuhan.  ",
      isActive: false,
      id: CATEGORY_A_ID,
      materialCount: 99,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        name: "Sains & Alam",
        slug: "sains-dan-alam",
        description: "Bacaan tentang hewan dan tumbuhan.",
        isActive: false,
      });
      expect("id" in parsed.data).toBe(false);
      expect("materialCount" in parsed.data).toBe(false);
    }

    const withBlankDescription = createCategorySchema.safeParse({
      name: "IPA",
      slug: "ipa-1",
      description: "   ",
    });
    expect(withBlankDescription.success).toBe(true);
    if (withBlankDescription.success) {
      expect(withBlankDescription.data).toEqual({
        name: "IPA",
        slug: "ipa-1",
        description: null,
      });
    }

    const withNullDescription = createCategorySchema.safeParse({
      name: "Fabel",
      slug: "fabel",
      description: null,
    });
    expect(withNullDescription.success).toBe(true);
    if (withNullDescription.success) {
      expect(withNullDescription.data.description).toBeNull();
    }
  });

  test("rejects invalid createCategorySchema inputs with Bahasa Indonesia messages", () => {
    const nonObject = createCategorySchema.safeParse(null);
    expect(nonObject.success).toBe(false);
    if (!nonObject.success) {
      expect(nonObject.error.issues[0]?.message).toBe("Body permintaan harus berupa objek JSON.");
    }

    const missing = createCategorySchema.safeParse({});
    expect(missing.success).toBe(false);
    if (!missing.success) {
      const byField = Object.fromEntries(
        missing.error.issues.map((issue) => [issue.path.join("."), issue.message]),
      );
      expect(byField.name).toBe("Nama kategori wajib diisi.");
      expect(byField.slug).toBe("Slug kategori wajib diisi.");
    }

    const blankFields = createCategorySchema.safeParse({
      name: "   ",
      slug: "   ",
    });
    expect(blankFields.success).toBe(false);
    if (!blankFields.success) {
      expect(blankFields.error.issues).toHaveLength(2);
      const byField = Object.fromEntries(
        blankFields.error.issues.map((issue) => [issue.path.join("."), issue.message]),
      );
      expect(byField.name).toBe("Nama kategori wajib diisi.");
      expect(byField.slug).toBe("Slug kategori wajib diisi.");
    }

    const invalidFields = createCategorySchema.safeParse({
      name: "A",
      slug: "cerita rakyat!",
      description: 123,
      isActive: "true",
    });
    expect(invalidFields.success).toBe(false);
    if (!invalidFields.success) {
      const byField = Object.fromEntries(
        invalidFields.error.issues.map((issue) => [issue.path.join("."), issue.message]),
      );
      expect(byField.name).toBe("Nama kategori minimal 2 karakter.");
      expect(byField.slug).toBe(
        "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (-).",
      );
      expect(byField.description).toBe("Deskripsi kategori harus berupa teks.");
      expect(byField.isActive).toBe("Status aktif kategori harus berupa boolean.");
    }

    for (const badSlug of ["-awal", "akhir-", "ganda--strip", "pake_underscore", "pake/slash"]) {
      const parsed = createCategorySchema.safeParse({ name: "Valid", slug: badSlug });
      expect(parsed.success).toBe(false);
    }

    expect(
      createCategorySchema.safeParse({
        name: "A".repeat(101),
        slug: "valid-slug",
      }).success,
    ).toBe(false);

    expect(
      createCategorySchema.safeParse({
        name: "Valid",
        slug: "a".repeat(81),
      }).success,
    ).toBe(false);

    expect(
      createCategorySchema.safeParse({
        name: "Valid",
        slug: "valid-slug",
        description: "a".repeat(501),
      }).success,
    ).toBe(false);
  });

  test("validates updateCategorySchema partial payloads and rejects empty object", () => {
    const empty = updateCategorySchema.safeParse({});
    expect(empty.success).toBe(false);
    if (!empty.success) {
      expect(empty.error.issues[0]?.message).toBe(
        "Minimal satu data kategori harus diisi untuk diperbarui.",
      );
    }

    const toggleOnly = updateCategorySchema.safeParse({ isActive: false });
    expect(toggleOnly.success).toBe(true);
    if (toggleOnly.success) {
      expect(toggleOnly.data).toEqual({ isActive: false });
    }

    const clearDescription = updateCategorySchema.safeParse({ description: "  " });
    expect(clearDescription.success).toBe(true);
    if (clearDescription.success) {
      expect(clearDescription.data).toEqual({ description: null });
    }

    const explicitNullDescription = updateCategorySchema.safeParse({ description: null });
    expect(explicitNullDescription.success).toBe(true);
    if (explicitNullDescription.success) {
      expect(explicitNullDescription.data).toEqual({ description: null });
    }

    const badBoolean = updateCategorySchema.safeParse({ isActive: "false" });
    expect(badBoolean.success).toBe(false);
  });
});

describe("admin categories service domain rules", () => {
  test("listAdminCategories returns active and inactive categories with materialCount", async () => {
    const fake = createFakeCmsDb({
      selectQueue: [
        [{ id: ADMIN_ID, role: "ADMIN" }],
        [
          makeCategoryRow({ id: CATEGORY_A_ID, isActive: true, materialCount: 3 }),
          makeCategoryRow({
            id: CATEGORY_B_ID,
            name: "Arsip Lama",
            slug: "arsip-lama",
            description: null,
            isActive: false,
            materialCount: 0,
          }),
        ],
      ],
    });

    const result = await listAdminCategories(
      { session: { userId: ADMIN_ID, role: "ADMIN" } },
      fake.db,
    );

    expect(result).toEqual({
      categories: [
        {
          id: CATEGORY_A_ID,
          name: "Cerita Rakyat",
          slug: "cerita-rakyat",
          description: "Kisah Nusantara untuk anak.",
          isActive: true,
          materialCount: 3,
          createdAt: CREATED_AT.toISOString(),
          updatedAt: UPDATED_AT.toISOString(),
        },
        {
          id: CATEGORY_B_ID,
          name: "Arsip Lama",
          slug: "arsip-lama",
          description: null,
          isActive: false,
          materialCount: 0,
          createdAt: CREATED_AT.toISOString(),
          updatedAt: UPDATED_AT.toISOString(),
        },
      ],
    });
  });

  test("createAdminCategory persists normalized fields and maps unique slug violation (23505) to CONFLICT", async () => {
    const createFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      insertReturning: [
        makeCategoryRow({
          id: CATEGORY_A_ID,
          name: "Sains & Alam",
          slug: "sains-dan-alam",
          description: null,
          isActive: true,
        }),
      ],
    });

    const created = await createAdminCategory(
      {
        session: { userId: ADMIN_ID, role: "ADMIN" },
        data: { name: "  Sains & Alam  ", slug: "  Sains-Dan-Alam " },
      },
      createFake.db,
    );

    expect(created.category.materialCount).toBe(0);
    expect(createFake.selectCount()).toBe(1);
    expect(createFake.insertedValues[0]).toEqual({
      name: "Sains & Alam",
      slug: "sains-dan-alam",
      description: null,
      isActive: true,
    });

    const duplicateFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      insertError: new Error("Failed query", {
        cause: { code: "23505", constraint_name: "categories_slug_uidx" },
      }),
    });
    await expect(
      createAdminCategory(
        {
          session: { userId: ADMIN_ID, role: "ADMIN" },
          data: { name: "Cerita Rakyat", slug: "cerita-rakyat" },
        },
        duplicateFake.db,
      ),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Slug kategori sudah digunakan.",
      details: [{ field: "slug", message: "Slug kategori sudah digunakan." }],
    });

    const unrelatedError = new Error("Unexpected unique error", {
      cause: { code: "23505", constraint_name: "other_uidx" },
    });
    const unrelatedFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      insertError: unrelatedError,
    });
    await expect(
      createAdminCategory(
        {
          session: { userId: ADMIN_ID, role: "ADMIN" },
          data: { name: "Cerita Rakyat", slug: "cerita-rakyat" },
        },
        unrelatedFake.db,
      ),
    ).rejects.toBe(unrelatedError);
  });

  test("updateAdminCategory performs atomic partial updates, maps 23505 to CONFLICT, and returns NOT_FOUND", async () => {
    const toggleFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }], [{ materialCount: 2 }]],
      updateReturning: [makeCategoryRow({ id: CATEGORY_A_ID, isActive: false, description: null })],
    });

    const toggled = await updateAdminCategory(
      {
        session: { userId: ADMIN_ID, role: "ADMIN" },
        categoryId: CATEGORY_A_ID,
        data: { isActive: false, description: null },
      },
      toggleFake.db,
    );

    expect(toggled.category.isActive).toBe(false);
    expect(toggled.category.description).toBeNull();
    expect(toggled.category.materialCount).toBe(2);
    expect(toggleFake.selectCount()).toBe(2);
    expect(toggleFake.updatedValues[0]?.isActive).toBe(false);
    expect(toggleFake.updatedValues[0]?.description).toBeNull();
    expect(toggleFake.updatedValues[0]?.updatedAt).toBeInstanceOf(Date);
    expect("name" in (toggleFake.updatedValues[0] ?? {})).toBe(false);
    expect("slug" in (toggleFake.updatedValues[0] ?? {})).toBe(false);

    const missingFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      updateReturning: [],
    });
    await expect(
      updateAdminCategory(
        {
          session: { userId: ADMIN_ID, role: "ADMIN" },
          categoryId: CATEGORY_B_ID,
          data: { slug: "cerita-rakyat" },
        },
        missingFake.db,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(missingFake.selectCount()).toBe(1);

    const slugConflictFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      updateError: new Error("Failed query", {
        cause: { code: "23505", constraint_name: "categories_slug_uidx" },
      }),
    });
    await expect(
      updateAdminCategory(
        {
          session: { userId: ADMIN_ID, role: "ADMIN" },
          categoryId: CATEGORY_A_ID,
          data: { slug: "  Sains-Dan-Alam  " },
        },
        slugConflictFake.db,
      ),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      details: [{ field: "slug", message: "Slug kategori sudah digunakan." }],
    });
    expect(slugConflictFake.updatedValues[0]?.slug).toBe("sains-dan-alam");

    const unrelatedUniqueError = new Error("Unexpected unique error", {
      cause: { code: "23505", constraint_name: "other_uidx" },
    });
    const unrelatedUniqueFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      updateError: unrelatedUniqueError,
    });
    await expect(
      updateAdminCategory(
        {
          session: { userId: ADMIN_ID, role: "ADMIN" },
          categoryId: CATEGORY_A_ID,
          data: { slug: "sains-dan-alam" },
        },
        unrelatedUniqueFake.db,
      ),
    ).rejects.toBe(unrelatedUniqueError);
  });

  test("deleteAdminCategory deletes atomically and maps ON DELETE RESTRICT FK 23503 to CATEGORY_IN_USE", async () => {
    const deleteOkFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      deleteReturning: [{ id: CATEGORY_A_ID }],
    });
    expect(
      await deleteAdminCategory(
        { session: { userId: ADMIN_ID, role: "ADMIN" }, categoryId: CATEGORY_A_ID },
        deleteOkFake.db,
      ),
    ).toEqual({ deleted: true, categoryId: CATEGORY_A_ID });
    expect(deleteOkFake.selectCount()).toBe(1);

    const missingFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      deleteReturning: [],
    });
    await expect(
      deleteAdminCategory(
        { session: { userId: ADMIN_ID, role: "ADMIN" }, categoryId: CATEGORY_B_ID },
        missingFake.db,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const inUseFkFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      deleteError: new Error("Failed query", {
        cause: { code: "23503", constraint_name: "materials_category_id_categories_id_fk" },
      }),
    });
    await expect(
      deleteAdminCategory(
        { session: { userId: ADMIN_ID, role: "ADMIN" }, categoryId: CATEGORY_A_ID },
        inUseFkFake.db,
      ),
    ).rejects.toMatchObject({
      code: "CATEGORY_IN_USE",
      message: "Kategori masih memiliki materi terkait. Nonaktifkan kategori alih-alih menghapus.",
    });

    const unrelatedFkError = new Error("Unexpected FK", {
      cause: { code: "23503", constraint_name: "other_fk_constraint" },
    });
    const unrelatedFkFake = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "ADMIN" }]],
      deleteError: unrelatedFkError,
    });
    await expect(
      deleteAdminCategory(
        { session: { userId: ADMIN_ID, role: "ADMIN" }, categoryId: CATEGORY_A_ID },
        unrelatedFkFake.db,
      ),
    ).rejects.toBe(unrelatedFkError);
  });

  test("rejects deleted or demoted non-ADMIN accounts with CmsError UNAUTHORIZED", async () => {
    const missingUser = createFakeCmsDb({ selectQueue: [[]] });
    await expect(
      listAdminCategories({ session: { userId: ADMIN_ID, role: "ADMIN" } }, missingUser.db),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    const demotedUser = createFakeCmsDb({
      selectQueue: [[{ id: ADMIN_ID, role: "PARENT" }]],
    });
    await expect(
      deleteAdminCategory(
        { session: { userId: ADMIN_ID, role: "ADMIN" }, categoryId: CATEGORY_A_ID },
        demotedUser.db,
      ),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("CMS error response mapping", () => {
  test("handleCmsRouteError maps domain, guard, and unexpected errors with no-store headers", async () => {
    const inUseRes = handleCmsRouteError(
      new CmsError(
        "CATEGORY_IN_USE",
        "Kategori masih memiliki materi terkait. Nonaktifkan kategori alih-alih menghapus.",
      ),
    );
    expect(inUseRes.status).toBe(422);
    expect(inUseRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await inUseRes.json()).toEqual({
      success: false,
      error: {
        code: "CATEGORY_IN_USE",
        message:
          "Kategori masih memiliki materi terkait. Nonaktifkan kategori alih-alih menghapus.",
      },
    });

    const conflictRes = handleCmsRouteError(
      new CmsError("CONFLICT", "Slug kategori sudah digunakan.", [
        { field: "slug", message: "Slug kategori sudah digunakan." },
      ]),
    );
    expect(conflictRes.status).toBe(409);
    expect(await conflictRes.json()).toEqual({
      success: false,
      error: {
        code: "CONFLICT",
        message: "Slug kategori sudah digunakan.",
        details: [{ field: "slug", message: "Slug kategori sudah digunakan." }],
      },
    });

    const notFoundRes = handleCmsRouteError(new CmsError("NOT_FOUND", "Kategori tidak ditemukan."));
    expect(notFoundRes.status).toBe(404);

    const unauthorizedRes = handleCmsRouteError(
      new CmsError("UNAUTHORIZED", "Sesi tidak valid. Silakan masuk kembali."),
    );
    expect(unauthorizedRes.status).toBe(401);

    const forbiddenRes = handleCmsRouteError(
      new GuardError(403, "FORBIDDEN", "Anda tidak memiliki izin untuk mengakses fitur ini."),
    );
    expect(forbiddenRes.status).toBe(403);

    const unexpectedRes = handleCmsRouteError(new Error("postgres://secret:pass@host/db"));
    expect(unexpectedRes.status).toBe(500);
    expect(unexpectedRes.headers.get("Cache-Control")).toBe("no-store");
    const unexpectedBody = await unexpectedRes.json();
    expect(unexpectedBody).toEqual({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Terjadi kesalahan pada server. Silakan coba lagi.",
      },
    });
  });
});
