import { asc, eq, sql } from "drizzle-orm";
import {
  categories,
  getDb,
  isForeignKeyViolation,
  isUniqueConstraintViolation,
  materials,
} from "@/db";
import type {
  AdminCategoriesListResult,
  AdminCategoryDto,
  AdminCategoryMutationResult,
  CreateCategoryInput,
  DeleteCategoryResult,
  UpdateCategoryInput,
} from "./schemas";
import { assertActiveAdminAccount, CmsError } from "./shared";
import type { AdminSession, CmsDatabase } from "./shared";

export { CmsError };
export type { AdminSession, CmsDatabase, CmsErrorCode, CmsErrorDetail } from "./shared";

type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type CategoryWithCountRow = CategoryRow & {
  materialCount: number;
};

const CATEGORY_COLUMNS = {
  id: categories.id,
  name: categories.name,
  slug: categories.slug,
  description: categories.description,
  isActive: categories.isActive,
  createdAt: categories.createdAt,
  updatedAt: categories.updatedAt,
};

const CATEGORIES_SLUG_UNIQUE_INDEX = "categories_slug_uidx";
const MATERIALS_CATEGORY_FK_CONSTRAINT = "materials_category_id_categories_id_fk";
const CATEGORY_NOT_FOUND_MESSAGE = "Kategori tidak ditemukan.";
const SLUG_CONFLICT_MESSAGE = "Slug kategori sudah digunakan.";
const CATEGORY_IN_USE_MESSAGE =
  "Kategori masih memiliki materi terkait. Nonaktifkan kategori alih-alih menghapus.";

function createSlugConflictError(): CmsError {
  return new CmsError("CONFLICT", SLUG_CONFLICT_MESSAGE, [
    { field: "slug", message: SLUG_CONFLICT_MESSAGE },
  ]);
}

function normalizeDescription(value: string | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function mapCategoryRowToDto(row: CategoryWithCountRow): AdminCategoryDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    isActive: row.isActive,
    materialCount: Number(row.materialCount),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type ListAdminCategoriesInput = {
  session: AdminSession;
};

export async function listAdminCategories(
  input: ListAdminCategoriesInput,
  db: CmsDatabase = getDb(),
): Promise<AdminCategoriesListResult> {
  await assertActiveAdminAccount(input.session.userId, db);

  const rows = await db
    .select({
      ...CATEGORY_COLUMNS,
      materialCount: sql<number>`count(${materials.id})::int`,
    })
    .from(categories)
    .leftJoin(materials, eq(materials.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(asc(categories.createdAt), asc(categories.id));

  return {
    categories: rows.map(mapCategoryRowToDto),
  };
}

export type CreateAdminCategoryInput = {
  session: AdminSession;
  data: CreateCategoryInput;
};

export async function createAdminCategory(
  input: CreateAdminCategoryInput,
  db: CmsDatabase = getDb(),
): Promise<AdminCategoryMutationResult> {
  await assertActiveAdminAccount(input.session.userId, db);

  const normalizedName = input.data.name.trim();
  const normalizedSlug = input.data.slug.trim().toLowerCase();
  const normalizedDescription = normalizeDescription(input.data.description);
  const isActive = input.data.isActive ?? true;

  try {
    const rows = await db
      .insert(categories)
      .values({
        name: normalizedName,
        slug: normalizedSlug,
        description: normalizedDescription,
        isActive,
      })
      .returning(CATEGORY_COLUMNS);

    const created = rows[0];
    if (created === undefined) {
      throw new Error("Failed to persist category");
    }

    return {
      category: mapCategoryRowToDto({ ...created, materialCount: 0 }),
    };
  } catch (error: unknown) {
    if (isUniqueConstraintViolation(error, CATEGORIES_SLUG_UNIQUE_INDEX)) {
      throw createSlugConflictError();
    }
    throw error;
  }
}

export type UpdateAdminCategoryInput = {
  session: AdminSession;
  categoryId: string;
  data: UpdateCategoryInput;
};

export async function updateAdminCategory(
  input: UpdateAdminCategoryInput,
  db: CmsDatabase = getDb(),
): Promise<AdminCategoryMutationResult> {
  await assertActiveAdminAccount(input.session.userId, db);

  const updates: {
    name?: string;
    slug?: string;
    description?: string | null;
    isActive?: boolean;
    updatedAt: Date;
  } = {
    updatedAt: new Date(),
  };

  if (input.data.name !== undefined) {
    updates.name = input.data.name.trim();
  }

  if (input.data.slug !== undefined) {
    updates.slug = input.data.slug.trim().toLowerCase();
  }

  if (input.data.description !== undefined) {
    updates.description = normalizeDescription(input.data.description);
  }

  if (input.data.isActive !== undefined) {
    updates.isActive = input.data.isActive;
  }

  let updated: CategoryRow | undefined;
  try {
    const rows = await db
      .update(categories)
      .set(updates)
      .where(eq(categories.id, input.categoryId))
      .returning(CATEGORY_COLUMNS);

    updated = rows[0];
  } catch (error: unknown) {
    if (isUniqueConstraintViolation(error, CATEGORIES_SLUG_UNIQUE_INDEX)) {
      throw createSlugConflictError();
    }
    throw error;
  }

  if (updated === undefined) {
    throw new CmsError("NOT_FOUND", CATEGORY_NOT_FOUND_MESSAGE);
  }

  const countRows = await db
    .select({
      materialCount: sql<number>`count(${materials.id})::int`,
    })
    .from(materials)
    .where(eq(materials.categoryId, updated.id))
    .limit(1);

  const materialCount = Number(countRows[0]?.materialCount ?? 0);

  return {
    category: mapCategoryRowToDto({ ...updated, materialCount }),
  };
}

export type DeleteAdminCategoryInput = {
  session: AdminSession;
  categoryId: string;
};

export async function deleteAdminCategory(
  input: DeleteAdminCategoryInput,
  db: CmsDatabase = getDb(),
): Promise<DeleteCategoryResult> {
  await assertActiveAdminAccount(input.session.userId, db);

  try {
    const rows = await db
      .delete(categories)
      .where(eq(categories.id, input.categoryId))
      .returning({ id: categories.id });

    const deleted = rows[0];
    if (deleted === undefined) {
      throw new CmsError("NOT_FOUND", CATEGORY_NOT_FOUND_MESSAGE);
    }

    return {
      deleted: true,
      categoryId: deleted.id,
    };
  } catch (error: unknown) {
    // PostgreSQL ON DELETE RESTRICT raises 23503 atomically when any material references the category.
    if (isForeignKeyViolation(error, MATERIALS_CATEGORY_FK_CONSTRAINT)) {
      throw new CmsError("CATEGORY_IN_USE", CATEGORY_IN_USE_MESSAGE);
    }
    throw error;
  }
}
